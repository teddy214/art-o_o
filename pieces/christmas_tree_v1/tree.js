(function () {
  "use strict";

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const tau = Math.PI*2;
  const message = "MERRY CHRISTMAS 2026";
  const palette = [
    "#173c32","#226142","#36875a","#53b575","#83da8e",
    "#ac7945","#e8ad52","#ffda77","#fff3ab","#fffde7",
    "#7d2532","#dc353a","#ff6351","#ffb18b",
    "#293e97","#597bff","#9abaff","#7d553c",
    "#242f42","#465368","#77869a","#b7c9dc","#f3f8ff"
  ];
  const glyphs = ".-+*#@%&xXv^WoO0~=:" + message;
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  const cw=20, ch=30;
  atlas.width = cw*glyphs.length;
  atlas.height = ch*palette.length;
  ink.font = 'bold 28px Menlo, "Courier New", monospace';
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  palette.forEach((color,row)=>{
    ink.fillStyle = color;
    for (let i=0;i<glyphs.length;i++) ink.fillText(glyphs[i],(i+0.5)*cw,(row+0.52)*ch);
  });

  const halo = document.createElement("canvas");
  halo.width=halo.height=64;
  const glowCtx=halo.getContext("2d");
  const gradient=glowCtx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,"#ffbf52a0");
  gradient.addColorStop(0.4,"#ffb73b44");
  gradient.addColorStop(1,"#ff972500");
  glowCtx.fillStyle=gradient;
  glowCtx.fillRect(0,0,64,64);

  let seed=247;
  function rand() {
    seed = seed*16807%2147483647;
    return seed/2147483647;
  }
  function pick(chars) {
    return glyphs.indexOf(chars[Math.floor(rand()*chars.length)]);
  }
  function clamp(n) { return Math.max(0,Math.min(1,n)); }
  function smooth(n) { n=clamp(n); return n*n*(3-2*n); }
  function radius(y) { return 2.2+28*Math.pow(1-y/44,1.12); }

  // Coordinates are measured in character cells. Keep the branches, lights
  // and boxes in one rotating space so they pass in front of one another.
  const dots=[];
  function point(x,y,z,kind,color,chars,birth) {
    dots.push({x,y,z,kind,color,glyph:pick(chars),birth,phase:rand()*tau});
  }
  for (let i=0;i<600;i++) {
    const a=rand()*tau;
    point(2*Math.cos(a),rand()*8-4,2*Math.sin(a),"wood",17,"#@%",0.2);
  }
  for (let tier=0;tier<14;tier++) {
    const count=37-tier*2;
    for(let branch=0;branch<count;branch++) {
      const a=(branch+rand()*0.45)*tau/count+tier*2.4;
      const base=tier*3.12+rand()*1.35;
      const r=radius(base)*(0.87+rand()*0.15);
      for(let j=0;j<42;j++) {
        const u=rand(), angle=a+(rand()-0.5)*tau/count*1.6;
        const dist=r*(0.55+0.45*u);
        const y=Math.min(44,base+4.3*(1-u)-u*u+rand()*1.55);
        point(dist*Math.cos(angle),y,dist*Math.sin(angle),"pine",rand(),"xvXW&%#^*o",0.45+y*0.117+rand()*0.45);
      }
    }
  }
  // A narrow spiral of gold thread, followed by glass ornaments and lamps.
  for(let i=0;i<1800;i++) {
    const u=i/1800, a=u*tau*3.55, y=1+40*u+0.68*Math.sin(a*3);
    const r=radius(y)+0.75;
    point(r*Math.cos(a),y+rand()*0.65,r*Math.sin(a),"gold",6+Math.floor(rand()*3),"#@~-*=",5.6+u*2.7);
  }
  for(let i=0;i<45;i++) {
    const a=i*2.39996,y=2+rand()*37,r=radius(y)+0.55;
    const color=i%3 ? 10 : 5;
    for(let j=0;j<44;j++) {
      const b=rand()*tau,v=rand()*2-1, s=1.65*Math.sqrt(1-v*v);
      point(r*Math.cos(a)+s*Math.cos(b),y+v*1.18,r*Math.sin(a)+s*Math.sin(b),
        "ball",color,"0@%o",6.6+i*0.06);
    }
  }
  for(let i=0;i<170;i++) {
    const a=rand()*tau, y=1+rand()*41, r=radius(y)+1.1;
    point(r*Math.cos(a),y,r*Math.sin(a),"lamp",i%5 ? 8 : 22,"*+#@",7+rand()*2.5);
  }

  // Sample the four sides and lid of each ribbon-wrapped gift.
  [10,14,10,1,10,14].forEach((base,i)=>{
    const angle=i*tau/6+0.31, c=Math.cos(angle), s=Math.sin(angle);
    const half=3.3+rand()*1.35, height=5+rand()*3;
    for(let face=0;face<5;face++) {
      for(let j=0;j<350;j++) {
        const u=rand()*2-1,v=rand()*2-1;
        const x=half*(face<2 ? (face ? 1 : -1) : u);
        const z=half*(face===4 ? v : face<2 ? u : face===2 ? 1 : -1);
        const y=face===4 ? height : height*(1+v)/2;
        const band=Math.abs(u)<0.16 || Math.abs(v)<0.12;
        point((32+z)*c-x*s,y-4,(32+z)*s+x*c,"gift",
          band ? 7 : base+(face===4 || face===3 || face===1 ? 1 : 0),
          band ? "X#@" : "%#@x",9.4+i*0.43);
      }
    }
  });

  let fontSize,spacing;
  let cols,rows,unit,left,top,depth,letters,colors,glows,flakes,ground;
  function fit() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio,3,2304/Math.max(w,h));
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    unit=Math.min(canvas.width/87,canvas.height/105);
    fontSize=Math.min(canvas.width/18,Math.max(15*dpr,4.5*unit));
    spacing=fontSize*0.78;
    cols=Math.ceil(canvas.width/unit);
    rows=Math.ceil(canvas.height/(1.5*unit));
    left=cols>>1;
    top=(rows-70)/2;
    depth=new Float32Array(cols*rows);
    letters=new Uint8Array(depth.length);
    colors=new Uint8Array(depth.length);
    glows=new Uint8Array(depth.length);
    flakes=Array.from({length:Math.floor(depth.length/13)},()=>({
      x:rand()*cols,y:rand()*rows,speed:2+rand()*4,phase:rand()*tau,glyph:pick("..+**")
    }));
    ground=[];
    for(let y=Math.floor(top+42);y<rows;y++) {
      for(let x=0;x<cols;x++) {
        if(rand()<0.68) ground.push([x,y,pick("..-"),rand()<0.8 ? 18 : 19]);
      }
    }
  }

  function put(x,y,z,glyph,color,glow=0) {
    x=Math.round(x); y=Math.round(y);
    if(x<0||x>=cols||y<0||y>=rows) return;
    const i=y*cols+x;
    if(z<depth[i]) return;
    depth[i]=z;
    letters[i]=glyph;
    colors[i]=color;
    glows[i]=glow;
  }

  function scene(t) {
    depth.fill(-100);
    for(const [x,y,g,c] of ground) put(x,y,-90,g,c);
    for(const f of flakes) {
      const x=f.x+1.4*Math.sin(f.phase+t*0.76);
      const y=(f.y+t*f.speed)%rows;
      put(x,y,-70,f.glyph,19+Math.round(1.5+1.5*Math.sin(t*1.7+f.phase)));
    }
    const c=Math.cos(t*0.31),s=-Math.sin(t*0.31);
    for(const p of dots) {
      const age=t-p.birth;
      if(age<0) continue;
      const x=c*p.x-s*p.z,z=s*p.x+c*p.z;
      let y=p.y,color=p.color,glow=0;
      const light=clamp(0.48+0.42*z/(radius(Math.max(0,p.y))+1)-0.017*x);
      if(p.kind==="pine") {
        color=Math.floor(clamp(light*0.73+p.color*0.46-0.17)*4);
        if(age<0.19) { color=21; glow=1; }
      } else if(p.kind==="gift") {
        y+=5*(1-smooth(age/0.52));
      } else if(p.kind==="lamp") {
        const pulse=0.5+0.5*Math.sin(t*(2.7+0.14*p.phase)+p.phase);
        glow=4+Math.round(12*pulse*pulse);
        if(pulse>0.62) color=9;
        else if(pulse<0.24) color=7;
      } else if(p.kind==="ball") {
        color+=Math.round(2*light);
        if(Math.sin(p.phase+t)>0.95) color++;
      } else if(p.kind==="gold") glow=1;
      put(left+x,top+53-y+z*0.139,z,p.glyph,color,glow);
    }
    if(t>11.2) {
      const size=smooth((t-11.2)/0.8);
      for(let x=-5;x<=5;x++) for(let y=-4;y<=4;y++) {
        const angle=Math.atan2(x,-y*1.5);
        const d=Math.hypot(x,y*1.5);
        if(d<size*(4.1+1.55*Math.cos(angle*5))) {
          put(left+x,top+6+y,50,glyphs.indexOf(d<2 ? "@" : d<3.3 ? "#" : "*"),8,3);
        }
      }
    }
  }

  function greeting(t) {
    if(t<=13) return;
    const x=canvas.width/2, y=(top+66)*unit*1.5;
    const width=spacing*(message.length+1);
    ctx.save();
    ctx.fillStyle="#060910ed";
    ctx.fillRect(x-width/2,y-fontSize*0.72,width,fontSize*1.44);
    ctx.font='bold '+fontSize+'px Menlo, "Courier New", monospace';
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.shadowBlur=fontSize*0.4;
    for(let i=0;i<message.length && i<(t-13)*6;i++) {
      ctx.shadowColor=ctx.fillStyle=["#ffe18c","#7befae","#ff7970"][i%3];
      ctx.fillText(message[i],x+(i-(message.length-1)/2)*spacing,y);
    }
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle="#060910";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    for(let i=0;i<depth.length;i++) {
      if(depth[i]===-100) continue;
      const x=(i%cols)*unit,y=Math.floor(i/cols)*unit*1.5;
      const g=letters[i],color=colors[i];
      if(glows[i]) {
        const bulb=glows[i]>=4;
        const radius=unit*(bulb ? 1.8+0.17*glows[i] : 1.3+0.72*glows[i]);
        ctx.globalAlpha=bulb ? glows[i]/16 : 0.115*glows[i];
        ctx.drawImage(halo,x+unit/2-radius,y+unit*0.75-radius,radius*2,radius*2);
        ctx.globalAlpha=1;
      }
      const extra=glows[i]>=4 ? (glows[i]-4)*unit/40 : 0;
      ctx.drawImage(atlas,g*cw,color*ch,cw,ch,x-extra/2,y-extra*0.75,unit+extra,(unit+extra)*1.5);
    }
  }

  // The tree grows only once, so jumping always goes back to the first minute.
  let elapsed=0,previous;
  const player=window.addPlayer(60,()=>elapsed,t=>{ elapsed=t%60; });
  function frame(now) {
    if(previous===undefined || now-previous>=32) {
      if(previous!==undefined&&!player.paused) elapsed+=Math.min(now-previous,100)/1000;
      previous=now;
      scene(elapsed);
      draw();
      greeting(elapsed);
    }
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(canvas);
  requestAnimationFrame(frame);
})();
