export function setupInstall() {
  const titleButton = document.getElementById('installTitle');
  const titleHelp = document.getElementById('installTitleHelp');
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  const standalone = window.matchMedia?.('(display-mode: standalone)');
  const installed = () => Boolean(standalone?.matches) || navigator.standalone === true;
  const update = () => {
    if (titleButton) titleButton.hidden = installed() || (!prompt && !ios);
  };
  const hideHelp = () => {
    if (titleHelp) titleHelp.hidden = true;
  };
  update();
  standalone?.addEventListener?.('change', update);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    if (titleButton) titleButton.hidden = true;
    hideHelp();
  });
  const install = async (message) => {
    hideHelp();
    if (!message) return;
    if (prompt) {
      const pending = prompt;
      prompt = null;
      try {
        await pending.prompt();
        await pending.userChoice;
      } catch {
        message.textContent = 'Use your browser menu to install Scattershift.';
        message.hidden = false;
      }
      update();
    } else {
      message.textContent = ios ? 'In Safari, tap Share → Add to Home Screen → Add.' : 'Use your browser menu to install or add Scattershift to your home screen. On iPhone, open Share and choose Add to Home Screen.';
      message.hidden = false;
    }
  };
  titleButton?.addEventListener('click', () => install(titleHelp));
}

export function registerOffline() {
  const status = document.getElementById('offlineStatus');
  const setStatus = (text) => {
    if (!status) return;
    status.hidden = false;
    status.textContent = text;
  };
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
