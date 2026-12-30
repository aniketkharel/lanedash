export function setupInstall(store) {
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  const standalone = window.matchMedia?.('(display-mode: standalone)');
  const installed = () => Boolean(standalone?.matches) || navigator.standalone === true;
  const update = () => store.patch({ visible: !installed() && Boolean(prompt || ios) });
  update();
  standalone?.addEventListener?.('change', update);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    store.patch({ visible: false, help: '' });
  });
  return async () => {
    store.patch({ help: '' });
    if (prompt) {
      const pending = prompt;
      prompt = null;
      try {
        await pending.prompt();
        const choice = await pending.userChoice;
        if (choice.outcome === 'accepted') store.patch({ visible: false });
        else update();
      } catch {
        store.patch({ help: 'Use your browser menu to install Scattershift.' });
        update();
      }
    } else {
      store.patch({ help: ios ? 'In Safari, tap Share → Add to Home Screen → Add.' : 'Use your browser menu to install or add Scattershift to your home screen. On iPhone, open Share and choose Add to Home Screen.' });
    }
  };
}

export function registerOffline(store) {
  const setStatus = status => store.patch({ status });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    setStatus('Offline installation requires a supported browser and HTTPS.');
    return;
  }
  const register = async () => {
    setStatus('Preparing offline play…');
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      if (!registration.active && registration.installing) {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !registration.active) {
            setStatus('Offline setup unavailable. Try again when connected.');
          }
        });
      }
      await navigator.serviceWorker.ready;
      setStatus('Offline play ready');
    } catch (error) {
      setStatus('Offline setup unavailable. Try again when connected.');
      console.warn('Offline setup failed:', error);
    }
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
