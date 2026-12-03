import * as T from './vendor/three.js';
import {group,V,TAU,rand,pick} from './model.js';
import {colors} from './valley.js';

function starShape(){
  const s=new T.Shape();s.moveTo(0,1);s.quadraticCurveTo(.10,.12,.67,0);s.quadraticCurveTo(.11,-.12,0,-1);
  s.quadraticCurveTo(-.11,-.12,-.67,0);s.quadraticCurveTo(-.10,.12,0,1);return new T.ShapeGeometry(s,5);
}
export function makeEffects(scene,camera,path){
  const starGeo=starShape(),blobGeo=new T.IcosahedronGeometry(1,1);
  const kinds=[
    [starGeo,160],[blobGeo,230],[new T.PlaneGeometry(1,.48),480]
  ];
  const effects=kinds.map(([geo,count],i)=>{
    const material=new T.MeshBasicMaterial({side:T.DoubleSide});
    const inst=new T.InstancedMesh(geo,material,count);inst.count=0;inst.frustumCulled=false;
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(inst);return {inst,count,items:[]};
  });
  const dummy=new T.Object3D(),c=new T.Color();
  function particle(kind,pos,vel,color,size,life,gravity){
    const bucket=effects[kind];if(bucket.items.length>=bucket.count)bucket.items.shift();
    bucket.items.push({pos:pos.clone(),vel,color,size,life,remaining:life,gravity,spin:rand(-5,5),rot:rand(0,TAU)});
  }
  const pathDots=group(scene),sparks=[];
  for(let i=0;i<58;i++){
    const u=i/58,pt=path.getPointAt(u);
    pt.x+=Math.sin(i*1.9)*.6;pt.y-=.48+.3*Math.sin(i*2);
    const m=new T.Mesh(starGeo,new T.MeshBasicMaterial({color:i%4===0?'#fff2a1':'#ffdc8e',side:T.DoubleSide}));
    m.position.copy(pt);pathDots.add(m);sparks.push(m);
  }
  const rainbow=group(scene),bands=['#ff8c98','#ffb784','#ffdf86','#9ee69d','#7bd9cf','#91c6f6','#c1a5ed'];
  for(let a=0;a<3;a++)for(let i=0;i<bands.length;i++){
    const geo=new T.RingGeometry(10+i*.48,10+(i+1)*.48,84,1,0,Math.PI);
    const ribbon=new T.Mesh(geo,new T.MeshBasicMaterial({color:bands[i],side:T.DoubleSide,fog:false}));
    ribbon.position.set(0,-6,-16-a*14);ribbon.scale.setScalar(1+a*.11);rainbow.add(ribbon);
  }
  rainbow.visible=false;
  function burst(pos,color,big=false){
    for(let i=0;i<(big?32:16);i++){
      const v=V(rand(-6,6),rand(-2,7),rand(-5,5));
      particle(i%4===0?0:1,pos,v,i%4===0?'#fff1af':color,rand(.13,.44)*(big?1.4:1),rand(.48,1.05),8);
    }
  }
  return {particle,burst,rainbow,
    clear(){effects.forEach(e=>{e.items.length=0;e.inst.count=0;});rainbow.visible=false;},
    fireworks(pos){for(let i=0;i<55;i++)particle(i%4===0?0:2,pos,V(rand(-7,7),rand(-1,9),rand(-5,5)),pick(colors),rand(.16,.5),rand(1.2,2.6),4.5);},
    update(dt,time,batPos,forward){
      for(let i=0;i<sparks.length;i++){
        const m=sparks[i],dist=m.position.distanceTo(batPos),facing=V().subVectors(m.position,batPos).dot(forward);
        m.visible=dist<55 && facing>3 && !rainbow.visible;
        if(!m.visible)continue;
        m.quaternion.copy(camera.quaternion);
        m.scale.setScalar((i%3===0?.22:.12)*(1+.19*Math.sin(time*2.7+i)));
      }
      effects.forEach(({inst,items},kind)=>{
        let n=0;
        for(let i=items.length-1;i>=0;i--){
          const a=items[i];a.remaining-=dt;
          if(a.remaining<=0){items[i]=items[items.length-1];items.pop();continue;}
          a.vel.y-=a.gravity*dt;a.pos.addScaledVector(a.vel,dt);a.rot+=a.spin*dt;
          dummy.position.copy(a.pos);dummy.quaternion.copy(camera.quaternion);
          dummy.rotateZ(a.rot);if(kind===2)dummy.rotateY(a.rot*1.3);
          const size=a.size*Math.min(1,a.remaining*3);dummy.scale.setScalar(size);dummy.updateMatrix();
          inst.setMatrixAt(n,dummy.matrix);inst.setColorAt(n,c.set(a.color));n++;
        }
        inst.count=n;inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
      });
    }
  };
}

// Paint prints have an irregular silhouette and satellite drops.
export function makePrintGeometry(){
  const shape=new T.Shape(),n=60;
  for(let i=0;i<=n;i++){
    const a=i/n*TAU,r=.78+.14*Math.sin(a*5+.6)+.11*Math.cos(a*8);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
  }
  const drops=[shape];
  for(const [x,y,r] of [[.98,.43,.13],[-.40,-.94,.13],[-.91,.61,.095],[1.1,.24,.062]]){
    const s=new T.Shape();s.absarc(x,y,r,0,TAU,false);drops.push(s);
  }
  return new T.ShapeGeometry(drops,7);
}
