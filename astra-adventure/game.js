import * as T from './vendor/three.js';
import { V,group,rand,pick,makeBat } from './model.js';
import { flightPath,buildValley,colors } from './valley.js';
import { makeSky } from './sky.js';
import { makeEffects,makePrintGeometry } from './effects.js';
import { makeTilt } from './tilt.js';
import { makeSound } from './audio.js';

const $=id=>document.getElementById(id),canvas=$('world');
function showError(text){$('error-text').textContent=text;$('error').hidden=false;}
$('reload').onclick=()=>location.reload();
try { run(); } catch(error) {showError('Pipa a besoin de WebGL 2 pour voler.');console.error(error);}
function run(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.BasicShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.background=new T.Color('#ab91b1');scene.fog=new T.FogExp2('#b8adc7',.0074);
  const camera=new T.PerspectiveCamera(55,1,.12,650),sky=makeSky(scene);
  scene.add(new T.HemisphereLight('#ffeff2','#b9b4dc',1.87));
  const sun=new T.DirectionalLight('#ffe6bd',2.28);sun.position.set(-45,72,34);scene.add(sun);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-83,right:83,top:80,bottom:-80,near:.5,far:225});
  sun.shadow.bias=-.0005;sun.shadow.normalBias=.11;sun.shadow.camera.updateProjectionMatrix();
  const {targets,landscape}=buildValley(scene);
  scene.traverse(m=>{if(m.isMesh && m.material.isMeshLambertMaterial){m.castShadow=true;m.receiveShadow=true;}});
  renderer.shadowMap.needsUpdate=true;
  const bat=makeBat();bat.rig.scale.setScalar(.88);scene.add(bat.rig);
  const effects=makeEffects(scene,camera,flightPath),audio=makeSound(),tilt=makeTilt(notify);
  const pathLength=flightPath.getLength(),stamps=[],shots=[],ray=new T.Raycaster(),printGeometry=makePrintGeometry();
  const printMats=new Map(),shotMats=new Map(),shotGeo=new T.IcosahedronGeometry(1,1);
  const eyes=V(),forward=V(),right=V(),base=V(),batPos=V(),camTarget=V(),look=V(),up=V(0,1,0);
  const finaleStart=V(),finaleForward=V(),finaleRight=V();
  const keys=new Set(),fires=new Set();
  let stickId=null,stickOrigin=[0,0],stickRange=35,joyX=0,joyY=0,inputX=0,inputY=0;
  let mode='ready',previousMode='ready',distance=0,offsetX=0,offsetY=0,bank=0,clock=0;
  let fireIn=0,trailIn=0,finalTime=0,celebrateIn=0,finishedAt=-1,shotCount=0,impactCount=0,wordTimer,statusTimer;
  let glLost=false,lastFrame=performance.now();
  function modeTo(value){mode=value;document.body.dataset.mode=value;}
  function notify(msg){
    $('status').textContent=msg;$('status').style.opacity='1';clearTimeout(statusTimer);
    statusTimer=setTimeout(()=>{$('status').style.opacity='0';},2750);
  }
  function word(msg){
    const el=$('reaction');el.textContent=msg;el.classList.remove('show');void el.offsetHeight;el.classList.add('show');
    clearTimeout(wordTimer);wordTimer=setTimeout(()=>el.classList.remove('show'),1700);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(1850000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=camera.aspect<1?67:55;camera.updateProjectionMatrix();
  }
  function palette(){
    const dots=$('palette').querySelectorAll('i');
    targets.forEach((t,i)=>{dots[i].classList.toggle('done',t.hit);dots[i].style.setProperty('--color',t.color);});
    $('palette').setAttribute('aria-label','Palette, '+targets.filter(t=>t.hit).length+' couleurs sur 5');
  }
  function begin(){
    if(mode==='ready'){modeTo('flying');audio.launch();}
  }
  $('start').onclick=begin;
  function endStick(){stickId=null;joyX=joyY=0;$('thumb').style.transform='';}
  function release(){endStick();fires.clear();keys.clear();$('paint').classList.remove('firing');}
  function pause(){
    if(mode==='paused'){modeTo(previousMode);$('break').hidden=true;lastFrame=performance.now();return;}
    if(!['ready','flying','finale'].includes(mode))return;
    release();previousMode=mode;modeTo('paused');$('break').hidden=false;
  }
  $('pause').onclick=pause;$('resume').onclick=pause;
  $('sound').onclick=()=>{
    const on=audio.toggle();$('sound').setAttribute('aria-label',on?'Couper le son':'Activer le son');
    $('sound').setAttribute('aria-pressed',String(on));$('sound').querySelector('use').setAttribute('href',on?'#speaker':'#mute');
  };
  function steer(e){
    if(e.pointerId!==stickId)return;
    let dx=(e.clientX-stickOrigin[0])/stickRange,dy=(e.clientY-stickOrigin[1])/stickRange;
    const mag=Math.hypot(dx,dy);if(mag>1){dx/=mag;dy/=mag;}
    joyX=dx;joyY=-dy;$('thumb').style.transform='translate('+dx*stickRange+'px,'+dy*stickRange+'px)';
  }
  function stickStart(e,free=false){
    if(stickId!==null||!['ready','flying'].includes(mode))return;
    begin();e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
    stickId=e.pointerId;const rect=$('stick').getBoundingClientRect();stickRange=rect.width*.34;
    stickOrigin=free?[e.clientX,e.clientY]:[rect.x+rect.width/2,rect.y+rect.height/2];steer(e);
  }
  $('stick').addEventListener('pointerdown',e=>stickStart(e));
  function fireStart(e,aim=null){
    if(!['ready','flying'].includes(mode))return;
    e.preventDefault();begin();audio.wake();e.currentTarget.setPointerCapture(e.pointerId);fires.add(e.pointerId);
    $('paint').classList.add('firing');if(fireIn<=0)fire(aim);
  }
  $('paint').addEventListener('pointerdown',e=>fireStart(e));
  canvas.addEventListener('pointerdown',e=>{
    if(e.clientX<innerWidth*.45)stickStart(e,true);
    else fireStart(e,new T.Vector2(e.clientX/innerWidth*2-1,1-2*e.clientY/innerHeight));
  });
  window.addEventListener('pointermove',steer);
  function pointerEnd(e){
    if(e.pointerId===stickId)endStick();
    fires.delete(e.pointerId);if(!fires.size)$('paint').classList.remove('firing');
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,pointerEnd);
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && ['flying','finale'].includes(mode))pause();
    lastFrame=performance.now();
  });
  window.addEventListener('keydown',e=>{
    if(e.code==='Escape'){pause();return;}
    if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(e.code)||!['ready','flying'].includes(mode))return;
    if(e.code==='Space' && document.activeElement instanceof HTMLButtonElement && document.activeElement!==$('paint'))return;
    e.preventDefault();begin();keys.add(e.code);
    if(e.code==='Space' && !e.repeat && fireIn<=0)fire();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function replay(){
    release();distance=offsetX=offsetY=bank=fireIn=shotCount=impactCount=finalTime=0;finishedAt=-1;
    inputX=inputY=0;effects.clear();
    for(const a of shots)a.mesh.removeFromParent();shots.length=0;
    for(const m of stamps)m.removeFromParent();stamps.length=0;
    for(const t of targets){
      t.hit=false;t.pulse=t.excited=t.phase=0;t.surprise.visible=false;
      t.root.rotation.set(0,0,0);t.moving.rotation.set(0,0,0);t.moving.position.copy(t.initMoving);
      t.base.traverse(m=>{if(m.userData.original){
        m.geometry.attributes.color.array.set(m.userData.original);m.geometry.attributes.color.needsUpdate=true;
      }});
    }
    palette();$('finish').hidden=true;$('reaction').classList.remove('show');modeTo('ready');begin();pose(0,true);
  }
  $('again').onclick=replay;
  function pose(dt,snap=false){
    if(mode==='finale'||mode==='won'){
      const travel=Math.min(finalTime,6)*4.7;
      base.copy(finaleStart).addScaledVector(finaleForward,travel);
      base.y+=Math.sin(Math.min(finalTime/6,1)*Math.PI)*1.8;
      forward.copy(finaleForward);right.copy(finaleRight);
    }else{
      const u=(distance%pathLength)/pathLength;
      flightPath.getPointAt(u,base);flightPath.getTangentAt(u,forward);forward.y=0;forward.normalize();
      right.crossVectors(forward,up).normalize();
    }
    const entry=Math.hypot(base.x+3.8,(base.z-16)*.72);
    const courtyard=Math.hypot(base.x-1,(base.z+25)*.72);
    const freedom=T.MathUtils.smoothstep(Math.min(entry,courtyard),5,16);
    const sideOffset=offsetX*(.29+.71*freedom),lift=offsetY*(.18+.82*freedom);
    batPos.copy(base).addScaledVector(right,sideOffset);
    batPos.y+=lift-.65*(1-freedom)+.12*Math.sin(clock*2.2);
    bat.rig.position.copy(batPos);bat.rig.rotation.order='YXZ';
    bat.rig.rotation.y=Math.atan2(-forward.x,-forward.z);
    bat.rig.rotation.z=bank;bat.rig.rotation.x=.07+inputY*.19+Math.cos(clock*3.7)*.035;
    const flap=Math.sin(clock*5.7)*.18+.08;
    bat.wings[0].rotation.z=-flap;bat.wings[1].rotation.z=flap;bat.tails.rotation.y=Math.sin(clock*6)*.18;
    const back=camera.aspect<1?11.5:9.1;
    camTarget.copy(base).addScaledVector(forward,-back).addScaledVector(right,sideOffset*.75);
    camTarget.y+=2.42+lift*.72-1.18*(1-freedom);
    if(snap)eyes.copy(camTarget);else eyes.lerp(camTarget,1-Math.exp(-dt*6.8));
    camera.position.copy(eyes);
    look.copy(base).addScaledVector(forward,19).addScaledVector(right,sideOffset*.58);look.y+=1.35+lift*.6-.65*(1-freedom);
    camera.up.copy(up);camera.lookAt(look);camera.rotateZ(bank*.085);camera.updateMatrixWorld();
    sky.position.copy(camera.position);bat.rig.updateWorldMatrix(true,false);
  }
  function bestTarget(aim){
    let best=null,bestCost=Infinity;
    for(const t of targets){
      const delta=V().subVectors(t.at,batPos),ahead=delta.dot(forward),d=delta.length(),screen=t.at.clone().project(camera);
      if(ahead<2 || d>47 || screen.z>1 || Math.abs(screen.x)>1.18 || Math.abs(screen.y)>1.1)continue;
      if(aim && aim.distanceTo(screen)>.53)continue;
      const cost=aim?aim.distanceTo(screen)*55+d*.12:(t.hit?38:0)+d+Math.abs(delta.dot(right))*.5;
      if(cost<bestCost){best=t;bestCost=cost;}
    }
    return best;
  }
  function fire(aim=null){
    if(mode!=='flying')return;
    shotCount++;fireIn=.36;
    const target=bestTarget(aim),from=batPos.clone().addScaledVector(forward,.64);from.y+=.20;
    const end=V(),norm=V(0,1,0);
    let print=true;
    if(target){
      end.copy(target.at).add(V(rand(-.55,.55),rand(-.45,.45),0));
      ray.set(from,V().subVectors(end,from).normalize());ray.far=53;
      const hits=ray.intersectObjects([target.base,target.moving],true);
      if(hits.length){const h=hits[0];end.copy(h.point);norm.copy(h.face.normal).transformDirection(h.object.matrixWorld);}
      else {norm.copy(forward).negate();print=false;}
    }else{
      if(aim)ray.setFromCamera(aim,camera);
      else ray.set(from,forward.clone().addScaledVector(right,inputX*.28+rand(-.08,.08)).add(V(0,-.42+inputY*.18,0)).normalize());
      ray.far=60;const hit=ray.intersectObject(landscape,true)[0];
      if(hit){end.copy(hit.point);norm.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);}
      else{end.copy(ray.origin).addScaledVector(ray.direction,31);print=false;}
    }
    const color=target&&!target.hit?target.color:colors[(shotCount-1)%colors.length];
    if(!shotMats.has(color))shotMats.set(color,new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.25}));
    const glob=new T.Mesh(shotGeo,shotMats.get(color));glob.scale.setScalar(.39);scene.add(glob);glob.position.copy(from);
    shots.push({mesh:glob,from,end,norm,target,color,print,age:0,life:.20+Math.min(.47,from.distanceTo(end)/76),trail:0});
    audio.splat();
  }
  function tint(t){
    const to=new T.Color(t.color);
    t.base.traverse(m=>{
      if(!m.isMesh||m.material.isMeshBasicMaterial)return;
      const attr=m.geometry.attributes.color;
      m.userData.original??=attr.array.slice();
      for(let i=0;i<attr.count;i++){
        const c=new T.Color().fromBufferAttribute(attr,i).lerp(to,.53);
        attr.setXYZ(i,c.r,c.g,c.b);
      }
      attr.needsUpdate=true;
    });
  }
  function impact(a){
    impactCount++;effects.burst(a.end,a.color,!!a.target);
    if(a.print){
      if(!printMats.has(a.color))printMats.set(a.color,new T.MeshBasicMaterial({color:a.color,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
      const s=new T.Mesh(printGeometry,printMats.get(a.color));s.position.copy(a.end).addScaledVector(a.norm,.025);
      s.quaternion.setFromUnitVectors(V(0,0,1),a.norm);s.rotateZ(rand(-3,3));s.scale.setScalar(rand(.85,1.35));
      if(a.target){scene.add(s);a.target.root.attach(s);}else scene.add(s);
      stamps.push(s);if(stamps.length>58)stamps.shift().removeFromParent();
    }
    if(!a.target)return;
    const t=a.target;
    if(!t.hit || t.excited<.12){
      t.pulse=1;t.excited=2.25;t.surprise.visible=true;word(t.word);audio.giggle(targets.indexOf(t));
    }
    if(!t.hit){
      t.hit=true;tint(t);palette();
      if(targets.every(o=>o.hit))finishedAt=clock+1.4;
    }
  }
  function startFinale(){
    finishedAt=-1;release();modeTo('finale');finalTime=0;celebrateIn=0;
    finaleForward.copy(forward);finaleRight.copy(right);finaleStart.copy(batPos);
    offsetX=offsetY=inputX=inputY=bank=0;
    effects.rainbow.visible=true;effects.rainbow.position.copy(finaleStart);
    effects.rainbow.rotation.y=bat.rig.rotation.y;audio.finish();
  }
  function animateTargets(dt){
    for(const t of targets){
      t.pulse=Math.max(0,t.pulse-dt*.6);t.excited=Math.max(0,t.excited-dt);t.phase+=dt;
      if(t.name==='moulin')t.moving.rotation.z-=dt*(.47+t.excited*4.8+(t.hit?.5:0));
      if(!t.hit)continue;
      const spring=Math.sin((1-t.pulse)*Math.PI*5)*t.pulse;
      if(t.name==='arche')t.root.rotation.z=spring*.10;
      if(t.name==='tour'){
        t.moving.position.y=t.initMoving.y+Math.abs(Math.sin((1-t.pulse)*Math.PI*2))*t.pulse*5;
        t.moving.rotation.z=spring*.43;
      }
      if(t.name==='château'){t.root.rotation.z=spring*.065;t.surprise.position.y=4.1+.65*Math.sin(clock*3.4);}
      if(t.name==='bosquet'){
        t.moving.rotation.z=spring*.35;t.surprise.position.y=Math.abs(spring)*1.4;
        if(t.excited>1 && Math.random()<dt*12)effects.particle(1,t.at,V(rand(-2,2),rand(3,5),rand(-2,2)),'#ffe2a3',.4,1.25,6);
      }
    }
  }
  function frame(now){
    if(glLost)return;
    const dt=Math.max(0,Math.min(.16,(now-lastFrame)/1000));lastFrame=now;
    tilt.update(dt);
    if(mode!=='paused' && !document.hidden){
      clock+=dt;
      if(mode==='flying'){
        const sx=stickId!==null?joyX:tilt.state.x,sy=stickId!==null?joyY:tilt.state.y;
        inputX=keys.has('ArrowRight')?1:keys.has('ArrowLeft')?-1:sx;
        inputY=keys.has('ArrowUp')?1:keys.has('ArrowDown')?-1:sy;
        const spring=1-Math.exp(-dt*2.2);
        offsetX+=(inputX*4.0-offsetX)*spring;offsetY+=(inputY*2.85-offsetY)*spring;
        bank+=(-inputX*.41-bank)*spring;
        distance+=dt*(7.3-inputY*.7);
      }
      if(mode==='finale'||mode==='won'){
        finalTime+=dt;celebrateIn-=dt;
        if(celebrateIn<=0){
          const p=batPos.clone().addScaledVector(forward,rand(8,24)).addScaledVector(right,rand(-12,12));p.y+=rand(2,10);
          effects.fireworks(p);celebrateIn=mode==='won'?.85:.35;
        }
        if(finalTime>4.5 && mode==='finale'){modeTo('won');$('finish').hidden=false;}
      }
      pose(dt);animateTargets(dt);
      fireIn=Math.max(0,fireIn-dt);
      if((fires.size||keys.has('Space'))&&fireIn<=0)fire();
      for(let i=shots.length-1;i>=0;i--){
        const a=shots[i];a.age+=dt;a.trail-=dt;const t=Math.min(1,a.age/a.life);
        a.mesh.position.lerpVectors(a.from,a.end,t);a.mesh.position.y+=2.4*Math.sin(t*Math.PI);
        a.mesh.scale.setScalar(.33+.22*Math.sin(t*Math.PI));
        if(a.trail<=0){effects.particle(1,a.mesh.position,V(0,.15,0),a.color,.18,.30,1);a.trail=.035;}
        if(t>=1){impact(a);a.mesh.removeFromParent();shots.splice(i,1);}
      }
      if(finishedAt>=0 && clock>=finishedAt && mode==='flying')startFinale();
      trailIn-=dt;
      if(trailIn<=0){
        trailIn=.075;
        for(const side of [-1,1]){
          const p=batPos.clone().addScaledVector(right,side*rand(1.35,2.35)).addScaledVector(forward,-rand(.3,1.1));
          p.y+=rand(-.2,.2);
          const party=mode==='finale'||mode==='won';
          effects.particle(party?2:0,p,forward.clone().multiplyScalar(-rand(1.5,3)).add(V(0,-.3,0)),party?pick(colors):'#ffe7ae',rand(.035,.095)*(party?2.4:1),rand(.45,.9),.4);
        }
      }
      effects.update(dt,clock,batPos,forward);
    }
    if(!document.hidden && mode!=='paused')renderer.render(scene,camera);
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();glLost=true;release();showError('Le décor doit être rechargé.');});
  // A snapshot only. Input and progression stay inside the game loop.
  Object.defineProperty(window,'pipaFlight',{value:()=>({
    mode,distance,offsetX,offsetY,inputX,inputY,shots:shotCount,impacts:impactCount,prints:stamps.length,
    painted:targets.filter(t=>t.hit).map(t=>t.name),tilt:{...tilt.state},finalTime,
    calls:renderer.info.render.calls,triangles:renderer.info.render.triangles
  })});
  window.addEventListener('resize',resize);resize();palette();pose(0,true);requestAnimationFrame(frame);
}
