// See SPEC.md.
export function slugify(text) {
  if (typeof text !== 'string') throw new TypeError('slugify needs a string');
  let s = text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length > 60) {
    const cut = s.slice(0, 61);
    const lastDash = cut.lastIndexOf('-');
    s = lastDash > 0 ? cut.slice(0, lastDash) : s.slice(0, 60);
    s = s.replace(/-+$/, '');
  }
  return s || 'untitled';
}
