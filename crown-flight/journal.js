// Load before the game module. The DOM controls and sampler have no scene dependency.
(() => {
  const started = performance.now();
  const ms = () => Math.round(performance.now() - started);
  const counters = {ui:0, browserRAF:0, sceneRAF:0, simulated:0, rendered:0};
  const last = {browserRAF:0, sceneRAF:0, simulated:0, rendered:0};
  let readScene = () => ({mode:'loading'});
  let stage = 'loading', stageAt = 0, lastBeat = 0, activeSince = 0;
  let previousDistance, movedAt = 0, freeze = null, lastSample = -2000;
  let firstIncident = null, lastIncident = null;
  const samples = [], events = [], incidents = [];
  function keep(list, value, limit) {
    if (list.length === limit) list.shift();
    list.push(value);
  }
  function record(type, detail = {}) {
    keep(events, {ms:ms(), type, ...detail}, 128);
  }
  function mark(key) {
    counters[key]++;
    last[key] = ms();
  }
  function milestone(name) {
    stage = name;
    stageAt = ms();
  }
  function environment() {
    return {visible:document.visibilityState, viewport:[innerWidth,innerHeight],
      angle:screen.orientation?.angle ?? window.orientation ?? null, dpr:devicePixelRatio};
  }
  function snapshot() {
    let scene;
    try {scene = readScene();} catch {scene = {mode:document.body.dataset.mode,sceneReadFailed:true};}
    return {ms:ms(), ...environment(), ...scene, counters:{...counters},
      last:{...last}, stage, stageAt};
  }
  function incident(type, reason, s) {
    const entry = {type,reason,snapshot:s};
    if (type === 'freeze') {
      firstIncident ??= {entry, leadIn:samples.slice(-8), actions:events.slice(-12)};
      lastIncident = {entry, leadIn:samples.slice(-8), actions:events.slice(-12)};
    }
    keep(incidents,entry,24);
  }
  function sample() {
    const s = snapshot(), now = s.ms;
    if (s.distance !== previousDistance) movedAt = now;
    previousDistance = s.distance;
    const active = s.visible === 'visible' && ['flying','entering','finale'].includes(s.mode);
    if (!active) activeSince = now;
    const age = key => now - Math.max(activeSince,last[key]);
    let reason;
    if (active && now - activeSince > 2500) {
      if (s.contextLost) reason = 'webgl-context-lost';
      else if (age('sceneRAF') > 2500) reason = 'scene-callback-stopped';
      else if (age('simulated') > 2500) reason = 'simulation-stopped';
      else if (age('rendered') > 2500) reason = 'render-stopped';
      else if ((s.mode === 'flying' || s.mode === 'entering') && !s.castleHover && s.phase === 'cruise' && now - Math.max(activeSince,movedAt) > 2500)
        reason = 'flight-position-stopped';
    }
    if (reason && !freeze) {
      freeze = {reason,counts:{...counters},distance:s.distance};
      incident('freeze',reason,s);
      button.textContent = 'Vol figé · ↓ Journal';
    } else if (freeze && active && !reason && !s.contextLost &&
      counters.rendered > freeze.counts.rendered && counters.simulated > freeze.counts.simulated &&
      (s.distance !== freeze.distance || s.castleHover)) {
      incident('recovery',freeze.reason,s);
      button.textContent = '↓ Journal de vol';
      freeze = null;
    }
    if (now - lastSample >= 1000) {
      keep(samples,s,180);
      lastSample = now;
    }
    return s;
  }
  window.flightJournal = {
    connect(reader) {readScene = reader;},
    record, mark, milestone,
    mode(mode) {
      activeSince = ms();
      record('mode',{mode});
    }
  };
  function browserFrame() {
    mark('browserRAF');
    requestAnimationFrame(browserFrame);
  }
  requestAnimationFrame(browserFrame);
  setInterval(() => {
    const now = ms();
    counters.ui++;
    if (now - lastBeat > 1800) record('ui-heartbeat-gap',{gapMs:now-lastBeat});
    lastBeat = now;
    sample();
  },500);
  function lifecycle(e) {
    record(e.type,{...environment(),persisted:e.persisted});
  }
  for (const type of ['visibilitychange','freeze','resume']) document.addEventListener(type,lifecycle);
  for (const type of ['pagehide','pageshow','blur','focus','resize','orientationchange'])
    addEventListener(type,lifecycle);
  screen.orientation?.addEventListener?.('change',lifecycle);
  for (const type of ['webglcontextlost','webglcontextrestored','webglcontextcreationerror'])
    document.querySelector('#world').addEventListener(type,() => record(type));
  function exception(type, error, filename, line, column) {
    const knownFile = /(?:^|\/)(audio|effects|flight|game|journal|landmarks|model|sky|three|tilt|valley)\.js$/;
    const sourceFile = path => path.match(knownFile)?.[1];
    const position = value => Number.isSafeInteger(value) && value >= 0 ? value : undefined;
    const file = sourceFile(typeof filename === 'string' ? filename : '');
    const detail = {name:'unknown',source:file ? file+'.js' : 'unknown',line:position(line),column:position(column)};
    // A rejection can carry any object. Copy only known literals and numeric source locations.
    try {
      const name = error?.name;
      if (['TypeError','RangeError','ReferenceError','SyntaxError','Error'].includes(name)) detail.name = name;
      if (detail.name === 'TypeError' && [
        "undefined is not an object (evaluating 't.x')",
        "Cannot read properties of undefined (reading 'x')"
      ].includes(error.message)) detail.message = 'Cannot read x from undefined';
      const stack = error?.stack;
      if (typeof stack === 'string') {
        const frames = [];
        for (const row of stack.slice(0,8192).split('\n').slice(0,32)) {
          const match = /(?:^|[(@\s])([^()\s@]+):(\d{1,8}):(\d{1,8})\)?$/.exec(row.trim());
          const script = match && sourceFile(match[1]);
          if (script) frames.push({source:script+'.js',line:Number(match[2]),column:Number(match[3])});
          if (frames.length === 6) break;
        }
        if (frames.length) detail.frames = frames;
      }
    } catch { /* A throwing property getter cannot interrupt the independent journal. */ }
    record(type,detail);
    keep(incidents,{type,...detail,snapshot:snapshot()},24);
  }
  addEventListener('error',e => exception('exception',e.error,e.filename,e.lineno,e.colno));
  addEventListener('unhandledrejection',e => exception('unhandled-rejection',e.reason));
  const gameActions = new Set(['stick','paint','world','start','again','enter','resume','recenter','tilt','sound','pause','reload']);
  for (const type of ['pointerdown','pointerup','pointercancel','click']) {
    addEventListener(type,e => {
      const control = e.target.closest?.('[id]')?.closest('#stick,#paint,button,canvas')?.id;
      if (gameActions.has(control)) record('action',{control,input:type});
    },true);
  }
  for (const type of ['keydown','keyup']) addEventListener(type,e => {
    if (!e.repeat && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Escape'].includes(e.code))
      record('action',{control:e.code,input:type});
  });
  const button = document.querySelector('#download-log'), panel = document.querySelector('#log-options');
  const link = document.querySelector('#save-log'), share = document.querySelector('#share-log');
  const manual = document.querySelector('#log-text');
  let url, file;
  button.onclick = () => {
    record('export');
    const current = sample();
    const json = JSON.stringify({format:'pipa-mischief-flight/1',thresholdMs:2500,current,
      firstIncident,lastIncident,incidents,events,samples});
    const blob = new Blob([json],{type:'application/json'});
    manual.value = json;
    manual.hidden = true;
    if (url) URL.revokeObjectURL(url);
    try {url = URL.createObjectURL(blob);} catch {url = null;}
    link.hidden = !url;
    if (url) link.href = url;
    file = typeof File === 'function' ? new File([blob],link.download,{type:blob.type}) : null;
    share.hidden = true;
    try {share.hidden = !(file && navigator.canShare?.({files:[file]}));} catch {}
    panel.hidden = false;
    if (url) link.click();
    else if (share.hidden) {manual.hidden = false; manual.select();}
  };
  share.onclick = async () => {
    try {await navigator.share({files:[file]});}
    catch (e) {if (e.name !== 'AbortError') {manual.hidden = false; manual.select();}}
  };
  document.querySelector('#copy-log').onclick = () => {manual.hidden = false; manual.focus(); manual.select();};
  document.querySelector('#close-log').onclick = () => {panel.hidden = true; manual.hidden = true; button.focus();};
})();
