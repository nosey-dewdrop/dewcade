// *-*-*-*-*-*-*-*-*-*-*-* ipucu *-*-*-*-*-*-*-*-*-*-*-*
// saf: ipucu kelimesini secer ve adim adim acar. zincir basina 3 hak, her basis bir hak.
                                   

export const IPUCU_HAKKI = 3;

// zinciri oldurmeyen kelime: devami zor harfle bitenler onerilmez.
const ZOR_SON                      = { tr: 'ğj', en: 'xqjz' };

export function ipucuSec(adaylar          , zincir          , dil     , rastgele               = Math.random)                {
  const kullanilmamis = adaylar.filter((k) => !zincir.includes(k));
  const iyi = kullanilmamis.filter((k) => !ZOR_SON[dil].includes(k.charAt(k.length - 1)));
  const havuz = iyi.length ? iyi : kullanilmamis;
  if (!havuz.length) {
    return null;
  }
  return havuz[Math.floor(rastgele() * havuz.length)];
}

// adim 1: ilk iki harf ve kalanin yeri, adim 2: bir harf daha, adim 3: kelimenin tamami.
export function ipucuGoster(kelime        , adim        )           {
  const acik = adim >= 3 ? kelime.length : Math.min(kelime.length, adim + 1);
  return Array.from(kelime).map((h, i) => (i < acik ? h : '_'));
}
