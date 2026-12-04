import * as T from './vendor/three.js';

export const TAU = Math.PI * 2;
export const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
export const group = (parent, x=0,y=0,z=0) => {
  const g = new T.Group(); g.position.set(x,y,z); parent?.add(g); return g;
};
let seed = 63931;
export function rand(min=0,max=1) {
  seed = (Math.imul(1664525,seed)+1013904223)>>>0;
  return min + (max-min)*seed/4294967296;
}
export const pick = arr => arr[Math.floor(rand(0,arr.length))];
const geometry = new Map();
const material = new Map();
const cached = (name,fn) => { if(!geometry.has(name)) geometry.set(name,fn()); return geometry.get(name); };
export function mat(color, glow=false) {
  const key = color+glow;
  if(!material.has(key)) material.set(key,glow ? new T.MeshBasicMaterial({color,side:T.DoubleSide}) :
    new T.MeshLambertMaterial({color,flatShading:true,side:T.DoubleSide}));
  return material.get(key);
}
export function mesh(parent,geo,color,x=0,y=0,z=0,glow=false) {
  const m = new T.Mesh(geo,mat(color,glow)); m.position.set(x,y,z);parent.add(m);return m;
}
export function box(p,x,y,z,w,h,d,c,glow=false) {
  const m=mesh(p,cached('box',()=>new T.BoxGeometry(1,1,1)),c,x,y,z,glow);m.scale.set(w,h,d);return m;
}
export function ball(p,x,y,z,w,h,d,c,detail=1,glow=false) {
  const m=mesh(p,cached('ball'+detail,()=>new T.IcosahedronGeometry(1,detail)),c,x,y,z,glow);m.scale.set(w,h,d);return m;
}
export function cyl(p,x,y,z,top,bottom,h,c,n=12,glow=false) {
  const ratio = bottom>0 ? top/bottom : 1;
  const geo=cached('cyl'+n+'/'+ratio,()=>new T.CylinderGeometry(ratio,1,1,n));
  const m=mesh(p,geo,c,x,y,z,glow);m.scale.set(bottom,h,bottom);return m;
}
export function rod(p,a,b,r,c,rEnd=r,n=7,glow=false) {
  const delta=b.clone().sub(a);
  const m=cyl(p,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,rEnd,r,delta.length(),c,n,glow);
  m.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());return m;
}
export function poly(p,points,c,indices=null,glow=false) {
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  if(indices) geo.setIndex(indices);geo.computeVertexNormals();return mesh(p,geo,c,0,0,0,glow);
}
// Merge static decorations once. Each finished group needs at most two draw calls.
export function bake(root) {
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), sets=[[],[]];
  root.traverse(m=>{if(m.isMesh)sets[m.material.isMeshBasicMaterial ? 1:0].push(m);});
  // Every source mesh is static here. Keep shared vertices indexed and allocate
  // the final GPU buffers once instead of expanding triangles into JS arrays.
  root.clear();
  for(let k=0;k<2;k++) {
    const sources=sets[k];
    if(!sources.length)continue;
    let vertices=0,indices=0;
    for(const m of sources){
      vertices+=m.geometry.attributes.position.count;
      indices+=m.geometry.index?.count ?? m.geometry.attributes.position.count;
    }
    const pos=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),cols=new Float32Array(vertices*3);
    const index=vertices<=65535?new Uint16Array(indices):new Uint32Array(indices);
    const point=V(),normal=V(),matrix=new T.Matrix4(),nm=new T.Matrix3();
    let vertexOffset=0,indexOffset=0;
    for(const m of sources){
      matrix.multiplyMatrices(inv,m.matrixWorld);nm.getNormalMatrix(matrix);
      const {position:p,normal:n,color:vc}=m.geometry.attributes,c=m.material.color,idx=m.geometry.index;
      for(let i=0;i<p.count;i++){
        const at=(vertexOffset+i)*3;
        point.fromBufferAttribute(p,i).applyMatrix4(matrix).toArray(pos,at);
        normal.fromBufferAttribute(n,i).applyNormalMatrix(nm).toArray(normals,at);
        cols[at]=c.r*(vc?vc.getX(i):1);
        cols[at+1]=c.g*(vc?vc.getY(i):1);
        cols[at+2]=c.b*(vc?vc.getZ(i):1);
      }
      const count=idx?.count ?? p.count;
      for(let i=0;i<count;i++)index[indexOffset++]=vertexOffset+(idx?idx.getX(i):i);
      vertexOffset+=p.count;
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3));
    geo.setAttribute('color',new T.BufferAttribute(cols,3));geo.setIndex(new T.BufferAttribute(index,1));
    const options={vertexColors:true,side:T.DoubleSide};
    root.add(new T.Mesh(geo,k ? new T.MeshBasicMaterial(options) : new T.MeshLambertMaterial({...options,flatShading:true})));
  }
  return root;
}

// Cross-sections run from chin to crown. Shifting their centers gives the
// forehead, short jaw and leaf nose different silhouettes in profile.
function sculpt(parent, sections, color, sides=18) {
  const vertices=[], indices=[];
  for(const [y,width,depth,z] of sections){
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides;
      vertices.push([width*Math.sin(a),y,z+depth*Math.cos(a)]);
    }
  }
  for(let row=1;row<sections.length;row++)for(let i=0;i<sides;i++){
    const a=(row-1)*sides+i,b=(row-1)*sides+(i+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  return poly(parent,vertices,color,indices);
}

function softBake(root){
  bake(root);
  for(const m of root.children)m.material.flatShading=false;
}

function makeEar(head,side){
  const ear=group(head,side*.40,.22,.02);
  // A recurved rim, cupped coral interior and a swept dark back. Each
  // cross-section is one ring, including the little fold inside the bowl.
  const contour=[[-.20,.02],[-.20,.34],[-.07,.62],[.27,.95],[.34,1.08],
    [.42,.91],[.44,.63],[.39,.40],[.28,.13],[.12,-.07]];
  const ring=(scale,z)=>contour.map(([x,y])=>[side*(.10+(x-.10)*scale),
    .41+(y-.41)*scale,z+.08*y+.12*x]);
  const rim=ring(1,-.005), lip=ring(.82,-.075), bowl=ring(.63,-.044);
  const back=[side*.12,.43,.20],inside=[side*.11,.32,.052];
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length;
    // The outer fold catches light from behind the saddle as well.
    const backColor=['#785587','#866297','#9f79ae','#b291be',
      '#a47eb1','#8b669e','#7c5590','#735087','#694981','#704e85'];
    poly(ear,[rim[j],rim[i],back],backColor[i]);
    poly(ear,[rim[i],rim[j],lip[j],lip[i]],'#b897d3',[0,1,2,0,2,3]);
    poly(ear,[lip[i],lip[j],bowl[j],bowl[i]],'#ef9eab',[0,1,2,0,2,3]);
    poly(ear,[bowl[i],bowl[j],inside],i<4?'#b45e83':'#ce7694');
  }
  poly(ear,[[side*-.105,.13,-.04],[side*.08,.18,-.12],[side*.15,.49,-.035],
    [side*.02,.40,-.046]],'#ffc4b4',[0,1,2,0,2,3]);
  ear.rotation.y=-side*.48;
  ear.rotation.z=side*(side===1?-.20:.045);
}

const skull=[[-.51,.02,.02,-.04],[-.45,.31,.29,-.03],[-.30,.53,.44,-.01],
  [-.06,.69,.52,.025],[.18,.72,.54,.035],[.38,.60,.48,.06],
  [.52,.39,.33,.06],[.56,.02,.02,.06]];

// Lay closed markings on the curved skull itself. The pupil and lid stay
// flush at the temple when the camera travels from profile to face-on.
function facePatch(head,side,{angle,y,width,height,depth,tilt=0},color){
  function surface(u,v){
    const phi=angle+u*width, h=y+height*v+tilt*u;
    const i=skull.findIndex(row=>row[0]>=h);
    const lo=skull[i-1],hi=skull[i],k=(h-lo[0])/(hi[0]-lo[0]);
    const section=n=>lo[n]+k*(hi[n]-lo[n]);
    const bulge=depth+.018*(1-u*u-v*v);
    return [side*(section(1)+bulge)*Math.sin(phi),h,section(3)-(section(2)+bulge)*Math.cos(phi)];
  }
  const pos=[surface(0,0)],idx=[];
  for(const r of [.52,1]){
    for(let i=0;i<20;i++){
      const a=i*TAU/20;
      pos.push(surface(r*Math.cos(a),r*Math.sin(a)));
    }
  }
  for(let i=0;i<20;i++){
    const a=1+i,b=1+(i+1)%20;
    idx.push(0,a,b,a,a+20,b+20,a,b+20,b);
  }
  poly(head,pos,color,idx);
}

function makeHead(){
  const head=group();
  sculpt(head,skull,'#976cbb');
  for(const side of [-1,1]){
    makeEar(head,side);
    const patch=(angle,y,width,height,depth,tilt,color)=>
      facePatch(head,side,{angle,y,width,height,depth,tilt},color);
    patch(.67,.10,.53,.238,.016,.027,'#b993c7');
    patch(.64,.126,.404,.173,.042,.032,'#50344f');
    patch(.635,.112,.373,.151,.062,.025,'#fff0cf');
    patch(.585,.113,.246,.136,.083,.012,'#35253e');
    patch(.555-.06*side,.168,.061,.041,.108,0,'#fff6dd');
    patch(.67,.338+(side===1?.021:0),.215,.026,.023,side===1?.022:.008,'#704f72');
    // One cheek sweep on either side broadens the face at its base.
    const cheek=group(head,side*.51,-.09,-.22);
    const tuft=sculpt(cheek,[[-.12,.025,.040,-.07],[-.07,.145,.14,-.035],
      [.015,.20,.205,0],[.08,.14,.145,.085],[.14,.026,.03,.22]],'#bd99c8',12);
    tuft.rotation.z=-side*.31;
  }
  // Smile under the two pads. The visible lower lip and one tiny milk fang
  // give its profile a readable direction even when the nose overlaps a pad.
  ball(head,0,-.228,-.445,.282,.122,.195,'#50334f',1);
  ball(head,0,-.271,-.527,.153,.045,.112,'#e68c99',1);
  for(const side of [-1,1]){
    ball(head,side*.149,-.138,-.491,.223,.139,.196,'#f1cbbd',1);
  }
  const fang=mesh(head,cached('milk-tooth',()=>new T.ConeGeometry(1,1,7)),'#fff3d4',.173,-.259,-.638);
  fang.rotation.z=Math.PI-.12;fang.scale.set(.045,.109,.043);
  sculpt(head,[[-.145,.01,.015,-.697],[-.095,.12,.08,-.703],[-.008,.206,.11,-.698],
    [.047,.157,.082,-.68],[.095,.079,.065,-.643],[.171,.073,.051,-.611],[.212,.014,.013,-.573]],'#c8647e',14);
  for(const side of [-1,1]){
    const nostril=ball(head,side*.098,.003,-.785,.045,.032,.018,'#65364f');
    nostril.rotation.z=side*.35;
  }
  softBake(head);
  return head;
}

function makeRider(body){
  const saddle=ball(body,0,.315,.40,.48,.18,.42,'#af7152',1);
  saddle.rotation.x=.18;
  const pilot=group(body,.095,.48,.38);
  ball(pilot,0,.325,.05,.255,.372,.21,'#428695',1);
  for(const side of [-1,1]){
    const knee=ball(pilot,side*.29,-.04,.025,.13,.215,.186,'#46718e');
    knee.rotation.z=side*-.52;
    ball(pilot,side*.353,-.17,.085,.133,.105,.177,'#925e4d');
    rod(pilot,V(side*.195,.41,0),V(side*.37,.32,-.22),.083,'#e5a487',.073);
    ball(pilot,side*.37,.32,-.225,.083,.086,.093,'#f4bb96');
    box(pilot,side*.115,.33,.219,.044,.23,.034,'#a5cec0').rotation.z=side*.13;
  }
  ball(pilot,0,.716,-.018,.236,.241,.205,'#e6a184',1);
  for(const side of [-1,1]){
    ball(pilot,side*.093,.723,-.202,.034,.044,.018,'#493346');
    ball(pilot,side*.225,.696,.003,.065,.09,.08,'#f0ad88');
  }
  ball(pilot,0,.673,-.223,.048,.039,.049,'#f7bd98');
  const cap=group(pilot,0,.804,0);
  const dome=cached('rider-cap',()=>new T.SphereGeometry(1,20,7,0,TAU,0,Math.PI*.52));
  mesh(cap,dome,'#eb7993').scale.set(.302,.281,.276);
  const stripe=[],stripIndex=[];
  for(let i=0;i<=16;i++){
    const a=(i/16-.5)*Math.PI*1.04;
    for(const x of [-.046,0,.046])stripe.push([x,.282*Math.cos(a)+.002,.277*Math.sin(a)]);
    // Include a centerline to follow the convex fabric all the way to the brim.
    if(i)for(let j=0;j<2;j++){
      const n=(i-1)*3+j;
      stripIndex.push(n,n+3,n+4,n,n+4,n+1);
    }
  }
  poly(cap,stripe,'#ffe2ba',stripIndex);
  const rim=cyl(cap,0,0,0,.299,.297,.045,'#9b4e6a',20);rim.scale.z*=.93;
  for(const side of [-1,1])ball(cap,side*.267,-.051,.004,.058,.094,.084,'#f7b063');
}

function makeWing(rig,side){
  const wing=group(rig,side*.36,.16,-.03);
  const inner=group(wing),outer=group(wing);
  const mirror=([x,y,z])=>V(x*side,y,z);
  const wrist=mirror([1.13,.53,-.65]);
  const seam=mirror([1.38,-.16,.94]);
  const tip=mirror([3.06,.025,.41]);
  // Spans meet along wrist-to-finger. Each membrane cambers between its
  // supports and carries a narrow darker border along the scalloped hem.
  function span(part,edge,colors){
    const points=edge.map(mirror);
    const fold=points.map(p=>{
      const camber=p.distanceToSquared(seam)<.00001?0:.052;
      return wrist.clone().lerp(p,.66).add(V(0,camber,0));
    });
    const hem=points.map(p=>wrist.clone().lerp(p,.958));
    function panel(a,b,c,color){
      const pts=[a.toArray(),b.toArray(),c.toArray()];
      if(b.clone().sub(a).cross(c.clone().sub(a)).y<0)pts.reverse();
      poly(part,pts,color);
    }
    for(let i=1;i<points.length;i++){
      const j=i-1;
      panel(wrist,fold[j],fold[i],colors[0]);
      panel(fold[j],hem[j],hem[i],colors[1]);
      panel(fold[j],hem[i],fold[i],colors[1]);
      panel(hem[j],points[j],points[i],colors[2]);
      panel(hem[j],points[i],hem[i],colors[2]);
    }
  }
  span(inner,[[0,.03,-.31],[0,-.12,.30],[.29,-.15,.42],[.53,-.23,.86],
    [.64,-.13,.57],[.84,-.07,.44],[1.04,-.045,.47],[1.23,-.08,.64],[1.38,-.16,.94]],
    ['#a17abd','#9370ad','#78588f']);
  span(outer,[[1.38,-.16,.94],[1.52,-.045,.66],[1.73,.005,.54],
    [1.93,.035,.56],[2.12,-.01,.70],[2.23,-.075,.91],[2.35,.02,.65],
    [2.55,.064,.49],[2.78,.057,.42],[3.06,.025,.41],[2.64,.19,.015],[2.17,.35,-.32],[1.62,.49,-.56]],
    ['#ba92cc','#af85c2','#906d9e']);
  const elbow=mirror([.51,.24,-.14]);
  rod(inner,mirror([0,0,-.23]),elbow,.115,'#665184',.094);
  rod(inner,elbow,wrist,.096,'#9774b0',.075);
  rod(inner,wrist,seam,.061,'#735085',.012);
  rod(inner,wrist,mirror([.53,-.23,.86]),.048,'#735085',.012);
  const knuckle=mirror([2.17,.35,-.32]);
  rod(outer,wrist,knuckle,.074,'#be9ad0',.048);
  rod(outer,knuckle,tip,.05,'#b58ec6',.007);
  rod(outer,wrist,mirror([2.23,-.075,.91]),.054,'#8e64a1',.011);
  rod(inner,wrist,mirror([1.17,.66,-.75]),.064,'#ebbbc1',.012);
  softBake(inner);softBake(outer);
  const hinge=group(wing,wrist.x,wrist.y,wrist.z);
  hinge.attach(outer);
  return {wing,hinge,axis:seam.clone().sub(wrist).normalize(),side};
}

export function makeBat(){
  const rig=group(),body=group(rig);
  const torso=ball(body,0,.012,.09,.52,.47,.86,'#69508a',2);
  torso.rotation.x=.11;
  ball(body,0,-.14,-.24,.405,.241,.455,'#9475ab',1);
  for(const side of [-1,1]){
    ball(body,side*.264,-.302,.59,.109,.129,.234,'#514069');
  }
  poly(body,[[-.31,-.27,.57],[0,-.17,1.07],[.31,-.27,.57],[0,-.09,.57]],
    '#80619c',[0,1,3,3,1,2]);
  const scarf=cyl(body,0,.21,-.19,.52,.48,.137,'#ffc466',16);
  scarf.scale.z*=.84;scarf.rotation.x=-.24;
  // A neckerchief point emerges below the jaw and joins the scarf on each side.
  poly(body,[[-.448,.135,-.42],[-.339,-.073,-.635],[0,-.29,-.688],
    [.34,-.057,-.635],[.45,.15,-.41],[0,.105,-.675]],'#ffc467',[0,1,5,1,2,5,2,3,5,3,4,5]);
  ball(body,.395,.19,.19,.151,.139,.149,'#ed9848');
  makeRider(body);softBake(body);
  const tails=group(rig,.37,.17,.22);
  poly(tails,[[0,0,0],[.19,.015,0],[.36,.06,.47],[.53,-.01,.95],
    [.38,.02,.85],[.28,-.06,.98],[.21,.04,.48]],'#ffc04f',[0,1,2,0,2,6,6,2,3,6,3,4,6,4,5]);
  poly(tails,[[.04,0,0],[.18,0,0],[.18,-.16,.76],[.07,-.10,.66],[-.02,-.13,.72]],'#f6a259',[0,1,2,0,2,3,0,3,4]);
  bake(tails);
  const head=makeHead();rig.add(head);head.position.set(0,.48,-.64);
  const wings=[makeWing(rig,-1),makeWing(rig,1)];
  return {rig,head,wings,tails};
}
