import * as T from './vendor/three.js';
import {TAU,rand} from './model.js';

// A seamless illustrated panorama on a cylinder. Keeping it around the camera gives
// the moon and distant ridges parallax-free scale as Pipa rounds the castle.
export function makeSky(scene){
  const width=4096,height=1024,canvas=document.createElement('canvas');
  canvas.width=width/2;canvas.height=height/2;
  const ctx=canvas.getContext('2d');ctx.scale(.5,.5);
  const gradient=ctx.createLinearGradient(0,0,0,height);
  for(const [p,c] of [[0,'#272148'],[.13,'#3c3465'],[.30,'#685080'],[.43,'#a77599'],[.52,'#db98a7'],[.585,'#ffcaa9'],[.69,'#ecc0b1'],[1,'#8b8fac']])gradient.addColorStop(p,c);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  function star(x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y-r*1.5);ctx.quadraticCurveTo(x+r*.13,y-r*.2,x+r,y);
    ctx.quadraticCurveTo(x+r*.16,y+r*.1,x,y+r*1.5);ctx.quadraticCurveTo(x-r*.13,y+r*.2,x-r,y);
    ctx.quadraticCurveTo(x-r*.18,y-r*.1,x,y-r*1.5);ctx.fill();
  }
  for(let i=0;i<1350;i++){
    const x=rand(0,width),y=rand(35,550),r=rand(.55,1.7);
    ctx.globalAlpha=rand(.32,.94)*(1-Math.max(0,(y-385)/200));
    if(i%8===0)star(x,y,r*2.5,'#ffe4ac');
    else{ctx.fillStyle=i%3?'#fff2db':'#c8d7f1';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
  }
  ctx.globalAlpha=1;
  const mx=2210,my=359,mr=32,halo=ctx.createRadialGradient(mx,my,16,mx,my,95);
  halo.addColorStop(0,'#ffe2a879');halo.addColorStop(.49,'#ffdc962d');halo.addColorStop(1,'#ffd99900');
  ctx.fillStyle=halo;ctx.fillRect(mx-100,my-100,200,200);
  ctx.fillStyle='#ffebbf';ctx.beginPath();ctx.arc(mx,my,mr,0,TAU);ctx.fill();
  ctx.fillStyle='#f7d6ad';
  for(const [x,y,r] of [[-14,9,6],[9,-15,4],[15,-7,2],[-4,19,3],[18,4,5]]){ctx.beginPath();ctx.ellipse(mx+x,my+y,r,r*.66,-.5,0,TAU);ctx.fill();}
  // Broad banks of clouds have shaded undersides and fine sunset-lit edges.
  function cloud(x,y,s){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s*.69);
    const path=new Path2D();path.moveTo(-75,6);path.bezierCurveTo(-65,4,-65,-2,-47,-4);
    path.bezierCurveTo(-43,-14,-35,-18,-25,-16);path.bezierCurveTo(-19,-34,1,-36,10,-19);
    path.bezierCurveTo(18,-22,28,-18,30,-12);path.bezierCurveTo(47,-17,48,-7,57,-6);
    path.bezierCurveTo(66,-4,64,1,82,3);path.bezierCurveTo(61,9,37,6,20,10);path.bezierCurveTo(-14,15,-57,12,-75,6);path.closePath();
    const g=ctx.createLinearGradient(0,-35,0,15);g.addColorStop(0,'#ffe2c2');g.addColorStop(.35,'#efbfd0');g.addColorStop(.73,'#c69bbd');g.addColorStop(1,'#ac89b2');
    ctx.fillStyle=g;ctx.fill(path);
    ctx.fillStyle='#efbfd2';ctx.beginPath();ctx.ellipse(-4,13,41,1.6,0,0,TAU);ctx.fill();ctx.restore();
  }
  for(let i=0;i<36;i++)cloud(i*120+rand(-20,20),rand(437,542),rand(.38,1.25));
  cloud(1933,394,.67);cloud(2218,386,.53);cloud(2390,424,.79);
  // Paint each mountain face separately so the distant silhouettes keep their facets.
  function ridge(base,amp,step,colors){
    const peaks=[];let j=0;
    for(let x=-step;x<=width+step;x+=step){
      const h=amp*(.4+.6*(.5+.5*Math.sin(j*2.6+1)));
      peaks.push([x,base-h*rand(.77,1.1)]);j++;
    }
    for(let i=0;i<peaks.length-1;i++){
      const [x,y]=peaks[i],[nx,ny]=peaks[i+1],mid=(x+nx)/2,valley=Math.max(y,ny)+rand(8,24);
      ctx.fillStyle=colors[0];ctx.beginPath();ctx.moveTo(x-step*.6,height);ctx.lineTo(x,y);ctx.lineTo(mid,valley);ctx.lineTo(nx,ny);ctx.lineTo(nx+step*.5,height);ctx.fill();
      ctx.fillStyle=colors[1];ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(mid,valley);ctx.lineTo(x+step*.82,base+18);ctx.lineTo(x+step*.15,y+18);ctx.fill();
    }
  }
  ridge(638,86,65,['#b496b4','#bca1bf']);ridge(664,81,53,['#9e91ae','#ab99b6']);
  ridge(688,68,69,['#808ba9','#9292ae']);
  // At altitude the valley no longer masks the bottom of the panorama.
  // Let the ridge feet dissolve into a cloud bank all the way below the camera.
  const mist=ctx.createLinearGradient(0,655,0,height);
  mist.addColorStop(0,'rgba(165,153,181,0)');
  mist.addColorStop(.34,'#af9fbb');mist.addColorStop(1,'#cab3c5');
  ctx.fillStyle=mist;ctx.fillRect(0,655,width,height-655);
  for(let row=0;row<4;row++){
    const count=21-row*3;
    ctx.globalAlpha=.24+row*.04;
    for(let i=0;i<count;i++){
      const x=(i+.45)*width/count,y=728+row*77+16*Math.sin(i*2.7+row);
      const size=.55+row*.36+.16*Math.cos(i);
      cloud(x,y,size);
      if(i===0)cloud(x+width,y,size);
      if(i===count-1)cloud(x-width,y,size);
    }
  }
  ctx.globalAlpha=1;
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=T.RepeatWrapping;
  const pos=[],uv=[],idx=[],steps=128,r=345;
  for(let i=0;i<=steps;i++){
    const u=i/steps,a=(u-.5)*TAU,x=r*Math.sin(a),z=-r*Math.cos(a);
    pos.push(x,-r*2,z,x,-r*.57,z,x,r*.88,z);uv.push(u,0,u,0,u,1);
    if(i<steps){const n=i*3;idx.push(n,n+1,n+3,n+3,n+1,n+4,n+1,n+2,n+4,n+4,n+2,n+5);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const sky=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,fog:false,depthWrite:false}));
  sky.renderOrder=-10;scene.add(sky);return sky;
}
