/* Project gravity into the screen plane before subtracting the neutral pose. */
(() => {
  'use strict';
  const rad=Math.PI/180;
  function screenGravity(beta,gamma,angle) {
    const side=Math.cos(beta*rad)*Math.sin(gamma*rad),forward=Math.sin(beta*rad);
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
    return {x:side*c+forward*s,y:forward*c-side*s};
  }
  function tiltAxis(v){return Math.sign(v)*Math.min(1,Math.max(0,(Math.abs(v)-.055)/.34));}
  function createTilt(env,onChange) {
    let status='off', neutral=null,raw={x:0,y:0},filtered={x:0,y:0};
    let lastAngle=null,lastTime=0,watchdog=0,session=0;
    function reset(){neutral=null;raw={x:0,y:0};filtered={x:0,y:0};}
    function change(next){status=next;onChange(status);}
    function stop(next='off'){
      session++;env.removeEventListener('deviceorientation',sample);
      env.clearTimeout(watchdog);reset();change(next);
    }
    function angle(){
      const orientation=env.screen?.orientation;
      if(Number.isFinite(orientation?.angle))return orientation.angle;
      return Number.isFinite(env.orientation)?env.orientation:0;
    }
    function landscape(){return env.matchMedia('(orientation: landscape)').matches;}
    function sample(e){
      if(!landscape()){stop('portrait');return;}
      if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
      const a=angle();
      if(a!==lastAngle){reset();lastAngle=a;}
      const g=screenGravity(e.beta,e.gamma,a);
      if(!neutral){neutral=g;change('active');}
      lastTime=env.performance.now();env.clearTimeout(watchdog);
      raw={x:tiltAxis(g.x-neutral.x),y:tiltAxis(g.y-neutral.y)};
    }
    function awaitSample(){
      reset();lastAngle=angle();change('waiting');
      env.clearTimeout(watchdog);
      watchdog=env.setTimeout(()=>{if(status==='waiting')stop('unavailable');},2400);
    }
    async function enable(){
      if(status==='pending'||status==='waiting'||status==='active')return;
      if(!env.isSecureContext||env.location.protocol!=='https:'){stop('https');return;}
      if(!landscape()){stop('portrait');return;}
      const device=env.DeviceOrientationEvent;
      if(typeof device!=='function'){stop('unavailable');return;}
      const id=++session;
      try {
        // iOS requires this call in the original button activation, before any await.
        let permission='granted';
        if(typeof device.requestPermission==='function'){
          const response=device.requestPermission();
          change('pending');permission=await response;
        }
        if(session!==id)return;
        if(permission!=='granted'){stop('denied');return;}
        if(!landscape()){stop('portrait');return;}
        awaitSample();env.addEventListener('deviceorientation',sample);
      }catch{if(session===id)stop('denied');}
    }
    function read(dt){
      if(status!=='active'&&status!=='waiting')return {x:0,y:0};
      if(!landscape()){stop('portrait');return {x:0,y:0};}
      if(lastAngle!==angle())awaitSample();
      if(status==='active'&&env.performance.now()-lastTime>2500){stop('unavailable');return {x:0,y:0};}
      const k=1-Math.exp(-Math.max(0,dt)/.14);
      filtered.x+=(raw.x-filtered.x)*k;filtered.y+=(raw.y-filtered.y)*k;
      return {...filtered};
    }
    return {enable,stop,read,recenter:()=>{if(status==='active')awaitSample();},get status(){return status;}};
  }
  const api={screenGravity,tiltAxis,createTilt};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.ChromaTilt=api;
})();
