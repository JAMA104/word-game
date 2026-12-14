// Answer checking for Vocab Games (Fastest Finger + Spelling Bee).
// - ignores capitals, punctuation, full-width/half-width differences and a leading a/an/the
// - Japanese answers ignore spaces
// - an answer cell can hold several accepted spellings separated by "/" (e.g. "shoe/shoes")

export function norm(s) {
  let t = String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(a|an|the) /, '');
  if (/[^\x00-\x7f]/.test(t)) t = t.replace(/ /g, '');   // Japanese: spaces don't matter
  return t;
}

export function accepted(answers) {
  const arr = Array.isArray(answers) ? answers : [answers];
  return arr.flatMap(a => String(a || '').split(/[\/／]/)).map(norm).filter(Boolean);
}

export function isCorrect(typed, answers) {
  const t = norm(typed);
  return !!t && accepted(answers).includes(t);
}

// Points for the n-th correct answer (0 = fastest): 10, 9, 8, 7, 6, then 5 for everyone else correct.
export const pointsFor = rank => Math.max(10 - rank, 5);

// Turn spreadsheet rows (arrays of cells) into word items.
// Fastest Finger columns: English | 漢字 | ひらがな | カタカナ | Other answers  (header row optional, any order if headed)
// Every filled-in column counts as a correct answer. "Other answers" can hold several, separated by / 、 or ,
export function rowsToWords(rows) {
  rows = rows.map(r => (r || []).map(c => String(c ?? '').trim())).filter(r => r.some(Boolean));
  if (!rows.length) return [];
  const head = rows[0].map(c => c.toLowerCase());
  const find = keys => head.findIndex(h => keys.some(k => h.includes(k)));
  let idx = { en: 0, kanji: 1, hira: 2, kata: 3, other: 4 };
  const hasHeader = find(['english', '英語', 'word', '単語', 'kanji', '漢字', 'hiragana', 'ひらがな', 'katakana', 'カタカナ', 'possible', 'other']) >= 0;
  if (hasHeader) {
    idx = {
      en: find(['english', '英語', 'word', '単語']),
      kanji: find(['kanji', '漢字']),
      hira: find(['hiragana', 'ひらがな', 'reading', 'よみ', '読み']),
      kata: find(['katakana', 'カタカナ']),
      other: find(['possible', 'other', 'also', 'alt', 'その他', '他の', '別'])
    };
    rows = rows.slice(1);
  }
  const get = (r, i) => (i >= 0 ? (r[i] || '') : '');
  const tidy = o => o.split(/[\/／、,，;；]/).map(x => x.trim()).filter(Boolean).join('/');
  return rows.map(r => ({ en: get(r, idx.en), kanji: get(r, idx.kanji), hira: get(r, idx.hira), kata: get(r, idx.kata), other: tidy(get(r, idx.other)) }))
    .filter(w => w.en && (w.kanji || w.hira || w.kata || w.other));
}

// Spelling Bee: one word or sentence per row (first non-empty cell); skips a header like "Word" / "Sentence".
export function rowsToBee(rows) {
  const out = rows.map(r => (r || []).map(c => String(c ?? '').trim()).find(Boolean)).filter(Boolean);
  if (out.length && /^(word|words|sentence|sentences|英語|単語|文)$/i.test(out[0])) out.shift();
  return out;
}

// Question + accepted answers for one Fastest Finger item.
export function ffQuestion(w, dir) {
  if (dir === 'ja2en') {
    const prompt = w.kanji ? (w.hira ? `${w.kanji}（${w.hira}）` : w.kanji) : (w.kata || w.hira);
    return { prompt: prompt || w.other.split('/')[0], answers: [w.en, w.other].filter(Boolean), show: w.en.split(/[\/／]/)[0].trim() };
  }
  const ja = [w.kanji, w.hira, w.kata].filter(Boolean);
  const all = [...ja, w.other].filter(Boolean);
  return { prompt: w.en.split(/[\/／]/)[0].trim(), answers: all, show: all.flatMap(a => a.split('/')).join(' / ') };
}
