import {group,V,ball,box,cyl,rod,poly,bake,TAU} from './model.js';

const cream='#fff0ba',ink='#42334d',leaf='#469b89';
const names=['Le moulin à plumes','Le poirier danseur','Le pont des grenouilles','Les maisons champignons','Le château qui salue'];
const words=['Atchoum !','Poire-hop !','Coâ, coâ !','Coucou !','Tadam !'];

function eyes(p,x,y,z,size){
  for(const side of [-1,1]){
    ball(p,x+side*.48*size,y,z,.33*size,.42*size,.18*size,cream,1,true);
    ball(p,x+side*.49*size,y-.025*size,z+.16*size,.16*size,.24*size,.08*size,ink,1);
  }
  ball(p,x,y-.48*size,z+.04*size,.25*size,.13*size,.12*size,'#9a4b58',1);
}
function daisy(p,x,y,z,s,petals){
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    ball(p,x+Math.sin(a)*s*.56,y+Math.cos(a)*s*.56,z,s*.37,s*.41,s*.2,petals,1);
  }
  ball(p,x,y,z+.1*s,s*.34,s*.34,s*.22,'#ffbe53',1,true);
}
function mill(m,stage){
  // One mill on the riverbank leaves open sky beside the striped sails.
  {
    const x=10.5;
    cyl(m,x,5.0,0,2.05,2.45,10,'#e9c799',12);
    for(const h of [1.3,4.5,8.7])cyl(m,x,h,0,2.24,2.24,.33,'#976652',12);
    for(const dx of [-1.22,1.22])rod(m,V(x+dx,1.1,1.76),V(x-dx,8.7,1.76),.16,'#a06d52');
    cyl(m,x,11.5,0,.12,2.85,3.4,'#a74362',12);
  }
  box(m,16.5,3.0,-2.5,10,6,5.5,'#f3d69c');
  cyl(m,17.8,7.3,-2.5,.1,5.3,3.5,'#9a536f',4).rotation.y=Math.PI/4;
  const sails=group(stage,10.5,10.45,2.65);
  for(let i=0;i<4;i++){
    const blade=group(sails);blade.rotation.z=i*Math.PI/2;
    box(blade,.02,3.3,0,.20,6.8,.22,'#9e6451');
    poly(blade,[[.10,1.5,.04],[1.37,2.18,.04],[2.06,5.2,.04],[1.70,6.65,.04],[.10,6.57,.04]],i%2?'#63c0bd':'#f7be6b',[0,1,2,0,2,4,2,3,4]);
    for(const h of [3.1,4.65,5.72])box(blade,.90,h,.08,1.58,.16,.10,cream);
  }
  ball(sails,0,0,.16,.81,.81,.41,'#ffab50',1);
  bake(sails);
  const cheeks=group(stage,10.5,6.5,2.2);
  eyes(cheeks,0,.1,0,1.6);
  for(const sign of [-1,1])daisy(cheeks,sign*1.51,-.25,.12,.53,'#ffc987');
  bake(cheeks);
  return (t,clock)=>{
    const windup=Math.min(1,t/.48),release=Math.max(0,t-.48);
    sails.rotation.z=.23+.10*Math.sin(clock*.6)-windup*.66+4.9*(1-Math.exp(-release*2.1))+release*.32;
    cheeks.visible=t>0;
    const puff=windup*Math.exp(-release*4);
    cheeks.scale.set(1+.36*puff,1-.28*puff,1);
  };
}
function orchard(m,stage){
  {
    const x=10.5;
    cyl(m,x,4.7,0,1.65,2.52,9.4,'#94634e',9);
    for(const d of [-1,1])rod(m,V(x,6.1,0),V(x+d*3.4,10.9,-.45),.78,'#a57956',.42);
    for(const [dx,dy,dz,s] of [[0,12,-1,4.5],[-3.0,10.9,-.2,3],[3.1,11.4,0,3],[.7,14.5,-1.1,3.4]]){
      ball(m,x+dx,dy,dz,s,s*.86,s*.69,dx<0?'#64a38a':'#58a092',1);
    }
  }
  const fruits=[];
  for(const [x,y,s] of [[7.5,10.6,1.15],[10,13.15,1.25],[13.65,10.7,1.0]]){
    const f=group(stage,x,y,2.18);fruits.push({f,y});
    ball(f,0,-.22,0,1.04,.98,.8,'#ffbd59',2);
    ball(f,0,.46,0,.70,.92,.63,'#ffd36a',1);
    rod(f,V(0,1.17,0),V(.28,1.75,0),.10,'#865947');
    ball(f,-.38,1.26,.03,.5,.19,.20,leaf,1).rotation.z=.3;
    eyes(f,0,.05,.74,.56);f.scale.setScalar(s);bake(f);
  }
  const bloom=group(stage);
  for(let i=0;i<7;i++){
    const a=i*2.39;daisy(bloom,10.5+Math.cos(a)*2.9,10.2+Math.sin(a)*2.2,2.3,.67,'#ffbdc4');
  }
  bake(bloom);
  return t=>{
    bloom.visible=t>.22;
    fruits.forEach(({f,y},i)=>{const hop=t>0?Math.abs(Math.sin(t*2.9+i*.66)):0;
      f.visible=true;f.position.y=y+hop*1.65*Math.min(1,t*3);f.rotation.z=.25*Math.sin(t*3.1+i);});
  };
}
function frogBridge(m,stage){
  for(const side of [-1,1]){
    const x=side*10.5;
    cyl(m,x,4.5,0,2.2,2.52,9,'#6e9a9f',10);
    cyl(m,x,9.2,0,2.75,2.55,1.1,'#9dc9a0',12);
    const pad=ball(m,x,9.22,2.45,2.24,.44,2.36,'#8ebd82',1);
    pad.rotation.y=side*.30;
  }
  const frogs=[];
  for(const side of [-1,1]){
    const f=group(stage,side*10.5,9.45,3.15);frogs.push(f);
    ball(f,0,.98,0,1.81,1.18,1.28,leaf,2);
    ball(f,0,.81,.87,1.14,.70,.48,'#f3dd89',1);
    for(const d of [-1,1]){
      ball(f,d*1.23,.35,.12,.96,.38,.89,'#6cbb89',1);
      ball(f,d*.76,1.91,.14,.69,.71,.61,'#75c589',1);
      ball(f,d*.74,2.06,.67,.43,.43,.19,cream,1,true);
      ball(f,d*.74,2.04,.83,.23,.25,.09,ink,1);
    }
    box(f,0,1.35,1.19,1.06,.10,.09,'#76505d');bake(f);
  }
  return t=>frogs.forEach((f,i)=>{
    const beat=Math.max(0,t-i*.56),puff=Math.sin(Math.min(1,beat/.38)*Math.PI);
    const jump=Math.sin(Math.min(1,Math.max(0,beat-.38)/.88)*Math.PI);
    f.position.y=9.45+jump*4.4;f.scale.set(1+.48*puff-.12*jump,1-.34*puff+.29*jump,1+.15*puff);
    f.rotation.z=(i?1:-1)*jump*.20;
  });
}
function cottages(m,stage){
  const caps=[];
  for(const [x,z,h,s] of [[10.5,0,8.8,1],[-10.5,0,8.8,1],[17,-4,6.4,.85],[22,-2.5,4.6,.66]]){
    cyl(m,x,h*.5,z,1.85*s,2.48*s,h,'#ead6a5',10);
    eyes(m,x,h*.68,z+1.90*s,s*.95);
    box(m,x,h*.20,z+2.1*s,.94*s,h*.35,.2,'#95674f');
    const cap=group(stage,x,h,z);caps.push({cap,h});
    ball(cap,0,.42,0,3.18*s,2.1*s,2.9*s,x<0?'#c5709b':'#e47d74',2);
    cyl(cap,0,-.21*s,0,2.93*s,2.55*s,.48*s,'#ffdaac',14);
    for(let i=0;i<7;i++){
      const a=i*TAU/7;ball(cap,Math.cos(a)*2.08*s,1.60*s,Math.sin(a)*1.80*s,.56*s,.23*s,.58*s,cream,1);
    }
    bake(cap);
  }
  return t=>caps.forEach(({cap,h},i)=>{
    const hop=t>0?Math.max(0,Math.sin(t*3.1-i*.7)):0;
    cap.position.y=h+hop*2.9;cap.rotation.z=hop*(i%2?-.22:.22);
  });
}

function storySpan(p){
  const shades=['#88a2a0','#9eb4ab'];
  const r=7.15,thick=1.35,leg=6.6,depth=1.56;
  for(const side of [-1,1]){
    box(p,side*(r+thick/2),leg/2,0,thick,leg,depth*2,shades[0]);
    cyl(p,side*(r+thick/2),.50,0,1.12,1.27,1,'#af9991',8);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16,points=[];
    for(const z of [-depth,depth])for(const [angle,rad] of [[a,r],[a,r+thick],[b,r+thick],[b,r]])
      points.push([Math.cos(angle)*rad,leg+Math.sin(angle)*rad,z]);
    poly(p,points,shades[i%2],[0,1,2,0,2,3,4,5,6,4,6,7,0,3,7,0,7,4,1,2,6,1,6,5,0,1,5,0,5,4,3,2,6,3,6,7]);
  }
  {
    // The continuous walkway, rail and spandrels make the river crossing legible at a distance.
    box(p,0,15.05,-.28,24,.72,3.3,'#a9b6a3');
    for(const z of [-1.53,1.30]){
      box(p,0,16.65,z,24,.22,.22,'#a97657');
      for(let i=-12;i<=12;i+=2)box(p,i,15.85,z,.17,1.66,.17,'#c8a074');
    }
    for(const sign of [-1,1]){
      // Timber approaches descend from the stone span onto each riverbank.
      const angle=-sign*Math.atan2(11.5,20),length=Math.hypot(20,11.5);
      box(p,sign*22,9.3,-.28,length,.69,3.3,'#b6977e').rotation.z=angle;
      for(const z of [-1.53,1.3]){
        box(p,sign*22,10.9,z,length,.22,.22,'#a97657').rotation.z=angle;
        for(let x=14;x<=32;x+=2){
          const y=15.05-(x-12)*11.5/20;
          box(p,sign*x,y+.8,z,.17,1.65,.17,'#c8a074');
        }
      }
      for(const x of [10.6,16,22,28]){
        const h=14.7-Math.max(0,x-12)*11.5/20;
        for(const z of [-1.3,.72])box(p,sign*x,h*.5,z,.76,h,1.04,'#879d96');
      }
      for(let x=1.5;x<=8;x+=1.6){
        const bottom=leg+Math.sqrt(Math.max(0,(r+thick)**2-x*x));
        box(p,sign*x,(bottom+14.84)/2,-.28,.5,Math.max(.12,14.84-bottom),2.25,'#8fa69e');
      }
    }
  }
}
function banks(p,id){
  for(const sign of [-1,1]){
    if(id===0){
      const shed=group(p,sign*15,0,-1);
      box(shed,0,2.6,0,8.4,5.2,3.3,'#eac79b');
      const profile=[[-4.65,5,-2.1],[4.65,5,-2.1],[0,8.0,-2.1],[-4.65,5,2.1],[4.65,5,2.1],[0,8.0,2.1]];
      poly(shed,profile,'#ab6472',[0,1,2,3,5,4,0,3,5,0,5,2,1,2,5,1,5,4]);
      for(const x of [-3.2,-1.4,1.1,3.25])box(shed,x,2.6,1.7,.17,5.2,.15,'#9f795a');
      for(const x of [-2.29,2.2])box(shed,x,3.45,1.81,1.12,1.27,.15,'#ffdd93',true);
      box(shed,0,1.45,1.79,1.36,2.9,.19,'#8d6954');
    }else{
      const pal=id===1?'#8bac83':id===2?'#91aaa2':'#b0989a';
      ball(p,sign*16,-.3,-1.1,7.5,id===2?5.0:3.1,4.1,pal,1);
      if(id===1){
        for(let n=0;n<7;n++)box(p,sign*(11.8+n*1.49),2.7,.9,.26,2.28,.25,'#bf996c');
        for(const y of [2.35,3.15])box(p,sign*16.3,y,.90,9.8,.22,.19,'#d6b282');
      }
    }
  }
}

export function makeLandmark(id,buildCastle){
  const root=group(),masonry=group(root),stage=group(root);
  let animate;
  if(id===4){
    const crown=group(stage);
    buildCastle(masonry,crown);bake(crown);
    animate=t=>{crown.visible=t>0;crown.position.y=t>0?Math.abs(Math.sin(t*2.6))*2.3:0;};
  }else{
    if(id===2)storySpan(masonry);
    banks(masonry,id);
    animate=[mill,orchard,frogBridge,cottages][id](masonry,stage);
  }
  // Same golden paint drop on each destination. It shares the baked draw call.
  const sign=group(masonry,10.5,7.3,2.52);
  const outline=[[0,1.65],[-1.02,.52],[-1.28,-.24],[-1,-1.03],[-.35,-1.35],[.48,-1.28],[1.12,-.77],[1.22,-.1],[.83,.72]];
  for(const [scale,z,color] of [[1.24,0,'#503958'],[1.09,.025,'#fff2c2'],[.92,.05,'#ffb545']]){
    const points=[[0,0,z],...outline.map(([x,y])=>[x*scale,y*scale,z])];
    poly(sign,points,color,outline.flatMap((_,i)=>[0,i+1,(i+1)%outline.length+1]),true);
  }
  ball(sign,-.45,.29,.12,.19,.38,.07,cream,0,true);
  bake(masonry);
  const clear=()=>{masonry.children.forEach(mesh=>{
    mesh.material.color.set(0xffffff);mesh.material.opacity=1;mesh.material.transparent=false;mesh.material.depthWrite=true;
  });masonry.userData.veiled=false;animate(0,0);};
  clear();
  return {root,masonry,stage,animate,clear,name:names[id],word:words[id],id};
}
