(function () {
  if (window.__nevichatPwaInstall) return;
  window.__nevichatPwaInstall = true;

  var STORAGE_KEY = 'nevichat-install-dismissed';
  var DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
  var deferredPrompt = null;
  var card = null;

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIos() {
    var ua = window.navigator.userAgent || '';
    var iPhone = /iPhone|iPad|iPod/i.test(ua);
    var iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return (iPhone || iPadOs) && !window.MSStream;
  }

  function wasDismissed() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var at = Number(raw);
      if (!Number.isFinite(at)) return true;
      return Date.now() - at < DISMISS_MS;
    } catch (e) {
      return false;
    }
  }

  function rememberDismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch (e) {}
  }

  function hideCard() {
    if (!card) return;
    card.classList.add('nevichat-pwa-hide');
    window.setTimeout(function () {
      if (card && card.parentNode) card.parentNode.removeChild(card);
      card = null;
    }, 220);
  }

  function injectStyles() {
    if (document.getElementById('nevichat-pwa-style')) return;
    var style = document.createElement('style');
    style.id = 'nevichat-pwa-style';
    style.textContent =
      '#nevichat-pwa-card{position:fixed;top:50%;right:14px;z-index:80;width:152px;height:152px;box-sizing:border-box;background:#1d4ed8;color:#fff;border-radius:34px;box-shadow:0 10px 22px rgba(29,78,216,.38);padding:12px;font-family:Inter,system-ui,sans-serif;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:translateY(-50%);animation:nevichat-pwa-in .28s ease}' +
      '#nevichat-pwa-card::before{content:"";position:absolute;inset:-5px;border-radius:38px;border:2px solid rgba(255,255,255,.5);animation:nevichat-pwa-ring 1.8s ease-out infinite;pointer-events:none}' +
      '#nevichat-pwa-card::after{content:"";position:absolute;left:-6px;top:50%;width:14px;height:14px;background:#1d4ed8;border-radius:3px;transform:translateY(-50%) rotate(45deg)}' +
      '@keyframes nevichat-pwa-in{from{opacity:0;transform:translate(12px,-50%)}to{opacity:1;transform:translateY(-50%)}}' +
      '@keyframes nevichat-pwa-ring{0%{transform:scale(.92);opacity:.65}70%{transform:scale(1.14);opacity:0}100%{transform:scale(1.14);opacity:0}}' +
      '#nevichat-pwa-card.nevichat-pwa-hide{opacity:0;transform:translate(8px,-50%);transition:opacity .2s ease,transform .2s ease}' +
      '#nevichat-pwa-card *{box-sizing:border-box}' +
      '#nevichat-pwa-card .nevichat-pwa-row{display:flex;flex-direction:column;align-items:center;gap:5px;width:100%}' +
      '#nevichat-pwa-card img{width:36px;height:36px;border-radius:50%;object-fit:cover;background:#fff;flex-shrink:0}' +
      '#nevichat-pwa-card .nevichat-pwa-copy{min-width:0}' +
      '#nevichat-pwa-card h2{margin:0;font-size:12px;line-height:1.2;font-weight:800;color:#fff}' +
      '#nevichat-pwa-card p{margin:2px 0 0;font-size:9px;line-height:1.3;color:rgba(255,255,255,.86)}' +
      '#nevichat-pwa-card .nevichat-pwa-ios{margin:5px 0 0;font-size:8px;line-height:1.3;color:rgba(255,255,255,.92)}' +
      '#nevichat-pwa-card button.nevichat-pwa-install{display:block;width:88px;margin-top:7px;border:0;border-radius:999px;background:#fff;color:#1d4ed8;font-size:11px;font-weight:800;padding:6px 10px;cursor:pointer}' +
      '@media (max-width:640px){#nevichat-pwa-card{right:10px;width:138px;height:138px;border-radius:30px}}';
    document.head.appendChild(style);
  }

  function showCard(mode) {
    if (card || isStandalone() || wasDismissed()) return;
    injectStyles();
    card = document.createElement('aside');
    card.id = 'nevichat-pwa-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Install NeviChat');
    var iosHelp =
      mode === 'ios'
        ? '<p class="nevichat-pwa-ios">To install NeviChat:<br>Tap Share → Add to Home Screen</p>'
        : '';
    var installBtn =
      mode === 'prompt'
        ? '<button type="button" class="nevichat-pwa-install">Install</button>'
        : '';
    card.innerHTML =
      '<div class="nevichat-pwa-row">' +
      '<img src="/favicon-192.png" alt="NeviChat" width="40" height="40">' +
      '<div class="nevichat-pwa-copy"><h2>Install NeviChat</h2><p>Android • iPhone</p></div>' +
      '</div>' +
      iosHelp +
      installBtn;
    document.body.appendChild(card);
    var btn = card.querySelector('.nevichat-pwa-install');
    if (btn) {
      btn.addEventListener('click', async function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try {
          var choice = await deferredPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') hideCard();
        } catch (e) {}
        deferredPrompt = null;
      });
    }
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    if (!isStandalone() && !wasDismissed()) showCard('prompt');
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideCard();
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  if (isIos() && !isStandalone() && !wasDismissed()) {
    window.setTimeout(function () {
      if (!card) showCard('ios');
    }, 900);
  }
})();
