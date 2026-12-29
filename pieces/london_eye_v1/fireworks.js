(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const city = document.createElement("canvas");
  const sky = city.getContext("2d");
  const tau = Math.PI*2;
  const cycle = 16;
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => clamp(x)**2*(3-2*clamp(x));
  let seed = 2107;
  function random() {
    seed = seed*16807%2147483647;
    return seed/2147483647;
  }

  // Cache small luminous type sprites, including the soft bloom around each glyph.
  const colors = ["#fff9ea","#ffdb99","#cc8045","#ff4a60","#58ffe7","#7adfff","#bc7bff","#ff9c39","#96b3dc"];
  const symbols = ["·",":","|","+","✦","*","o","-","/","\\","="];
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  const cell = 80;
  atlas.width = cell*symbols.length;
  atlas.height = cell*colors.length;
  ink.font = 'bold 22px Menlo, "Courier New", monospace';
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  colors.forEach((color,j)=>{
    symbols.forEach((symbol,i)=>{
      const x=(i+0.5)*cell, y=(j+0.5)*cell;
      const glow=ink.createRadialGradient(x,y,0,x,y,40);
      glow.addColorStop(0,color+"27");
      glow.addColorStop(0.3,color+"09");
      glow.addColorStop(1,color+"00");
      ink.fillStyle=glow;
      ink.fillRect(x-40,y-40,cell,cell);
      ink.fillStyle=color;
      ink.fillText(symbol,x,y+1);
    });
  });
  function spark(x,y,glyph,color,size,power) {
    if(power<0.015) return;
    ctx.globalAlpha=clamp(power);
    const d=size*3.6;
    ctx.drawImage(atlas,glyph*cell,color*cell,cell,cell,x-d/2,y-d/2,d,d);
  }

  let width,height,scale,horizon,stars,water;
  function fit() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,3,2304/Math.max(w,h));
    canvas.width=city.width=Math.round(w*ratio);
    canvas.height=city.height=Math.round(h*ratio);
    scale=Math.min(canvas.width/625,canvas.height/684);
    width=canvas.width/scale;
    height=canvas.height/scale;
    horizon=Math.min(height*0.81,height/2+370);
    const base=horizon-12;
    const half=width/2;
    seed=9102;
    sky.setTransform(scale,0,0,scale,canvas.width/2,0);
    const night=sky.createLinearGradient(0,horizon-230,0,horizon);
    night.addColorStop(0,"#03040b");
    night.addColorStop(0.8,"#080c16");
    night.addColorStop(1,"#172950");
    sky.fillStyle=night;
    sky.fillRect(-half,0,width,horizon);
    sky.fillStyle="#040611";
    sky.fillRect(-half,horizon,width,height-horizon);
    stars=Array.from({length:Math.floor(width*horizon/1200)},()=>({
      x:(random()-0.5)*width,y:random()*base,phase:random()*tau
    }));
    sky.font='bold 6px Menlo, monospace';
    for(let x=-half;x<half;x+=7+random()*7) {
      const tall=random()<0.09;
      const roof=base-(tall?30+random()*25:random()*13);
      sky.fillStyle="#060913";
      sky.fillRect(x,roof,10,horizon-roof);
      for(let y=roof+4;y<horizon;y+=4) for(let k=0;k<3;k++) {
        if(random()<0.52) continue;
        sky.fillStyle=random()<0.48?"#f9c07785":"#c7dbff85";
        sky.fillText("·",x+3*k,y);
      }
      if(tall) {
        sky.fillStyle="#ff664e";
        sky.fillText("+",x+3,roof-4);
      }
    }
    landmark();
    for(let x=-half;x<half;x+=3) {
      sky.fillStyle=random()<0.32?"#ffc174":"#b3c2db";
      sky.fillText(random()<0.8?"·":"-",x,base+random()*9);
    }
    water=[];
    for(let y=3;y<height-horizon;y+=4.5) {
      for(let x=-half;x<half;x+=5+random()*4) {
        if(random()<0.35) continue;
        water.push({x,y,phase:random()*tau,shine:random(),gold:random()<0.42});
      }
    }
  }

  function river(t,light) {
    for(const p of water) {
      const wave=0.55+0.45*Math.sin(t*3+p.phase);
      const fade=Math.exp(-p.y/89);
      const reflected=light*Math.exp(-((p.x-focus())**2)/28500);
      const alpha=fade*(0.14+p.shine*0.61+reflected*1.8)*wave;
      spark(p.x+wave*3,horizon+p.y,p.shine>0.87?10:7,
        reflected>0.24?(p.gold?4:6):p.gold?1:8,5+p.shine*3,alpha);
    }
  }


  // Mirror narrow bands of the lit shoreline, broken by moving ripples.
  function reflection(t) {
    const edge=Math.round(horizon*scale);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    for(let i=1;i<canvas.height-edge;i+=3) {
      const y=i/scale;
      if(y>182) break;
      ctx.globalAlpha=0.54*Math.exp(-y/88)*(0.6+0.4*Math.sin(i*13+t*3));
      const dx=scale*(2+0.09*y)*Math.sin(y*3.1+2*t);
      const src=edge-Math.round(i*1.7);
      if(src>0) ctx.drawImage(city,0,src,canvas.width,3,dx,edge+i,canvas.width,2);
    }
    ctx.restore();
  }

  function line(x,y,u,v,color,weight=1) {
    sky.beginPath();
    sky.moveTo(x,y);
    sky.lineTo(u,v);
    sky.lineWidth=weight;
    sky.strokeStyle=color;
    sky.stroke();
  }

  // The last sparks of each launch follow the same curved ascent as the head.
  function launch(age,duration,from,x,y,color) {
    if(age<0 || age>duration+0.45) return;
    for(let i=0;i<28;i++) {
      const u=(age-i*0.016)/duration;
      if(u<0 || u>1) continue;
      const px=from+(x-from)*u+Math.sin(u*7)*2+i*0.06*Math.sin(i*8+age*9);
      const py=horizon-15+(y-horizon+15)*u*(1.34-0.34*u);
      spark(px,py,i===0?4:i<7?2:0,i<4?0:color,i===0?14:7,(1-i/28)**2);
    }
  }

  // Stack the show above the wheel on phones, and alongside it on wide screens.
  const focus=()=>Math.min(190,width*0.16,width/2-226);
  const wheelScale=()=>Math.min(2.1,1.38+(width-625)/930+(height-684)/900);
  function placeWheel(context,base) {
    const zoom=wheelScale();
    const x=-Math.min(340,width*0.265,width/2-112*zoom-12);
    context.translate(x,base-14-117*zoom);
    context.scale(zoom,zoom);
  }

  function landmark() {
    // Embankment and the dark arches of the bridge.
    sky.save();
    sky.translate(0,horizon);
    for(let x=-width/2;x<width/2;x+=84) {
      sky.fillStyle="#101727";
      sky.fillRect(x,-32,84,31);
      sky.beginPath();
      sky.ellipse(x+42,0,36,23,0,Math.PI,tau);
      sky.fillStyle="#040712";
      sky.fill();
      sky.strokeStyle="#4887b6";
      sky.lineWidth=1.6;
      sky.stroke();
      line(x,-32,x,-45,"#7b93ac",1.5);
      sky.fillStyle="#ffdc8d";
      sky.fillText("*",x-2,-44);
    }
    line(-width/2,-32,width/2,-32,"#81d9ff",1.6);
    placeWheel(sky,0);
    sky.shadowColor="#6543ff";
    sky.shadowBlur=8*scale;
    for(const r of [94,99,102]) {
      sky.beginPath();
      sky.arc(0,0,r,0,tau);
      sky.strokeStyle=r===99?"#e4eaff":"#8079ff";
      sky.lineWidth=r===99?1.8:1;
      sky.stroke();
    }
    for(const side of [-1,1]) {
      line(side*42,117,0,0,"#96baff",5);
      line(side*44,117,0,0,"#f5fcff",1.5);
    }
    sky.restore();
  }

  function wheel(t) {
    ctx.save();
    placeWheel(ctx,horizon);
    for(let i=0;i<32;i++) {
      const a=i*tau/32+t*0.035;
      const x=Math.cos(a),y=Math.sin(a);
      for(let j=1;j<19;j++) {
        spark(x*j*5,y*j*5,0,8,5,0.59);
      }
      spark(x*104,y*104,6,5,10,0.95);
      spark(x*104,y*104,7,0,7,0.85);
      spark(x*99,y*99,5,6,12,0.6+0.36*Math.sin(a*4+t));
    }
    spark(0,0,4,0,24,1);
    ctx.restore();
  }

  const trails=Array.from({length:128},(_,i)=>({
    angle:tau*i/128, speed:0.88+random()*0.16, phase:tau*random()
  }));
  function ring(age,x,y,r,color,spin) {
    if(age<0 || age>6.2) return;
    spark(x,y,4,0,60,Math.exp(-age*8));
    for(const p of trails) {
      const fade=smooth((5.2+0.75*Math.sin(p.phase)-age)/2.3);
      for(let j=0;j<12;j++) {
        const a=age-j*0.047;
        if(a<0) break;
        const d=r*(1-Math.exp(-1.18*a))*(0.2+0.8*p.speed);
        const theta=p.angle+spin*(1-Math.exp(-a*0.9));
        const px=x+Math.cos(theta)*d;
        const py=y+Math.sin(theta)*d+3.65*a*a*p.speed;
        const intensity=fade*(1-j/12)*(0.7+0.3*Math.sin(age*6+p.phase));
        spark(px,py,j===0?4:j%3?0:5,j===0&&p.speed>0.99?0:color,j===0?11:7,
          intensity*smooth(age/0.38)*smooth((horizon-32-py)/45));
      }
    }
  }

  // Secondary sparks split from the rim and scatter into the centre.
  function glitter(age,x,y,r,color) {
    if(age<0 || age>4.8) return;
    for(let i=0;i<12;i++) {
      const a=age-0.6*(1+Math.sin(i*2.4));
      if(a<0 || a>3.6) continue;
      const cx=x+r*Math.cos(i*tau/12),cy=y+r*Math.sin(i*tau/12);
      for(let j=0;j<48;j++) {
        const p=trails[(j*7+i)%trails.length];
        const spread=(1-Math.exp(-2*a))*(22+16*Math.sin(p.phase));
        const power=smooth((3.6-a)/2)*(0.65+0.35*Math.sin(8*a+p.phase));
        spark(cx+spread*Math.cos(j*2.4),cy+spread*Math.sin(j*2.4)+9*a*a,
          j%4?5:4,j%4?color:0,j%4?7:10,power);
      }
    }
  }

  function display(t,clock) {
    wheel(clock);
    const x=focus(),y=Math.max(239,height*0.24);
    const offset=Math.min(x,width/2-272);
    const light=[2.6,3.4,4.2,8,9.1,10].reduce((sum,start)=>
      sum+(t<start?0:Math.exp(-(t-start)*1.15)),0);
    river(clock,light);
    launch(t,2.6,x*0.8,x,y,5);
    ring(t-2.6,x,y,208,6,0.73);
    ring(t-3.4,x,y,145,4,-0.92);
    ring(t-4.2,x,y,77,5,1.1);
    glitter(t-4.1,x,y,147,6);
    glitter(t-5.2,x,y,62,4);
    glitter(t-11.1,offset,y-74,105,5);
    for(const [start,dx,dy,r,color] of [[8,-166,23,133,5],[9.1,117,14,140,6],[10,0,-74,159,4]]) {
      launch(t-start+1.9,1.9,offset+dx*0.3,offset+dx,y+dy,color);
      ring(t-start,offset+dx,y+dy,r,color,dx<0?-0.67:0.67);
    }
  }

  let elapsed=0,last;
  const player=window.addPlayer(cycle,()=>elapsed,t=>{ elapsed=t; });
  function frame(now) {
    if(last===undefined||now-last>=30) {
      if(last!==undefined&&!player.paused) elapsed+=Math.min(now-last,100)/1000;
      last=now;
      const t=elapsed%cycle;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalCompositeOperation="source-over";
      ctx.globalAlpha=1;
      ctx.drawImage(city,0,0);
      ctx.setTransform(scale,0,0,scale,canvas.width/2,0);
      ctx.globalCompositeOperation="lighter";
      for(const p of stars) spark(p.x,p.y,0,8,6,0.32+0.26*Math.sin(elapsed*tau/6+p.phase));
      reflection(elapsed);
      display(t,elapsed);
    }
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(canvas);
  requestAnimationFrame(frame);
})();
