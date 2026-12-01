/* One short tour. All progress originates in the arrival of a brush stroke. */
(() => {
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const zones=[
    [[-19,-160],[-120,-61],[91,-99],[43,-41]],
    [[-29,-143],[-127,-79],[95,-79],[43,-41]],
    [[-18,-172],[-121,-75],[90,-92],[43,-41]]
  ];
  function makeFlight(emit=()=>{}) {
    let phase='welcome', level=0, walls=[null,null,null,null], color=0,mixed=true;
    let x=0, y=0, vx=0, vy=0, age=0, cooldown=0, celebration=0, shot=null;
    let held=false, queued=false, hits=0;
    function target() {
      // Moving up favours the keep, moving sideways favours the nearest turret.
      const aimX=clamp(x*156,-130,125),aimY=-104+y*86;
      let best=-1,score=Infinity;
      zones[level].forEach(([a,b],n)=>{
        const d=(a-aimX)**2+(b-aimY)**2;
        if(walls[n]===null && d<score){best=n;score=d;}
      });
      return best;
    }
    function start() {
      level=0;walls=Array(4).fill(null);x=0;y=0;vx=0;vy=0;age=0;
      phase='playing';shot=null;hits=0;cooldown=0;celebration=0;held=false;queued=false;
      emit('start');
    }
    function launch() {
      if(phase!=='playing'||shot||cooldown>0)return;
      const n=target();
      if(n<0)return;
      shot={n,color,t:0,fromX:x,fromY:y};queued=false;emit('launch',{...shot});
    }
    function press() {
      if(phase!=='playing' && phase!=='celebrating')return;
      held=true;queued=true;launch();
    }
    function release(cancel=false){held=false;if(cancel)queued=false;}
    function tick(dt,input={x:0,y:0}) {
      dt=clamp(dt,0,.06);age+=dt;
      if(phase==='welcome'||phase==='won')return;
      const speed=1-Math.exp(-dt*9);
      vx+=(clamp(input.x,-1,1)-vx)*speed;vy+=(clamp(input.y,-1,1)-vy)*speed;
      x=clamp(x+vx*dt*1.18,-1,1);y=clamp(y+vy*dt*1.42,-1,1);
      if(phase==='celebrating'){
        celebration-=dt;
        if(celebration<=0){
          if(level===2){phase='won';held=false;queued=false;emit('win');}
          else {level++;walls=Array(4).fill(null);phase='playing';cooldown=.4;emit('arrival');}
        }
        return;
      }
      cooldown=Math.max(0,cooldown-dt);
      if(shot){
        shot.t=Math.min(1,shot.t+dt/.58);
        if(shot.t===1){
          const hit=shot;shot=null;walls[hit.n]=hit.color;hits++;cooldown=.55;
          if(mixed)color=(hit.color+1)%3;
          emit('impact',{...hit});
          if(walls.every(c=>c!==null)){phase='celebrating';celebration=1.85;emit('castle');}
        }
      } else if(held||queued)launch();
    }
    function snapshot(){
      return {phase,level,walls:[...walls],color,mixed,x,y,age,hits,shot:shot?{...shot}:null,target:shot?.n??target()};
    }
    function select(i){
      if(i!==-1&&(!Number.isInteger(i)||i<0||i>=3))return;
      mixed=i===-1;if(!mixed)color=i;emit('color');
    }
    return {start,tick,press,release,select,snapshot};
  }
  const api={makeFlight,zones};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.ChromaFlight=api;
})();
