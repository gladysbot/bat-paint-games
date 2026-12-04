// Only the river bridge and the castle span the flight path.
export const reachLength=104;
export const startZ=44;
export const groundSpeed=16;
export const gate={z:-22,x:0,floor:-.55,leg:6.6,radius:7.15,stone:1.35,depth:3.1};
// Brake to a hover with the keep and gate both in front of the chase camera.
export const castleGateDistance=startZ+4*reachLength-gate.z;
export const courtyardApproach=castleGateDistance-36;
export const paletteColors=['#ff8496','#ffbc55','#66dfb0','#6ecff1','#bc95ff'];
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const ease=t=>t*t*(3-2*t);

export function newFlight(){
  return {distance:0,x:0,y:6.4,vx:0,vy:0,speed:groundSpeed,bank:0,phase:'cruise',age:0,
    collisions:0,passes:0,lastContact:null,contactY:0,launchY:0,scale:[1,1,1]};
}
export function mirror(index){return index%2===0?1:-1;}
export function obstacles(index){
  const id=index%5, z=gate.z-index*reachLength;
  if(id===2 || id===4)return [{...gate,kind:id===2?'bridge':'castle',z,index}];
  const kind=['mill','tree','','house'][id];
  const positions=id===3?[10.5,-10.5]:[10.5];
  return positions.map(x=>({kind,index,x:x*mirror(index),z,radius:id===1?2:2.4}));
}

// A soft body envelope lets the decorative wing tips brush a jamb.
// The curved crown has an empty interior all the way through the masonry.
const obstacleTop={mill:17,tree:17,house:12};
export function touches(a,x,y,z){
  const dx=Math.abs(x-a.x),dz=Math.abs(z-a.z),dy=y-a.floor-a.leg;
  if(a.kind!=='castle' && a.kind!=='bridge'){
    if(y>obstacleTop[a.kind]+.7)return false;
    const radius=a.kind==='tree' && y>8.5 ? 3.8 : a.radius;
    return Math.hypot(dx,dz)<radius+.62;
  }
  if(a.kind==='castle'){
    // The two gate towers project slightly farther than the adjoining curtain walls.
    const towerRadius=y+1.55>=a.floor+10.5?2.15*1.33:2.15*1.1;
    if(Math.hypot(dx-10.5,dz)<towerRadius+.62 && y<11.3+.6)return true;
    const roofBase=a.floor+10.5,roofHeight=2.15*2.05;
    const roofFraction=clamp((y-.7-roofBase)/roofHeight,0,1);
    if(y<=roofBase+roofHeight+.7 && y>=11.9 &&
        Math.hypot(dx-10.5,dz)<2.15*1.33*(1-roofFraction)+.62)return true;
    if(dz<1.0+.62 && dx>=a.radius+a.stone && y<7.7+.8)return true;
  }
  if(dz>a.depth*.5+.62)return false;
  if(a.kind==='bridge' && dx<=12.6 && y>=a.floor+14.7-.7 && y<=a.floor+16.8+.7)return true;
  const radial=Math.hypot(dx,Math.max(0,dy));
  return radial>=a.radius-.72 && radial<=a.radius+a.stone+.72;
}
function move(f,dt,ix,iy,nearCastle,stopDistance){
  const remaining=Math.max(0,stopDistance-f.distance);
  const targetSpeed=Math.min(nearCastle?7.5:groundSpeed,remaining*1.6);
  f.speed+=(targetSpeed-f.speed)*(1-Math.exp(-3*dt));
  const k=1-Math.exp(-10*dt);
  f.vx+=(ix*12-f.vx)*k;
  f.vy+=(iy*8.5-f.vy)*k;
  f.x=clamp(f.x+f.vx*dt,-9.7,9.7);
  f.y=Math.max(3.7,f.y+f.vy*dt);
  if((f.x<=-9.7 && f.vx<0)||(f.x>=9.7 && f.vx>0))f.vx=0;
  if(f.y<=3.7 && f.vy<0)f.vy=0;
  f.bank+=(-ix*.40-f.bank)*(1-Math.exp(-6*dt));
  f.distance+=Math.min(remaining,dt*f.speed);
}
function gag(f,dt){
  f.age+=dt;
  if(f.phase==='flatten'){
    const k=ease(Math.min(1,f.age/.10));
    f.scale=[1+.27*k,1+.19*k,1-.85*k];
    if(f.age>=.38){f.phase='slide';f.age=0;}
  }else if(f.phase==='slide'){
    const k=ease(Math.min(1,f.age/.72));
    f.y=f.contactY-1.2*k;
    f.scale=[1.27-.08*k,1.19-.12*k,.15];
    if(f.age>=.78){
      // A squash-and-pop cut places both characters past the entire facade.
      // The chase camera clears it too, even when a thumb stays held against the stick.
      f.phase='takeoff';f.age=0;f.x=0;f.vx=f.vy=f.bank=0;
      f.distance=startZ-f.lastContact.z+16;
      f.launchY=5.1;f.y=f.launchY;f.scale=[.77,.82,.65];
    }
  }else{
    const t=Math.min(1,f.age/.65);
    f.y=f.launchY+1.3*ease(t)+.5*Math.sin(t*Math.PI);
    f.distance+=dt*9;
    f.scale=[.77+.23*t,.82+.18*t+.16*Math.sin(t*Math.PI),.65+.35*t];
    if(t>=1){f.age=0;f.phase='cruise';f.scale=[1,1,1];}
  }
}
export function advance(f,elapsed,ix,iy,nearCastle,stopDistance=Infinity){
  // Substeps keep a slow rendering frame from skipping a thin wall.
  const steps=Math.max(1,Math.ceil(elapsed*90)),dt=elapsed/steps;
  for(let i=0;i<steps;i++){
    if(f.phase!=='cruise'){gag(f,dt);continue;}
    const oldZ=startZ-f.distance;
    move(f,dt,ix,iy,nearCastle,stopDistance);
    const z=startZ-f.distance,index=Math.floor((f.distance+8)/reachLength);
    const nearby=obstacles(index);
    for(const a of nearby){
      if(touches(a,f.x,f.y,z)){
        f.phase='flatten';f.age=0;f.collisions++;f.lastContact=a;
        f.contactY=f.y;f.vx=f.vy=0;f.bank=0;break;
      }
    }
    if(f.phase==='cruise' && oldZ>=nearby[0].z && z<nearby[0].z)f.passes++;
  }
}
