(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const art=ChromaArt, {makeFlight,zones}=ChromaFlight;
  const svgNS='http://www.w3.org/2000/svg';
  const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const put=(el,attrs)=>{for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);};
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const stage=$('stage'),island=$('island'),pilot=$('pilot'),deck=$('game'),paint=$('paint');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
  let view=chromaLayout(stage.clientWidth,stage.clientHeight),previous=0,aimIndex=-1;
  let clock=0,introBlend=1,approach=0,particles=[],source=null,pressId=null,stickId=null,stickX=0,stickY=0;
  let soundOn=true,audio=null,sensorTimer=0;
  const keys=new Set();
  const flight=makeFlight(event);
  const tilt=ChromaTilt.createTilt(window,sensorChanged);
  const pointer={x:0,y:0};
  $('pilot').innerHTML=art.trail()+art.bat();
  const nearWing=$('near-wing'),farWing=$('far-wing'),brush=$('brush-paint');
  $('foreground').innerHTML=art.groundDecor();
  const palette=[{name:'Arc-en-ciel',base:'#c5a8f2'},...art.paints];
  const rainbowDrop='<svg class="icon" aria-hidden="true"><path d="M12 2C10 7 4 11 4 16a8 7.5 0 0 0 16 0c0-5-6-10-8-14Z" fill="url(#rainbow)"/><path d="M8 15q-1 3 2 4" stroke="#fffbe3"/></svg>';
  $('swatches').innerHTML=palette.map((p,i)=>`<button type="button" class="swatch" style="color:${p.base}" aria-label="${p.name}" aria-pressed="${i===0}" title="${p.name}">${i===0?rainbowDrop:icon('drop')}</button>`).join('');
  const swatches=[...$('swatches').children];
  swatches.forEach((b,i)=>b.addEventListener('click',()=>{flight.select(i-1);voice([523+i*110],.07);}));
  $('itinerary').innerHTML=art.stages.map((t,i)=>`<li>${art.pinSvg(i)}<span>${t.name}<small></small></span></li>`).join('');
  const itinerary=[...$('itinerary').children];
  const ticks=[...$('ticks').children];
  const targetGroup=$('aim');
  targetGroup.innerHTML='<circle r="18" fill="#fffaeb" fill-opacity=".30" stroke="#594565" stroke-width="3" stroke-opacity=".75"/><circle r="17" fill="none" stroke="#fff9df" stroke-width="3.4" stroke-dasharray="7 4"/><circle r="4" fill="#fff3dd" stroke="#7c5d80" stroke-width="1.5"/>';
  const wind=Array.from({length:6},(_,i)=>{
    const wisp=document.createElementNS(svgNS,'path');
    put(wisp,{d:i%2?'M0 0q11 1 23 -2m6 -1 5 -1':'M0 0q8 1 16 -2',
      fill:'none',stroke:'#fffce7','stroke-width':i%2?2.5:1.8,'stroke-linecap':'round'});
    $('airflow').append(wisp);return wisp;
  });
  const effects=$('effects');
  const orb=document.createElementNS(svgNS,'g');
  const orbs=[0,1,2,3].map((n)=>{const c=document.createElementNS(svgNS,'circle');put(c,{r:11-n*2.1,stroke:n===0?'#684257':'none','stroke-width':2.4,opacity:1-n*.16});orb.prepend(c);return c;});
  effects.append(orb);

  function loadIsland(i){
    aimIndex=-1;
    island.innerHTML=art.castle(i);
    $('background').innerHTML=art.backdrop(i)+art.distantIsle(600+i*45,366,.79)+art.distantIsle(135-i*21,393,.52);
    $('stage-number').textContent=String(i+1).padStart(2,'0');
    $('landmark').textContent=art.stages[i].name;
    clearParticles();resize();
  }
  function resize(){
    view=chromaLayout(stage.clientWidth,stage.clientHeight);
    put($('world'),{viewBox:`0 0 ${view.w} ${view.h}`});
    for(const id of ['background','foreground'])put($(id),{x:0,y:0,width:view.w,height:view.h});
  }
  function clearParticles(){particles.forEach(p=>p.el.remove());particles=[];}
  function voice(notes,duration=.12,shape='sine'){
    if(!soundOn||!audio||audio.state!=='running')return;
    notes.forEach((f,i)=>{
      const at=audio.currentTime+i*duration*.72,osc=audio.createOscillator(),vol=audio.createGain();
      osc.type=shape;osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(f*.99,at+duration);
      vol.gain.setValueAtTime(.0001,at);vol.gain.exponentialRampToValueAtTime(.055,at+.012);vol.gain.exponentialRampToValueAtTime(.0001,at+duration+.06);
      osc.connect(vol);vol.connect(audio.destination);osc.start(at);osc.stop(at+duration+.08);
      osc.onended=()=>{osc.disconnect();vol.disconnect();};
    });
  }
  function wakeAudio(){
    if(!soundOn)return;
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
      audio??=new C();if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{/* Sound is optional. */}
  }
  function announce(text){$('live').textContent=text;}
  function ui(){
    const s=flight.snapshot(),done=s.walls.filter(c=>c!==null).length;
    deck.dataset.phase=s.phase;deck.dataset.hits=String(s.hits);deck.dataset.level=String(s.level+1);
    $('intro').hidden=s.phase!=='welcome';$('win').hidden=s.phase!=='won';
    $('wall-count').textContent=done+'/4';
    document.querySelector('.paint-meter').setAttribute('aria-valuenow',String(done));
    let filled=0;
    s.walls.filter(c=>c!==null).forEach(c=>{ticks[filled++].style.backgroundColor=art.paints[c].base;});
    for(;filled<4;filled++)ticks[filled].style.backgroundColor='';
    const count=Math.floor(s.hits/4);
    $('tour-count').textContent=`${count} sur 3 coloriés`;
    itinerary.forEach((el,i)=>{
      const complete=i<count;
      el.className=complete?'complete':i===s.level?'current':'';
      el.querySelector('small').textContent=complete?'✓ Coloré':i===s.level?'Escale actuelle':'À venir';
      if(i===s.level&&count<3)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
    });
    swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(s.mixed?i===0:i===s.color+1)));
    brush.setAttribute('fill',art.paints[s.color].base);
    $('toast').hidden=s.phase!=='celebrating';
    if(s.phase==='celebrating')$('toast').textContent=art.stages[s.level].name+' en couleurs !';
  }
  function event(kind,detail){
    const s=flight.snapshot();
    if(kind==='start'||kind==='arrival'){
      approach=kind==='arrival'&&!reduced.matches?1:0;
      loadIsland(s.level);
      announce(`Escale ${s.level+1}. ${art.stages[s.level].name} !`);
      voice(kind==='start'?[392,493.88,587.33]:[523.25,659.25],.16);
    }else if(kind==='launch'){
      source={...brushTip(s)};voice([310,440],.06);
    }else if(kind==='impact'){
      paintWall(s.level,detail);burst(targetPoint(s.level,detail.n),detail.color,17);
      voice([523.25,659.25,783.99].slice(detail.color).concat(880),.073);
      announce(`${s.walls.filter(c=>c!==null).length} murs peints sur quatre.`);
    }else if(kind==='castle'){
      voice([523.25,659.25,783.99,1046.5],.17);announce(art.stages[s.level].name+' est tout en couleurs !');
    }else if(kind==='win'){
      clearInputs();voice([523.25,659.25,783.99,1046.5,1318.51],.16);
      announce('Bravo ! Les trois châteaux sont coloriés.');
    }
    ui();if(kind==='win')$('replay').focus({preventScroll:true});
  }
  function paintWall(level,hit){
    const colors=art.paints[hit.color];
    const stops=[...$('stone-'+hit.n).children];
    [colors.light,colors.base,colors.base,colors.shade].forEach((c,i)=>stops[i].setAttribute('stop-color',c));
    const piece=$('piece-'+hit.n),wall=piece.querySelector('.wall');
    const clip=document.createElementNS(svgNS,'clipPath');
    clip.id='clip-wall-'+hit.n;
    const shape=document.createElementNS(svgNS,'path');shape.setAttribute('d',wall.getAttribute('d'));clip.append(shape);
    const marks=document.createElementNS(svgNS,'g');marks.setAttribute('clip-path',`url(#${clip.id})`);
    const shift=piece.transform.baseVal.consolidate()?.matrix;
    const [x,y]=zones[level][hit.n],dx=x-(shift?.e||0),dy=y-(shift?.f||0);
    marks.innerHTML=`<g transform="translate(${dx} ${dy}) rotate(-11)" fill="${colors.light}" opacity=".78"><path d="M-23 -7q-13 -5 -9 -10q4 -3 13 2q2 -13 7 -8q3 7 8 4q5 -14 10 -10q4 2 0 13q15 -7 17 -2q1 5 -7 9q17 4 13 9q-3 3 -15 0q-5 0 -3 12q1 10 -4 10q-4 0 -4 -15q-2 -5 -5 -2q-2 2 -1 18q0 11 -5 10q-4 -1 -4 -16q0 -13 -8 -14q-14 1 -14 -4q0 -4 11 -6Z"/><circle cx="-26" cy="9" r="3.2"/><circle cx="22" cy="-20" r="2.5"/></g>`;
    wall.after(clip,marks);
  }
  function islandPose(){
    const d=reduced.matches?0:1;
    return {x:view.islandX+approach*approach*view.w*.21+Math.sin(clock*.34)*2.6*d-pointer.x*3,y:view.islandY+Math.sin(clock*.72)*3.3*d-pointer.y*2};
  }
  function targetPoint(level,n){
    const [x,y]=zones[level][n],p=islandPose();
    return {x:p.x+view.islandScale*x,y:p.y+view.islandScale*y};
  }
  function batPose(s){
    const d=reduced.matches?.24:1;
    const x=view.playX+s.x*view.w*(view.portrait?.17:.175);
    const y=view.playY+s.y*view.h*(view.portrait?.225:.30);
    const bx=x+(view.introX-x)*introBlend,by=y+(view.introY-y)*introBlend;
    return {x:bx+Math.sin(clock*1.1)*6*d,y:by+Math.sin(clock*2.13)*8*d,
      roll:-4+Math.sin(clock*1.37)*2*d+pointer.y*5};
  }
  function brushTip(s){
    const b=batPose(s),a=b.roll*Math.PI/180; // Tip of the slanted brush in the pilot artwork.
    return {x:b.x+(115*Math.cos(a)+19*Math.sin(a))*view.batScale,y:b.y+(115*Math.sin(a)-19*Math.cos(a))*view.batScale};
  }
  function burst(p,color,n){
    for(let i=0;i<(reduced.matches?6:n);i++){
      const star=i%4===0,el=document.createElementNS(svgNS,star?'path':'ellipse');
      if(star){put(el,{d:'M0 -7Q1 -1 7 0Q1 1 0 7Q-1 1 -7 0Q-1 -1 0 -7Z',fill:'#fff0a3'});}
      else {put(el,{rx:3+(i%3)*1.6,ry:4+(i%4)*1.5,fill:art.paints[color][i%3===1?'light':'base']});}
      put(el,{stroke:star?'#a77967':'#795371','stroke-width':1.2});
      effects.append(el);const a=i*2.39996+.12,v=42+(i*31)%97;
      particles.push({el,x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-22,t:0,life:.5+i%5*.1,angle:i*37});
    }
  }
  function draw(s,dt){
    const d=reduced.matches?.25:1;
    introBlend+=((s.phase==='welcome'||s.phase==='won'?1:0)-introBlend)*(1-Math.exp(-dt*4.1));
    approach=Math.max(0,approach-dt*1.22);
    const b=batPose(s),p=islandPose();
    wind.forEach((wisp,i)=>{
      const run=view.w+100, distance=(i*run*.193+clock*(36+i*8))%run;
      const level=[.24,.65,.33,.73,.49,.16][i];
      put(wisp,{transform:`translate(${view.w+40-distance} ${level*view.h+Math.sin(clock*.46+i)*4})`,
        opacity:reduced.matches?0:.43});
    });
    pilot.setAttribute('transform',`translate(${b.x} ${b.y}) scale(${view.batScale}) rotate(${b.roll})`);
    nearWing.setAttribute('transform',`rotate(${Math.sin(clock*6.3)*8*d} -29 7)`);
    farWing.setAttribute('transform',`rotate(${-Math.sin(clock*6.3+.3)*6*d} 11 -19)`);
    island.setAttribute('transform',`translate(${p.x} ${p.y}) scale(${view.islandScale})`);
    const clouds=$('high-clouds');if(clouds)clouds.setAttribute('transform',`translate(${Math.sin(clock*.09)*13*d} 0)`);
    targetGroup.style.display=s.phase==='playing'&&s.target>=0?'':'none';
    if(s.phase==='playing'&&s.target>=0){
      const at=targetPoint(s.level,s.target);
      targetGroup.setAttribute('transform',`translate(${at.x} ${at.y}) scale(${view.islandScale*(1+.075*Math.sin(clock*4)*d)})`);
      if(aimIndex!==s.target || targetGroup.dataset.color!==String(s.color)){
        aimIndex=s.target;targetGroup.dataset.color=String(s.color);
        targetGroup.firstElementChild.setAttribute('fill',art.paints[s.color].base);
      }
    }
    orb.style.display=s.shot?'':'none';
    if(s.shot&&source){
      const {t,n,color}=s.shot,to=targetPoint(s.level,n);
      orbs.forEach((c,i)=>{
        const u=Math.max(0,t-.032*i);
        put(c,{cx:source.x+(to.x-source.x)*u,cy:source.y+(to.y-source.y)*u-Math.sin(u*Math.PI)*63,fill:art.paints[color][i?'light':'base']});
      });
    }
    particles=particles.filter(q=>{
      q.t+=dt;if(q.t>=q.life){q.el.remove();return false;}
      const a=q.t;
      put(q.el,{transform:`translate(${q.x+q.vx*a} ${q.y+q.vy*a+80*a*a}) rotate(${q.angle+a*90}) scale(${Math.min(1.4,(q.life-a)*5)})`,opacity:Math.min(1,(q.life-a)*4)});
      return true;
    });
    // Public telemetry describes what is on screen. Gameplay has no test commands.
    deck.dataset.x=s.x.toFixed(3);deck.dataset.y=s.y.toFixed(3);
  }
  function frame(now){
    const dt=previous?Math.min(.06,(now-previous)/1000):0;previous=now;
    if(!document.hidden&&!$('guide').open){
      clock+=dt;
      const sensor=tilt.read(dt);
      let x=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')||keys.has('KeyQ'));
      let y=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW')||keys.has('KeyZ'));
      if(stickId!==null){x=stickX;y=stickY;}
      else if(!x&&!y){x=sensor.x;y=sensor.y;}
      const length=Math.max(1,Math.hypot(x,y));pointer.x=x/length;pointer.y=y/length;
      flight.tick(dt,pointer);draw(flight.snapshot(),dt);
    }
    requestAnimationFrame(frame);
  }
  function begin(){
    clearInputs();wakeAudio();flight.start();
    stage.focus({preventScroll:true});
  }
  function stickMove(e){
    if(e.pointerId!==stickId)return;
    const b=$('stick').getBoundingClientRect();
    const x=(e.clientX-b.left-b.width/2)/(b.width*.39),y=(e.clientY-b.top-b.height/2)/(b.height*.39);
    const length=Math.max(1,Math.hypot(x,y));stickX=x/length;stickY=y/length;
    $('stick').style.setProperty('--dx',stickX*b.width*.22+'px');$('stick').style.setProperty('--dy',stickY*b.height*.22+'px');
  }
  function stickEnd(){stickId=null;stickX=0;stickY=0;$('stick').style.removeProperty('--dx');$('stick').style.removeProperty('--dy');}
  $('stick').addEventListener('pointerdown',e=>{
    if(stickId!==null||e.button!==0)return;
    if(flight.snapshot().phase==='welcome')begin();
    stickId=e.pointerId;$('stick').setPointerCapture(e.pointerId);stickMove(e);
  });
  $('stick').addEventListener('pointermove',stickMove);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])$('stick').addEventListener(type,e=>{if(stickId===e.pointerId)stickEnd();});
  function paintDown(){if(flight.snapshot().phase==='welcome')begin();wakeAudio();flight.press();paint.classList.add('held');}
  function paintEnd(cancel=false){flight.release(cancel);paint.classList.remove('held');}
  paint.addEventListener('pointerdown',e=>{
    if(pressId!==null||e.button!==0)return;
    e.preventDefault();paintDown();pressId=e.pointerId;paint.setPointerCapture(e.pointerId);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])paint.addEventListener(type,e=>{
    if(e.pointerId===pressId){pressId=null;if(!keys.has('Space'))paintEnd(type!=='pointerup');}
  });
  paint.addEventListener('click',e=>{if(e.detail===0){paintDown();paintEnd();}});
  const directions=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyW','KeyS','KeyD','KeyZ','KeyQ']);
  document.addEventListener('keydown',e=>{
    if($('guide').open||e.altKey||e.ctrlKey||e.metaKey)return;
    const phase=flight.snapshot().phase;
    if(phase==='won'){if(e.code==='Space'&&e.repeat)e.preventDefault();return;}
    if(e.target.closest('nav'))return;
    if(e.code==='Space'){
      if(e.target.closest('button')&&e.target!==paint&&phase==='welcome')return;
      e.preventDefault();if(!e.repeat){paintDown();keys.add('Space');}
    }else if(directions.has(e.code)&&phase!=='welcome'){e.preventDefault();keys.add(e.code);}
  });
  document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space'&&pressId===null)paintEnd();});
  function clearInputs(){keys.clear();stickEnd();pressId=null;paintEnd(true);pointer.x=0;pointer.y=0;}
  window.addEventListener('blur',clearInputs);
  document.addEventListener('visibilitychange',()=>{clearInputs();previous=0;});
  $('start').addEventListener('click',begin);$('replay').addEventListener('click',begin);
  $('sound').addEventListener('click',()=>{
    soundOn=!soundOn;$('sound').setAttribute('aria-pressed',String(soundOn));
    $('sound').innerHTML=icon(soundOn?'sound':'mute')+`<span>Son ${soundOn?'activé':'coupé'}</span>`;
    if(soundOn){wakeAudio();voice([523.25],.1);}else if(audio)audio.suspend().catch(()=>{});
  });
  $('help').addEventListener('click',()=>{clearInputs();$('guide').showModal();});
  $('close-guide').addEventListener('click',()=>$('guide').close());$('understood').addEventListener('click',()=>$('guide').close());
  $('guide').addEventListener('close',()=>{previous=0;});
  const sensorCopy={
    off:'Vol à la manette.',https:'L’inclinaison demande HTTPS. À toi la manette !',
    portrait:'Pour incliner, tourne ton téléphone en paysage.',
    unavailable:'Capteur indisponible. Joue avec la manette !',
    denied:'Inclinaison refusée. Joue avec la manette !',pending:'En attente de ton autorisation…',
    waiting:'Garde ton téléphone dans une position confortable…',active:'Position réglée. Incline doucement !'
  };
  function sensorChanged(status){
    deck.dataset.tilt=status;$('sensor-note').textContent=sensorCopy[status];$('sensor-note').hidden=false;
    const on=['active','waiting','pending'].includes(status);
    $('tilt').querySelector('span').textContent=on?'Manette':'Incliner';
    $('tilt').setAttribute('aria-label',on?'Désactiver l’inclinaison':'Activer l’inclinaison');
    $('tilt').setAttribute('aria-pressed',String(on));$('center').hidden=status!=='active';
    clearTimeout(sensorTimer);sensorTimer=setTimeout(()=>{$('sensor-note').hidden=true;},status==='active'?2000:4400);
  }
  $('tilt').hidden=!touch;$('sensor-help').hidden=!touch;
  $('tilt').setAttribute('aria-label','Activer l’inclinaison');
  $('tilt').addEventListener('click',()=>{if(['active','waiting','pending'].includes(tilt.status))tilt.stop();else tilt.enable();});
  $('center').addEventListener('click',tilt.recenter);
  deck.dataset.tilt='off';
  new ResizeObserver(resize).observe(stage);
  loadIsland(0);ui();draw(flight.snapshot(),0);requestAnimationFrame(frame);
})();
