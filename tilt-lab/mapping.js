// Positive horizontal is right. Positive vertical is up in both source games.
export function project(beta, gamma, angle) {
  if (angle === 90) return [beta, gamma];
  if (angle === 270) return [-beta, -gamma];
  if (angle === 180) return [-gamma, beta];
  return [gamma, -beta];
}

export function circularNeutral(pairs) {
  const rad = Math.PI / 180;
  const result = [];
  for (const axis of [0, 1]) {
    let sine = 0, cosine = 0;
    for (const pair of pairs) {
      sine += Math.sin(pair[axis] * rad);
      cosine += Math.cos(pair[axis] * rad);
    }
    if (Math.hypot(sine, cosine) / pairs.length < 0.85) return null;
    result.push(Math.atan2(sine, cosine) / rad);
  }
  return result;
}

function difference(value, base, profile) {
  const delta = value - base;
  if (profile === 'current') return ((delta + 540) % 360) - 180;
  if (delta > 180) return delta - 360;
  if (delta < -180) return delta + 360;
  return delta;
}

export function output(projected, neutral, profile, invertH, invertV) {
  const degrees = projected.map((v, i) => difference(v, neutral[i], profile) * ((i === 0 ? invertH : invertV) ? -1 : 1));
  const target = degrees.map(v => Math.sign(v) * Math.min(1, Math.max(0, (Math.abs(v) - 3.5) / 16.5)));
  return {degrees, target};
}
