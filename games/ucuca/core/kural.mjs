// *-*-*-*-*-*-*-*-*-*-*-* zincir kurali *-*-*-*-*-*-*-*-*-*-*-*
// saf kurallar: ekran yok, ag yok. her kelime bir oncekinin son harfiyle baslar, sozlukte olmali.

                              
                                                                               

// turkce buyuk harfleri dogru kucult: I -> ı, İ -> i. hermes'in locale destegine guvenmiyoruz.
export function kucult(s        , dil      = 'tr')         {
  if (dil === 'en') {
    return s.toLowerCase();
  }
  return s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
}

// sapkali harfler duz harf sayilir: kâğıt = kağıt.
export function duzelt(s        , dil      = 'tr')         {
  return kucult(s.trim(), dil).replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
}

// ğ ile kelime baslamaz; ğ ile biten kelimeden sonra g ile baslanir (dağ -> gemi).
export function sonHarf(kelime        )         {
  const c = kelime.charAt(kelime.length - 1);
  if (c === 'ğ') {
    return 'g';
  }
  return c;
}

// iki kelime ayni harfi paylasiyor mu.
export function ortakHarf(onceki        , sonraki        )          {
  return onceki.charAt(onceki.length - 1) === sonraki.charAt(0);
}

const HARF                      = {
  tr: /^[abcçdefgğhıijklmnoöprsştuüvyz]+$/,
  en: /^[a-z]+$/,
};

export function dene(zincir          , girdi        , dil      = 'tr', sozluk              )                                      {
  const kelime = duzelt(girdi, dil);
  if (kelime.length === 0) {
    return { hata: 'bos' };
  }
  if (!HARF[dil].test(kelime)) {
    return { hata: 'harf' };
  }
  if (kelime.length < 2) {
    return { hata: 'kisa' };
  }
  const son = zincir[zincir.length - 1];
  if (son !== undefined && kelime.charAt(0) !== sonHarf(son)) {
    return { hata: 'baslangic' };
  }
  if (zincir.includes(kelime)) {
    return { hata: 'tekrar' };
  }
  if (sozluk && !sozluk.has(kelime)) {
    return { hata: 'sozluk' };
  }
  return { kelime };
}

const YAZILAR                                                                                                 = {
  tr: {
    bos: 'bir kelime yaz',
    harf: 'yalnız türkçe harf',
    kisa: 'en az iki harf',
    baslangic: (h) => h + ' ile başlamalı',
    tekrar: 'bu kelime zincirde var',
    sozluk: 'sözlükte yok',
  },
  en: {
    bos: 'type a word',
    harf: 'english letters only',
    kisa: 'at least two letters',
    baslangic: (h) => 'must start with ' + h,
    tekrar: 'already in the chain',
    sozluk: 'not in the dictionary',
  },
};

export function hataYazisi(hata      , zincir          , dil      = 'tr')         {
  if (hata === 'baslangic') {
    return YAZILAR[dil].baslangic(sonHarf(zincir[zincir.length - 1]));
  }
  return YAZILAR[dil][hata];
}

export const ILK_KELIMELER                        = {
  tr: ['elma', 'kitap', 'deniz', 'bulut', 'kalem', 'araba', 'limon', 'kedi', 'masa', 'çiçek'],
  en: ['apple', 'house', 'river', 'table', 'garden', 'lemon', 'cloud', 'pencil', 'tiger', 'window'],
};
