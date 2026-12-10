// Lossless front coding: prefix length + previous suffix; TAB marks a hint word.
// Kept as data rather than JavaScript. Original ordering is preserved exactly.
export function decodeDictionary(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 2000000) throw new Error('Invalid dictionary');
  const words = [], hints = [];
  let previous = '';
  for (const line of encoded.split('\n')) {
    const prefix = line.charCodeAt(0) - 33;
    const hint = line.endsWith('\t');
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > previous.length) throw new Error('Invalid dictionary prefix');
    const word = previous.slice(0, prefix) + line.slice(1, hint ? -1 : undefined);
    if (!/^[a-zçğıöşü]{2,80}$/.test(word)) throw new Error('Invalid dictionary word');
    words.push(word);
    if (hint) hints.push(word);
    previous = word;
  }
  return { KELIMELER: words.join('\n'), IPUCU: hints.join('\n') };
}
