// Runs last. In the installed iPhone app (native/) everything is already on the phone, so there is nothing to do.
// On the web: saves the app on the phone, and shows how to add it to the Home Screen when it is opened in the browser on an iPhone.
if (!Speech.inApp) {
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  const iphone = /iPhone|iPod|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  addEventListener('soundkept', () => { const p = document.getElementById('kept'); if (p) p.textContent = Speech.keptText(); });
  if (!iphone || installed) Speech.keepAll();
  else {
    const share = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const d = document.createElement('div'); d.id = 'install';
    d.innerHTML = `<div><img src="icons/icon-180.png" width="96" height="96" alt=""><h1>Put Learn Urdu on your Home Screen</h1><p>Then it opens like any other app, works without the internet and remembers your progress.</p>
      <ol><li><span>Tap the Share button ${share}. If you cannot see it, tap the three dots first.</span></li><li><span>Scroll down and tap <b>Add to Home Screen</b>. It may be under <b>View More</b>.</span></li><li><span>Leave <b>Open as Web App</b> on and tap <b>Add</b>.</span></li><li><span>Open <b>Learn Urdu</b> from your Home Screen.</span></li></ol>
      <button class="plain">Just try it here first</button><p class="soft">Progress made here does not move to the Home Screen app.</p></div>`;
    d.querySelector('button').addEventListener('click', () => { d.remove(); app.inert = false; Speech.keepAll(); });
    const app = document.getElementById('app'); app.inert = true; document.body.append(d);
  }
}
