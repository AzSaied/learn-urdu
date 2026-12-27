// Speaks practice sentences with a small voice that runs on the phone, off the main thread.
let ready;
const get = async (f, as) => {
  let r; try { r = await (await caches.open('urdu-sound')).match(f); } catch {}
  r ||= await fetch(f); if (!r.ok) throw Error(f); return r[as]();
};
async function start(files) {
  const base = new URL('.', location.href);
  const whole = async list => { const p = await Promise.all(list.map(f => get(f, 'arrayBuffer'))), all = new Uint8Array(p.reduce((n, x) => n + x.byteLength, 0)); let at = 0; for (const x of p) { all.set(new Uint8Array(x), at); at += x.byteLength; } return all; };
  const [words, code, wasm, model] = await Promise.all([get(files.words, 'json'), get(files.ort, 'text'), whole(files.wasm), whole(files.model)]);
  const js = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); importScripts(js); URL.revokeObjectURL(js);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.wasm.wasmPaths = { mjs: new URL(files.glue, base).href };
  return { words, session: await ort.InferenceSession.create(model, { executionProviders: ['wasm'] }) };
}
// The script and the Roman together say how a word sounds; a few also depend on the word before.
function sounds(w, urdu, roman) {
  const U = [], R = roman.toLowerCase().replace(/[?]/g, '').trim().split(/\s+/);
  for (const x of urdu.replace(/؟/g, '').trim().split(/\s+/)) if (/^گ[اےی]$/.test(x) && U.length) U[U.length - 1] += ' ' + x; else U.push(x);
  if (U.length !== R.length) return null;
  const out = [];
  for (let i = 0; i < U.length; i++) {
    const k = U[i] + '|' + R[i], ids = w.near[(U[i - 1] || '^') + '>' + k] || w.words[k]; if (!ids) return null;
    if (i) out.push(w.space); out.push(...ids);
  }
  out.push(/؟/.test(urdu) ? w.ask : w.stop);
  return [w.start, w.pad, ...out.flatMap(x => [x, w.pad]), w.end];
}
let queue = Promise.resolve();
onmessage = ({ data }) => {
  if (data.files) { ready = start(data.files); ready.catch(() => {}); return; }
  queue = queue.then(async () => {
    try {
      const { words, session } = await ready, ids = sounds(words, data.urdu, data.roman);
      if (!ids) return postMessage({ id: data.id, error: 'unknown' });
      const out = await session.run({ input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new ort.Tensor('float32', Float32Array.of(.4, 1.15, .5), [3]) });
      const sound = new Float32Array(Object.values(out)[0].data);
      postMessage({ id: data.id, sound, rate: 22050 }, [sound.buffer]);
    } catch (e) { postMessage({ id: data.id, error: String(e.message || e) }); }
  });
};
ready = Promise.reject(Error('not started')); ready.catch(() => {});
