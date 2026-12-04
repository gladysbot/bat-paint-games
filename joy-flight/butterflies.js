import * as T from './vendor/three.js';
import {V} from './model.js';

// Paper cutouts. Adjacent panels share edges, so a wing shows its pattern on both faces.
function paper(draw){
  const pos=[],col=[],tint=new T.Color();
  function fan(points,color){
    tint.set(color);
    for(let i=1;i<points.length-1;i++)for(const p of [points[0],points[i],points[i+1]]){
      pos.push(p[0],p[1],p[2]??0);col.push(tint.r,tint.g,tint.b);
    }
  }
  draw(fan);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
}
function wings(fan){
  const edge=[[0,.22],[.52,.83],[1.16,1.05],[1.38,.92],[1.28,.53],[1.02,.16],[.73,-.03],[1.02,-.16],[.91,-.46],[.55,-.71],[.31,-.58],[0,-.17]];
  const center=[.25,.04,.05];
  for(let i=0;i<edge.length-1;i++){
    const a=edge[i],b=edge[i+1];
    const inset=p=>[center[0]+(p[0]-center[0])*.79,center[1]+(p[1]-center[1])*.79,.025];
    fan([center,inset(a),inset(b)],['#ffb4d5','#ff8ca8','#ffd174','#fff5a2','#ffc977','#ffddaa','#a3e6ee','#89def2','#b9acff','#e1b5ef','#fba8bc'][i]);
    fan([inset(a),a,b,inset(b)],i%3===1?'#fff0c4':'#67416c');
  }
}
function face(fan){
  const oval=(x,y,w,h,z,c)=>fan(Array.from({length:12},(_,i)=>[x+w*Math.cos(i*Math.PI/6),y+h*Math.sin(i*Math.PI/6),z]),c);
  for(const s of [-1,1]){
    fan([[s*.04,.29],[s*.27,.66],[s*.32,.71],[s*.29,.61],[s*.11,.25]],'#4b3756');
    oval(s*.31,.68,.054,.054,.02,'#ffe091');
  }
  oval(0,-.11,.16,.41,.09,'#634268');oval(0,.15,.23,.22,.11,'#563455');
  for(const s of [-1,1]){oval(s*.092,.19,.076,.087,.13,'#fff6d8');oval(s*.08,.20,.035,.046,.15,'#352844');}
  fan([[-.068,.092],[.072,.094],[.024,.045],[-.023,.043]],'#ffba9a');
}
const ease=t=>t*t*(3-2*t);
export function makeButterflies(scene){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const wing=paper(wings).attributes,body=paper(face).attributes;
  const stride=wing.position.count*2+body.position.count;
  const geometry=new T.BufferGeometry(),capacity=stride*6;
  const points=new T.Float32BufferAttribute(new Float32Array(capacity*3),3);
  const tints=new T.Float32BufferAttribute(new Float32Array(capacity*3),3);
  geometry.setAttribute('position',points.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',tints.setUsage(T.DynamicDrawUsage));geometry.setDrawRange(0,0);
  const school=new T.Mesh(geometry,material);school.frustumCulled=false;scene.add(school);
  const pose=new T.Object3D(),color=new T.Color(),origin=V(),home=V(),pos=V(),vertex=V();
  const lastInk=Array(6).fill(null);
  // One small dynamic batch uses the same vertex-color shader as the baked landscape.
  function writePart(part,first,tint,changed){
    for(let j=0;j<part.position.count;j++){
      vertex.fromBufferAttribute(part.position,j).applyMatrix4(pose.matrix);
      points.setXYZ(first+j,vertex.x,vertex.y,vertex.z);
      if(changed)tints.setXYZ(first+j,part.color.getX(j)*tint.r,part.color.getY(j)*tint.g,part.color.getZ(j)*tint.b);
    }
    if(changed)tints.needsUpdate=true;
  }
  const flock=Array.from({length:5},(_,i)=>({from:V(),current:V(),start:V(),fetch:false,age:3,ink:'#ffffff',side:i%2?-1:1}));
  let count=0,next=0,cooldown=0,visits=0,loopAge=3,loopCount=0;
  function show(i,p,size,roll,flap,ink){
    pose.position.copy(p);pose.scale.setScalar(size);
    const changed=ink!==lastInk[i];lastInk[i]=ink;
    pose.rotation.set(0,0,roll,'ZXY');pose.updateMatrix();
    writePart(body,i*stride,color.set('#ffffff'),changed);
    color.set(ink);
    for(let side=0;side<2;side++){
      pose.rotation.y=side?Math.PI-flap:flap;pose.updateMatrix();
      writePart(wing,i*stride+body.position.count+side*wing.position.count,color,changed);
    }
  }
  return {
    clear(){count=next=cooldown=visits=loopCount=0;loopAge=3;geometry.setDrawRange(0,0);},
    get count(){return count;},get visits(){return visits;},get loops(){return loopCount;},
    tumble(){if(count && loopAge>2){loopAge=0;loopCount++;return true;}return false;},
    greet(p){if(!count){count=1;const b=flock[0];b.from.copy(p);b.start.copy(p);b.current.copy(p);b.age=0;b.fetch=false;flock[0].ink='#fff3c9';}},
    splash(at,ink,gifts){
      const newborn=gifts>count;
      if(!newborn && cooldown>0 && !gifts)return;
      const i=newborn?count++:next++%Math.max(1,count);
      const b=flock[i];b.start.copy(b.current);b.from.copy(at);b.age=0;b.fetch=!newborn;b.ink=ink;cooldown=2.8;visits++;
    },
    update(dt,time,bat,bank,vy,finalTime,party,ready){
      cooldown-=dt;loopAge+=dt;
      let shown=count;
      for(let i=0;i<count;i++){
        const b=flock[i];b.age+=dt;
        const beat=time*2.7+i*2.2;
        home.set(bat.x+b.side*(2.45+Math.floor(i/2)*1.28)+Math.sin(beat*.68)*.37,
          bat.y+1.23+Math.sin(beat)*.48+i*.16+bank*b.side*2.2,
          bat.z-2.7-i*1.35+.43*Math.cos(beat));
        if(party){
          const angle=i*Math.PI*2/5+time*.87;
          home.set(bat.x+Math.cos(angle)*5.45,bat.y+3+Math.sin(angle)*2.8,bat.z-10+Math.sin(angle)*1.8);
        }
        if(ready){
          home.set(bat.x+1.6,bat.y+1.24+.08*Math.sin(beat),bat.z+.08);
        }
        // Come home from the child's actual splash, then hover and bank beside the rider.
        const travel=b.fetch?.48:0;
        const k=Math.max(0,Math.min(1,(b.age-travel)/1.45)),arc=Math.sin(Math.PI*k);
        pos.lerpVectors(b.from,home,ease(k));pos.y+=arc*2.8;pos.x+=b.side*arc*1.5;
        if(b.fetch && b.age<travel)pos.lerpVectors(b.start,b.from,ease(b.age/travel));
        if(ready)pos.copy(home);
        const turn=Math.min(1,loopAge/1.15)*Math.PI*2;
        pos.y+=(1-Math.cos(turn))*.67;pos.x+=b.side*Math.sin(turn)*.52;
        b.current.copy(pos);
        show(i,pos,.69+.05*Math.sin(beat),.14*Math.sin(beat)-bank*.55+vy*.023+b.side*turn,
          .42+(ready?.16:.40)*Math.sin(time*(ready?3.5:7.7)+i),b.ink);
      }
      if(party){
        const t=Math.min(1,finalTime/2.5);
        origin.set(Math.sin(finalTime*.75)*1.2,bat.y-4+ease(t)*9,bat.z-23);
        show(shown++,origin,.25+ease(t)*5.3,.085*Math.sin(time*1.8),.45+.40*Math.sin(time*3.1),'#ffffff');
      }
      geometry.setDrawRange(0,stride*shown);points.needsUpdate=true;
    }
  };
}
