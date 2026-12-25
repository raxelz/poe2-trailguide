// Your zone on the map and your act's tab pulse together. Each is redrawn at its own moments, which would restart its
// animation out of step, so every new one is put on the same clock.
export function syncPulses() {
  document.addEventListener('animationstart', (e) => {
    if (e.animationName === 'pulse' || e.animationName === 'herePulse') e.target.getAnimations().forEach((a) => (a.startTime = 0));
  });
}
