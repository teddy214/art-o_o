(function () {
  "use strict";
  const canvas=document.querySelector("canvas");
  const ctx=canvas.getContext("2d");
  const bloom=document.createElement("canvas");
  const soft=bloom.getContext("2d");
  bloom.width=108;
  bloom.height=133;
  const tau=2*Math.PI;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  let seed=944;
  function rand() {
    seed=seed*16807%2147483647;
    return seed/2147483647;
  }

  // The entire scene is typeset on one fixed grid. Depth selects the
  // nearest visible character when several surfaces occupy the same cell.
  const cols=120, rows=103, dx=1.86, dy=2.82;
  const glyphs=".:=-+*x%#@oO";
  const palettes=[
    ["#26304b","#475372","#788aac","#a7b9d4","#d4e3f5","#f6fbff"],
    ["#081127","#10204a","#1c3785","#2f55b8","#4775df","#8fb8ff"],
    ["#392714","#805225","#bb803b","#e6b959","#ffe08b","#fff4c8"],
    ["#421225","#792437","#b22d44","#e4424a","#ff6960","#ffc8a1"],
    ["#0a1920","#0e3234","#135148","#1e7960","#44bb85","#a3e3bc"],
    ["#110f17","#211d2c","#2d273a","#473b44","#664b3d","#936245"],
    ["#211719","#473022","#795032","#ac703c","#e7974a","#ffbf61"]
  ];
  const atlas=document.createElement("canvas");
  const ink=atlas.getContext("2d");
  atlas.width=20*glyphs.length;
  atlas.height=30*palettes.length*6;
  ink.font='bold 30px Menlo, "Courier New", monospace';
  ink.textAlign="center";
  ink.textBaseline="middle";
  palettes.flat().forEach((color,row)=>{
    ink.fillStyle=color;
    for(let i=0;i<glyphs.length;i++) ink.fillText(glyphs[i],10+20*i,16+30*row);
  });
  const depth=new Float32Array(cols*rows);
  const pixels=new Uint16Array(depth.length);
  function put(x,y,z,shade,glyph) {
    const col=Math.round(x/dx+cols/2), row=Math.round(y/dy+39);
    if(col<0||row<0||col>=cols||row>=rows) return;
    const i=row*cols+col;
    if(z<depth[i]) return;
    depth[i]=z;
    pixels[i]=shade*16+glyph;
  }

  const model=[],ghost=[];
  function point(x,y,z,color,light,start,part=0) {
    model.push({x,y,z,color,light,start,part});
  }
  function sphere(x,y,z,r,color,start,spirit=false) {
    const count=Math.floor(r*r*6);
    for(let i=0;i<count;i++) {
      const u=1-2*i/count, a=i*2.39996;
      const v=Math.sqrt(1-u*u), nx=v*Math.cos(a),nz=v*Math.sin(a);
      const px=x+r*nx,py=y+r*u,pz=z+r*nz;
      if(spirit) {
        if(rand()<0.155) ghost.push({x:px,y:py,z:pz,f:rand(),a:rand()*tau});
      } else {
        point(px,py,pz,color,0.48+0.28*nz-0.32*nx-0.29*u,
          start+0.52*(1-u)/2+rand()*0.16,1);
      }
    }
  }
  function cylinder(y,top,bottom,height,color,start) {
    for(let j=0;j<=height;j++) {
      const r=bottom+(top-bottom)*j/height;
      for(let k=0;k<100;k++) {
        const a=tau*k/100;
        point(-21+r*Math.cos(a),y-j,14+r*Math.sin(a),color,
          0.52+0.27*(Math.sin(a)-Math.cos(a)),start+j*0.035,1);
      }
    }
  }
  for (const [y,r,start] of [[31,26,0.75],[-1,20,1.34],[-27,14,1.93]]) {
    sphere(-21,y,14,r,0,start);
    sphere(35,y,-5,r*0.93,0,0,true);
  }
  for(let i=0;i<3;i++) sphere(-21,-7+i*7,34,2.25,5,2.1);
  for(const side of [-1,1]) {
    sphere(-21+side*5,-30,27,2.2,5,2.35);
    for(let j=0;j<27;j++) {
      const x=-21+side*(16+j), y=-2-j*0.28;
      point(x,y,15,6,0.52,2.2+j/35,1);
      if(j>17) point(x,y-(j-17)*0.65,15,6,0.61,2.2+j/35,1);
    }
  }
  for(let j=0;j<13;j++) sphere(-21+j*0.38,-25+j*0.16,27+j,3.8-j*0.24,6,2.45);
  cylinder(-36,17,17,3,1,2.7);
  cylinder(-39,11,12,17,1,2.88);
  cylinder(-40,12.6,12.6,3,3,3.1);
  cylinder(-13,18,18,6,3,2.65);
  for(let i=0;i<30;i++) for(let j=0;j<6;j++) {
    point(-12+i*0.74,-15+j+i*0.42,30,3,0.81,2.9+i*0.024,2);
  }

  // Snow-covered boughs, behind the figure.
  for(const [x,z,h] of [[-51,-23,39],[11,-41,56],[59,-18,37]]) {
    for(let tier=0;tier<4;tier++) {
      const y=51-tier*h*0.19, r=h*(0.34-0.045*tier);
      for(let j=0;j<620;j++) {
        const v=Math.sqrt(rand()), a=rand()*tau;
        point(x+v*r*Math.cos(a),y-(1-v)*h*0.41,z+v*r*Math.sin(a),
          v<0.82+0.06*Math.sin(5*a)?0:4,0.82-0.14*Math.cos(a),
          9.3+0.7*tier+(1-v)+rand()*0.4);
      }
    }
  }
  const snow=Array.from({length:950},()=>({
    y:rand(),a:rand()*tau,r:Math.sqrt(rand()),v:0.065+rand()*0.14,f:rand()
  }));
  const stars=Array.from({length:520},()=>[rand(),rand(),rand()*tau]);
  const glass=[];
  for(let i=0;i<3700;i++) {
    const a=rand()*tau, r=100-rand()**3*6;
    const glint=Math.max(0,Math.cos(a+2.27))**64+Math.max(0,Math.cos(a-1.02))**90;
    glass.push([r*Math.cos(a),r*Math.sin(a),glint,rand()]);
  }

  function pedestal() {
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const x=(i-cols/2)*dx, y=(j-39)*dy;
      const u=y-94-19*Math.sqrt(Math.max(0,1-(x/90)**2));
      const w=78+0.32*u;
      if(u< -12 || u>37 || Math.abs(x)>w || (x*x+y*y<9700 && y<95)) continue;
      const gold=Math.abs(u-10)<1.8 || Math.abs(u-13)<0.8;
      let light=0.28+0.72*Math.exp(-(((x+44)/61)**2));
      if(u<0||u>33) light*=0.72;
      const shade=Math.min(gold?5:4,Math.round(light*5));
      put(x,y,-100,(gold?12:6)+shade,shade+3);
    }
    for(let x=-79;x<=79;x+=1.4) {
      const v=Math.sqrt(1-(x/79)**2);
      for(let y=-9*v;y<9*v;y+=1.5) put(x,94+y,-90,6+(y>5?1:0),1);
    }
  }

  function render(t) {
    depth.fill(-200);
    pedestal();
    const time=t%22;
    const turn=0.48*Math.sin(t*tau/11-0.92);
    const c=Math.cos(turn),s=Math.sin(turn);
    const fade=smooth((22-time)/1.7);
    const companion=smooth((time-4)/1.7)*(1-smooth((time-7.9)/1.8))
      +smooth((time-12)/1.8)*(1-smooth((time-16)/2.2));
    for(let i=-45;i<=45;i++) for(let j=-24;j<=24;j++) {
      const x=i*dx,z=j*3.5;
      if(x*x+z*z>6900) continue;
      const y=55+z*0.14+1.2*Math.sin(x/15+turn*2+z/28);
      const shade=Math.round(2+Math.cos(z*0.6+x/19)-x/85);
      put(x,y,z,shade,shade===3?3:1);
    }
    for(const p of model) {
      if(time<p.start||fade===0) continue;
      const x=p.x*c+p.z*s,z=p.z*c-p.x*s;
      const size=smooth((time-p.start)/0.42);
      const wave=p.part===2?Math.sin(4*t+p.x*0.3)*2:0;
      const y=p.y+z*0.124+wave+(1-size)*5;
      const value=clamp(p.light+0.12-0.08*s)*size*fade;
      if(p.color===5) { put(x,y,z,30,9); continue; }
      if(value<0.05) continue;
      const shade=Math.round(5*value);
      put(x,y,z,p.color*6+shade,3+Math.floor(value*6));
    }
    for(const p of ghost) {
      const fly=1-smooth((companion-p.f*0.6)/0.4);
      if(fly===1) continue;
      const x=p.x*c+p.z*s+fly*32*Math.cos(p.a+t);
      const z=p.z*c-p.x*s;
      const y=p.y+z*0.12-fly*46;
      if(x*x+y*y<9400) put(x,y,z,3+Math.floor(p.f*3),p.f<0.5?5:9);
    }
    for(const p of snow) {
      const y=((p.y+t*p.v)%1)*151-97;
      const a=p.a+0.31*t+0.5*Math.sin(t+p.a);
      const r=Math.sqrt(9801-y*y)*p.r;
      put(r*Math.cos(a),y,r*Math.sin(a),p.f<0.73?2:5,p.f<0.73?0:5);
    }
    for(const [x,y,g,f] of glass) {
      const power=g*(0.7+0.25*Math.sin(t*1.8+f*6))+f*0.36;
      put(x,y,110,Math.min(5,Math.floor(power*5)),power>0.62?9:power>0.19?4:0);
    }
    paint(t);
  }

  let unit,ox,oy;
  function fit() {
    const dpr=Math.min(devicePixelRatio,3,2000/Math.max(canvas.clientWidth,canvas.clientHeight));
    canvas.width=Math.round(canvas.clientWidth*dpr);
    canvas.height=Math.round(canvas.clientHeight*dpr);
    unit=Math.min(canvas.width/225,canvas.height/281);
    ox=canvas.width/2;
    oy=canvas.height/2-26*unit;
  }

  function paint(t) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for(const [x,y,a] of stars) {
      ctx.globalAlpha=0.16+0.12*Math.sin(a+2*t);
      ctx.fillStyle="#96bcfd";
      ctx.fillRect(x*canvas.width,y*canvas.height,unit*0.55,unit*0.4);
    }
    ctx.globalAlpha=1;
    ctx.setTransform(unit,0,0,unit,ox,oy);
    for(let i=0;i<depth.length;i++) {
      if(depth[i]===-200) continue;
      const glyph=pixels[i]%16,shade=pixels[i]>>4;
      ctx.drawImage(atlas,glyph*20,shade*30,20,30,
        (i%cols-cols/2)*dx-dx/2,(Math.floor(i/cols)-39)*dy-dy/2,dx,dy);
    }
    // A reduced copy adds a soft bloom without blurring the glyph edges.
    ctx.resetTransform();
    const x=ox-112*unit,y=oy-110*unit,w=224*unit,h=270*unit;
    soft.clearRect(0,0,bloom.width,bloom.height);
    soft.drawImage(canvas,x,y,w,h,0,0,bloom.width,bloom.height);
    ctx.globalCompositeOperation="lighter";
    ctx.globalAlpha=0.62;
    ctx.drawImage(bloom,x,y,w,h);
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=1;
  }

  let last,elapsed=0;
  const player=window.addPlayer(22,()=>elapsed,t=>{ elapsed=t; });
  function frame(now) {
    if(last===undefined||now-last>=31) {
      if(last!==undefined&&!player.paused) elapsed+=Math.min(100,now-last)/1000;
      last=now;
      render(elapsed);
    }
    requestAnimationFrame(frame);
  }
  fit();
  new ResizeObserver(fit).observe(canvas);
  requestAnimationFrame(frame);
})();
