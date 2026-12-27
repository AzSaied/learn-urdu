// Which answers count as right. The rules are explained in ../../v2-answers/README.md.
const Answers = (() => {
const bare = t => t.replace(/[\u064B-\u065F]/g, '');

// ---- Words ----
// True when b must not be offered as a wrong option for a.
const wordsClash = (a, b) => a.id === b.id || bare(a.urdu) === bare(b.urdu) || a.roman === b.roman || a.english === b.english
  || (a.also_right || []).includes(b.id) || (b.also_right || []).includes(a.id);

// ---- Grammar rows: { subject, gender: 'm' | 'f' | null, number: 'singular' | 'plural' } ----
const third = r => r.subject === 'yeh' || r.subject === 'woh';
const same = (a, b) => (a.gender || '') === (b.gender || '');
const find = (rows, subject, gender, number) => rows.find(r => r.subject === subject && (r.gender || '') === (gender || '') && (!number || r.number === number));

// "Finish the sentence": every row whose ending is also right for row r. Compare the endings, not the rows,
// because the same ending can come from another subject (jaate hain: aap, ham, they).
function alsoRightRows(r, rows, tenseId) {
  const out = [r];
  if (third(r)) {
    // Respect: "he" or "she" often takes the plural. Near and far are both he or she.
    for (const s of ['yeh', 'woh']) for (const n of r.number === 'plural' ? ['plural'] : ['singular', 'plural']) out.push(find(rows, s, r.gender, n));
  }
  if (r.subject === 'ham' && r.gender === 'f') out.push(find(rows, 'ham', 'm'));      // many women say ham jaate hain
  if (r.subject === 'tum' && r.gender === 'f') out.push(find(rows, 'tu', 'f'));       // tum thi, tum gayi; harmless where the endings differ (see endingsRight)
  if (tenseId === 'commands' && r.subject === 'aap') out.push(find(rows, 'ham', null)); // aap jaayein is as polite as aap jaaiye
  return out.filter(Boolean);
}
// endOf(row) gives the hidden text of a row. Returns the set of endings to accept.
function endingsRight(r, rows, tenseId, endOf) {
  const own = endOf(r);
  return new Set(alsoRightRows(r, rows, tenseId)
    .filter(x => !(r.subject === 'tum' && x.subject === 'tu') || /een$/.test(own)) // only where tum takes theen, gayeen, jaateen
    .map(endOf));
}
// "What do you hear?": true when the English of row b also fits the Urdu of row a.
function heardClash(a, b) {
  if (third(a) && third(b) && same(a, b)) return a.number === 'plural' || b.number === 'singular';
  return a.subject === 'ham' && b.subject === 'ham' && a.gender === 'm';
}

// "Build it in Urdu": every word order to accept.
function ordersRight(roman) {
  const out = [roman], w = roman.replace(/\?$/, '').split(' ');
  if (w[0] === 'kya' && !w.includes('ke')) out.push([...w.slice(1), 'kya'].join(' ') + (roman.endsWith('?') ? '?' : ''));
  if (w[0] === 'shaayad' || w[0] === 'kaash') { const n = w[2] === 'ne' ? 3 : 2; out.push([...w.slice(1, n), w[0], ...w.slice(n)].join(' ')); }
  return out;
}
return { bare, wordsClash, alsoRightRows, endingsRight, heardClash, ordersRight };
})();
