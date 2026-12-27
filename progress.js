// Everything the app remembers, and the rules for what counts. Kept on the phone only.
const Progress = (() => {
  const { vocab, grammar } = window.CONTENT;
  const KEY = 'urdu.v2', FIRST = 'urdu.v1'; // the first version's progress is read once and left as it was
  const words = Object.fromEntries(vocab.words.map(w => [w.id, w]));
  const levels = vocab.levels.map((l, i) => ({ ...l, n: i + 1 }));
  // words: id -> { p: 1 once its level is passed, s: best stars, h: last five answers, 1 right and 0 wrong }
  let state = { xp: 0, days: [], stars: 0, saved: {}, words: {}, lessons: {}, old: {}, tests: {}, practised: {}, avatar: { pic: 'rose', colour: 0 } };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  // Kept twice: in the page's own storage, which the phone may write late, and by the Android side. The later copy wins.
  const phone = window.Phone;
  const keep = () => { state.writes = (state.writes || 0) + 1; const text = JSON.stringify(state); try { localStorage.setItem(KEY, text); } catch {} try { phone?.save?.(text); } catch {} };
  const spare = () => { try { return JSON.parse(phone.load()); } catch { return null; } };

  function carryOver(v1) {
    state.xp = v1.xp || 0; state.days = v1.days || []; state.saved = v1.saved || {};
    for (let [key, stars] of Object.entries(v1.stars || {})) {
      if (key === 'g1') key = 'g:present-be'; else if (key === 'g2') key = 'g:present-habitual';
      state.stars += stars;
      if (key.startsWith('g:')) { state.old[key.slice(2)] = stars; continue; }
      const [chapter, part] = key.slice(2).split('.').map(Number); // 40 words to a chapter, 8 to a part
      const from = (chapter - 1) * 40 + (part - 1) * 8;
      if (key.startsWith('v:') && from >= 0) for (const id of vocab.v1.slice(from, from + 8)) state.words[id] = { p: 1, s: stars, h: '' };
    }
  }
  const mine = [read(KEY), spare()].filter(Boolean).sort((a, b) => (b.writes || 0) - (a.writes || 0))[0], first = read(FIRST);
  if (mine) state = Object.assign(state, mine);
  else { if (first) carryOver(first); keep(); }

  /* ---- words ---- */
  const word = id => state.words[id] || { p: 0, s: 0, h: '' };
  const taught = id => !!word(id).p;
  // Wrong on two or more of the last five tries: not counted, and it comes back until it sticks.
  const shaky = id => taught(id) && [...word(id).h].filter(x => x === '0').length >= 2;
  const counts = id => taught(id) && !shaky(id);
  const tried = (id, ok) => { if (words[id]) state.words[id] = { ...word(id), h: (word(id).h + (ok ? 1 : 0)).slice(-5) }; };
  const pass = (ids, stars) => ids.forEach(id => { state.words[id] = { ...word(id), p: 1, s: Math.max(word(id).s, stars) }; });
  const shakyWords = () => vocab.words.filter(w => shaky(w.id)).map(w => w.id);

  /* ---- vocabulary levels ---- */
  const levelPassed = l => l.words.every(taught);
  const levelStars = l => levelPassed(l) ? Math.min(...l.words.map(id => word(id).s)) : 0;
  function finishLevel(l, stars) {
    const before = levelStars(l); pass(l.words, stars); state.stars += Math.max(0, levelStars(l) - before); keep();
  }
  function finishTest(chapter, right, asked, results) {
    const passed = right >= Math.ceil(asked * .8);
    const upTo = levels.filter(l => l.chapter <= chapter).flatMap(l => l.words);
    // A failed test only counts against words that have been taught.
    for (const [id, ok] of results) if (passed || taught(id)) tried(id, ok);
    if (passed) {
      const stars = right >= asked * .95 ? 3 : right >= asked * .9 ? 2 : 1;
      pass(upTo, 0); state.stars += Math.max(0, stars - (state.tests[chapter] || 0)); state.tests[chapter] = Math.max(stars, state.tests[chapter] || 0);
    }
    keep(); return passed;
  }

  /* ---- tenses ---- */
  const inFirst = x => (x.v1_ids || []).filter(id => state.old[id]);
  const lessonStars = l => state.lessons[l.id] || Math.max(0, ...inFirst(l).map(id => state.old[id]));
  const tenseLearned = t => t.lessons.every(l => lessonStars(l) > 0) || ((t.v1_ids || []).length > 0 && inFirst(t).length === t.v1_ids.length);
  function finishLesson(l, stars) {
    state.stars += Math.max(0, stars - lessonStars(l)); state.lessons[l.id] = Math.max(stars, lessonStars(l)); keep();
  }

  /* ---- days, points and the summary ---- */
  const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  const before = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  const today = () => { if (!state.days.includes(dayKey())) { state.days.push(dayKey()); keep(); } };
  function streak() {
    const have = new Set(state.days), now = new Date(); let n = 0, back = have.has(dayKey(now)) ? 0 : 1;
    while (have.has(dayKey(before(now, back + n)))) n++;
    return n;
  }
  function bestStreak() {
    const have = new Set(state.days); let best = 0;
    for (const k of have) {
      const [y, m, d] = k.split('-').map(Number), at = new Date(y, m - 1, d); if (have.has(dayKey(before(at, 1)))) continue;
      let n = 0; while (have.has(dayKey(before(at, -n)))) n++; best = Math.max(best, n);
    }
    return best;
  }
  // The forms of hona and chaahiye taught as words of their own are not extra words.
  const known = () => vocab.words.filter(w => w.pos !== 'verb form' && counts(w.id));
  const s = (n, one) => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`;
  function summary() {
    const k = known(), verbs = k.filter(w => w.pos === 'verb').length, tenses = grammar.tenses.filter(tenseLearned).length;
    return { words: k.length, verbs, tenses, coming: shakyWords().length,
      text: `You have a vocabulary of ${s(k.length, 'word')}, including ${s(verbs, 'verb')}. You can speak in ${s(tenses, 'tense')}.` };
  }

  /* ---- shortlist ---- */
  const toggleSave = it => { if (state.saved[it.id]) delete state.saved[it.id]; else state.saved[it.id] = { id: it.id, urdu: it.urdu, roman: it.roman, english: it.english, ...(it.alts ? { alts: it.alts } : {}), at: Date.now() }; keep(); };

  return { get state() { return state; }, keep, words, levels, tried, taught, shaky, shakyWords, levelPassed, levelStars, finishLevel, finishTest, lessonStars, tenseLearned, finishLesson, today, streak, bestStreak, summary, toggleSave };
})();
