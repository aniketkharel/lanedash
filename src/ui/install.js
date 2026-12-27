export function setupInstall() {
  const button = document.getElementById('installApp');
  const help = document.getElementById('installHelp');
  const titleButton = document.getElementById('installTitle');
  const titleHelp = document.getElementById('installTitleHelp');
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const installed = () => standalone.matches || navigator.standalone === true;
  const update = () => {
    button.hidden = installed();
    if (titleButton) titleButton.hidden = installed() || (!prompt && !ios);
  };
  const hideHelp = () => {
    help.hidden = true;
    if (titleHelp) titleHelp.hidden = true;
  };
  update();
  standalone.addEventListener?.('change', update);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    button.hidden = true;
    if (titleButton) titleButton.hidden = true;
    hideHelp();
  });
  const install = async (message) => {
    hideHelp();
    if (prompt) {
      const pending = prompt;
      prompt = null;
      try {
        await pending.prompt();
        await pending.userChoice;
      } catch {
        message.textContent = 'Use your browser menu to install Lane Dash.';
        message.hidden = false;
      }
      update();
    } else {
      message.textContent = ios ? 'In Safari, tap Share → Add to Home Screen → Add.' : 'Use your browser menu to install or add Lane Dash to your home screen. On iPhone, open Share and choose Add to Home Screen.';
      message.hidden = false;
    }
  };
  button.addEventListener('click', () => install(help));
  titleButton?.addEventListener('click', () => install(titleHelp));
}

export function registerOffline() {
  const status = document.getElementById('offlineStatus');
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    status.textContent = 'Offline installation requires a supported browser and HTTPS.';
    status.hidden = false;
    return;
  }
  const register = async () => {
    status.hidden = false;
    status.textContent = 'Preparing offline play…';
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      if (!registration.active && registration.installing) {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !registration.active) {
            status.textContent = 'Offline setup unavailable. Try again when connected.';
          }
        });
      }
      await navigator.serviceWorker.ready;
      status.textContent = 'Offline play ready';
    } catch (error) {
      status.textContent = 'Offline setup unavailable. Try again when connected.';
      console.warn('Offline setup failed:', error);
    }
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
