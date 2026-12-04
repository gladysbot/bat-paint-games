import * as T from './vendor/three.js';
import { TAU,V,rand,pick,group,bake,box,ball,cyl,rod,poly,mesh } from './model.js';

import {makeLandmark} from './landmarks.js';
import {gate,mirror,reachLength,paletteColors} from './flight.js';
export const colors=paletteColors;
const stone='#d4b1ac',lightStone='#edd1b5',stoneShade='#b297ab',stoneDark='#837993';
const roofSets=[
  ['#ad586d','#de7781','#ee9a93','#9b526b'],
  ['#4a808c','#73b2ae','#9dd1bc','#3e7083'],
  ['#79659e','#a282b9','#c49cc7','#635985']
];
const leafColors=[['#235e65','#317e77','#46988a'],['#365c76','#497d88','#65a298'],['#3c7070','#519583','#70ad92']];
const riverX=z=>-3.1*(1+Math.cos(z*TAU/reachLength));
function land(x,z){
  const river=Math.abs(x-riverX(z));
  const bank=T.MathUtils.smoothstep(river,4,17);
  return -5.1+bank*(5.1+1.25*Math.sin(Math.abs(x)*.1)+1.7*Math.cos(z*TAU/reachLength))+
    Math.max(0,Math.abs(x)-46)*.12;
}
function terrain(parent) {
  const nx=56,nz=28,verts=[],idx=[],pos=[],col=[];
  const wet=new T.Color('#468f90'),grass=new T.Color('#69b795'),cliff=new T.Color('#708b95'),tempc=new T.Color();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const edge=j===0||j===nz;
    const x=(i-nx/2)*4+(edge?0:rand(-.65,.65)),z=(j/nz-.5)*reachLength+(edge?0:rand(-.6,.6));
    verts.push([x,land(x,z)+(edge?0:rand(-.26,.26)),z]);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
    if((i+j)%2)idx.push(a,c,b,b,c,d);else idx.push(a,d,b,a,c,d);
  }
  for(let i=0;i<idx.length;i+=3){
    const tri=idx.slice(i,i+3).map(k=>verts[k]);
    const y=(tri[0][1]+tri[1][1]+tri[2][1])/3;
    tempc.copy(wet).lerp(grass,T.MathUtils.clamp((y+4)/6,0,1));
    if(Math.max(...tri.map(v=>v[1]))-Math.min(...tri.map(v=>v[1]))>1.6)tempc.lerp(cliff,.55);
    tempc.multiplyScalar(rand(.91,1.07));
    for(const v of tri){pos.push(...v);col.push(tempc.r,tempc.g,tempc.b);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
  parent.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})));
  const water=mesh(parent,new T.PlaneGeometry(224,reachLength),'#74afcd',0,-3.32,0);water.rotation.x=-Math.PI/2;
  for(let i=0;i<240;i++){
    const z=rand(-51,51),x=riverX(z)+rand(-11,11);
    if(land(x,z)>-3.5)continue;
    const l=rand(.28,2.3);poly(parent,[[x-l,-3.305,z],[x-.22*l,-3.305,z+.12],[x+l,-3.305,z+.02],[x+.12*l,-3.305,z-.06]],pick(['#c2d9da','#aed0db','#99c8cf']),[0,1,2,0,2,3],true);
  }
}
function pine(p,x,y,z,h,pal=pick(leafColors)){
  const turn=rand(0,TAU),lean=rand(-.08,.08)*h;
  cyl(p,x,y+h*.21,z,.11*h,.055*h,.42*h,'#82666a',6);
  for(let i=0;i<3;i++){
    const m=cyl(p,x+lean*i*.4,y+h*(.37+i*.235),z,.015,h*(.35-i*.072),h*(.55-i*.065),pal[i],6);
    m.rotation.y=turn+i*.49;m.rotation.z=lean/h*.55;
  }
}
function roundTree(p,x,y,z,h,palette=['#b35e83','#dc809a','#f3a398']){
  cyl(p,x,y+h*.31,z,.10*h,.064*h,h*.62,'#937577',7);
  for(const side of [-1,1])rod(p,V(x,y+h*.23,z),V(x+side*.21*h,y+h*.6,z),h*.04,'#937577',h*.017);
  ball(p,x,y+.78*h,z,h*.31,h*.31,h*.29,palette[1],1);
  ball(p,x-.21*h,y+.64*h,z+.01*h,h*.25,h*.22,h*.24,palette[0],1);
  ball(p,x+.20*h,y+.67*h,z-.02*h,h*.24,h*.26,h*.24,palette[2],1);
}
function flag(p,x,y,z,size,c){
  rod(p,V(x,y-.08,z),V(x,y+size*1.65,z),size*.055,'#9d7866',size*.033);
  ball(p,x,y+size*1.7,z,size*.105,size*.105,size*.105,'#ffda80',1,true);
  poly(p,[[x,y+size*1.54,z],[x+size*.83,y+size*1.62,z+.13],[x+size*1.55,y+size*1.43,z-.1],[x+size*.86,y+size*1.22,z+.13],[x,y+size*1.04,z]],c,[0,1,3,1,2,3,0,3,4]);
}
function windowArch(p,x,y,z,w,h,angle=0){
  const win=group(p,x,y,z);win.rotation.y=angle;
  function pane(width,height,depth,c,glow){
    return poly(win,[[-width/2,0,depth],[width/2,0,depth],[width/2,height*.68,depth],[width*.31,height*.87,depth],[0,height,depth],[-width*.31,height*.87,depth],[-width/2,height*.68,depth]],c,[0,1,2,0,2,3,0,3,4,0,4,5,0,5,6],glow);
  }
  pane(w,h,0,'#6b586f',false);pane(w*.65,h*.85,.025,'#ffda92',true);
  box(win,0,h*.34,.045,w*.73,.07,.05,'#b1877d');box(win,0,-.05,0,w*1.2,.15,.20,lightStone);
}
function turret(p,x,y,z,r,height,roofType=0,hatParent=null){
  const roof=roofSets[roofType%3],body=group(p,x,y,z),n=12;
  cyl(body,0,height*.50,0,r*.93,r,height,stone,n);
  cyl(body,0,.28,0,r*1.11,r*1.16,.56,stoneShade,n);
  for(const [at,h,rad,c] of [[.22,.19,1,stoneShade],[.24,.11,1.02,lightStone],[.72,.14,.98,stoneShade],[.87,.29,1.06,stoneShade],[.91,.24,1.10,lightStone],[.96,.49,1.08,stone]]){
    cyl(body,0,height*at,0,r*rad,r*rad,h,c,n);
  }
  for(let j=0;j<7;j++){
    const a=j*TAU/7;
    windowArch(body,Math.sin(a)*r*.925,height*.53,Math.cos(a)*r*.925,r*.52,Math.min(r*1.12,height*.27),a);
  }
  for(let j=0;j<18;j++){
    const a=rand(0,TAU),yy=rand(.12,.81)*height,rad=r*(1-.07*yy/height)*.977;
    box(body,Math.sin(a)*rad,yy,Math.cos(a)*rad,rand(.27,.58)*r,.15,.1,pick([stoneShade,lightStone,'#c4a4a6'])).rotation.y=a;
  }
  const cap=hatParent || group(body,0,height,0);
  const rh=r*2.05;
  for(const [low,hi,br,tr,c] of [[0,.085,1.32,1.32,roof[3]],[.085,.16,1.33,1.17,roof[2]],[.16,.42,1.17,.78,roof[1]],[.42,.455,.86,.77,roof[2]],[.455,.69,.77,.41,roof[0]],[.69,.72,.48,.40,roof[2]],[.72,1,.40,.045,roof[1]]]){
    cyl(cap,0,(low+hi)*rh*.5,0,tr*r,br*r,(hi-low)*rh,c,n);
  }
  ball(cap,0,rh+.03,0,r*.12,r*.14,r*.12,'#ffd884',1);
  flag(cap,0,rh,0,r*.65,pick(['#fc9086','#f2bd68','#7bced0']));
  return body;
}
function arch(p,x,y,z,r,leg,thickness,depth,rotation=0){
  const a=group(p,x,y,z);a.rotation.y=rotation;
  const cols=['#d9bbb5','#cfb0af','#e6cabd','#c6a8ae','#dfbfaf'];
  for(const s of [-1,1]){
    const px=s*(r+thickness*.5);
    box(a,px,leg*.5,0,thickness,leg,depth,stone);
    box(a,px,.34,0,thickness*1.38,.68,depth*1.15,stoneShade);
    for(let i=1;i<=Math.floor(leg);i++)box(a,px,i,0,thickness*1.03,.10,depth*1.035,stoneShade);
    box(a,px,leg-.2,0,thickness*1.28,.39,depth*1.18,lightStone);
  }
  const num=15;
  for(let i=0;i<num;i++){
    const key=i===Math.floor(num/2),a0=Math.PI*i/num+.003,a1=Math.PI*(i+1)/num-.003,outer=r+thickness+(key?.32:0),inner=r-(key?.20:0);
    const pts=[];
    for(const d of [-1,1])for(const [ang,rad] of [[a0,inner],[a0,outer],[a1,outer],[a1,inner]])pts.push([Math.cos(ang)*rad,leg+Math.sin(ang)*rad,d*(depth*.5+(key?.10:0))]);
    poly(a,pts,key?'#ffe0a0':cols[i%cols.length],[0,1,2,0,2,3,4,5,6,4,6,7,0,3,7,0,7,4,1,2,6,1,6,5,0,1,5,0,5,4,3,2,6,3,6,7]);
  }
  const ky=leg+r+thickness*.5;
  for(let side of [-1,1]){const z=side*(depth*.5+.11);poly(a,[[0,ky+.39,z],[.31,ky,z],[0,ky-.39,z],[-.31,ky,z]],'#52ada7',[0,1,2,0,2,3],true);}
  return a;
}
function lamp(p,x,y,z,s){
  cyl(p,x,y+.12*s,z,.43*s,.5*s,.24*s,'#807a83',8);
  cyl(p,x,y+.95*s,z,.08*s,.12*s,1.7*s,'#656176',6);
  cyl(p,x,y+1.8*s,z,.29*s,.18*s,.22*s,'#665b72',6);
  cyl(p,x,y+2.12*s,z,.23*s,.27*s,.5*s,'#ffdf93',6,true);
  cyl(p,x,y+2.49*s,z,0,.36*s,.32*s,'#706579',6);
}
function cottage(p,x,z,s){
  const home=group(p,x,land(x,z),z);home.rotation.y=rand(-1.5,1.5);home.scale.setScalar(s);
  box(home,0,.83,0,2.4,1.8,1.8,'#e9c7af');
  poly(home,[[-1.49,1.64,-1.16],[1.49,1.64,-1.16],[0,2.85,-1.16],[-1.49,1.64,1.16],[1.49,1.64,1.16],[0,2.85,1.16]],pick(['#ac6d82','#6f92a0','#997ea3']),[0,1,2,3,4,5,0,2,5,0,5,3,1,2,5,1,5,4]);
  box(home,-.65,1,.93,.48,.65,.09,'#ffdb94',true);box(home,.42,.62,.93,.55,1.2,.09,'#897687');
  box(home,.81,2.3,-.4,.34,.91,.4,'#d7b8ac');
}
function wall(p,x,z,length,h){
  box(p,x,h*.5,z,length,h,1.65,stone);box(p,x,h-.14,z,length+.2,.32,1.95,lightStone);
  for(let i=-length/2+.45;i<length/2;i+=1.62)box(p,x+i,h+.42,z,.88,.87,1.7,stone);
  for(let i=0;i<length*1.5;i++)box(p,x+rand(-length*.46,length*.46),rand(.7,h-.55),z+.835,rand(.45,1),.18,.06,pick([stoneShade,lightStone]));
}
function face(p,x,y,z,s){
  for(const side of [-1,1]){
    ball(p,x+side*.34*s,y,z,.23*s,.30*s,.14*s,'#fff1ce',1,true);
    ball(p,x+side*.35*s,y+.03*s,z+.10*s,.105*s,.16*s,.08*s,'#372c4b');
  }
  const m=ball(p,x,y-.34*s,z,.20*s,.12*s,.08*s,'#51354d');m.rotation.z=.09;
}


function buildCastle(masonry,surprise){
  const style=0;
  arch(masonry,0,0,0,gate.radius,gate.leg,gate.stone,gate.depth);
  for(const side of [-1,1]){
    wall(masonry,side*15.8,0,14.9,7.25);
    turret(masonry,side*10.5,0,0,2.15,10.5,(style+(side===1?0:1))%3);
    turret(masonry,side*23,0,0,2.35,12.1,style);
  }
  // The high keep sits on one bank, leaving open sky behind the gate.
  box(masonry,19,5.9,-5.5,11.4,11.8,7.2,stone);
  box(masonry,19,11.75,-5.5,11.9,.5,7.7,lightStone);
  for(const x of [15.5,19,22.5])windowArch(masonry,x,8.1,-1.87,1.33,2.5);
  turret(masonry,14,0,-6,2.1,14.4,2);
  turret(masonry,24,0,-6,2.3,15.5,style);
  turret(masonry,18.6,9.6,-7.6,2.86,10.8+style,style);
  turret(masonry,-17.8,0,-8.5,2.3,12.8+style,1);
  const crown=group(surprise,18.6,23.6+style,-7.6);
  cyl(crown,0,0,0,2.9,2.9,.72,'#ffc34f',12,true);
  for(let i=0;i<8;i++)cyl(crown,Math.cos(i*TAU/8)*2.69,1,Math.sin(i*TAU/8)*2.69,.12,.78,1.6,'#ffe182',6,true);
  face(surprise,10.5,6.4,2.11,2);
}

// Five painted currents follow the bends of the actual water. All three tiles
// share the mesh buffers and reveal the same earned bands on later reaches.
function riverPaint(){
  const pos=[],cols=[],idx=[],steps=42;
  for(let band=0;band<colors.length;band++){
    const color=new T.Color(colors[band]),offset=pos.length/3;
    for(let i=0;i<=steps;i++){
      const z=reachLength*(i/steps-.5);
      const wave=Math.sin(z*TAU/reachLength*2)*.75;
      const taper=.18+.82*(.5+.5*Math.cos(z*TAU/reachLength));
      const x=riverX(z)+wave+(band-2)*1.04*taper;
      for(const side of [-1,1]){pos.push(x+side*(.43+.06*Math.sin(i*.65+band))*taper,-3.285,z);cols.push(color.r,color.g,color.b);}
      if(i<steps){const j=offset+i*2;idx.push(j,j+2,j+1,j+1,j+2,j+3);}
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(idx);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  geo.setDrawRange(0,0);
  return {geo,material:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),reveal:n=>geo.setDrawRange(0,n*steps*6)};
}
function buildReach(){
  const root=group(),landscape=group(root),castle=group(root,0,gate.floor,gate.z);
  terrain(landscape);
  const west=group(),east=group(),bank=x=>x<0?west:east;
  for(const side of [-1,1]){
    const mound=cyl(bank(side),side*17,-2,gate.z-4,10,11,3.25,'#8a8592',10);
    mound.scale.z=.85;
  }
  for(let i=0;i<136;i++){
    const x=rand(-105,105),z=rand(-51,51),y=land(x,z);
    if(Math.abs(x)<15||y<-1.8||(Math.abs(x)<29&&Math.abs(z-gate.z+4)<12))continue;
    if(i%15===0)cottage(bank(x),x,z,rand(.8,1.45));
    else if(i%7===0)roundTree(bank(x),x,y,z,rand(3.8,7.8));
    else pine(bank(x),x,y,z,rand(3.6,9.7));
  }
  for(let i=0;i<34;i++){
    const x=pick([-1,1])*rand(13.4,43),z=rand(-50,50),y=land(x,z),size=rand(.35,1.7);
    ball(bank(x),x,y,z,size*1.45,size*.82,size,pick(['#7f8798','#8da29f','#b19ba5']),0);
    if(i%6===0)lamp(bank(x),x,y,z,rand(.8,1.25));
    for(let j=0;j<4;j++)ball(bank(x),x+rand(-1,1),y+rand(.25,.8),z+rand(-.65,.65),.18,.16,.18,pick(['#ffc285','#ffd991','#e99cae']),0);
  }
  // Keep the banks in separate bounded batches so paint rays crossing the
  // open channel can skip their foliage triangles using normal mesh culling.
  bake(landscape);
  for(const side of [west,east]){
    bake(side);
    landscape.add(...side.children.slice());
  }
  for(const mesh of landscape.children)mesh.geometry.computeBoundingBox();
  return {root,landscape,castle,masonry:null,landmark:null,index:-1,hit:false,reactionAge:0,gestureAge:0,at:V()};
}
export function buildValley(scene){
  const landmarks=Array.from({length:5},(_,id)=>makeLandmark(id,buildCastle));
  const sections=Array.from({length:3},()=>buildReach());
  const paint=riverPaint();
  for(const tile of sections){tile.root.add(new T.Mesh(paint.geo,paint.material));scene.add(tile.root);}
  function place(tile,index){
    tile.index=index;tile.root.position.z=-index*reachLength;tile.root.scale.x=mirror(index);
    tile.hit=false;tile.reactionAge=tile.gestureAge=0;
    tile.castle.clear();
    tile.landmark=landmarks[index%landmarks.length];tile.landmark.clear();
    tile.castle.add(tile.landmark.root);tile.masonry=tile.landmark.masonry;
    tile.at.set(mirror(index)*10.5,7,tile.root.position.z+gate.z);
    tile.root.updateWorldMatrix(true,true);
  }
  function reset(){paint.reveal(0);sections.forEach((t,i)=>place(t,i));}
  reset();
  return {sections,reset,reveal:paint.reveal,scroll(cameraZ,clearPrints){
    for(const tile of sections){
      if(cameraZ < tile.root.position.z-reachLength/2-4){
        clearPrints(tile);place(tile,tile.index+sections.length);
      }
    }
  }};
}
