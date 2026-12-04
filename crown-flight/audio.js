export function makeSound(onChange){
  let context,master,enabled=true,attempt=null,unavailable=false,resting=false;
  const voices=new Set();
  function cancelAttempt(){
    if(attempt)clearTimeout(attempt.timer);
    attempt=null;
  }
  function closeContext(){
    cancelAttempt();
    const old=context;context=master=null;
    old?.close().catch(()=>{});
  }
  function fail(){
    closeContext();enabled=false;unavailable=true;onChange(false,true);
  }
  function rest(){
    if(master)master.gain.value=0;
    for(const osc of voices){osc.disconnect();osc.stop();}
    voices.clear();resting=true;
    if(attempt)closeContext();else context?.suspend().catch(()=>{});
  }
  function wake(chime){
    if(!enabled || document.hidden)return;
    try{
      if(!context || context.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        context=new Audio();master=context.createGain();master.connect(context.destination);
      }
      master.gain.value=1;
      if(attempt)return;
      if(context.state==='running' && !resting){chime?.();return;}
      resting=false;
      // A host without an audio sink can leave resume() pending indefinitely.
      // Keep at most one attempt and let a later Sound gesture open a fresh context.
      const current={timer:setTimeout(fail,1800)};attempt=current;
      context.resume().then(()=>{
        if(attempt!==current)return;
        if(context.state!=='running'){fail();return;}
        cancelAttempt();
        if(enabled && !document.hidden)chime?.();
      }).catch(()=>{if(attempt===current)fail();});
    }catch{fail();}
  }
  function tone(f,to,duration,delay=0,type='sine',volume=.075){
    if(!enabled||context?.state!=='running')return;
    const start=context.currentTime+delay,osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    voices.add(osc);osc.connect(gain);gain.connect(master);
    osc.start(start);osc.stop(start+duration+.015);
    osc.onended=()=>{voices.delete(osc);osc.disconnect();gain.disconnect();};
  }
  return {wake,rest,state:()=>unavailable?'unavailable':enabled?(context?.state??'idle'):'muted',
    toggle(){
      unavailable=false;enabled=!enabled;onChange(enabled,false);
      if(enabled)wake(()=>tone(523,784,.18));else rest();
      return enabled;
    },
    launch(){wake(()=>{tone(330,524,.17);tone(525,790,.22,.11);});},
    splat(){tone(210,77,.13,0,'sine',.12);tone(710,270,.12,.035,'triangle',.035);},
    bump(){tone(270,135,.17,0,'sine',.08);tone(380,235,.14,.04,'triangle',.035);},
    duet(){tone(196,123,.25,.32,'triangle');tone(490,320,.22,.52);},
    ink(){tone(395,790,.20);},
    trick(key){
      if(key==='bass' || key==='tenor'){const f=key==='bass'?156:515;tone(f,f*.48,.30,0,'triangle',.1);return;}
      if(key==='nose'){tone(240,630,.35);tone(460,72,.25,.5,'triangle',.08);return;}
      const f=key==='sails'?710:330;
      tone(f,f*1.55,.14,0,'triangle');tone(f*1.3,f*.78,.22,.16);
    },
    finish(){[261.63,329.63,392,523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,f*1.003,.72,i*.12,'sine',.11));}
  };
}
