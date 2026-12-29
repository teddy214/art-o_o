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
    night.addColorStop(1,"#392035");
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
        reflected>0.24?(p.gold?1:3):p.gold?1:8,5+p.shine*3,alpha);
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

  const focus=()=>-Math.min(width*0.16,195);

  function landmark() {
    sky.save();
    // Scale from the waterfront so the tower and palace stay connected.
    const zoom=Math.min(2.1,(horizon-90)/292);
    sky.translate(Math.min(width*0.305,315),horizon-6);
    sky.scale(zoom,zoom);
    const amber="#e19045", gold="#ffe09a", shade="#482e2b";
    function rect(x,y,w,h,color) {
      sky.fillStyle=color;
      sky.fillRect(x,y,w,h);
    }
    function roof(x,y,w,h,color) {
      sky.beginPath();
      sky.moveTo(x-w,y);
      sky.lineTo(x,y-h);
      sky.lineTo(x+w,y);
      sky.fillStyle=color;
      sky.fill();
      sky.strokeStyle=amber;
      sky.lineWidth=1;
      sky.stroke();
    }
    // The long window bays and pinnacles of the Palace of Westminster.
    for(let x=-396;x<width/2;x+=36) {
      const tower=x%108===0;
      const h=tower?74:48;
      rect(x,-h,36,h,shade);
      roof(x+18,-h,18,tower?25:9,"#1d2027");
      for(let k=0;k<5;k++) {
        const px=x+k*7;
        line(px,0,px,-h-7,amber,1.5);
        for(let j=0;j<3;j++) {
          rect(px+2,-h+6+j*14,3,10,random()<0.5?"#ffca67":"#92552b");
        }
      }
      for(const u of [0,34]) {
        rect(x+u,-h-11,2,h+11,"#d6974a");
        roof(x+u+1,-h-11,2,tower?19:8,amber);
      }
    }
    // Clock tower with a tapered slate spire and illuminated dial.
    rect(-30,-193,61,193,shade);
    for(let i=-28;i<=28;i+=7) {
      rect(i,-135,3,132,amber);
      rect(i,-133,1,131,gold);
      for(let j=-126;j<-4;j+=17) rect(i+4,j,2,10,"#956139");
    }
    for(const y of [-10,-63,-111,-135,-141,-190,-194]) {
      rect(-33,y,67,4,amber);
      rect(-33,y,67,1,gold);
    }
    for(const x of [-29,29]) {
      rect(x-2,-203,4,203,amber);
      rect(x-1,-203,1,203,gold);
      roof(x,-203,4,19,shade);
    }
    roof(0,-195,29,53,"#213239");
    for(let i=-2;i<=2;i++) line(i*11,-196,i*4,-226,amber);
    rect(-14,-243,28,20,shade);
    for(let i=-12;i<=12;i+=4) rect(i,-241,2,16,"#ffc05b");
    roof(0,-243,15,37,"#273236");
    line(0,-275,0,-292,gold,1.4);
    line(-4,-284,4,-284,gold);
    sky.translate(0,-165);
    sky.shadowColor="#ffba56";
    sky.shadowBlur=10*scale;
    sky.beginPath();
    sky.arc(0,0,23,0,tau);
    sky.fillStyle="#fff4c2";
    sky.fill();
    sky.strokeStyle=gold;
    sky.lineWidth=2;
    sky.stroke();
    sky.shadowBlur=0;
    for(let i=0;i<60;i++) {
      sky.rotate(tau/60);
      line(0,-22,0,i%5===0?-16:-20,"#422b22",i%5===0?2:0.6);
    }
    line(0,0,-12,-7,"#18212c",3);
    line(0,0,14,-10,"#18212c",2);
    sky.restore();
  }

  const branches=Array.from({length:95},(_,i)=>{
    const theta=i*tau/95;
    return {x:Math.cos(theta),y:Math.sin(theta),r:0.26+random()*0.74,phase:random()*tau};
  });

  const dust=Array.from({length:410},()=> {
    const angle=tau*random(),r=Math.sqrt(random());
    return {x:r*Math.cos(angle),y:r*Math.sin(angle),phase:random()*tau};
  });

  function peony(age,x,y,r,color) {
    if(age<0||age>5.7) return;
    spark(x,y,4,0,65,Math.exp(-age*8));
    const spread=r*(1-Math.exp(-age*1.24));
    for(const p of dust) {
      const alpha=smooth(age/1.1)*smooth((5.5-age)/2.5);
      const flash=Math.max(0,Math.cos(age*6+p.phase));
      const py=y+p.y*spread+age*age*5;
      spark(x+p.x*spread,py,flash>0.91?4:1,flash>0.91?1:color,8,
        alpha*(0.25+0.75*flash)*smooth((horizon-py-64)/50));
    }
    for(const p of branches) {
      const pulse=0.67+0.33*Math.sin(age*7+p.phase);
      for(let j=0;j<16;j++) {
        const a=age-j*0.059;
        if(a<0) break;
        const radius=r*p.r*(1-Math.exp(-a*1.5));
        const px=x+p.x*radius,py=y+p.y*radius+6.5*a*a;
        const power=smooth((5.7-age)/2.4)*(1-j/16)*smooth((horizon-py-73)/40);
        spark(px,py,j===0?4:j%2?1:0,j===0?0:color,j===0?10:7,power*pulse);
      }
    }
  }

  function fan(t,x,y) {
    for(let i=-4;i<=4;i++) {
      const age=t-0.12*Math.abs(i);
      if(age<0||age>4.6) continue;
      for(let j=0;j<48;j++) {
        const a=age-j*0.032;
        if(a<0) break;
        const px=x+i*51*(1-Math.exp(-a)) + Math.sin(37*j+i)*0.13*j;
        const py=horizon-21-(horizon-y-21-9*Math.abs(i))*(1-Math.exp(-1.4*a))+7*a*a;
        const power=(1-j/48)*smooth((4.6-age)/2.3);
        spark(px,py,j===0?4:j%3?2:5,j<3?0:i%2?3:1,j===0?17:8,power);
      }
    }
  }

  function display(t,clock) {
    const x=focus(),y=height*0.345;
    let light=0;
    for(const [start,dx,dy,r,color] of [[2.4,0,0,190,3],[3.1,-96,39,102,1],
      [3.65,100,12,118,7],[8.8,-85,-25,115,3],[9.35,90,-24,130,3],[10.2,0,-22,203,1]]) {
      launch(t-start+2.1,2.1,x*0.4,x+dx,y+dy,color);
      peony(t-start,x+dx,y+dy,r,color);
      if(t>=start) light+=Math.exp(-(t-start)*0.85);
    }
    fan(t-0.15,x,y+63);
    fan(t-6.35,x,y+40);
    river(clock,light);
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
