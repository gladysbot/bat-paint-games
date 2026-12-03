import * as T from './vendor/three.js';
import { TAU,V,rand,pick,group,bake,box,ball,cyl,rod,poly,mesh } from './model.js';

export const colors=['#ff8496','#ffbc55','#66dfb0','#6ecff1','#bc95ff'];
export const flightPath=new T.CatmullRomCurve3([
  [0,8.4,44],[-3.8,6.4,19],[-2,6.7,3],[1,7.1,-19],[1,8.6,-33],
  [10,12.5,-47],[31,13,-40],[42,10,-21],[42,8,1],[33,6.6,18],
  [28,7,34],[21,9.5,53],[9,11.2,62],[-1.7,10.1,57]
].map(p=>V(...p)),true,'catmullrom',.45);
flightPath.arcLengthDivisions=700;
const stone='#d4b1ac',lightStone='#edd1b5',stoneShade='#b297ab',stoneDark='#837993';
const roofSets=[
  ['#ad586d','#de7781','#ee9a93','#9b526b'],
  ['#4a808c','#73b2ae','#9dd1bc','#3e7083'],
  ['#79659e','#a282b9','#c49cc7','#635985']
];
const leafColors=[['#235e65','#317e77','#46988a'],['#365c76','#497d88','#65a298'],['#3c7070','#519583','#70ad92']];
const riverX=z=>-6+6*Math.sin(z*.055)+2.5*Math.cos(z*.105);
function land(x,z){
  const river=Math.abs(x-riverX(z));
  const bank=T.MathUtils.smoothstep(river,4,17);
  return -5.1+bank*(5.1+1.25*Math.sin(x*.10)+1.7*Math.cos(z*.10-x*.049))+
    Math.max(0,Math.abs(x)-46)*.12;
}
function terrain(parent) {
  const size=160,step=3.8,n=Math.ceil(2*size/step),verts=[],idx=[],pos=[],col=[];
  const wet=new T.Color('#468f90'), grass=new T.Color('#69b795'),cliff=new T.Color('#708b95'),tempc=new T.Color();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=-size+i*step+rand(-.8,.8),z=-size+j*step+rand(-.8,.8);
    verts.push([x,land(x,z)+rand(-.28,.28),z]);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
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
  const water=mesh(parent,new T.PlaneGeometry(324,324),'#74afcd',0,-3.32,0);water.rotation.x=-Math.PI/2;
  for(let i=0;i<980;i++){
    const z=rand(-145,145),x=riverX(z)+rand(-11,11);
    if(land(x,z)>-3.5)continue;
    const l=rand(.28,2.3);poly(parent,[[x-l,-3.305,z],[x-.22*l,-3.305,z+.12],[x+l,-3.305,z+.02],[x+.12*l,-3.305,z-.06]],pick(['#c2d9da','#aed0db','#99c8cf']),[0,1,2,0,2,3],true);
  }
}
function pine(p,x,y,z,h,pal=pick(leafColors)){
  const turn=rand(0,TAU),lean=rand(-.08,.08)*h;
  cyl(p,x,y+h*.21,z,.11*h,.055*h,.42*h,'#82666a',6);
  for(let i=0;i<3;i++){
    const m=cyl(p,x+lean*i*.4,y+h*(.37+i*.235),z,.015,h*(.35-i*.072),h*(.55-i*.065),pal[i],7);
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

export function buildValley(scene){
  const landGroup=group(scene);terrain(landGroup);
  const targets=[];
  function target(name,x,y,z,at,col,word){
    const root=group(scene,x,y,z),base=group(root),moving=group(root),surprise=group(root);
    const t={name,root,base,moving,surprise,at:V(...at),color:col,word,hit:false,pulse:0,excited:0,phase:0};
    targets.push(t);return t;
  }
  // The first bridge is wide enough for Pipa to swoop under without steering.
  const gate=target('arche',-3.8,-4.1,19,[-3.8,10.1,19],colors[0],'Hi hi hi !');
  arch(gate.base,0,0,0,5.6,7.9,1.22,2.3,-.03);
  for(const s of [-1,1]){
    const x=s*6.3;lamp(gate.base,x,7.9,0,1.0);
    for(let j=0;j<17;j++){
      const a=j*.52;
      ball(gate.base,x+s*Math.sin(a)*.55,7.7-j*.33,1.2+.19*Math.cos(a),.30,.35,.18,pick(['#619880','#75ac8d','#b983a0']),0);
    }
  }
  face(gate.surprise,0,14.14,1.34,1.42);
  for(const s of [-1,1]){
    const whisker=ball(gate.surprise,s*.65,13.44,1.48,.73,.21,.14,'#71415e');whisker.rotation.z=s*.25;
  }
  const castle=target('château',11,-.55,-22,[8,14,-20],colors[3],'Youpiii !');
  arch(castle.base,-10,0,0,4.5,5.7,1.28,3);
  wall(castle.base,-19.4,0,7.3,7.1);wall(castle.base,2.4,0,13.8,7.2);
  turret(castle.base,-23.1,0,0,2.18,10.7,1);
  turret(castle.base,-4.0,0,0,2.1,10.5,0);
  turret(castle.base,9.4,0,0,2.4,12.3,1);
  box(castle.base,1.5,5.9,-5.5,10.8,11.8,7.2,stone);
  box(castle.base,1.5,11.75,-5.5,11.3,.5,7.7,lightStone);
  for(const x of [-2,1.5,5])windowArch(castle.base,x,8.1,-1.87,1.33,2.5);
  turret(castle.base,-4.1,0,-6,2.09,14.4,2);
  turret(castle.base,6.8,0,-6,2.30,15.5,0);
  turret(castle.base,.8,9.6,-7.6,2.86,10.8,0);
  turret(castle.base,-14.8,0,-12,1.78,12.5,1);
  turret(castle.base,8.6,0,-13,1.85,13.8,2);
  // A giant crown bobs over the keep when the castle starts to dance.
  const crown=castle.surprise;cyl(crown,.8,22.8,-7.6,2.9,2.9,.72,'#ffc34f',12,true);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;cyl(crown,.8+Math.cos(a)*2.69,23.74,-7.6+Math.sin(a)*2.69,.12,.78,1.6,'#ffe182',6,true);
  }
  const mill=target('moulin',33,.1,-38,[33,8,-38],colors[2],'Vroum vroum !');
  cyl(mill.base,0,4,0,1.6,2.4,8,'#dfbfae',10);
  cyl(mill.base,0,8.7,0,.32,2.24,2.2,'#ad7182',10);
  windowArch(mill.base,0,1.4,2.05,.95,2);
  mill.moving.position.set(0,7.5,1.9);
  for(let i=0;i<4;i++){
    const blade=group(mill.moving);blade.rotation.z=i*TAU/4+.38;
    rod(blade,V(0,0,0),V(0,4.9,0),.14,'#897082',.095);
    poly(blade,[[.02,1.35,0],[1.1,1.47,.02],[.88,4.58,0],[.04,4.86,0]],i%2?'#f5cea3':'#9fcfc4',[0,1,2,0,2,3]);
    for(let j=0;j<3;j++)box(blade,.47,2+j*1.06,.06,.9,.09,.12,'#c6988c');
  }
  ball(mill.moving,0,0,.25,.49,.49,.35,'#e9ac63');face(mill.surprise,0,5.5,2.01,1.55);
  const single=target('tour',28,0,12,[28,9,12],colors[1],'Atchoum !');
  single.moving.position.y=10.1;turret(single.base,0,0,0,2.15,10.1,2,single.moving);
  face(single.surprise,0,7.1,2.04,1.6);
  const trees=target('bosquet',18,land(18,46),46,[18,6,46],colors[4],'Pop-corn !');
  roundTree(trees.moving,0,0,0,7.3);roundTree(trees.base,3.5,0,1,4.4);roundTree(trees.base,-2.5,0,-1,3.9);
  for(let i=0;i<14;i++){
    const a=i*2.4;ball(trees.surprise,Math.cos(a)*rand(.8,2.5),5+Math.sin(a)*1.8,Math.sin(a)*1.9,.49,.56,.48,'#ffdf90');
  }
  face(trees.surprise,0,2.2,.55,1.3);
  // Scenery near the route stays clear of the central flight corridor.
  const route=flightPath.getSpacedPoints(140);
  const nearRoute=(x,z)=>route.some(p=>(p.x-x)**2+(p.z-z)**2<27);
  const reserved=(x,z)=> (z>-38&&z<-15&&x>-15&&x<24)||
    targets.some(t=>(x-t.root.position.x)**2+(z-t.root.position.z)**2<43);
  for(let i=0;i<790;i++){
    const x=rand(-144,142),z=rand(-140,137),y=land(x,z);
    if(y<-1.9||nearRoute(x,z)||reserved(x,z))continue;
    if(i%13===0)cottage(landGroup,x,z,rand(.7,1.4));
    else if(i%8===0)roundTree(landGroup,x,y,z,rand(3.2,7));
    else pine(landGroup,x,y,z,rand(3.4,9.5));
  }
  for(const [x,z,h] of [[-14,36,8],[-17,30,10],[14,32,7],[16,32,4.5],[-12,9,6],[13,12,6.8],[-20,45,8.8],[15,46,5.3]])pine(landGroup,x,land(x,z),z,h);
  for(let i=0;i<190;i++){
    const z=rand(-116,115),x=riverX(z)+pick([-1,1])*rand(6,26),s=rand(.43,2.2);
    if(reserved(x,z))continue;
    ball(landGroup,x,land(x,z),z,s*1.45,s*.82,s,pick(['#7f8798','#8da29f','#b19ba5']),0);
  }
  for(let i=0;i<22;i++){const z=rand(-55,65),x=riverX(z)+pick([-1,1])*rand(8,11);lamp(landGroup,x,land(x,z),z,rand(.7,1.15));}
  // Clusters of bell flowers, ferns and rushes along the water at riding height.
  for(let i=0;i<330;i++){
    const z=rand(-60,62),x=riverX(z)+pick([-1,1])*rand(6.7,32),y=land(x,z);
    if(y<-3.2||reserved(x,z))continue;
    const flower=i%4===0,petal=pick(['#ffc285','#ffd991','#e99cae','#bc9ed4']);
    for(let j=0;j<rand(3,6);j++){
      const xx=x+rand(-.8,.8),zz=z+rand(-.8,.8),yy=land(xx,zz)-.04,h=rand(.45,1.22);
      const b=rand(.12,.42),w=rand(.10,.20);
      poly(landGroup,[[xx-w,yy,zz],[xx+w,yy,zz+.05],[xx+b,yy+h*.68,zz+.12],[xx+b*1.18,yy+h,zz+.19]],j%2?'#79b78b':'#479385',[0,1,2,0,2,3]);
      if(flower)ball(landGroup,xx+b,yy+h,zz+.16,.18,.16,.18,petal,0);
    }
  }
  // Solid foundations support the keep above the low river bank.
  for(const [x,z,r,h] of [[12,-28,8.4,4.3],[18.7,-23,4,3.5],[-12,-22,3.8,3.1]]){
    const b=cyl(landGroup,x,-2.5,z,r*.92,r*1.13,h,'#8f8998',9);b.scale.z*=.86;
    const cap=cyl(landGroup,x,-2.5+h*.49,z,r*.95,r, .55,'#71a690',9);cap.scale.z*=.86;
  }
  bake(landGroup);
  for(const t of targets){
    bake(t.base);bake(t.moving);bake(t.surprise);t.surprise.visible=false;
    t.initMoving=t.moving.position.clone();
  }
  return {targets,landscape:landGroup};
}
