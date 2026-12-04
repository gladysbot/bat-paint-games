import {project, circularNeutral, output} from './mapping.js';

const $ = id => document.getElementById(id);
const finite = value => Number.isFinite(value) ? value : null;
const round = n => Math.round(n * 100) / 100;
const fixed = (n, places = 1) => n === null ? '—' : n.toFixed(places);
const signed = (n, places) => (n > 0 ? '+' : '') + fixed(n, places);
const display = (id, value) => {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
};
const STALE_MS = 2000;
const MAX_SAMPLES = 1800;
const MAX_MS = 45000;
const MAX_BYTES = 1024 * 1024;
const encoder = new TextEncoder();
const byteSize = object => encoder.encode(JSON.stringify(object)).length;

function orientation() {
  const screenAngle = finite(screen.orientation?.angle);
  const legacyAngle = finite(window.orientation);
  const raw = screenAngle ?? legacyAngle ?? 0;
  return {
    layout: matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait',
    angle: ((raw % 360) + 360) % 360,
    source: screenAngle !== null ? 'screen.orientation.angle' : legacyAngle !== null ? 'window.orientation' : 'assumed 0°',
    screenAngle, legacyAngle, type: screen.orientation?.type?.slice(0, 50) ?? null
  };
}

function freshSession() {
  return {phase:'idle', permission:'Unrequested', error:null, started:null, pose:orientation(),
    raw:null, received:0, valid:0, lastValid:null, rateStart:performance.now(), rateCount:0, hz:0,
    neutral:null, pending:null, calibrationNote:'Neutral position unset.'};
}

let session = freshSession();
let capture = null, capturing = false, captureBytes = 0, lastContextKey = '';
let deadlineTimer;
let downloadUrl = null;

function settings() {
  return {mapping:$('profile').value, invertHorizontal:$('invert-h').checked, invertVertical:$('invert-v').checked,
    neutralDeg:session.neutral, calibrationPending:session.pending !== null, orientation:session.pose};
}

function device() {
  return {label:$('device-label').value.slice(0, 100), userAgent:navigator.userAgent.slice(0, 512),
    platform:(navigator.platform ?? '').slice(0, 80), maxTouchPoints:navigator.maxTouchPoints ?? null,
    viewport:[innerWidth, innerHeight], screen:[screen.width, screen.height], pixelRatio:devicePixelRatio,
    secureContext:window.isSecureContext, orientationAPI:!!window.DeviceOrientationEvent,
    orientationPermission:typeof window.DeviceOrientationEvent?.requestPermission === 'function',
    motionAPI:!!window.DeviceMotionEvent, motionPermission:typeof window.DeviceMotionEvent?.requestPermission === 'function',
    screenOrientationAPI:!!screen.orientation};
}

function syncOrientation() {
  const next = orientation(), previous = session.pose;
  session.pose = next;
  if (next.angle === previous.angle && next.source === previous.source && next.layout === previous.layout) return;
  session.neutral = null;
  session.pending = null;
  session.raw = null;
  session.lastValid = null;
  session.calibrationNote = 'Orientation changed. Calibrate in your new hold.';
}

function valid(raw) {
  return raw != null && raw.beta !== null && raw.gamma !== null;
}

function stateAt(now) {
  switch (session.phase) {
    case 'idle': return ['Idle', 'Hold the phone comfortably in landscape and enable motion.', 'Standby'];
    case 'asking': return ['Requesting', 'Respond to the browser’s motion permission prompt.', 'Standby'];
    case 'insecure': return ['Insecure page', 'Open the HTTPS version of this page to enable sensor access.', 'Standby'];
    case 'absent': return ['API missing', 'This browser does not expose DeviceOrientationEvent. Check the browser details below.', 'Standby'];
    case 'denied': return ['Denied', 'Motion access was denied. Check the browser’s site permissions, then try again.', 'Standby'];
    case 'error': return ['Request failed', 'Motion permission request failed (' + session.error + '). Check site permissions and retry.', 'Standby'];
  }
  if (session.lastValid !== null && now - session.lastValid >= STALE_MS) {
    return ['Stale', 'No fresh beta/gamma pair for 2 seconds. Listening for the signal to resume.', 'Signal stale'];
  }
  if (session.raw && !valid(session.raw)) {
    return ['Missing axes', 'An event arrived without a usable beta/gamma pair. Dashes mark unavailable values.', 'Missing axes'];
  }
  if (!session.raw) {
    if (now - session.started >= STALE_MS) return ['No readings', 'Listening, but no orientation samples are available in this orientation.', 'Waiting'];
    return ['Listening', 'Waiting for the first orientation event.', 'Waiting'];
  }
  if (session.pose.layout === 'portrait') return ['Receiving', 'Raw readings are available. Rotate to landscape to calibrate.', 'Rotate phone'];
  if (session.pending) return ['Calibrating', 'Hold comfortably still while 12 angle pairs are collected.', 'Setting neutral'];
  if (!session.neutral) return ['Receiving', 'Raw angles are live. Hold comfortably and tap Calibrate.', 'Set neutral'];
  return ['Live', 'Tilt sideways, then tip the top edge.', 'Tracking'];
}

function mapped(now) {
  if (!session.neutral || session.pose.layout !== 'landscape' || !valid(session.raw) || now - session.lastValid >= STALE_MS) return null;
  const {beta, gamma} = session.raw;
  return output(project(beta, gamma, session.pose.angle), session.neutral, $('profile').value, $('invert-h').checked, $('invert-v').checked);
}

function read(event) {
  syncOrientation();
  const now = performance.now();
  const raw = {alpha:finite(event.alpha), beta:finite(event.beta), gamma:finite(event.gamma),
    absolute:typeof event.absolute === 'boolean' ? event.absolute : null, eventTimeMs:finite(event.timeStamp), receivedMs:now};
  session.raw = raw;
  session.received++;
  if (valid(raw)) {
    session.valid++;
    session.lastValid = now;
    if (session.pending) {
      session.pending.push(project(raw.beta, raw.gamma, session.pose.angle));
      if (session.pending.length === 12) {
        session.neutral = circularNeutral(session.pending);
        session.pending = session.neutral ? null : [];
        session.calibrationNote = session.neutral ? 'Neutral set' : 'Angles varied during calibration. Hold still for another 12 samples.';
      }
    }
  }
  if (capturing) recordSample(raw, now);
}

async function checkImplicitPermission(attempt) {
  if (!navigator.permissions?.query) return;
  const results = await Promise.all(['accelerometer', 'gyroscope'].map(async name => {
    try { return (await navigator.permissions.query({name})).state; }
    catch { return null; } // Some engines do not recognize these permission names.
  }));
  if (session !== attempt || !results.includes('denied')) return;
  window.removeEventListener('deviceorientation', read);
  session.phase = 'denied';
  session.permission = 'Denied by browser sensor permission';
  render();
}

async function enable() {
  if (session.phase === 'asking' || session.phase === 'listening') return;
  if (!window.isSecureContext) session.phase = 'insecure';
  else if (!window.DeviceOrientationEvent) session.phase = 'absent';
  else {
    const attempt = session;
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        session.phase = 'asking';
        render();
        const answer = await DeviceOrientationEvent.requestPermission();
        if (session !== attempt) return;
        session.permission = answer === 'granted' ? 'Granted' : 'Denied';
        if (answer !== 'granted') { session.phase = 'denied'; render(); return; }
      } else session.permission = 'No request method';
      session.phase = 'listening';
      session.started = session.rateStart = performance.now();
      window.addEventListener('deviceorientation', read);
      if (session.permission === 'No request method') void checkImplicitPermission(attempt);
    } catch (err) {
      if (session !== attempt) return;
      session.error = String(err?.name || 'Error').slice(0, 80);
      session.phase = session.error === 'NotAllowedError' ? 'denied' : 'error';
      session.permission = session.phase === 'denied' ? 'Denied' : 'Request failed';
    }
  }
  render();
}

function snapshot(now) {
  return {atMs:now, device:device(), settings:settings(), sensorState:stateAt(now)[0],
    permission:session.permission, events:session.received, usablePairs:session.valid,
    lastEventMs:session.raw?.receivedMs ?? null, lastUsablePairMs:session.lastValid};
}

function startCapture() {
  syncOrientation();
  const now = performance.now();
  capture = {format:'tilt-lab/v1', startedAt:new Date().toISOString(), timeOriginUnixMs:performance.timeOrigin ?? Date.now() - now,
    limits:{durationMs:MAX_MS, samples:MAX_SAMPLES, bytes:MAX_BYTES}, start:snapshot(now),
    contexts:[], samples:[], end:null, stopReason:null};
  capturing = true;
  captureBytes = 0;
  lastContextKey = '';
  deadlineTimer = setTimeout(() => stopCapture('time limit'), MAX_MS);
  render();
}

function stopCapture(reason) {
  if (!capturing) return;
  clearTimeout(deadlineTimer);
  capturing = false;
  capture.end = snapshot(performance.now());
  capture.stopReason = reason;
  render();
}

function recordSample(raw, now) {
  if (now - capture.start.atMs >= MAX_MS) { stopCapture('time limit'); return; }
  const context = settings();
  const key = JSON.stringify(context);
  const changed = key !== lastContextKey;
  const sample = {...raw, context:changed ? capture.contexts.length : capture.contexts.length - 1, mapped:mapped(now)};
  const cost = byteSize(sample) + 1 + (changed ? byteSize(context) + 1 : 0);
  // Reserve 32 KiB for the bounded start/end metadata and JSON envelope.
  if (captureBytes + cost > MAX_BYTES - 32768) { stopCapture('byte limit'); return; }
  if (changed) { capture.contexts.push(context); lastContextKey = key; }
  capture.samples.push(sample);
  captureBytes += cost;
  if (capture.samples.length === MAX_SAMPLES) stopCapture('sample limit');
}

function download() {
  if (!capture || capturing) return;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  const blob = new Blob([JSON.stringify(capture)], {type:'application/json'});
  downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = 'tilt-lab-' + capture.startedAt.replaceAll(':', '-') + '.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function reset() {
  clearTimeout(deadlineTimer);
  capturing = false;
  capture = null;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  window.removeEventListener('deviceorientation', read);
  session = freshSession();
  $('profile').value = 'original';
  $('invert-h').checked = $('invert-v').checked = false;
  $('device-label').value = '';
  render();
}

function showDevice(now) {
  const d = device(), p = session.pose;
  const api = (has, request) => has ? ('Available · ' + (request ? 'requestPermission available' : 'no request method')) : 'Unavailable';
  const age = t => t == null ? '—' : Math.max(0, Math.round(now - t)) + ' ms ago';
  const entries = [
    ['Secure context', d.secureContext ? 'Yes' : 'No'], ['Permission', session.permission],
    ['Orientation events', api(d.orientationAPI, d.orientationPermission)], ['Motion events', api(d.motionAPI, d.motionPermission)],
    ['Screen orientation API', d.screenOrientationAPI ? 'Available' : 'Unavailable'],
    ['Screen orientation', (p.type ?? 'Type unavailable') + ' · ' + fixed(p.screenAngle, 0) + '°'],
    ['Legacy orientation', fixed(p.legacyAngle, 0) + '°'], ['Mapping angle', p.angle + '° · ' + p.source],
    ['Viewport / screen', d.viewport.join(' × ') + ' / ' + d.screen.join(' × ') + ' CSS px · ' + d.pixelRatio + '×'],
    ['Platform / touch points', (d.platform || 'Unavailable') + ' / ' + (d.maxTouchPoints ?? '—')],
    ['User agent', d.userAgent], ['Usable / received', session.valid + ' / ' + session.received],
    ['Last event / usable pair', age(session.raw?.receivedMs) + ' / ' + age(session.lastValid)],
    ['Event rate', 'All orientation events per second, updated every second.']
  ];
  const list = $('device-info');
  if (!list.childElementCount) {
    for (const [label] of entries) {
      const dt = document.createElement('dt');
      dt.textContent = label;
      list.append(dt, document.createElement('dd'));
    }
  }
  entries.forEach(([, value], i) => {
    const node = list.children[i * 2 + 1];
    if (node.textContent !== value) node.textContent = value;
  });
}

function render() {
  syncOrientation();
  const now = performance.now();
  if (session.phase === 'listening' && now - session.rateStart >= 1000) {
    session.hz = (session.received - session.rateCount) * 1000 / (now - session.rateStart);
    session.rateCount = session.received;
    session.rateStart = now;
  }
  const [state, message, badge] = stateAt(now);
  const listening = session.phase === 'listening', live = mapped(now);
  display('state', state);
  $('state').dataset.tone = ['Live', 'Receiving', 'Calibrating'].includes(state) ? 'good' :
    ['Idle','Listening','Requesting'].includes(state) ? '' : 'warn';
  display('message', message);
  display('monitor-state', badge);
  $('monitor-state').dataset.live = String(!!live);
  $('enable').dataset.listening = String(listening);
  $('enable').disabled = listening || session.phase === 'asking';
  display('enable', listening ? 'Motion enabled' : session.phase === 'asking' ? 'Requesting permission…' : 'Enable motion');
  $('calibrate').disabled = !listening || session.pose.layout !== 'landscape' || !!session.pending;
  $('clear').disabled = !(session.neutral || session.pending);
  display('neutral-info', session.neutral ? 'Neutral H ' + fixed(session.neutral[0]) + '° · V ' + fixed(session.neutral[1]) + '°'
    : session.pending ? session.calibrationNote + ' (' + session.pending.length + '/12)' : session.calibrationNote);
  for (const axis of ['alpha','beta','gamma']) {
    const value = session.raw?.[axis] ?? null;
    display(axis, value === null ? '—' : fixed(value) + '°');
  }
  for (const [i, id] of ['h','v'].entries()) {
    display(id+'-deg', live ? signed(live.degrees[i], 1) + '°' : '—');
    display(id+'-target', (live ? signed(live.target[i], 2) : '—') + ' target');
  }
  $('dot').classList.toggle('live', !!live);
  $('dot').style.left = (50 + (live?.target[0] ?? 0) * 50) + '%';
  $('dot').style.top = (50 - (live?.target[1] ?? 0) * 50) + '%';
  display('events', String(session.received));
  display('rate', String(round(session.hz)));
  const p = session.pose, angleLabel = p.angle + '°' + (p.source === 'assumed 0°' ? ' assumed' : '');
  display('angle', p.layout + ' · ' + angleLabel);
  const pair = p.angle === 90 ? ['β','γ'] : p.angle === 270 ? ['−β','−γ'] : p.angle === 180 ? ['−γ','β'] : ['γ','−β'];
  display('formula', angleLabel + '  ·  H = ' + pair[0] + '  /  V = ' + pair[1] + '  (before overrides)');
  display('record', capturing ? 'Stop recording' : capture ? 'Record new take' : 'Start recording');
  display('scope-record', capturing ? 'Stop take' : capture ? 'New take' : 'Record');
  $('scope-record').setAttribute('aria-label', capturing ? 'Stop sensor recording' : capture ? 'Replace previous recording with a new take' : 'Start sensor recording');
  $('scope-record').dataset.active = $('record').dataset.active = String(capturing);
  $('download').disabled = !capture || capturing;
  display('rec-state', capturing ? 'Recording' : capture ? 'Ready to save' : 'Idle');
  if (capture) {
    const elapsed = Math.floor(((capture.end?.atMs ?? now) - capture.start.atMs) / 1000);
    display('rec-info', capture.samples.length + ' samples · ' + elapsed + ' s · ' +
      (capturing ? 'Stored in this tab.' : capture.stopReason + '. A new take replaces this one.'));
  } else display('rec-info', 'Raw samples and settings stay in this tab. Download saves a local copy.');
  if (document.querySelector('.device').open) showDevice(now);
}

$('enable').addEventListener('click', enable);
$('calibrate').addEventListener('click', () => {
  render();
  if ($('calibrate').disabled) return;
  session.pending = [];
  session.neutral = null;
  session.calibrationNote = 'Collecting neutral samples';
  render();
});
$('clear').addEventListener('click', () => {
  session.pending = session.neutral = null;
  session.calibrationNote = 'Neutral position cleared.';
  render();
});
for (const id of ['profile','invert-h','invert-v']) $(id).addEventListener('change', render);
$('reset').addEventListener('click', reset);
for (const id of ['record','scope-record']) $(id).addEventListener('click', () => capturing ? stopCapture('stopped by user') : startCapture());
$('download').addEventListener('click', download);
document.querySelector('.device').addEventListener('toggle', render);
window.addEventListener('resize', render);
window.addEventListener('orientationchange', render);
screen.orientation?.addEventListener?.('change', render);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopCapture('tab hidden');
  else render();
});
window.addEventListener('pagehide', () => stopCapture('page hidden'));
setInterval(() => {
  if (!document.hidden && (session.phase === 'listening' || capturing)) render();
}, 100);
render();
