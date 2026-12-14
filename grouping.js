// Word matching: decides which answers count as "the same word".
// - ignores capitals, spaces, punctuation and a leading a/an/the
// - treats simple plurals as the same: dog/dogs, bus/buses, berry/berries, shoe/shoes

export function clean(word) {
  return String(word || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(a|an|the) /, '');
}

function variants(c) {
  const v = new Set([c]);
  if (c.endsWith('ies') && c.length > 4) v.add(c.slice(0, -3) + 'y');
  if (c.endsWith('es') && c.length > 3) v.add(c.slice(0, -2));
  if (c.endsWith('s') && c.length > 2) v.add(c.slice(0, -1));
  return [...v];
}

// items: [{pid, name, word, t}]  ->  groups: [{label, originals, members}]
export function groupItems(items) {
  items = items.map(it => ({ ...it, clean: clean(it.word) }));
  const parent = items.map((_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };

  const firstIndex = new Map();
  items.forEach((it, i) => { if (!firstIndex.has(it.clean)) firstIndex.set(it.clean, i); });
  items.forEach((it, i) => {
    for (const v of variants(it.clean)) if (firstIndex.has(v)) union(i, firstIndex.get(v));
  });

  const byRoot = new Map();
  items.forEach((it, i) => {
    const r = find(i);
    if (!byRoot.has(r)) byRoot.set(r, []);
    byRoot.get(r).push(it);
  });

  const groups = [...byRoot.values()].map(members => {
    const freq = new Map();
    members.forEach(m => freq.set(m.clean, (freq.get(m.clean) || 0) + 1));
    const label = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
    const originals = [...new Set(members.map(m => m.word.trim()))];
    return { label, originals, members };
  });
  groups.sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
  return groups;
}

export function mergeGroups(groups, indices) {
  const idx = [...indices].sort((a, b) => a - b);
  if (idx.length < 2) return groups;
  const merged = { ...groups[idx[0]], members: [], originals: [] };
  idx.forEach(i => { merged.members.push(...groups[i].members); merged.originals.push(...groups[i].originals); });
  merged.originals = [...new Set(merged.originals)];
  const rest = groups.filter((_, i) => !idx.includes(i));
  const out = [merged, ...rest];
  out.sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
  return out;
}

// Who gets a strike: everyone in a repeated group (optionally not the first to answer),
// plus anyone with no answer (if blankStrike).
export function computeStrikes(groups, blanks, settings) {
  const s = new Set();
  for (const g of groups) {
    if (g.members.length < 2) continue;
    const sorted = [...g.members].sort((a, b) => (a.t || 0) - (b.t || 0));
    sorted.forEach((m, i) => { if (!(settings.firstSafe && i === 0)) s.add(m.pid); });
  }
  if (settings.blankStrike) blanks.forEach(b => s.add(b.pid));
  return s;
}
