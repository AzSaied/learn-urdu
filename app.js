{
const { vocab, grammar } = window.CONTENT;
const app = document.getElementById('app'), { levels, state } = Progress, { shuffle } = Questions;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ur = (t, tag = 'span') => `<${tag} class="ur" lang="ur" dir="rtl">${esc(t)}</${tag}>`;
const ro = t => `<span class="ro">${esc(t)}</span>`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

const P = {
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.500 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  book: '<path d="M4 5c3-1.500 6-1 8 .5v14c-2-1.500-5-2-8-.5zM20 5c-3-1.500-6-1-8 .5v14c2-1.500 5-2 8-.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  talk: '<path d="M4 5h16v11h-9l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  heart: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  me: '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 20a8 7 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  close: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>',
  go: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>',
  bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
};
const icon = (n, fill = 'currentColor') => `<svg viewBox="0 0 24 24" fill="${fill}" aria-hidden="true">${P[n]}</svg>`;
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const stars = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${starText(n)}</span>`;

/* ---------- pages ---------- */
let tab = 'vocab', page = null, lesson = null, openChapter = null; // page: { tense } or { sound } or { lines }, one step below a tab
const TABS = [['vocab', 'Vocabulary', 'book'], ['grammar', 'Grammar', 'talk'], ['saved', 'Saved', 'heart'], ['me', 'Me', 'me']];
const nav = () => `<nav aria-label="Main">${TABS.map(([k, n, i]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(i, i === 'heart' ? 'none' : undefined)}${n}</button>`).join('')}</nav>`;
const look = grammarLook => { document.body.className = grammarLook ? 't' : 'w'; };

const head = () => { const s = Progress.streak();
  return `<header class="top"><h1>Learn Urdu</h1><button class="mine" data-tab="me" aria-label="Me: ${state.xp} points, ${plural(s, 'day')} in a row"><span class="stat"><span><b>${state.xp.toLocaleString('en-GB')}</b> points</span><span><b>${s}</b> ${s === 1 ? 'day' : 'days'}</span></span>${Tiles.avatar(state.avatar.pic, state.avatar.colour, 42)}</button></header>`; };
const other = (to, art, title, note) => `<button class="other" data-tab="${to}">${art}<span><span><strong>${title}</strong><span>${note}</span></span>${icon('go')}</span></button>`;
const learnedTenses = () => grammar.tenses.filter(Progress.tenseLearned).length;

function levelRow(l, next) {
  const passed = Progress.levelPassed(l), st = Progress.levelStars(l), some = l.words.filter(Progress.taught).length;
  const note = !passed && some ? `${some} of ${l.words.length} words passed` : l.words.slice(0, 3).map(id => Progress.words[id].roman).join(', ');
  return `<button class="level ${l === next ? 'next' : ''}" data-level="${l.n}">${Tiles.badgeW(l.n, passed || l === next)}<span><strong>${esc(l.title)}</strong><span class="soft">${esc(note)}</span></span>${st ? stars(st) : passed ? '<span class="passed">Passed</span>' : l === next ? '<b>Start</b>' : ''}</button>`;
}
function vocabPage() {
  const next = levels.find(l => !Progress.levelPassed(l)), here = next ? next.chapter : vocab.chapters.length;
  openChapter ??= here;
  const chapter = (c, i) => {
    const n = i + 1, mine = levels.filter(l => l.chapter === n), done = mine.filter(Progress.levelPassed).length, last = mine.at(-1).n, t = state.tests[n];
    return `<details class="chapter" data-chapter="${n}" ${openChapter === n ? 'open' : ''}><summary><span><strong>${mine[0].n} to ${last}. ${esc(c.title)}</strong><span class="soft">${done === mine.length ? 'All passed' : done ? `${done} of ${mine.length} passed` : esc(c.note)}</span></span>${icon('go')}</summary>
    <div class="levels">${mine.map(l => levelRow(l, next)).join('')}
    <button class="level test" data-test="${n}">${Tiles.badgeT('✓', true)}<span><strong>Mini test</strong><span class="soft">Optional. Pass it and levels 1 to ${last} count as passed.</span></span>${t ? stars(t) : ''}</button></div></details>`;
  };
  return `${head()}${Tiles.heroW}<main>${other('grammar', Tiles.stars, 'Grammar', `${learnedTenses()} of ${grammar.tenses.length} tenses learned. Pick any one.`)}
  ${next ? `<section class="now"><h2>${state.xp ? 'Carry on' : 'Start here'}</h2>${levelRow(next, next)}<button class="plain" data-test="${here}">Know these words? Take the mini test</button></section>` : '<p>You have passed every level. Shabash!</p>'}
  <h2 class="all">All levels</h2><p class="soft">Open any level you like, in any order.</p>${vocab.chapters.map(chapter).join('')}</main>`;
}

function grammarPage() {
  const next = grammar.tenses.find(t => !Progress.tenseLearned(t)); let group = '', n = 0;
  const row = t => {
    n++; const done = t.lessons.filter(l => Progress.lessonStars(l)).length, learned = Progress.tenseLearned(t);
    return `<button class="level ${t === next ? 'next' : ''}" data-tense="${t.id}">${Tiles.badgeT(n, learned || t === next)}<span><strong>${esc(t.name)}</strong><span class="soft">${esc(t.plain)}${done && !learned ? `. ${done} of ${t.lessons.length} lessons done` : ''}</span></span>${learned ? '<span class="passed">Learned</span>' : t === next ? '<b>Next</b>' : ''}</button>`;
  };
  return `${head()}${Tiles.heroT}<main>${other('vocab', Tiles.thin, 'Vocabulary', `${plural(Progress.summary().words, 'word')} learned`)}
  <h2 class="all">Pick any tense</h2><p class="soft">They are in the order we suggest, but every one is open.</p>
  ${grammar.groups.map(g => `<section class="group"><h3>${esc(g.title)}</h3>${g.note ? `<p class="soft">${esc(g.note)}</p>` : ''}<div class="levels">${g.tense_ids.map(id => row(tenseOf(id))).join('')}</div></section>`).join('')}</main>`;
}
const tenseOf = id => grammar.tenses.find(t => t.id === id);
const backBar = title => `<div class="bar"><button data-up aria-label="Back">${icon('back', 'none')}</button><strong>${esc(title)}</strong></div>`;
function tensePage(t) {
  const learned = Progress.tenseLearned(t), next = t.lessons.find(l => !Progress.lessonStars(l)), n = state.practised[t.id] || 0;
  return `${backBar('All tenses')}${Tiles.bricks}<main><h1>${esc(t.name)}</h1><p class="plainname">${esc(t.plain)}</p><p>${esc(t.when)}</p>${t.pattern ? `<p class="pattern">${esc(t.pattern)}</p>` : ''}
  <h2 class="all">Lessons</h2><div class="levels">${t.lessons.map((l, i) => { const st = Progress.lessonStars(l), on = l === next && !learned;
    return `<button class="level ${on ? 'next' : ''}" data-lesson="${esc(l.id)}">${Tiles.badgeT(i + 1, st || on)}<span><strong>${esc(l.title)}</strong>${l.note ? `<span class="soft">${esc(l.note)}</span>` : ''}</span>${st ? stars(st) : on ? '<b>Start</b>' : ''}</button>`; }).join('')}</div>
  <h2 class="all">Practise this tense</h2>${learned ? `<p>As many questions as you like, using verbs and words you have passed.${n ? ` ${plural(n, 'question')} answered so far.` : ''}</p><button class="go" data-practice="${t.id}">Practise this tense</button>`
    : `<p>Finish the ${t.lessons.length === 1 ? 'lesson' : 'lessons'} above to open endless practice for this tense.</p>`}
  ${(t.tips || []).length + (t.mistakes || []).length ? `<h2 class="all">Good to know</h2><ul>${[...(t.tips || []), ...(t.mistakes || [])].map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</main>`;
}

function savedPage() {
  const items = Object.values(state.saved).sort((a, b) => b.at - a.at); Speech.note(items);
  return `${head()}${Tiles.vine}<main><h1>Words to work on</h1>${items.length ? `<p class="soft" style="margin:8px 0 16px">${items.length} saved. Tap the speaker to hear one again.</p>
  <button class="go" data-shortlist>Practise these</button>
  <div class="levels" style="margin-top:14px">${items.map(it => `<div class="saved"><button data-say="${esc(it.urdu)}" aria-label="Hear ${esc(it.roman)}">${icon('sound')}</button><div>${ur(it.urdu, 'div')}<div>${ro(it.roman)} <span class="en">${esc(it.english)}</span></div></div><button data-remove="${esc(it.id)}" aria-label="Remove ${esc(it.roman)}">${icon('bin')}</button></div>`).join('')}</div>`
  : `<div class="empty"><h2>Nothing saved yet</h2><p>In any lesson, tap Save on a word or a sentence that will not stick. It waits here so you can practise it on its own.</p></div>`}</main>`;
}

const summaryCard = () => { const s = Progress.summary();
  return `<div class="check summary"><h2>Your Urdu so far</h2><p>${s.text}</p>${s.coming ? `<p class="soft">${s.coming === 1 ? '1 more word is' : `${s.coming} more words are`} still tripping you up, so ${s.coming === 1 ? 'it' : 'they'} will pop up in later levels until ${s.coming === 1 ? 'it sticks' : 'they stick'}.</p>` : ''}</div>`; };
let picking = false;
const metLines = () => vocab.quotes.filter(q => q.word_ids.some(Progress.taught));
function mePage() {
  const { pic, colour } = state.avatar, n = metLines().length;
  return `${Tiles.vine}<main class="me"><button class="face" data-picking aria-expanded="${picking}">${Tiles.avatar(pic, colour, 132)}<span>${picking ? 'Done' : 'Change picture'}</span></button>
  ${picking ? `<div class="pics">${Object.entries(Tiles.PICS).map(([k, [name]]) => `<button data-pic="${k}" aria-label="${name}" aria-pressed="${k === pic}">${Tiles.avatar(k, colour, 64)}</button>`).join('')}</div><div class="colours">${Tiles.COLOURS.map((c, i) => `<button data-colour="${i}" aria-label="Colour ${i + 1}" aria-pressed="${i === colour}"><i style="background:${c}"></i></button>`).join('')}</div>` : ''}
  ${summaryCard()}
  <div class="tally"><div><b>${Progress.streak()}</b>days in a row</div><div><b>${Progress.bestStreak()}</b>longest run</div><div><b>${state.stars}</b>stars</div><div><b>${state.xp}</b>points</div></div>
  <button class="link" data-lines><span><strong>Songs, poems and sayings</strong><span class="soft">${n ? `${n} from words you have passed` : 'They collect here as you pass words'}</span></span>${icon('go')}</button>
  <button class="link" data-soundpage><span><strong>Sound check</strong><span class="soft">Test the Urdu voice and the microphone</span></span>${icon('go')}</button></main>`;
}

const VOICE = { ready: ['Urdu voice included', 'The Urdu voice comes with this app. Play the sample and check that you can hear it.'] };
function soundPage() {
  const v = VOICE[Speech.voice()];
  return `${backBar('Me')}<main><h1>Sound check</h1><p id="kept" class="soft" style="margin-top:8px">${Speech.keptText()}</p>
  <div class="check"><h2>${v[0]}</h2><p>${v[1]}</p><button class="go" data-say="سلام، آپ کا نام کیا ہے؟">Play a sample</button><p id="sayout" class="soft">It says: Salaam, aap ka naam kya hai?</p>
  ${Speech.native ? '<button class="plain" data-voices>Open voice settings</button>' : ''}</div>
  <div class="check"><h2>Microphone</h2><p>Tap, say <b>bahut shukriya</b>, then tap again. You will hear the voice, then yourself. Your recording never leaves this phone.</p>
  ${Speech.canListen() ? '<button class="go mic" data-mictest>Say bahut shukriya</button>' : ''}<p id="micout" class="soft" aria-live="polite">${Speech.canListen() ? '' : 'Recording is not available here. You can still say each line aloud and mark it yourself.'}</p></div></main>`;
}
const linesPage = () => { const met = metLines();
  return `${backBar('Me')}${Tiles.vine}<main><h1>Songs, poems and sayings</h1>${met.length ? met.map(q => `<div class="check">${poem(q)}<button class="plain" data-say="${esc(q.lines.map(l => l.urdu).join('۔ '))}">Hear it</button></div>`).join('') : '<div class="empty"><p>Pass a level and any song, poem or saying that goes with its words will be kept here.</p></div>'}</main>`; };

function draw() {
  lesson = null; Speech.stop();
  look(tab === 'grammar');
  app.innerHTML = (page?.tense ? tensePage(tenseOf(page.tense)) : page?.sound ? soundPage() : page?.lines ? linesPage() : { vocab: vocabPage, grammar: grammarPage, saved: savedPage, me: mePage }[tab]()) + nav();
  scrollTo(0, 0);
}
app.addEventListener('toggle', e => {
  const d = e.target; if (!d.dataset?.chapter) return;
  if (d.open) { openChapter = +d.dataset.chapter; document.querySelectorAll('.chapter[open]').forEach(x => { if (x !== d) x.open = false; }); }
  else if (openChapter === +d.dataset.chapter) openChapter = 0;
}, true);

/* ---------- lessons ---------- */
// opts: done(right, tries) saves the result and returns the last screen; test: no second tries; more: () => step, for endless practice
function begin(steps, opts) {
  lesson = { steps, at: 0, right: 0, tries: 0, missed: {}, results: [], later: [], ...opts };
  look(opts.grammar);
  if (!Speech.native) try { history.pushState(null, ''); } catch {}
  drawStep();
}
function startLevel(l) {
  begin(Questions.level(l), { done(right, tries) {
    const st = grade(right, tries), next = levels[l.n];
    Progress.finishLevel(l, st); openChapter = null;
    return { title: 'Level finished', stars: st, text: `${right} of ${tries} right first time.`, extra: summaryCard(), next: next && { label: `Next: ${next.title}`, run: () => startLevel(next) }, home: 'Back to levels' };
  } });
}
const testTop = c => levels.filter(l => l.chapter <= c).length;
function startTest(c) {
  const steps = Questions.test(c), need = Math.ceil(steps.length * .8), top = testTop(c);
  begin([{ type: 'intro', title: `Mini test: levels 1 to ${top}`, text: `${steps.length} questions, mostly from levels ${levels.find(l => l.chapter === c).n} to ${top}. Get ${need} right and every level up to ${top} counts as passed.`, note: 'You get one try at each question. If it does not go well, nothing is lost and you can take it again.' }, ...steps], { test: true, done(right, tries) {
    const passed = Progress.finishTest(c, right, tries, lesson.results), next = levels.find(l => !Progress.levelPassed(l)); openChapter = null;
    return passed ? { title: 'Test passed', stars: state.tests[c], text: `${right} of ${tries} right. Levels 1 to ${top} are passed.`, extra: summaryCard(), next: next && { label: `Next: ${next.title}`, run: () => startLevel(next) }, home: 'Back to levels' }
      : { title: 'Not this time', text: `${right} of ${tries} right. You need ${need} to pass.`, extra: '<p>Nothing is lost. The next try has different questions.</p>', next: { label: 'Try again', run: () => startTest(c) }, home: 'Back to levels' };
  } });
}
function startLesson(t, l) {
  begin(Questions.lesson(t, l), { grammar: true, done(right, tries) {
    const st = grade(right, tries), before = Progress.tenseLearned(t); Progress.finishLesson(l, st);
    const learned = Progress.tenseLearned(t), next = t.lessons.find(x => !Progress.lessonStars(x));
    const text = `${right} of ${tries} right first time.`, home = 'Back to this tense';
    return learned ? { title: before ? 'Lesson finished' : 'Tense learned', stars: st, text, extra: summaryCard() + (before ? '' : '<div class="check"><h2>Practice is open</h2><p>Practise this tense for as long as you like, using words you have passed.</p></div>'), next: { label: 'Practise this tense', run: () => startPractice(t) }, home }
      : { title: 'Lesson finished', stars: st, text, next: next && { label: `Next: ${next.title}`, run: () => startLesson(t, next) }, home };
  } });
}
function startPractice(t) {
  const more = Questions.practice(t);
  begin([more()], { grammar: true, more, tense: t, done: (right, tries) => ({ title: 'Good practice', text: tries ? `${right} of ${tries} right first time.` : 'Come back any time.', home: 'Back to this tense', next: { label: 'Keep going', run: () => startPractice(t) } }) });
}
function startShortlist() {
  begin(Questions.shortlist(), { done: (right, tries) => ({ title: 'Practice finished', stars: tries ? grade(right, tries) : 0, text: tries ? `${right} of ${tries} right first time.` : 'All said aloud.', home: 'Back to saved' }) });
}
const grade = (right, tries) => { const p = tries ? right / tries : 1; return p >= .9 ? 3 : p >= .7 ? 2 : 1; };

/* ---------- lesson screens ---------- */
const band = back => lesson.grammar ? (back ? Tiles.bricksBack : Tiles.bricks) : Tiles.vine;
const card = (body, cls = '') => `<div class="card ${cls}">${band()}<div>${body}</div>${band(true)}</div>`;
const soundButtons = t => `<div class="sound"><button data-say="${esc(t)}">${icon('sound')}Hear it</button><button class="slow" data-slow="${esc(t)}">Slowly</button></div>`;
const saveButton = it => `<button class="plain save" data-save aria-pressed="${!!state.saved[it.id]}">${icon('heart', state.saved[it.id] ? 'currentColor' : 'none')}<span>${state.saved[it.id] ? 'Saved' : 'Save for later'}</span></button>`;
const plainWord = w => w.toLowerCase().replace(/[^a-z'-]/g, '');
const markFocus = (text, focus) => { const f = new Set((focus || '').split(/\s+/).map(plainWord).filter(Boolean)); return esc(text).split(/(\s+)/).map(w => f.has(plainWord(w)) ? `<mark>${w}</mark>` : w).join(''); };
const go = (t = 'Continue') => `<button class="go" data-next>${t}</button>`;
const poem = q => q.lines.map(l => `<div class="verse">${l.urdu ? ur(l.urdu, 'div') : ''}<div class="ro">${markFocus(l.roman, q.focus)}</div><div class="en">${esc(l.english)}</div></div>`).join('') + `<p class="by">${[q.author, q.work].filter(Boolean).map(x => esc(x.replace(/\.$/, ''))).join('. ')}</p>`;
const QUOTE = { song: 'You may know this song', film: 'You may know this film', expression: 'People say this all the time', poem: 'A famous line' };
const GENDER = { m: 'masculine', f: 'feminine', 'm/f': 'masculine or feminine' };
// The part of a line that changes with the subject, in a second colour.
const formText = (r, kind, cut) => {
  const t = r[kind].roman; if (kind !== 'statement') return esc(t);
  const c = cut(r); return [esc(c.before), `<span class="hl">${esc(c.end)}</span>`, esc(c.after)].filter(x => x).join(' ');
};
const heading = s => s.back ? '<p class="soft">One that tripped you up before</p>' : '';

const SCREENS = {
  intro: s => [`<div class="intro">${Tiles.sunW}</div><h1>${esc(s.title)}</h1><p>${esc(s.text)}</p><p class="soft">${esc(s.note)}</p>`, go('Start the test')],
  quote: s => [`<h2>${QUOTE[s.quote.kind] || QUOTE.poem}</h2>${card(poem(s.quote), 'poem')}${soundButtons(s.quote.lines.map(l => l.urdu).join('۔ '))}<p>${esc(s.quote.note)}</p>`, go()],
  teach: s => [`<h2>New word</h2>${card(`${ur(s.item.urdu, 'div')}<div class="ro">${esc(s.item.roman)}</div><div class="en">${esc(s.item.english)}${s.item.gender ? `<br><small>${GENDER[s.item.gender] || esc(s.item.gender)}</small>` : ''}</div>`)}${soundButtons(s.item.urdu)}
    <button class="example form" data-say="${esc(s.item.example.urdu)}"><span>${ur(s.item.example.urdu, 'div')}<span class="ro">${esc(s.item.example.roman)}</span><br><span class="en">${esc(s.item.example.english)}</span></span><span class="ico">${icon('sound')}</span></button>`, saveButton(s.item) + go()],
  explain: s => [`<p class="soft">${esc(s.tense.name)}</p><h2>${esc(s.lesson.title)}</h2><p>${esc(s.lesson.intro || s.tense.when)}</p><ul>${(s.lesson.points || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>`, go('Show me each form')],
  guide: () => [`<h2>Who you are talking to</h2><p>Urdu has three words for “you”. Pick by respect. When unsure, say aap.</p><div class="forms">${grammar.guide.map(g => `<button class="form" data-say="${esc(g.urdu)}"><span>${ro(g.roman)} <span class="en">${esc(g.english)}</span><br>${esc(g.use)}</span>${ur(g.urdu)}</button>`).join('')}</div>`, go()],
  examples: s => [`<h2>In real life</h2><p>Tap each line and say it back.</p><div class="forms">${s.items.map(x => `<button class="form" data-say="${esc(x.urdu)}"><span>${ur(x.urdu, 'div')}${ro(x.roman)}<br><span class="en">${esc(x.english)}</span></span><span class="ico">${icon('sound')}</span></button>`).join('')}</div>`, go()],
  table: s => [`<h2>Tap each line and say it aloud</h2><div class="seg">${['statement', 'negative', 'question'].map(k => `<button data-kind="${k}" aria-pressed="${s.kind === k}">${{ statement: 'Statement', negative: 'Negative', question: 'Question' }[k]}</button>`).join('')}</div>
    <div class="forms">${s.groups.map((g, i) => (i ? '<hr>' : '') + g.map(r => `<button class="form" data-say="${esc(r[s.kind].urdu)}"><span><span class="ro">${formText(r, s.kind, s.cut)}</span><br><span class="en">${esc(r[s.kind].english)}</span></span>${ur(r[s.kind].urdu)}</button>`).join('')).join('')}</div>`, go('Try it')],
  listen: s => [`${heading(s)}<h2>What do you hear?</h2><button class="sunbtn" data-say="${esc(s.item.urdu)}" aria-label="Hear it again">${lesson.grammar ? Tiles.sunT : Tiles.sunW}<span>${icon('sound')}</span></button><div class="sound"><button class="slow" data-slow="${esc(s.item.urdu)}">Slowly</button></div><div class="opts">${s.options.map((o, i) => `<button data-opt="${i}">${esc(o.english)}</button>`).join('')}</div>`, ''],
  pick: s => [`${heading(s)}<h2>Which one means “${esc(s.item.english)}”?</h2><div class="opts">${s.options.map((o, i) => `<button data-opt="${i}">${ro(o.roman)}${ur(o.urdu)}</button>`).join('')}</div>`, ''],
  fill: s => [`<h2>Finish the sentence</h2>${card(`<div class="ro">${esc(s.item.before)} … ${esc(s.item.after)}</div><div class="en">${esc(s.item.english)}</div>`, 'line')}<div class="opts">${s.options.map((o, i) => `<button data-opt="${i}">${ro(o.roman)}${ur(o.urdu)}</button>`).join('')}</div>`, ''],
  build: s => {
    s.used ||= [];
    const tile = (i, a) => `<button data-${a}="${i}">${esc(s.tiles[i].r)}${s.tiles[i].u ? ur(s.tiles[i].u) : ''}</button>`;
    return [`<h2>Build it in Urdu</h2>${card(`<div class="en">${esc(s.item.english)}</div>`, 'line')}<div class="tiles answer">${s.used.map(i => tile(i, 'back')).join('')}</div><div class="tiles">${s.tiles.map((_, i) => s.used.includes(i) ? '' : tile(i, 'tile')).join('')}</div>`, `<button class="go" data-check ${s.used.length ? '' : 'disabled'}>Check</button>`];
  },
  speak: s => [`<h2>Your turn to speak</h2>${card(`${ur(s.item.urdu, 'div')}<div class="ro">${esc(s.item.roman)}</div><div class="en">${esc(s.item.english)}</div>`, 'say')}${soundButtons(s.item.urdu)}
    ${Speech.canListen() ? `<div class="sound"><button class="big mic" data-mic aria-label="Start speaking">${icon('mic')}</button></div>` : ''}<p id="micout" aria-live="polite" style="text-align:center">${Speech.canListen() ? 'Tap the microphone, say it, then tap again to compare yourself with the voice.' : 'Say it aloud a few times, then carry on.'}</p>`, `<button class="plain" data-self>${Speech.canListen() ? 'I said it, move on' : 'I said it'}</button>`]
};

const autoText = s => ({ teach: s.item, listen: s.item }[s.type])?.urdu;
function drawStep(quiet) {
  // Endless practice writes its next question here, after any missed one whose turn has come.
  if (lesson.more && lesson.at === lesson.steps.length) { const due = lesson.later.findIndex(x => x.at <= lesson.at); lesson.steps.push(due >= 0 ? lesson.later.splice(due, 1)[0].step : lesson.more()); }
  const s = lesson.steps[lesson.at];
  if (!s) return finish();
  Speech.note(s);
  const [body, foot] = SCREENS[s.type](s);
  const top = lesson.more ? `<strong>Practise: ${esc(lesson.tense.name)}</strong><span class="soft count">${lesson.tries} so far</span>` : `<div class="track"><i style="width:${100 * lesson.at / lesson.steps.length}%"></i></div>`;
  app.innerHTML = `<div class="bar"><button data-quit aria-label="${lesson.more ? 'Stop practising' : 'Leave the lesson'}">${icon('close', 'none')}</button>${top}</div>${lesson.more ? Tiles.stars : ''}<section class="step">${body}</section><div class="foot">${foot}${lesson.more ? '<button class="plain" data-stop>Stop for now</button>' : ''}</div>`;
  if (!quiet) { scrollTo(0, 0); Speech.stop(); if (autoText(s)) hear(autoText(s)); }
}

function hear(text, slow) {
  Speech.say(text, slow).then(r => {
    const out = document.getElementById('sayout');
    if (r.error && !/interrupted|cancel|timeout|stopped/.test(r.error)) {
      if (out) out.textContent = 'No sound came out. Turn the volume up and tap again. The first time, the sound may need the internet.';
      else if (lesson && !lesson.warned) {
        lesson.warned = true;
        const p = document.createElement('p'); p.className = 'verdict bad'; p.textContent = 'The sound did not play. Turn the volume up and tap to hear it. The first time, it may need the internet.';
        document.querySelector('.step')?.append(p);
      }
    }
  });
}

function answered(ok) {
  const s = lesson.steps[lesson.at];
  if (s.done) return; s.done = true;
  Progress.today();
  if (!s.retry) { lesson.tries++; if (ok) { lesson.right++; state.xp += 10; } if (lesson.more) state.practised[lesson.tense.id] = (state.practised[lesson.tense.id] || 0) + 1; }
  if (s.item.wid) { if (lesson.test) lesson.results.push([s.item.wid, ok]); else Progress.tried(s.item.wid, ok); }
  Progress.keep();
  if (!ok) {
    lesson.missed[s.item.id] = s.item;
    const again = { ...s, done: false, retry: true, used: null, options: s.options && shuffle(s.options) };
    if (lesson.more) lesson.later.push({ at: lesson.at + 4, step: again }); else if (!lesson.test) lesson.steps.push(again);
  }
  document.querySelector('.foot').innerHTML = `<p class="verdict ${ok ? 'good' : 'bad'}" role="status">${ok ? 'Right' : lesson.test ? 'Not quite. This is the answer.' : 'Not quite. This one comes back later.'}</p><div class="was"><span>${ro(s.item.roman)} <span class="en">${esc(s.item.english)}</span></span>${ur(s.item.urdu)}</div>${ok ? '' : saveButton(s.item)}<button class="go ${ok ? 'good' : ''}" data-next>Continue</button>`;
  hear(s.item.urdu);
}

async function speakTurn(btn, item, after) {
  if (btn.classList.contains('on')) return Speech.finish();
  const out = document.getElementById('micout');
  btn.classList.add('on'); btn.setAttribute('aria-label', 'Stop recording'); out.textContent = 'Say it now, then tap again.';
  const r = await Speech.record();
  if (!btn.isConnected) return;
  btn.classList.remove('on'); btn.setAttribute('aria-label', 'Record again');
  if (r.error) { out.textContent = { denied: 'The microphone is blocked. Allow it for this app in Settings, or say the line aloud and move on.', nothing: 'Nothing was recorded. Try again.' }[r.error] || 'Recording did not work that time. Try again, or move on.'; return after?.(false); }
  out.innerHTML = 'First the voice, then you. Do they sound alike?<span class="both"><button class="plain" data-both>Hear both again</button></span>';
  after?.(true);
  const both = async () => { const a = await Speech.say(item.urdu); if (a.ok) await Speech.playMine(); };
  out.querySelector('[data-both]').addEventListener('click', e => { e.stopPropagation(); both(); });
  await both();
}

function finish() {
  const l = lesson, was = state.stars; Progress.today();
  const r = l.done(l.right, l.tries), missed = Object.values(l.missed), got = state.stars - was; l.over = r;
  Progress.keep();
  app.innerHTML = `${l.grammar ? Tiles.heroT : Tiles.heroW}<section class="step done"><h1>${esc(r.title)}</h1>${r.stars ? stars(r.stars) : ''}<p>${esc(r.text)}${got ? ` ${plural(got, 'new star')}.` : ''}</p>${r.extra || ''}
  ${missed.length ? `<div class="check"><h2>These tripped you up</h2>${missed.map(m => `<div class="was"><span>${ro(m.roman)} <span class="en">${esc(m.english)}</span></span>${ur(m.urdu)}</div>`).join('')}<button class="plain" data-saveall>Save them for practice</button></div>` : ''}</section><div class="foot">${r.next ? `<button class="go" data-onward>${esc(r.next.label)}</button>` : ''}<button class="${r.next ? 'plain' : 'go'}" data-home>${r.home}</button></div>`;
  scrollTo(0, 0);
}

/* ---------- input ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, s = lesson?.steps[lesson.at];
  if (d.tab) { tab = d.tab; page = null; picking = false; draw(); }
  else if (d.level) startLevel(levels[d.level - 1]);
  else if (d.test) startTest(+d.test);
  else if (d.tense) { page = { tense: d.tense }; draw(); }
  else if (d.lesson) { const t = tenseOf(page.tense); startLesson(t, t.lessons.find(l => l.id === d.lesson)); }
  else if (d.practice) startPractice(tenseOf(d.practice));
  else if ('shortlist' in d) startShortlist();
  else if ('up' in d) { page = null; draw(); }
  else if ('soundpage' in d) { page = { sound: true }; draw(); }
  else if ('lines' in d) { page = { lines: true }; draw(); }
  else if ('picking' in d) { picking = !picking; draw(); }
  else if (d.pic) { state.avatar.pic = d.pic; Progress.keep(); draw(); }
  else if (d.colour) { state.avatar.colour = +d.colour; Progress.keep(); draw(); }
  else if ('say' in d) hear(d.say);
  else if ('slow' in d) hear(d.slow, true);
  else if ('voices' in d) Speech.settings();
  else if ('mictest' in d) speakTurn(b, { urdu: 'بہت شکریہ', roman: 'bahut shukriya' });
  else if (d.remove) { delete state.saved[d.remove]; Progress.keep(); draw(); }
  else if ('saveall' in d) { Object.values(lesson.missed).forEach(m => { if (!state.saved[m.id]) Progress.toggleSave(m); }); b.textContent = 'Saved'; b.disabled = true; }
  else if ('home' in d || 'quit' in d) draw();
  else if ('onward' in d) lesson.over.next.run();
  else if (!s) return;
  else if ('stop' in d) finish();
  else if ('next' in d) { lesson.at++; drawStep(); }
  else if ('save' in d) { Progress.toggleSave(s.item); b.outerHTML = saveButton(s.item); }
  else if (d.kind) { s.kind = d.kind; drawStep(true); }
  else if (d.opt && !s.done) {
    const pick = s.options[d.opt];
    [...b.parentNode.children].forEach((x, i) => { if (s.options[i].ok) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
    answered(!!pick.ok);
  }
  else if (d.tile && !s.done) { s.used.push(+d.tile); drawStep(true); }
  else if (d.back && !s.done) { s.used = s.used.filter(i => i !== +d.back); drawStep(true); }
  else if ('check' in d) answered(s.accepted.includes(s.used.map(i => s.tiles[i].r).join(' ')));
  else if ('mic' in d) speakTurn(b, s.item, ok => {
    if (!ok) return;
    if (!s.done) { s.done = true; state.xp += 15; Progress.today(); Progress.keep(); }
    document.querySelector('.foot').innerHTML = '<button class="go good" data-next>Continue</button>';
  });
  else if ('self' in d) { Speech.stop(); lesson.at++; drawStep(); }
});
// Android's back button: leave a lesson first, then a page, then return to the first tab, then let the app close.
window.goBack = () => {
  if (lesson) { draw(); return true; }
  if (page) { page = null; draw(); return true; }
  if (tab !== 'vocab') { tab = 'vocab'; draw(); return true; }
  return false;
};
window.addEventListener('popstate', () => { if (lesson) draw(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Speech.stop(); else if (!lesson && page?.sound) draw(); });
draw();
}
