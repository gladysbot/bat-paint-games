// The screen mapping, response curve, smoothing and calibration match claude-motion.
export function makeTilt(notify) {
  const button=document.querySelector('#tilt'), center=document.querySelector('#recenter');
  const state={status:'off',x:0,y:0,events:0,received:0};
  let active=false,neutral=null,samples=[],targetX=0,targetY=0,generation=0,last=0,deadline=0;
  const angle=()=>((screen.orientation?.angle ?? window.orientation ?? 0)%360+360)%360;
  function axes(beta,gamma,a){
    if(a===90)return [beta,gamma];
    if(a===270)return [-beta,-gamma];
    if(a===180)return [-gamma,beta];
    return [gamma,-beta];
  }
  function curve(value,base){
    const diff=((value-base+540)%360)-180;
    return Math.sign(diff)*Math.min(1,Math.max(0,(Math.abs(diff)-3.5)/(20-3.5)));
  }
  function status(value){
    state.status=value;button.setAttribute('aria-pressed',String(active));center.hidden=!active;
    button.setAttribute('aria-label',active?'Arrêter l’inclinaison':'Diriger en inclinant le téléphone');
  }
  function clear(){targetX=targetY=state.x=state.y=0;neutral=null;samples=[];}
  function off(value,msg){
    active=false;generation++;clear();window.removeEventListener('deviceorientation',read);
    status(value);if(msg)notify(msg);
  }
  function recenter(){
    if(!active)return;
    clear();deadline=performance.now()+3000;status('calibrating');notify('Tiens le téléphone comme pour voler…');
  }
  function read(e){
    state.received++;
    if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
    last=performance.now();state.events++;
    const a=angle(),pair=axes(e.beta,e.gamma,a);
    if(neutral&&neutral.angle!==a)recenter();
    if(!neutral){
      samples.push(pair);if(samples.length<12)return;
      const av=[0,1].map(i=>{
        const s=samples.reduce((n,v)=>n+Math.sin(v[i]*Math.PI/180),0)/samples.length;
        const c=samples.reduce((n,v)=>n+Math.cos(v[i]*Math.PI/180),0)/samples.length;
        return {angle:Math.atan2(s,c)*180/Math.PI,strength:Math.hypot(s,c)};
      });
      samples=[];
      if(av.some(v=>v.strength<.85))return;
      neutral={x:av[0].angle,y:av[1].angle,angle:a};
      status('active');notify('C’est prêt ! Penche doucement.');return;
    }
    if(state.status==='stale'){status('active');notify('Inclinaison prête !');}
    targetX=curve(pair[0],neutral.x);targetY=curve(pair[1],neutral.y);
  }
  button.addEventListener('click',async()=>{
    if(state.status==='asking')return;
    if(active){off('off','Manette prête !');return;}
    if(!window.isSecureContext || !window.DeviceOrientationEvent){
      off('unavailable','Inclinaison indisponible. Utilise la manette.');return;
    }
    const gen=++generation;
    try{
      if(typeof DeviceOrientationEvent.requestPermission==='function'){
        status('asking');
        const result=await DeviceOrientationEvent.requestPermission();
        if(gen!==generation)return;
        if(result!=='granted'){off('denied','Utilise la manette pour voler.');return;}
      }
    }catch{off('denied','Utilise la manette pour voler.');return;}
    active=true;state.events=state.received=0;last=0;
    window.addEventListener('deviceorientation',read);recenter();
  });
  center.addEventListener('click',recenter);
  window.addEventListener('orientationchange',recenter);
  screen.orientation?.addEventListener('change',recenter);
  return {state,update(dt){
    if(!active)return;
    const now=performance.now();
    if(!neutral && now>deadline){off('unavailable','Capteur silencieux. La manette est prête.');return;}
    if(neutral && state.status==='active' && now-last>2000){
      targetX=targetY=state.x=state.y=0;status('stale');notify('Capteur silencieux. Utilise la manette.');
    }
    const k=1-Math.exp(-8*dt);state.x+=(targetX-state.x)*k;state.y+=(targetY-state.y)*k;
  }};
}
