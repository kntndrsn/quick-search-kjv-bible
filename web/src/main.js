import { mountApp } from './app.js';
import { assetUrl } from './data.js';

import { setOfflineRegistration } from './offline.js';
import { installRipples } from './ripple.js';
import { mountUpdateCheck, mountUpdatePrompt, watchForUpdates } from './update.js';

const root = document.getElementById('app');
mountApp(root);
installRipples();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const registration = navigator.serviceWorker.register(assetUrl('sw.js'), { updateViaCache: 'none' });
  setOfflineRegistration(registration);
  registration.then((registered) => {
    const prompt = mountUpdatePrompt(root.querySelector('.bottombar'), () => updates.apply());
    const updates = watchForUpdates(registered, { onUpdateReady: prompt.show });
    mountUpdateCheck(root.querySelector('.offline-control'), updates.checkNow);
  }, (error) => {
    console.error('Offline installation failed', error);
    window.dispatchEvent(new CustomEvent('offline-error', {
      detail: 'Offline installation failed. Reconnect and reload to retry.'
    }));
  });
}
