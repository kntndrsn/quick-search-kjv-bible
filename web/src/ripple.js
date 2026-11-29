// Material 3 press ripples matching the Android app's Compose buttons: a circle in the
// button's content color grows from the press point toward the center, then fades out.
const PRESSED_OPACITY = 0.1;
const FADE_IN_MS = 75;
const EXPAND_MS = 225;
const FADE_OUT_MS = 150;
const EXPAND_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';
const BOUNDED_EXTRA_RADIUS = 10;
// Android's tap timeout and touch slop: inside scrolling areas a touch shows feedback once it
// is clearly a tap, and moving farther than the slop turns it into a scroll or swipe.
const TAP_DELAY_MS = 100;
const TOUCH_SLOP = 8;

export function rippleGeometry(width, height, x, y, reduceMotion = false) {
  const radius = Math.hypot(width, height) / 2 + BOUNDED_EXTRA_RADIUS;
  if (reduceMotion) return { radius, startScale: 1, dx: 0, dy: 0 };
  return {
    radius,
    startScale: Math.min(1, (Math.max(width, height) * 0.3) / radius),
    dx: x - width / 2,
    dy: y - height / 2
  };
}

export function installRipples(doc = document) {
  const view = doc.defaultView;
  if (typeof view?.Element?.prototype.animate !== 'function' || typeof view.MutationObserver !== 'function') return;
  const pointers = new Map();
  const keys = new Map();
  const hosts = new Map();
  // Buttons that replace their text, like the text size label, would otherwise drop a running ripple.
  const observer = new view.MutationObserver(() => {
    for (const [button, entry] of hosts) {
      if (entry.host.parentNode !== button) button.append(entry.host);
    }
  });

  const pressable = (target) => {
    const button = target?.closest?.('button');
    return button && !button.disabled ? button : null;
  };

  const scrolls = (button) => {
    for (let node = button.parentElement; node && node !== doc.body; node = node.parentElement) {
      const style = view.getComputedStyle(node);
      if (/auto|scroll/.test(`${style.overflowX} ${style.overflowY}`)) return true;
    }
    return false;
  };

  function start(press) {
    press.timer = undefined;
    const { button } = press;
    const width = button.clientWidth;
    const height = button.clientHeight;
    if (!button.isConnected || button.disabled || !width || !height) return;
    const rect = button.getBoundingClientRect();
    const x = press.x === undefined ? width / 2 : press.x - rect.left - button.clientLeft;
    const y = press.y === undefined ? height / 2 : press.y - rect.top - button.clientTop;
    const reduceMotion = Boolean(view.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const { radius, startScale, dx, dy } = rippleGeometry(width, height, x, y, reduceMotion);
    let entry = hosts.get(button);
    if (!entry) {
      const host = doc.createElement('span');
      host.className = 'ripple-host';
      host.setAttribute('aria-hidden', 'true');
      button.append(host);
      entry = { host, waves: 0 };
      hosts.set(button, entry);
      observer.observe(button, { childList: true });
    }
    entry.waves += 1;
    const wave = doc.createElement('span');
    wave.className = 'ripple';
    Object.assign(wave.style, {
      width: `${radius * 2}px`,
      height: `${radius * 2}px`,
      left: `${width / 2 - radius}px`,
      top: `${height / 2 - radius}px`,
      backgroundColor: view.getComputedStyle(button).color
    });
    entry.host.append(wave);
    wave.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${startScale})` },
      { transform: 'translate(0, 0) scale(1)' }
    ], { duration: EXPAND_MS, easing: EXPAND_EASING, fill: 'forwards' });
    wave.animate([{ opacity: 0 }, { opacity: PRESSED_OPACITY }], { duration: FADE_IN_MS, easing: 'linear', fill: 'forwards' });
    press.wave = wave;
    press.startedAt = view.performance.now();
  }

  function remove(button, wave) {
    wave.remove();
    const entry = hosts.get(button);
    if (!entry || --entry.waves > 0) return;
    hosts.delete(button);
    entry.host.remove();
    if (!hosts.size) observer.disconnect();
  }

  function release(press) {
    // A quick tap still gets the full ripple, as on Android.
    if (press.timer !== undefined) {
      view.clearTimeout(press.timer);
      start(press);
    }
    const { button, wave } = press;
    if (!wave) return;
    const growing = Math.max(0, EXPAND_MS - (view.performance.now() - press.startedAt));
    view.setTimeout(() => {
      wave.animate([{ opacity: PRESSED_OPACITY }, { opacity: 0 }], { duration: FADE_OUT_MS, easing: 'linear', fill: 'forwards' });
      view.setTimeout(() => remove(button, wave), FADE_OUT_MS);
    }, growing);
  }

  function cancel(press) {
    if (press.timer === undefined) {
      release(press);
      return;
    }
    view.clearTimeout(press.timer);
    press.timer = undefined;
  }

  function cancelPointers() {
    for (const press of pointers.values()) cancel(press);
    pointers.clear();
  }

  function releaseKeys() {
    for (const press of keys.values()) release(press);
    keys.clear();
  }

  const options = { capture: true, passive: true };
  doc.addEventListener('pointerdown', (event) => {
    // A second finger means a pinch, not a press.
    if (!event.isPrimary) {
      cancelPointers();
      return;
    }
    if (event.button !== 0) return;
    const button = pressable(event.target);
    if (!button) return;
    const press = { button, x: event.clientX, y: event.clientY, touch: event.pointerType !== 'mouse' };
    pointers.set(event.pointerId, press);
    if (press.touch && scrolls(button)) press.timer = view.setTimeout(() => start(press), TAP_DELAY_MS);
    else start(press);
  }, options);
  doc.addEventListener('pointermove', (event) => {
    const press = pointers.get(event.pointerId);
    if (!press?.touch || Math.hypot(event.clientX - press.x, event.clientY - press.y) <= TOUCH_SLOP) return;
    pointers.delete(event.pointerId);
    cancel(press);
  }, options);
  doc.addEventListener('pointerup', (event) => {
    const press = pointers.get(event.pointerId);
    if (!press) return;
    pointers.delete(event.pointerId);
    release(press);
  }, options);
  doc.addEventListener('pointercancel', (event) => {
    const press = pointers.get(event.pointerId);
    if (!press) return;
    pointers.delete(event.pointerId);
    cancel(press);
  }, options);
  doc.addEventListener('keydown', (event) => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    const button = pressable(event.target);
    if (!button || keys.has(button)) return;
    const press = { button };
    keys.set(button, press);
    start(press);
  }, options);
  doc.addEventListener('keyup', (event) => {
    if (event.key === 'Enter' || event.key === ' ') releaseKeys();
  }, options);
  doc.addEventListener('focusout', releaseKeys, options);
  view.addEventListener('blur', () => {
    releaseKeys();
    cancelPointers();
  });
}
