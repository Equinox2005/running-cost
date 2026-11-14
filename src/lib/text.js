// Listing text is messy: trademark signs, odd dashes, curly quotes,
// non-breaking spaces and the invisible direction marks Amazon puts around
// its "Item model number : ..." labels. Everything is matched against this
// cleaned form.
export function clean(text) {
  return String(text ?? '')
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/[®™©]|\((?:r|tm)\)/gi, ' ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
