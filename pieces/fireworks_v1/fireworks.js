(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const city = document.createElement("canvas");
  const sky = city.getContext("2d");
  const tau = Math.PI*2;
  const cycle = 18;
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => clamp(x)**2*(3-2*clamp(x));
  let seed = 2107;
  function random() {
    seed = seed*16807%2147483647;
    return seed/2147483647;
  }

  // Cache small luminous type sprites, including the soft bloom around each glyph.
  const colors = ["#fff9ea","#ffdb99","#cc8045","#ff4a60","#55ffaf","#7adfff","#d797ff","#ff9c39","#96b3dc"];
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

  // A spherical shell projects to a dense rim and a more open centre.
  function rays(n) {
    return Array.from({length:n},(_,i)=>{
      const a=(i+random()*0.65)*tau/n;
      const r=(0.91+random()*0.09)*Math.sqrt(1-(random()*0.96)**2);
      const x=r*Math.cos(a),y=r*Math.sin(a);
      return {x,y,phase:random()*tau,life:random(),line:Math.abs(x)>2*Math.abs(y)?7:
        Math.abs(y)>2*Math.abs(x)?2:x*y>0?9:8};
    });
  }
  const shell=rays(132);
  const bouquets=Array.from({length:44},(_,i)=>{
    const outer=i>=13;
    const a=i*2.39996;
    const r=outer ? 141+random()*67 : 28+random()*80;
    return {x:Math.cos(a)*r,y:Math.sin(a)*r,color:outer?1:3+i%5,
      delay:outer?1.8+random()*2.15:0.48+random()*0.62,
      radius:outer?27+random()*32:19+random()*15,stars:rays(43)};
  });
  const willow=rays(206);
  // Sparks moving toward the viewer fill the interior of the shell.
  const embers=rays(680).map(p=>({...p,depth:Math.sqrt(random())}));
  let width,height,scale,horizon,stars,water;
  function fit() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,3,2304/Math.max(w,h));
    canvas.width=city.width=Math.round(w*ratio);
    canvas.height=city.height=Math.round(h*ratio);
    scale=Math.min(canvas.width/625,canvas.height/684);
    width=canvas.width/scale;
    height=canvas.height/scale;
    horizon=Math.min(height*0.81,height/2+319);
    const base=horizon-12;
    const half=width/2;
    seed=9102;
    sky.setTransform(scale,0,0,scale,canvas.width/2,0);
    const night=sky.createLinearGradient(0,horizon-230,0,horizon);
    night.addColorStop(0,"#03040b");
    night.addColorStop(0.8,"#080c16");
    night.addColorStop(1,"#1c2130");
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
    // Cable-stayed bridges built from short strokes of type.
    for(const sign of [-1,1]) {
      const x=sign*Math.min(half*0.73,340);
      const peak=base-70;
      sky.font='8px monospace';
      for(let y=peak;y<base;y+=7) {
        sky.fillStyle="#aebacf";
        sky.fillText("||",x-5,y);
      }
      for(let k=-6;k<=6;k++) {
        if(!k) continue;
        sky.fillStyle="#778ca480";
        for(let j=1;j<20;j++) {
          sky.fillText(k<0?"/":"\\",x-2+k*15*j/20,peak+j*3.6);
        }
      }
      sky.fillStyle="#ff8256";
      sky.fillText("*",x-2,peak-5);
    }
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
      const reflected=light*Math.exp(-p.x*p.x/36000);
      const alpha=fade*(0.14+p.shine*0.61+reflected*1.8)*wave;
      spark(p.x+wave*3,horizon+p.y,p.shine>0.87?10:7,
        reflected>0.3?0:p.gold?1:8,5+p.shine*3,alpha);
    }
  }

  function rocket(t) {
    for(let i=25;i>=0;i--) {
      const u=(t-i*0.022)/3.5;
      if(u<0) continue;
      const x=-8*(1-u)+Math.sin(u*6)*2+Math.sin(i*47+t*9)*i*0.12;
      const y=(horizon-origin())*(1-u)*(1-0.29*u);
      spark(x,y,i<6?2:i%4?0:1,i<5?0:1,10-i*0.17,(1-i/26)**2);
    }
    spark(-8*(1-t/3.5)+Math.sin(t*6/3.5)*2,(horizon-origin())*(1-t/3.5)*(1-0.29*t/3.5),4,0,15,1);
  }

  function burst(age) {
    spark(0,0,4,0,75,Math.exp(-age*7));
    if(age<6) for(const p of shell) {
      const dist=259*(1-Math.exp(-age*0.88));
      const fade=smooth((4.3+1.65*p.life-age)/2);
      const tail=1.08*Math.exp(-0.36*age);
      for(let j=0;j<21;j++) {
        const u=1-tail*j/21;
        spark(p.x*dist*u,p.y*dist*u+age*age*1.25*u,
          j===0?4:p.line,j<3?0:j<10?1:2,j===0?10:6,fade*(1-j/23)*(j===0?1:0.65));
      }
    }
    if(age>1.35 && age<8) {
      for(const p of embers) {
        const r=207*p.depth*(1-Math.exp(-age*0.73));
        const y=p.y*r+age*age*2.35;
        const power=smooth((age-1.35)/2)*smooth((4.5+3.5*p.life-age)/2);
        const flicker=0.5+0.5*Math.cos(p.phase+age*5);
        spark(p.x*r,y,flicker>0.95?4:1,flicker>0.95?0:1,7,
          power*flicker*smooth((horizon-origin()-y)/38));
      }
    }
    for(const b of bouquets) {
      const a=age-b.delay;
      if(a<0||a>5) continue;
      const gold=b.color===1;
      const spread=b.radius*(1-Math.exp(-a*2.2));
      const x=b.x*(0.8+0.2*smooth(a)),y=b.y+4*a*a;
      spark(x,y,4,0,24,Math.exp(-a*8));
      for(const p of b.stars) {
        const fade=smooth(((gold?3.3:1.25)+p.life*1.25-a)/1.4);
        const px=x+p.x*spread,py=y+p.y*spread;
        spark(px,py,gold?p.line:p.life>0.7?6:5,b.color,gold?5:7,fade*(gold?0.62:0.79));
        if(gold) spark(px,py,4,0,10,fade*Math.max(0,Math.sin(a*8+p.phase))**8);
      }
    }
  }

  function cascade(age) {
    if(age<2.4) return;
    for(const p of willow) {
      const life=8.4+p.life*5.6;
      const fade=smooth((age-2.4)/1.8)*smooth((life-age)/1.65);
      if(!fade) continue;
      for(let j=0;j<23;j++) {
        const a=age-j*0.093;
        if(a<1.4) break;
        const x=267*p.x*(1-Math.exp(-a*0.66))+0.6*a*Math.sin(p.phase);
        const y=246*p.y*(1-Math.exp(-a*0.65))+a*a*2.54;
        const heat=fade*(1-j/24)*smooth((horizon-origin()-y-9)/48);
        const twinkle=0.62+0.38*Math.cos(p.phase+age*7+j*2);
        spark(x,y,j===0?4:j%3===0?2:1,j<3?0:j<12?1:2,j===0?9:7,heat*twinkle);
        if(!j) spark(x,y,4,0,16,heat*twinkle**5);
      }
    }
  }

  function origin() { return horizon-Math.min(335,height*0.431); }
  let elapsed=0,last;
  const player=window.addPlayer(cycle,()=>elapsed,t=>{ elapsed=t; });
  function frame(now) {
    if(last===undefined||now-last>=30) {
      if(last!==undefined&&!player.paused) elapsed+=Math.min(now-last,100)/1000;
      last=now;
      const t=elapsed%cycle,age=t-3.5;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalCompositeOperation="source-over";
      ctx.globalAlpha=1;
      ctx.drawImage(city,0,0);
      ctx.setTransform(scale,0,0,scale,canvas.width/2,0);
      ctx.globalCompositeOperation="lighter";
      for(const p of stars) spark(p.x,p.y,0,8,6,0.32+0.26*Math.sin(t*tau/6+p.phase));
      river(elapsed,age<0?0:Math.exp(-age*0.24)*smooth((14-age)/3)*(0.8+0.2*Math.cos(age*3)));
      ctx.translate(0,origin());
      if(age<0) rocket(t);
      else { burst(age); cascade(age); }
    }
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(canvas);
  requestAnimationFrame(frame);
})();
