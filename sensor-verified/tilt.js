// Project the vertical into screen coordinates before subtracting the resting pose.
// Z-X'-Y'' Euler angles may jump together while the glass moves smoothly.
const rad = Math.PI / 180;
const wrapped = (a, b) => ((a - b + 540) % 360) - 180;

export function screenPose(beta, gamma, angle) {
  const cb = Math.cos(beta * rad);
  const side = Math.sin(gamma * rad) * cb, top = Math.sin(beta * rad);
  const normal = Math.cos(gamma * rad) * cb;
  let right = side, up = -top;
  if (angle === 90) { right = top; up = side; }
  if (angle === 270) { right = -top; up = -side; }
  if (angle === 180) { right = -side; up = top; }
  const span = Math.hypot(up, normal);
  return {roll: Math.atan2(right, span) / rad,
    pitch: span > .16 ? Math.atan2(up, normal) / rad : null};
}

function screenAngle() {
  const modern = screen.orientation?.angle, legacy = window.orientation;
  // Some portrait-native phones expose a default zero along with a usable legacy angle.
  const landscape = innerWidth > innerHeight;
  const sideways = a => Number.isFinite(a) && Math.abs(a % 180) === 90;
  const value = landscape && sideways(legacy) && !sideways(modern) ? legacy :
    Number.isFinite(modern) ? modern : legacy;
  return Number.isFinite(value) && value % 90 === 0 ? (value % 360 + 360) % 360 : null;
}

function command(delta, dead, full) {
  return Math.sign(delta) * Math.min(1, Math.max(0, (Math.abs(delta) - dead) / (full - dead)));
}

export function makeTilt(notify) {
  const button = document.querySelector('#tilt'), center = document.querySelector('#recenter');
  const state = {status:'off', permission:'unknown', angle:null, x:0, y:0, events:0, received:0};
  let enabled = false, neutral = null, batch = null, targetX = 0, targetY = 0, last = 0, deadline = 0;

  function status(value, message) {
    state.status = value;
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', enabled ? 'Arrêter l’inclinaison' : 'Diriger en inclinant le téléphone');
    center.hidden = !enabled;
    if (message) notify(message);
  }
  function release() { state.x = state.y = targetX = targetY = 0; }
  function off(value, message) {
    window.removeEventListener('deviceorientation', read);
    enabled = false; neutral = batch = null; release(); status(value, message);
  }
  function recenter() {
    if (!enabled) return;
    state.angle = screenAngle(); neutral = batch = null; release();
    deadline = performance.now() + 3500;
    status('calibrating', 'Garde ta position de vol un instant…');
  }
  function read(event) {
    state.received++;
    if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const now = performance.now(), angle = screenAngle();
    if (angle !== state.angle) recenter();
    if (angle === null) return;
    const pose = screenPose(event.beta, event.gamma, angle);
    last = now; state.events++;
    if (!neutral) {
      if (pose.pitch === null) { batch = null; return; }
      if (!batch || now - batch.last > 2500 || Math.abs(pose.roll - batch.roll) > 3 ||
          Math.abs(wrapped(pose.pitch, batch.pitch)) > 3) {
        batch = {start:now, last:now, roll:pose.roll, pitch:pose.pitch, n:0, dx:0, dy:0};
      }
      batch.last = now; batch.n++;
      batch.dx += pose.roll - batch.roll; batch.dy += wrapped(pose.pitch, batch.pitch);
      if (batch.n < 2 || now - batch.start < 120) return;
      neutral = {roll:batch.roll + batch.dx / batch.n, pitch:batch.pitch + batch.dy / batch.n};
      status('active', 'C’est prêt ! Penche doucement pour voler.'); return;
    }
    if (state.status === 'stale') status('active', 'Inclinaison prête !');
    targetX = command(pose.roll - neutral.roll, 3.5, 20);
    targetY = pose.pitch === null ? 0 : command(wrapped(pose.pitch, neutral.pitch), 2.2, 15);
  }

  button.addEventListener('click', async () => {
    if (state.status === 'asking') return;
    if (enabled) { off('off', 'Manette prête !'); return; }
    if (!window.isSecureContext) { off('insecure', 'L’inclinaison demande HTTPS. Utilise la manette.'); return; }
    const api = window.DeviceOrientationEvent;
    if (!api) { off('unavailable', 'Inclinaison indisponible. Utilise la manette.'); return; }
    state.permission = 'implicit';
    if (typeof api.requestPermission === 'function') {
      status('asking', 'Autorise le mouvement pour incliner le téléphone.');
      try { state.permission = await api.requestPermission(); }
      catch { state.permission = 'error'; }
      if (state.permission !== 'granted') { off('denied', 'Inclinaison bloquée. La manette est prête.'); return; }
    }
    enabled = true; state.events = state.received = 0; last = 0;
    window.addEventListener('deviceorientation', read); recenter();
  });
  center.addEventListener('click', recenter);
  window.addEventListener('orientationchange', recenter);
  screen.orientation?.addEventListener?.('change', recenter);
  return {state, recenter, update(dt) {
    if (!enabled) return;
    const now = performance.now();
    if (state.angle !== screenAngle()) recenter();
    if (!neutral && now >= deadline) {
      off('unavailable', state.angle === null ? 'Orientation inconnue. Utilise la manette.' :
        state.events ? 'Calibrage incomplet. Réessaie ou utilise la manette.' : 'Capteur silencieux. Utilise la manette.');
      return;
    }
    if (neutral && state.status === 'active' && now - last > 850) {
      release(); status('stale', 'Capteur silencieux. La manette est prête.');
    }
    const k = 1 - Math.exp(-14 * dt);
    state.x += (targetX - state.x) * k; state.y += (targetY - state.y) * k;
  }};
}
