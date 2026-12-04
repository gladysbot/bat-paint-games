import * as T from './vendor/three.js';
import { V,rand,pick,makeBat } from './model.js';
import { buildValley,colors } from './valley.js';
import { advance,newFlight,obstacles,touches,reachLength,startZ } from './flight.js';
import { makeSky } from './sky.js';
import { makeEffects,makePrintGeometry } from './effects.js';
import { makeTilt } from './tilt.js';
import {makeButterflies} from './butterflies.js';
import { makeSound } from './audio.js';

const journal=window.flightJournal;
const $=id=>document.getElementById(id),canvas=$('world');
function showError(text){$('error-text').textContent=text;$('error').hidden=false;}
$('reload').onclick=()=>location.reload();
try { run(); } catch(error) {journal.record('startup-error',{name:error.name});showError('Pipa a besoin de WebGL 2 pour voler.');console.error(error);}
function run(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.BasicShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.background=new T.Color('#ab91b1');scene.fog=new T.FogExp2('#b8adc7',.0074);
  const camera=new T.PerspectiveCamera(55,1,.12,650),sky=makeSky(scene);
  scene.add(new T.HemisphereLight('#ffeff2','#b9b4dc',1.87));
  const sun=new T.DirectionalLight('#ffe6bd',2.28);sun.position.set(-45,72,34);scene.add(sun);
  sun.castShadow=true;sun.shadow.mapSize.set(512,512);
  Object.assign(sun.shadow.camera,{left:-83,right:83,top:80,bottom:-80,near:.5,far:225});
  sun.shadow.bias=-.0005;sun.shadow.normalBias=.11;sun.shadow.camera.updateProjectionMatrix();
  const valley=buildValley(scene),tiles=valley.sections;
  scene.add(sun.target);
  scene.traverse(m=>{if(m.isMesh && m.material.isMeshLambertMaterial){m.castShadow=!tiles.some(t=>m.parent===t.landscape);m.receiveShadow=true;}});
  renderer.shadowMap.needsUpdate=true;
  const bat=makeBat();bat.rig.scale.setScalar(.88);scene.add(bat.rig);
  const effects=makeEffects(scene,camera),audio=makeSound(),tilt=makeTilt(notify);
  const butterflies=makeButterflies(scene);
  const stamps=[],shots=[],raycaster=new T.Raycaster(),printGeometry=makePrintGeometry();
  const printMats=new Map(),shotMats=new Map(),shotGeo=new T.IcosahedronGeometry(1,1);
  const eyes=V(),forward=V(0,0,-1),right=V(1,0,0),batPos=V(),camTarget=V(),look=V();
  let dipped=false,skyMisses=0;
  let flight=newFlight(),painted=[],lastShadowTile=-1;
  const keys=new Set(),fires=new Map();
  let stickId=null,stickOrigin=[0,0],stickRange=35,joyX=0,joyY=0,inputX=0,inputY=0;
  let mode='ready',previousMode='ready',clock=0;
  let fireIn=0,trailIn=0,finalTime=0,celebrateIn=0,finishedAt=-1,shotCount=0,impactCount=0,wordTimer,statusTimer;
  let glLost=false,contextRestored=false,lastFrame=performance.now();
  journal.connect(()=>({
    mode,phase:flight.phase,distance:Math.round(flight.distance*10)/10,
    position:[flight.x,flight.y,startZ-flight.distance].map(v=>Math.round(v*10)/10),
    gameSeconds:Math.round(clock*10)/10, passes:flight.passes,collisions:flight.collisions,
    tiles:tiles.map(t=>t.index),awakened:painted.length,shots:shotCount,impacts:impactCount,
    firing:Boolean(fires.size||keys.has('Space')),stickHeld:stickId!==null,tiltStatus:tilt.state.status,
    contextLost:glLost&&!contextRestored,sceneSuspended:glLost,audioState:audio.state(),buffer:[canvas.width,canvas.height],calls:renderer.info.render.calls,
    triangles:renderer.info.render.triangles,...renderer.info.memory,programs:renderer.info.programs.length,
    liveShots:shots.length,prints:stamps.length
  }));
  function modeTo(value){mode=value;document.body.dataset.mode=value;journal.mode(value);}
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.15,Math.sqrt(880000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=camera.aspect<1?67:55;camera.updateProjectionMatrix();
  }
  function palette(){
    const dots=$('palette').querySelectorAll('i');
    dots.forEach((dot,i)=>{dot.classList.toggle('done',i<painted.length);dot.style.setProperty('--color',colors[i]);});
    const noun=painted.length<2?' merveille réveillée':' merveilles réveillées';
    $('palette').setAttribute('aria-label',painted.length+noun+' sur 5');
  }
  function begin(){
    if(mode==='ready'){modeTo('flying');audio.launch();}
  }
  $('start').onclick=begin;
  function endStick(){stickId=null;joyX=joyY=0;$('thumb').style.transform='';}
  function release(){endStick();fires.clear();keys.clear();$('paint').classList.remove('firing');}
  function pause(){
    if(mode==='paused'){tilt.recenter();modeTo(previousMode);$('break').hidden=true;lastFrame=performance.now();return;}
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
    e.preventDefault();begin();audio.wake();e.currentTarget.setPointerCapture(e.pointerId);fires.set(e.pointerId,aim);
    $('paint').classList.add('firing');if(fireIn<=0)fire(aim);
  }
  $('paint').addEventListener('pointerdown',e=>fireStart(e));
  canvas.addEventListener('pointerdown',e=>{
    if(e.clientX<innerWidth*.45)stickStart(e,true);
    else fireStart(e,new T.Vector2(e.clientX/innerWidth*2-1,1-2*e.clientY/innerHeight));
  });
  window.addEventListener('pointermove',e=>{
    steer(e);
    const aim=fires.get(e.pointerId);
    if(aim)aim.set(e.clientX/innerWidth*2-1,1-2*e.clientY/innerHeight);
  });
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
    release();flight=newFlight();painted=[];fireIn=shotCount=impactCount=finalTime=0;finishedAt=-1;
    tilt.recenter();inputX=inputY=0;effects.clear();butterflies.clear();dipped=false;skyMisses=0;lastShadowTile=-1;
    for(const a of shots)a.mesh.removeFromParent();shots.length=0;
    for(const m of stamps)m.removeFromParent();stamps.length=0;
    valley.reset();
    palette();$('finish').hidden=true;$('reaction').classList.remove('show');modeTo('ready');begin();pose(0,true);
  }
  $('again').onclick=replay;
  function pose(dt,snap=false){
    const {x,y,distance,bank,phase,scale}=flight;
    const cruising=phase==='cruise';
    const z=startZ-distance;
    batPos.set(x,y+(cruising?.10*Math.sin(clock*2.2):0),z);
    bat.rig.position.copy(batPos);
    bat.rig.rotation.order='YXZ';
    bat.rig.rotation.set(cruising?.06+flight.vy*.027:0,0,bank,'YXZ');
    bat.rig.scale.set(scale[0]*.88,scale[1]*.88,scale[2]*.88);
    const flap=cruising||phase==='takeoff'?.13+Math.sin(clock*(cruising?6:10))*.28:-.15;
    bat.wings[0].rotation.z=-flap;bat.wings[1].rotation.z=flap;
    bat.tails.rotation.y=Math.sin(clock*6)*.18;
    const back=camera.aspect<1?10.3:8.0;
    const cameraY=phase==='cruise'?6.4+(y-6.4)*.68:phase==='slide'?flight.contactY:y;
    camTarget.set(x*.86,cameraY+2.45,z+back);
    if(snap)eyes.copy(camTarget);else eyes.lerp(camTarget,1-Math.exp(-dt*8));
    eyes.z=camTarget.z;
    camera.position.copy(eyes);look.set(x*.75,cameraY+1.0,z-16);
    camera.up.set(0,1,0);camera.lookAt(look);camera.rotateZ(bank*.07);camera.updateMatrixWorld();
    sky.position.copy(eyes);bat.rig.updateWorldMatrix(true,true);
    valley.scroll(eyes.z,tile=>{
      journal.record('recycle',{from:tile.index,distance:Math.round(distance)});
      for(let i=stamps.length-1;i>=0;i--)if(stamps[i].parent===tile.root){
        stamps[i].removeFromParent();stamps.splice(i,1);
      }
    });
    const index=Math.floor((distance+8)/reachLength);
    if(index!==lastShadowTile){
      lastShadowTile=index;
      sun.position.set(-45,72,34-index*reachLength);sun.target.position.set(0,0,-index*reachLength);
      renderer.shadowMap.needsUpdate=true;
    }
    // If a passing jamb comes between camera and rider, let it fade for that crossing.
    for(const tile of tiles){
      const occludes=obstacles(tile.index).some(a=>{
        const dz=a.z-z;
        if(dz<=0 || dz>=back+2.2)return false;
        const t=Math.min(1,dz/back);
        return touches(a,x+(eyes.x-x)*t,y+(eyes.y-y)*t,a.z);
      });
      const g=tile.masonry;
      if(Boolean(g.userData.veiled)===occludes)continue;
      g.userData.veiled=occludes;
      for(const m of g.children)if(m.isMesh){
        m.material.transparent=occludes;m.material.depthWrite=!occludes;m.material.opacity=occludes?.18:1;
        m.material.needsUpdate=true;
      }
    }
  }
  function bestTarget(aim){
    let best=null,bestCost=Infinity;
    for(const t of tiles){
      const delta=V().subVectors(t.at,batPos),ahead=delta.dot(forward),d=delta.length(),screen=t.at.clone().project(camera);
      if(ahead<1.8 || d>51 || screen.z>1 || Math.abs(screen.x)>1.12 || Math.abs(screen.y)>1.08)continue;
      const aimDistance=aim?Math.hypot(aim.x-screen.x,aim.y-screen.y):0;
      if(aim && aimDistance>.5)continue;
      const cost=aim?aimDistance*55+d*.12:(t.hit?38:0)+d;
      if(cost<bestCost){best=t;bestCost=cost;}
    }
    return best;
  }
  function fire(aim=null){
    if(mode!=='flying' || flight.phase!=='cruise')return;
    shotCount++;fireIn=.26;
    let target=bestTarget(aim);
    const from=batPos.clone().addScaledVector(forward,.64);from.y+=.20;
    const end=V(),norm=V(0,1,0);
    if(aim)raycaster.setFromCamera(aim,camera);
    else if(target){
      end.copy(target.at).add(V(rand(-.52,.52),rand(-.55,.55),0));
      if(target.hit)end.y-=2.7+1.4*Math.sin(shotCount*.87);
      raycaster.set(from,end.clone().sub(from).normalize());
    }
    else raycaster.set(from,forward.clone().addScaledVector(right,inputX*.28+rand(-.05,.05)).add(V(0,-.20+inputY*.18,0)).normalize());
    raycaster.far=56;
    const nearby=tiles.filter(t=>t.root.position.z+reachLength/2>batPos.z-58 && t.root.position.z-reachLength/2<batPos.z+10);
    const moving=new Map();
    for(const t of nearby)t.landmark.stage.traverseVisible(m=>{if(m.isMesh)moving.set(m,t);});
    const solids=nearby.flatMap(t=>[t.masonry,t.landscape]).concat([...moving.keys()]);
    let hit=raycaster.intersectObjects(solids,true)[0];
    const owner=h=>h && (moving.get(h.object) || nearby.find(t=>h.object.parent===t.masonry));
    // Prefer a direct tap on any visible part of the landmark, including its sails or hat.
    if(aim && !owner(hit) && target){
      raycaster.set(from,target.at.clone().sub(from).normalize());hit=raycaster.intersectObjects(solids,true)[0];
    }
    target=owner(hit);
    if(hit){end.copy(hit.point);norm.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);}
    else {raycaster.ray.at(35,end);skyMisses++;}
    const tile=target || nearby.find(t=>hit && t.landscape===hit.object.parent);
    const print=Boolean(hit && !moving.has(hit.object)),color=target&&!target.hit?colors[Math.min(4,painted.length)]:colors[(shotCount-1)%5];
    if(!shotMats.has(color))shotMats.set(color,new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.25}));
    const glob=new T.Mesh(shotGeo,shotMats.get(color));glob.scale.setScalar(.39);scene.add(glob);glob.position.copy(from);
    shots.push({mesh:glob,from,end,norm,target,tile,tileIndex:tile?.index,color,print,age:0,life:.20+Math.min(.47,from.distanceTo(end)/76),trail:0});
    audio.splat();
  }
  function impact(a){
    impactCount++;
    // The projectile keeps its world endpoint while scenery slots move to new reaches.
    const recycled=a.tile && a.tile.index!==a.tileIndex;
    effects.burst(a.end,a.color,Boolean(!recycled && a.target && !a.target.hit));
    if(recycled)return;
    if(a.print){
      if(!printMats.has(a.color))printMats.set(a.color,new T.MeshBasicMaterial({color:a.color,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
      const s=new T.Mesh(printGeometry,printMats.get(a.color));s.position.copy(a.end).addScaledVector(a.norm,.025);
      s.quaternion.setFromUnitVectors(V(0,0,1),a.norm);s.rotateZ(rand(-3,3));s.scale.setScalar(rand(.85,1.35));
      scene.add(s);if(a.tile)a.tile.root.attach(s);
      stamps.push(s);if(stamps.length>58)stamps.shift().removeFromParent();
    }
    if(!a.target){
      butterflies.splash(a.end,a.color,0);
      return;
    }
    const t=a.target;
    if(!t.hit && painted.length<colors.length){
      const color=colors[painted.length];t.hit=true;t.reactionAge=t.gestureAge=0;
      t.masonry.traverse(m=>{if(m.isMesh)m.material.color.lerp(new T.Color(color),.50);});
      audio.giggle(t.landmark.id);word(t.landmark.word);
      painted.push(t.index);valley.reveal(painted.length);
      butterflies.splash(a.end,color,painted.length);palette();journal.record('awakened',{tile:t.index});
      if(painted.length===colors.length)finishedAt=startZ-t.at.z+13;
    }else if(t.hit && t.gestureAge>2.8){
      t.gestureAge=.04;audio.answer(t.landmark.id);
    }
  }
  function startFinale(){
    finishedAt=-1;release();modeTo('finale');finalTime=0;celebrateIn=0;
    inputX=inputY=0;
    audio.finish();
  }
  function animateTargets(dt){
    for(const t of tiles){
      if(t.hit){t.reactionAge+=dt;t.gestureAge+=dt;}
      t.landmark.animate(t.hit?t.gestureAge:0,clock);
    }
  }
  function frame(now){
    journal.mark('sceneRAF');
    if(glLost){journal.milestone('context-lost');return;}
    journal.milestone('input');
    const dt=Math.max(0,Math.min(.16,(now-lastFrame)/1000));lastFrame=now;
    tilt.update(dt);
    if(mode!=='paused' && !document.hidden){
      journal.milestone('simulation');clock+=dt;
      if(mode==='flying'){
        const sx=stickId!==null?joyX:tilt.state.x,sy=stickId!==null?joyY:tilt.state.y;
        inputX=keys.has('ArrowRight')?1:keys.has('ArrowLeft')?-1:sx;
        inputY=keys.has('ArrowUp')?1:keys.has('ArrowDown')?-1:sy;
        // Ease past the awakening so its whole gesture fits in the approach.
        const near=tiles.some(t=>batPos.z-t.at.z>-3 && batPos.z-t.at.z<42);
        const phase=flight.phase,count=flight.collisions;
        advance(flight,dt,inputX,inputY,near);
        if(flight.phase==='cruise'){
          if(inputY<-.35 && flight.y<4.8)dipped=true;
          if(dipped && flight.vy>3 && flight.y>5.3){
            dipped=false;
            if(butterflies.tumble())audio.flutter();
          }
        }else dipped=false;
        if(phase!==flight.phase)journal.record('flight-phase',{phase:flight.phase,distance:Math.round(flight.distance)});
        if(flight.collisions>count){
          audio.bump();effects.wingPuffs(V(flight.x,flight.y,startZ-flight.distance));word('Pouf !');
        }
        if(phase==='slide' && flight.phase==='takeoff'){
          audio.launch();effects.wingPuffs(V(flight.x,flight.y-.4,startZ-flight.distance+.5));pose(0,true);
        }
      }
      if(mode==='finale'||mode==='won'){
        if(finalTime<6){
          const glide=Math.min(dt,6-finalTime);flight.distance+=glide*5;
          const k=1-Math.exp(-glide*2);flight.x*=1-k;flight.y+=(6.4-flight.y)*k;flight.bank*=1-k;
        }
        finalTime+=dt;celebrateIn-=dt;
        if(celebrateIn<=0){
          const p=batPos.clone().addScaledVector(forward,rand(8,24)).addScaledVector(right,rand(-12,12));p.y+=rand(2,10);
          effects.fireworks(p);celebrateIn=mode==='won'?2.8:1.35;
        }
        if(finalTime>4.5 && mode==='finale'){modeTo('won');$('finish').hidden=false;}
      }
      pose(dt);animateTargets(dt);
      fireIn=Math.max(0,fireIn-dt);
      if((fires.size||keys.has('Space'))&&fireIn<=0)fire(fires.values().next().value);
      for(let i=shots.length-1;i>=0;i--){
        const a=shots[i];a.age+=dt;a.trail-=dt;const t=Math.min(1,a.age/a.life);
        a.mesh.position.lerpVectors(a.from,a.end,t);a.mesh.position.y+=2.4*Math.sin(t*Math.PI);
        a.mesh.scale.setScalar(.33+.22*Math.sin(t*Math.PI));
        if(a.trail<=0){effects.particle(1,a.mesh.position,V(0,.15,0),a.color,.18,.30,1);a.trail=.035;}
        if(t>=1){impact(a);a.mesh.removeFromParent();shots.splice(i,1);}
      }
      if(finishedAt>=0 && flight.distance>=finishedAt && flight.phase==='cruise' && mode==='flying')startFinale();
      trailIn-=dt;
      if(trailIn<=0 && !['flatten','slide'].includes(flight.phase)){
        trailIn=.075;
        for(const side of [-1,1]){
          const p=batPos.clone().addScaledVector(right,side*rand(1.35,2.35)).addScaledVector(forward,-rand(.3,1.1));
          p.y+=rand(-.2,.2);
          const party=mode==='finale'||mode==='won';
          effects.particle(party?2:0,p,forward.clone().multiplyScalar(-rand(1.5,3)).add(V(0,-.3,0)),party?pick(colors):Math.abs(flight.vy)>2?(flight.vy>0?'#ffdb85':'#a8ece5'):'#ffe7ae',rand(.035,.095)*(party?2.4:1+Math.abs(flight.vy)*.12),rand(.45,.9),.4);
        }
      }
      butterflies.greet(batPos);
      butterflies.update(dt,clock,batPos,flight.bank,flight.vy,finalTime,mode==='won'||mode==='finale',mode==='ready');
      effects.update(dt,clock,batPos,forward);journal.mark('simulated');
    }
    if(!document.hidden && mode!=='paused'){
      journal.milestone('render');renderer.render(scene,camera);journal.mark('rendered');
    }
    journal.milestone('awaiting-frame');
    requestAnimationFrame(frame);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();glLost=true;contextRestored=false;release();showError('Le décor est arrêté. Enregistre le journal avant de réessayer.');});
  canvas.addEventListener('webglcontextrestored',()=>{contextRestored=true;});
  // A snapshot only. Input and progression stay inside the game loop.
  Object.defineProperty(window,'pipaFlight',{value:()=>({
    mode,flightTime:clock,distance:flight.distance,worldZ:startZ-flight.distance,x:flight.x,y:flight.y,inputX,inputY,
    butterflies:butterflies.count,splashVisits:butterflies.visits,skyMisses,swoopLoops:butterflies.loops,riverBands:painted.length,phase:flight.phase,age:flight.age,scale:flight.scale.slice(),passes:flight.passes,collisions:flight.collisions,
    contact:flight.lastContact?{...flight.lastContact}:null,shots:shotCount,impacts:impactCount,prints:stamps.length,
    painted:painted.slice(),landmarks:tiles.map(t=>{
      const onScreen=t.at.clone().project(camera);
      return {name:t.landmark.name,id:t.landmark.id,index:t.index,awake:t.hit,age:t.reactionAge,
        visible:onScreen.z>=-1 && onScreen.z<=1 && Math.abs(onScreen.x)<.94 && Math.abs(onScreen.y)<.94};
    }),tilt:{...tilt.state},finalTime,
    resources:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs.length,liveShots:shots.length,tiles:tiles.length},
    calls:renderer.info.render.calls,triangles:renderer.info.render.triangles
  })});
  window.addEventListener('resize',resize);resize();palette();pose(0,true);requestAnimationFrame(frame);
}
