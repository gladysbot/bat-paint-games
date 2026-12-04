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

export function makeBat() {
  const rig=group(),body=group(rig);
  ball(body,0,.03,0,.55,.56,.78,'#66488b',2);
  ball(body,0,.37,-.4,.61,.57,.53,'#865bab',2);
  for(const side of [-1,1]){
    const ear=group(body,side*.38,.65,-.39);
    ear.rotation.z=side*-.19;
    const outline=[[-.14,0,.02],[-.27,.42,.03],[-.16,.83,-.025],[-.06,.95,-.08],[.14,.66,-.06],[.23,.25,0],[.16,-.09,.03]];
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];
      poly(ear,[a,b,[0,.35,.16]],i%3===0?'#b688ce':'#a57cc0');
    }
    poly(ear,[[-.15,.26,.136],[-.09,.75,.006],[.03,.64,.078],[.12,.34,.128],[.035,.17,.158]],'#f2a2b5',[0,1,2,0,2,3,0,3,4]);
    ball(body,side*.28,-.35,.57,.11,.14,.25,'#523a78');
    for(let i=0;i<3;i++)ball(body,side*(.24+i*.095),.46-i*.13,.05,.13,.048,.14,'#b284c4');
  }
  // A butter-yellow flying scarf and its two loose tails.
  const scarf=cyl(body,0,.20,-.02,.57,.53,.19,'#ffc559',14);scarf.scale.z*=.82;scarf.rotation.x=-.22;
  ball(body,.37,.17,.25,.21,.16,.19,'#f1a548');
  const tails=group(rig,.28,.14,.32);
  poly(tails,[[0,0,0],[.23,.03,0],[.48,.04,.42],[.62,-.02,.95],[.44,.01,.86],[.29,-.08,1.02],[.27,.02,.48]],'#ffc04b',[0,1,2,0,2,6,6,2,3,6,3,4,6,4,5]);
  poly(tails,[[.1,.02,0],[.25,.01,0],[.22,-.14,.8],[.09,-.1,.65],[-.02,-.15,.76]],'#f69b43',[0,1,2,0,2,3,0,3,4]);
  // Pipa carries the original little pilot in blue overalls and a striped pink helmet.
  const saddle=ball(body,0,.17,.41,.49,.25,.47,'#e4a051',2);
  saddle.rotation.x=.23;
  ball(body,0,.23,.44,.42,.24,.45,'#ffcf70',2);
  const pilot=group(body,0,.28,.36);
  ball(pilot,0,.29,.04,.28,.38,.23,'#539dac',2);
  for(const side of [-1,1]){
    const knee=ball(pilot,side*.31,-.03,.06,.12,.21,.20,'#477c9d');knee.rotation.z=side*-.55;
    ball(pilot,side*.39,-.15,.15,.14,.12,.17,'#ad795e');
    rod(pilot,V(side*.19,.45,0),V(side*.40,.40,-.20),.091,'#f5b491',.078);
    ball(pilot,side*.40,.40,-.21,.092,.09,.09,'#ffd1aa');
    box(pilot,side*.135,.39,.208,.045,.28,.04,'#94c6bd').rotation.z=side*.13;
  }
  ball(pilot,0,.55,-.015,.23,.20,.21,'#b57c6d',2);
  ball(pilot,0,.74,0,.335,.31,.316,'#f07c94',2);
  ball(pilot,0,.745,.008,.083,.316,.32,'#fff1c9',2);
  const rim=cyl(pilot,0,.67,0,.334,.334,.061,'#ad586e',18);rim.scale.z*=.96;
  for(const side of [-1,1])ball(pilot,side*.32,.65,-.01,.065,.11,.1,'#ffba76');
  // Curved leading edges and deeply scalloped trailing edges read from the chase camera.
  const wings=[];
  for(const side of [-1,1]){
    const w=group(rig,side*.34,.14,0);
    const fan=V(side*1.19,.61,-.55);
    const outline=[[0,-.04,-.26],[.50,.36,-.48],[1.19,.61,-.55],[1.64,.56,-.34],[2.04,.44,-.18],[2.46,.32,-.09],[2.88,.23,-.05],[2.62,.15,.03],[2.42,.12,.18],[2.26,.12,.46],[2.18,.16,.70],[1.99,.10,.56],[1.79,.08,.52],[1.59,.02,.58],[1.4,-.03,.76],[1.28,-.08,.96],[1.1,-.03,.80],[.9,-.07,.73],[.7,-.13,.77],[.50,-.22,.95],[.42,-.15,.68],[.28,-.14,.50],[0,-.12,.37]];
    const shades=['#9866bb','#9866bb','#ab79c8','#b282c9','#a477c4','#a473c0','#8e61b2','#8c5cac','#8c5cac','#8c5cac','#79509f','#79509f','#8155a7','#8558a7','#8558a7','#734a98','#754e9c','#794e9e','#7e53a1','#69478f','#6f4b95','#7b52a2','#8c5fb0'];
    for(let i=0;i<outline.length;i++){
      const toPoint=a=>[side*a[0],a[1],a[2]];
      poly(w,[fan.toArray(),toPoint(outline[i]),toPoint(outline[(i+1)%outline.length])],shades[i]);
    }
    for(const [idx,r] of [[6,.041],[10,.033],[15,.03],[19,.026]]){
      const a=outline[idx];rod(w,fan,V(side*a[0],a[1],a[2]),r,'#67438b',.011);
    }
    rod(w,V(0,0,-.26),fan,.09,'#8660a7',.065);
    rod(w,fan,V(side*2.88,.23,-.05),.069,'#ba8cd0',.016);
    ball(w,fan.x,fan.y,fan.z,.10,.085,.083,'#ebbdde');
    bake(w);wings.push(w);
  }
  bake(body);bake(tails);
  return {rig,body,wings,tails};
}
