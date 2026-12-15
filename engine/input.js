// Keyboard + on-screen touch controls share one state object.
export const keys = { left: false, right: false, gas: false, brake: false, horn: false };

const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', KeyH: 'horn', Space: 'horn' };

export function initInput(onPause) {
  addEventListener('keydown', (e) => {
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') onPause && onPause();
  });
  addEventListener('keyup', (e) => { if (MAP[e.code]) { keys[MAP[e.code]] = false; e.preventDefault(); } });
  addEventListener('blur', () => Object.keys(keys).forEach((k) => (keys[k] = false)));

  document.querySelectorAll('[data-key]').forEach((el) => {
    const k = el.dataset.key;
    const on = (e) => { keys[k] = true; el.classList.add('down'); e.preventDefault(); };
    const off = (e) => { keys[k] = false; el.classList.remove('down'); e.preventDefault(); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  });
}
