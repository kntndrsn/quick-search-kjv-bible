const MIN_CHECK_GAP_MS = 60 * 1000;
const INSTALL_WAIT_MS = 60 * 1000;

// A new deploy installs beside the running page and waits. Long-lived mobile tabs and
// installed apps rarely close, so look for deploys on resume and offer to switch.
export function watchForUpdates(registration, {
  serviceWorker = navigator.serviceWorker,
  page = document,
  onUpdateReady,
  reload = () => location.reload(),
  now = Date.now
}) {
  let controlled = Boolean(serviceWorker.controller);
  let reloading = false;
  let lastCheck = now();

  // Every open reader reloads together so no page runs old code against the new worker.
  serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    reload();
  });

  const notify = () => {
    if (registration.waiting && serviceWorker.controller) onUpdateReady();
  };
  const track = (worker) => worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed') notify();
  });
  registration.addEventListener('updatefound', () => track(registration.installing));
  track(registration.installing);
  notify();

  const check = () => {
    if (page.visibilityState !== 'visible' || now() - lastCheck < MIN_CHECK_GAP_MS) return;
    lastCheck = now();
    registration.update().catch((error) => console.warn('Update check failed', error));
  };
  page.addEventListener('visibilitychange', check);

  // Resolves 'current', 'ready' (the update bar is shown), 'downloading', or 'failed'.
  const checkNow = async ({ onDownloading = () => {}, installWait = INSTALL_WAIT_MS } = {}) => {
    lastCheck = now();
    try {
      await registration.update();
    } catch (error) {
      console.warn('Update check failed', error);
      return 'failed';
    }
    const installing = registration.installing;
    if (installing && serviceWorker.controller) {
      onDownloading();
      const state = await new Promise((resolve) => {
        const timeout = setTimeout(() => finish('downloading'), installWait);
        const changed = () => {
          if (installing.state === 'installed' || installing.state === 'activated') finish('installed');
          if (installing.state === 'redundant') finish('failed');
        };
        const finish = (result) => {
          clearTimeout(timeout);
          installing.removeEventListener('statechange', changed);
          resolve(result);
        };
        installing.addEventListener('statechange', changed);
        changed();
      });
      // A slow install still raises the update bar through updatefound once verified.
      if (state !== 'installed') return state;
    }
    if (!registration.waiting || !serviceWorker.controller) return 'current';
    onUpdateReady();
    return 'ready';
  };

  return {
    checkNow,
    apply() {
      const waiting = registration.waiting;
      if (waiting) waiting.postMessage('skip-waiting');
      else if (!reloading) {
        reloading = true;
        reload();
      }
    },
    stop() {
      page.removeEventListener('visibilitychange', check);
    }
  };
}

const CHECK_MESSAGES = {
  current: 'You have the latest version.',
  ready: 'A new version is ready. Tap Update below to switch.',
  downloading: 'Still downloading the new version. An Update bar will appear when it is ready.',
  failed: 'Could not check for updates. Check your connection and try again.'
};

export function mountUpdateCheck(panel, checkNow) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'check-updates';
  button.textContent = 'Check for updates';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.hidden = true;
  panel.append(button, status);
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.hidden = false;
    status.textContent = 'Checking for updates…';
    const result = await checkNow({
      onDownloading: () => { status.textContent = 'Downloading the new version…'; }
    });
    status.textContent = CHECK_MESSAGES[result];
    button.disabled = false;
  });
}

export function mountUpdatePrompt(before, onUpdate) {
  const prompt = document.createElement('div');
  prompt.className = 'update-prompt';
  prompt.hidden = true;
  prompt.innerHTML = `
    <p role="status"></p>
    <button type="button" class="update-later">Later</button>
    <button type="button" class="update-now">Update</button>
  `;
  before.before(prompt);
  const status = prompt.querySelector('[role="status"]');
  const update = prompt.querySelector('.update-now');
  prompt.querySelector('.update-later').addEventListener('click', () => {
    prompt.hidden = true;
  });
  update.addEventListener('click', () => {
    update.disabled = true;
    update.textContent = 'Updating…';
    onUpdate();
  });
  return {
    show() {
      prompt.hidden = false;
      status.textContent = 'A new version is available.';
    }
  };
}
