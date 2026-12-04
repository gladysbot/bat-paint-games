export function makeSound(){
  let context,enabled=true;
  function wake(){
    if(!enabled)return;
    try{context??=new AudioContext();if(context.state==='suspended')context.resume().catch(()=>{});}catch{}
  }
  function tone(f,to,duration,delay=0,type='sine',volume=.075){
    if(!enabled||context?.state!=='running')return;
    const start=context.currentTime+delay,osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(gain).connect(context.destination);osc.start(start);osc.stop(start+duration+.015);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  return {wake,state:()=>context?.state??'idle',toggle(){enabled=!enabled;if(enabled){wake();tone(523,784,.18);}else context?.suspend().catch(()=>{});return enabled;},
    launch(){wake();tone(330,524,.17);tone(525,790,.22,.11);},
    splat(){tone(210,77,.13,0,'sine',.12);tone(710,270,.12,.035,'triangle',.035);},
    bump(){tone(270,135,.17,0,'sine',.08);tone(380,235,.14,.04,'triangle',.035);},
    giggle(i){const f=[520,275,360,430,650][i];tone(f,f*1.55,.12,0,'triangle');tone(f*1.3,f*.86,.13,.13);tone(f,f*1.8,.19,.26);},
    finish(){[261.63,329.63,392,523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,f*1.003,.72,i*.12,'sine',.11));}
  };
}
