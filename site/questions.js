// Turns words and tenses into the steps of a lesson. A step is { type, item, options: [{ ok, ... }] } and so on.
const Questions = (() => {
  const { vocab, grammar } = window.CONTENT;
  const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const one = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- words ---------- */
  const items = Object.fromEntries(vocab.words.map(w => [w.id, { ...w, id: 'w:' + w.id, wid: w.id }]));
  const clash = (a, b) => Answers.wordsClash({ ...a, id: a.wid }, { ...b, id: b.wid });
  const early = vocab.levels.slice(0, 8).flatMap(l => l.words);
  // Three wrong options that could not fairly be called right, and that differ from each other too.
  // The first eight levels fill in when the pool runs out.
  function others(item, pool, n = 3) {
    const out = [];
    for (const id of [...shuffle(pool), ...shuffle(early)]) {
      const x = items[id];
      if (clash(item, x) || out.some(o => o.roman === x.roman || o.english === x.english || Answers.bare(o.urdu) === Answers.bare(x.urdu))) continue;
      out.push(x); if (out.length === n) break;
    }
    return out;
  }
  const options = (item, pool) => shuffle([item, ...others(item, pool)].map(x => ({ ok: x === item, urdu: x.urdu, roman: x.roman, english: x.english })));
  const listen = (id, pool) => ({ type: 'listen', item: items[id], options: options(items[id], pool) });
  const pick = (id, pool) => ({ type: 'pick', item: items[id], options: options(items[id], pool) });

  // Which poem, song or saying goes with which word: each is shown once, three to a level at most, best word first.
  const quoteFor = {};
  {
    const used = new Set();
    for (const l of vocab.levels) {
      let n = 0;
      for (const best of [true, false]) for (const id of l.words) {
        if (n === 3 || quoteFor[id]) continue;
        const q = vocab.quotes.find(q => !used.has(q.id) && (best ? q.word_ids[0] === id : q.word_ids.includes(id)));
        if (q) { quoteFor[id] = q; used.add(q.id); n++; }
      }
    }
  }

  function level(l) {
    const q = [], earlier = Progress.levels.slice(Math.max(0, l.n - 6), l.n - 1).flatMap(x => x.words);
    const near = n => { const own = l.words.slice(0, n); return own.length >= 6 ? own : [...own, ...shuffle(earlier).slice(0, 4)]; };
    for (let i = 0; i < l.words.length; i += 4) {
      const part = l.words.slice(i, i + 4), pool = near(i + 4);
      part.forEach(id => { q.push({ type: 'teach', item: items[id] }); if (quoteFor[id]) q.push({ type: 'quote', quote: quoteFor[id], item: items[id] }); });
      shuffle(part).forEach(id => q.push(listen(id, pool)));
      shuffle(part).slice(0, 2).forEach(id => q.push(pick(id, pool)));
      const say = part.map(id => items[id]).sort((a, b) => a.example.roman.length - b.example.roman.length)[0]; // a short line, easier to say and to recognise
      q.push({ type: 'speak', item: { ...say.example, id: say.id + ':ex' } });
    }
    shuffle(l.words).slice(0, 3).forEach(id => q.push(listen(id, l.words)));
    // Words that have not stuck yet come back here until they do.
    shuffle(Progress.shakyWords().filter(id => !l.words.includes(id))).slice(0, 2).forEach((id, i) => q.push({ ...(i ? pick : listen)(id, [...l.words, ...earlier]), back: true }));
    return q;
  }

  // A mini test after every five levels: 20 questions, 12 from those five and 8 from everything before.
  function test(chapter) {
    const of = f => Progress.levels.filter(f).flatMap(l => l.words);
    const recent = of(l => l.chapter === chapter), before = of(l => l.chapter < chapter), n = before.length ? 12 : 20;
    const first = a => [...shuffle(a.filter(Progress.shaky)).slice(0, 4), ...shuffle(a.filter(id => !Progress.shaky(id)))];
    const asked = [...first(recent).slice(0, n), ...first(before).slice(0, 20 - n)];
    const pool = [...recent, ...before];
    return shuffle(asked).map((id, i) => (i % 2 ? pick : listen)(id, pool));
  }

  /* ---------- tenses ---------- */
  const words = t => t.split(' ');
  // Urdu script writes the future ending as its own word (jaaun ga); Roman joins it. Glue it back so both have the same words.
  const urduWords = t => words(t).reduce((a, w) => { if (/^گ[اےی]؟?$/.test(w) && a.length) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
  const KINDS = ['statement', 'negative', 'question'];
  const lineId = (tid, src, r, kind) => ['g', tid, src, r.subject, r.gender || '', r.number || '', kind].join(':');

  // The gap hides the ending. Where every subject shares one ending (the ne tenses), it hides "mein ne" or "us ne" instead.
  function cutter(rows) {
    const cut = (r, from, n) => { const R = words(r.statement.roman), U = urduWords(r.statement.urdu); return { end: R.slice(from, from + n).join(' '), endUr: U.slice(from, from + n).join(' '), before: R.slice(0, from).join(' '), after: R.slice(from + n).join(' ') }; };
    const ending = r => cut(r, words(r.statement.roman).length - (r.blank || 1), r.blank || 1);
    if (rows.some(r => r.wrong_ends?.length) || new Set(rows.map(r => ending(r).end)).size > 2) return ending;
    return r => { const i = words(r.statement.roman).indexOf('ne'); return i < 1 ? ending(r) : cut(r, i - 1, 2); };
  }

  // One set: every subject of one verb in one tense. Makes any kind of question from it.
  // extra: lines with other verbs, which can stand in as wrong options by ear.
  function set(tid, src, rows, extra = []) {
    const cut = cutter(rows), right = r => Answers.endingsRight(r, rows, tid, x => cut(x).end);
    const saved = (r, kind) => ({ ...r[kind], id: lineId(tid, src, r, kind) });
    // Wrong lines for r that no fair reader would call right, by ear or by eye.
    const wrong = (r, kind, n = 3) => {
      const out = [], good = right(r);
      for (const x of [...shuffle(rows), ...shuffle(extra)]) {
        const a = r[kind], b = x[kind], same = rows.includes(x);
        if (x === r || a.roman === b.roman || a.english === b.english) continue;
        if (same && (Answers.heardClash(r, x) || Answers.heardClash(x, r) || (good.has(cut(x).end) && x.subject === r.subject))) continue;
        if (out.some(o => o.roman === b.roman || o.english === b.english)) continue;
        out.push({ urdu: b.urdu, roman: b.roman, english: b.english }); if (out.length === n) break;
      }
      return out;
    };
    const item = (r, kind) => ({ ...saved(r, kind), alts: wrong(r, kind) });
    const make = {
      listen(r, kind) {
        const it = item(r, kind), opts = [...it.alts];
        // Sometimes the choice is between saying it, denying it and asking it.
        const twist = one(KINDS.filter(k => k !== kind)), t = r[twist];
        if (t && opts.length && Math.random() < .5 && t.english !== it.english && !opts.some(o => o.english === t.english)) opts[opts.length === 3 ? 2 : opts.length] = t;
        return opts.length < 2 ? null : { type: 'listen', item: it, options: shuffle([{ ok: true, english: it.english }, ...opts.map(o => ({ english: o.english }))]) };
      },
      fill(r) {
        const it = item(r, 'statement'), c = cut(r), good = right(r), seen = new Set(), bad = [];
        const from = r.wrong_ends?.length ? r.wrong_ends.map(x => ({ end: x.roman, endUr: x.urdu })) : rows.map(cut);
        for (const x of shuffle(from)) if (!good.has(x.end) && x.end !== c.end && !seen.has(x.end)) { seen.add(x.end); bad.push(x); }
        return bad.length < 2 ? null : { type: 'fill', item: { ...it, before: c.before, after: c.after }, options: shuffle([{ ok: true, roman: c.end, urdu: c.endUr }, ...bad.slice(0, 3).map(x => ({ roman: x.end, urdu: x.endUr }))]) };
      },
      build(r, kind) {
        const it = item(r, kind), R = words(it.roman), U = urduWords(it.urdu), c = cut(r);
        const tiles = R.map((w, i) => ({ r: w.replace('?', ''), u: R.length === U.length ? U[i].replace('؟', '') : '' }));
        const accepted = new Set([it.roman, ...(r[kind].orders || [])].flatMap(Answers.ordersRight));
        // One or two tiles too many, but only endings that are wrong here.
        if (kind === 'statement' && !r.wrong_ends?.length) {
          const good = right(r), goodWords = new Set([...good].flatMap(words).concat(R));
          for (const e of good) accepted.add([c.before, e, c.after].filter(Boolean).join(' '));
          const extra = new Map(rows.map(cut).filter(x => !good.has(x.end)).flatMap(x => { const a = words(x.end), b = urduWords(x.endUr); return a.length === b.length ? a.map((w, i) => [w, b[i]]) : []; }).filter(([w]) => !goodWords.has(w)));
          shuffle([...extra]).slice(0, 2).forEach(([w, u]) => tiles.push({ r: w, u }));
        }
        return { type: 'build', item: it, tiles: shuffle(tiles), accepted: [...accepted].map(x => x.replace('?', '')) };
      },
      speak: (r, kind) => ({ type: 'speak', item: saved(r, kind) })
    };
    return { rows, cut, make };
  }
  // A lesson can mix verbs, so each verb gets its own set.
  function lessonSet(t, l) {
    const by = Map.groupBy ? Map.groupBy(l.rows, r => r.frame) : l.rows.reduce((m, r) => m.set(r.frame, [...(m.get(r.frame) || []), r]), new Map());
    const sets = new Map([...by].map(([f, rows]) => [f, set(t.id, f, rows, l.rows.filter(r => r.frame !== f))]));
    return { groups: [...by.values()], of: r => sets.get(r.frame), cut: r => sets.get(r.frame).cut(r) };
  }

  const quoteCard = q => { const R = q.roman.split('\n'), U = q.urdu.split('\n'), E = q.english.split('\n');
    return { type: 'quote', quote: { kind: q.kind?.split(',')[0], author: q.by, work: q.work, focus: q.shows.split(';').map(x => x.split(':')[0].trim()).join(' '), note: q.shows + '. ' + (q.note || ''),
      lines: R.map((x, i) => ({ roman: x, urdu: U[i] || '', english: E[i] || '' })) } }; };

  function lesson(t, l) {
    const q = [], s = lessonSet(t, l), n = t.lessons.indexOf(l);
    if (grammar.tenses[0] === t && n === 0 && grammar.guide) q.push({ type: 'guide' });
    if (t.quotes?.[n]) q.push(quoteCard(t.quotes[n]));
    q.push({ type: 'explain', tense: t, lesson: l });
    q.push({ type: 'table', groups: s.groups, cut: s.cut, kind: 'statement' });
    // Rows in turn from each verb, so that a lesson with several practises them all.
    const deck = () => { const g = shuffle(s.groups).map(shuffle), out = []; for (let i = 0; g.some(x => x[i]); i++) g.forEach(x => x[i] && out.push(x[i])); return out; };
    const take = (k, f) => { let got = 0; for (const r of deck()) { if (got === k) break; const x = f(s.of(r).make, r); if (x) { q.push(x); got++; } } };
    take(5, (m, r) => m.fill(r));
    take(4, (m, r) => m.listen(r, 'statement'));
    take(1, (m, r) => (r.subject === 'mein' || !l.rows.some(x => x.subject === 'mein')) && m.speak(r, 'statement'));
    ['negative', 'question', 'statement'].forEach(k => take(1, (m, r) => m.build(r, k)));
    if (n === t.lessons.length - 1 && t.examples?.length) q.push({ type: 'examples', items: t.examples });
    take(1, (m, r) => m.speak(r, 'question'));
    return q;
  }

  // Endless practice: one question at a time, from the verbs and words already passed.
  function practice(t) {
    const known = new Set(vocab.words.filter(w => Progress.taught(w.id)).map(w => w.id));
    const frames = Practice.frames(t.id, known), cache = new Map();
    let last = [], turn = 0;
    return () => {
      for (let i = 0; i < 40; i++) {
        const f = one(frames);
        if (last.includes(f.id) && i < 20) continue;
        if (!cache.has(f.id)) cache.set(f.id, set(t.id, f.id, Practice.rows(t.id, f)));
        const s = cache.get(f.id), type = ['fill', 'listen', 'build', 'fill', 'listen', 'build', 'speak'][turn % 7];
        const x = s.make[type](one(s.rows), type === 'fill' ? 'statement' : one(['statement', 'statement', 'negative', 'question']));
        if (!x) { if (i > 10) turn++; continue; }
        turn++; last = [...last, f.id].slice(-Math.min(4, frames.length - 1) || Infinity); return x;
      }
      const l = t.lessons[0], r = one(l.rows); return lessonSet(t, l).of(r).make.build(r, 'statement');
    };
  }

  /* ---------- the shortlist ---------- */
  // Lines saved in the first version carry no wrong options, so find the same line in today's lessons.
  function refresh(it) {
    if (it.id.startsWith('w:')) return items[it.id.slice(2)] || it;
    if (it.alts?.length >= 2) return it;
    for (const t of grammar.tenses) for (const l of t.lessons) for (const r of l.rows) for (const k of KINDS)
      if (r[k] && r[k].urdu === it.urdu && r[k].roman === it.roman && r[k].english === it.english) return { ...it, alts: lessonSet(t, l).of(r).make.build(r, k).item.alts };
    return it;
  }
  function shortlist() {
    const all = shuffle(Object.values(Progress.state.saved)).slice(0, 10).map(refresh);
    const pool = [...vocab.words.filter(w => Progress.taught(w.id)).map(w => w.id), ...early];
    const lines = (it, type) => it.alts?.length >= 2 ? { type, item: it, options: shuffle([{ ...it, ok: true }, ...it.alts]) } : null;
    const ask = type => all.map(it => it.wid ? (type === 'listen' ? listen : pick)(it.wid, pool) : lines(it, type)).filter(Boolean);
    const speak = all.filter((it, i) => i < 2 || (!it.wid && !(it.alts?.length >= 2)));
    return [...ask('listen'), ...shuffle(ask('pick')), ...speak.map(item => ({ type: 'speak', item }))];
  }

  return { items, quoteFor, level, test, lesson, practice, shortlist, set, shuffle, urduWords };
})();
