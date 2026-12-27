// The iPhone's speech layer. iPhones have no Urdu voice and Home Screen apps cannot recognise speech, so the app
// brings recordings (voice/*.bin), makes practice sentences itself (voice-worker.js), and lets the learner record and compare.
const Speech = (() => {
  const inApp = !!window.Phone; // the installed app (native/), which carries every sound file inside it
  const audio = new Audio(); audio.preload = 'auto';
  let turn = 0, end = null, index = null, worker = null, jobs = {}, seq = 0;
  const roman = new Map(), packs = {}, made = new Map();

  /* ---- playing ---- */
  // iPhones only allow sound that starts from a tap. Playing silence on the first tap frees this player for later.
  const SILENT = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';
  addEventListener('click', () => { if (!audio.src) { audio.src = SILENT; audio.play().catch(() => {}); } }, { capture: true, once: true });
  const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };
  session('playback'); // so that lessons can be heard with the phone on silent
  let url = null;
  function play(blob, slow, mine) {
    if (mine !== turn) return { error: 'interrupted' };
    return new Promise(done => {
      let over = false, t;
      end = r => { if (over) return; over = true; clearTimeout(t); audio.onended = audio.onerror = null; done(r); };
      const finish = end;
      if (url) URL.revokeObjectURL(url);
      audio.onended = () => finish({ ok: true });
      audio.onerror = () => finish({ error: 'failed' });
      audio.src = url = URL.createObjectURL(blob);
      audio.preservesPitch = audio.webkitPreservesPitch = true;
      audio.defaultPlaybackRate = audio.playbackRate = slow ? 0.65 : 1;
      t = setTimeout(() => finish({ error: 'timeout' }), 30000);
      audio.play().catch(e => finish({ error: e.name === 'AbortError' ? 'interrupted' : 'blocked' }));
    });
  }

  /* ---- recordings ---- */
  const SOUND = 'urdu-sound';
  async function file(path) {
    if (inApp) { const r = await fetch(path); if (!r.ok) throw Error(path); return r; }
    try { const c = await caches.open(SOUND), hit = await c.match(path); if (hit) return hit; } catch {}
    const r = await fetch(path); if (!r.ok) throw Error(path);
    try { const c = await caches.open(SOUND); await c.put(path, r.clone()); } catch {}
    return r;
  }
  // Storage may put an ID3 tag in front of a pack, such as the signed note that Claude made it. The clips are counted from after it.
  async function pastTag(b) {
    const h = new Uint8Array(await b.slice(0, 10).arrayBuffer());
    return h[0] === 73 && h[1] === 68 && h[2] === 51 ? b.slice(10 + (h[6] << 21 | h[7] << 14 | h[8] << 7 | h[9])) : b;
  }
  const loadIndex = () => index ||= file(window.VOICE_FILES.index).then(r => r.json()).catch(e => { index = null; throw e; });
  const pack = n => packs[n] ||= file(window.VOICE_FILES.packs[n]).then(r => r.blob()).then(pastTag).catch(e => { delete packs[n]; throw e; });
  async function recorded(text) {
    const all = await loadIndex(), hit = all[text + '|' + (roman.get(text) || '').toLowerCase()] || all[text];
    return hit && (await pack(hit[0])).slice(hit[1], hit[1] + hit[2], 'audio/mpeg');
  }

  /* ---- practice sentences ---- */
  function wake() {
    if (worker) return worker;
    worker = new Worker('voice-worker.js');
    worker.onmessage = e => { const j = jobs[e.data.id]; delete jobs[e.data.id]; j?.(e.data); };
    worker.onerror = () => { Object.values(jobs).forEach(j => j({ error: 'failed' })); jobs = {}; worker?.terminate(); worker = null; };
    worker.postMessage({ files: window.VOICE_FILES });
    return worker;
  }
  function wav(x, rate) {
    const b = new DataView(new ArrayBuffer(44 + x.length * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, x.length * 2, true);
    let top = 0.01; for (const v of x) top = Math.max(top, Math.abs(v));
    x.forEach((v, i) => b.setInt16(44 + i * 2, v / top * 29000, true));
    return new Blob([b], { type: 'audio/wav' });
  }
  function make(text) {
    const key = text + '|' + (roman.get(text) || '');
    if (!made.has(key)) {
      if (made.size > 40) made.delete(made.keys().next().value);
      const p = new Promise(done => { const id = ++seq; jobs[id] = done; wake().postMessage({ id, urdu: text, roman: roman.get(text) || '' }); })
        .then(r => { if (r.error) { made.delete(key); throw Error(r.error); } return wav(r.sound, r.rate); });
      made.set(key, p);
    }
    return made.get(key);
  }
  function waiting(on) {
    document.getElementById('voicenote')?.remove(); if (!on) return;
    const p = document.createElement('p'); p.id = 'voicenote'; p.setAttribute('role', 'status'); p.textContent = 'Getting the voice ready. The first time takes a little longer.'; document.body.append(p);
  }

  async function say(text, slow) {
    stop(); const mine = turn; const t = setTimeout(() => mine === turn && waiting(true), 1200);
    try {
      const sound = await recorded(text) || await make(text);
      clearTimeout(t); if (mine === turn) waiting(false);
      return await play(sound, slow, mine);
    } catch { clearTimeout(t); if (mine === turn) waiting(false); return { error: mine === turn ? 'failed' : 'interrupted' }; }
  }

  /* ---- the learner's own voice ---- */
  let rec = null, last = null;
  const canListen = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  // Resolves to { ok } once the learner taps again or after eight seconds, or to { error: denied | busy | nothing | stopped }.
  async function record() {
    stop(); const mine = turn; session('play-and-record');
    let stream; const quit = r => { stream?.getTracks().forEach(t => t.stop()); session('playback'); return r; };
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return quit({ error: /NotAllowed|Security/.test(e.name) ? 'denied' : 'busy' }); }
    if (mine !== turn) return quit({ error: 'stopped' });
    return new Promise(done => {
      const parts = []; let r; try { r = rec = new MediaRecorder(stream); } catch { return done(quit({ error: 'busy' })); }
      const t = setTimeout(finish, 8000);
      r.ondataavailable = e => e.data.size && parts.push(e.data);
      r.onstop = () => {
        clearTimeout(t); if (rec === r) rec = null;
        if (mine !== turn) return done(quit({ error: 'stopped' }));
        last = new Blob(parts, { type: r.mimeType }); done(quit(last.size ? { ok: true } : { error: 'nothing' }));
      };
      r.start();
    });
  }
  function finish() { if (rec?.state === 'recording') rec.stop(); }
  const playMine = () => { stop(); return last ? play(last, false, turn) : Promise.resolve({ error: 'nothing' }); };

  function stop() { turn++; finish(); audio.pause(); waiting(false); const f = end; end = null; f?.({ error: 'interrupted' }); }

  /* ---- keeping every sound on the phone ---- */
  const kept = { done: 0, all: 0, failed: false };
  async function keepAll() {
    if (inApp || !window.caches || !window.isSecureContext) return;
    const v = window.VOICE_FILES, want = [v.index, ...v.packs, v.words, ...v.model, ...v.wasm, v.ort]; kept.all = want.length; kept.done = 0; kept.failed = false;
    navigator.storage?.persist?.().catch(() => {});
    for (const f of want) { try { await file(f); kept.done++; } catch { kept.failed = true; } dispatchEvent(new Event('soundkept')); }
    if (!kept.failed) { const c = await caches.open(SOUND); for (const r of await c.keys()) if (!want.some(f => new URL(f, location.href).href === r.url)) await c.delete(r); }
  }
  addEventListener('online', () => { if (kept.failed) keepAll(); });
  const keptText = () => inApp ? 'All sound is inside the app, so lessons work without the internet.' : !kept.all ? '' : kept.done === kept.all ? 'All sound is saved on this phone, so lessons work without the internet.'
    : kept.failed ? 'Some sound has not downloaded yet. It carries on next time you open the app online.' : `Saving the sound on this phone: ${Math.round(100 * kept.done / kept.all)}%. You can start learning meanwhile.`;

  // The same script can be said two ways (to and tu), so remember the Roman spelling of whatever is on screen.
  function note(x, deep = 0) {
    if (!x || typeof x !== 'object' || deep > 6) return;
    if (typeof x.urdu === 'string' && typeof x.roman === 'string') roman.set(x.urdu, x.roman);
    for (const v of Array.isArray(x) ? x : Object.values(x)) if (v && typeof v === 'object') note(v, deep + 1);
  }
  return { native: false, inApp, recorded, voice: () => 'ready', say, stop, canListen, record, finish, playMine, note, keepAll, keptText, settings() {} };
})();
