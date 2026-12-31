// Motor: kayıt, bağlam (c), zaman, geçiş, son işlem, girdi, kurulum sırası, denetim kipi.
// Sahne yazanlar için belge: skill içindeki references/sozlesme.md
(function () {
  'use strict';
  const KK = (window.KK = window.KK || {});
  const kis = (x, a, b) => (x < a ? a : x > b ? b : x);
  const simdi = () => performance.now();

  // ================================================================ bölümler
  // Sıra, renk, ortam sesi: js/bolumler.js (KK.bolumler). Motor bölüm sayısından bağımsızdır.
  const BOL = KK.bolumler || []; if (!BOL.length) throw new Error('js/bolumler.js: KK.bolumler boş');
  const SIRA = BOL.map((b) => b.id), SONB = SIRA.length - 1, RENK = {}, ORTAMI = {};
  for (const b of BOL) { if (!/^[a-z][a-z0-9]*$/.test(b.id)) throw new Error(`bölüm kimliği yalnız a-z ve rakam olmalı: "${b.id}"`); RENK[b.id] = b.renk; ORTAMI[b.id] = b.ortam || null; }
  KK.sira = SIRA; KK.renkler = RENK;

  // ================================================================ adres
  let q; try { q = new URLSearchParams(location.search); } catch (e) { q = new URLSearchParams(''); }
  const sayi = (ad, yok) => (q.has(ad) && q.get(ad) !== '' && isFinite(+q.get(ad)) ? +q.get(ad) : yok);
  const A = {
    s: q.get('s'), a: sayi('a', 0), t: sayi('t', null), gecis: q.get('gecis'), p: sayi('p', 0.5), gecisad: q.get('gecisad'),
    arayuz: q.get('arayuz') !== '0', fps: q.get('fps') === '1', yalniz: q.get('yalniz'), kalite: sayi('kalite', null),
    olcek: sayi('olcek', null), imlec: q.get('imlec'), azHareket: q.get('azhareket') === '1', hercizim: q.get('hercizim') === '1'
  };
  const DENETIM = A.gecis !== null || (A.s !== null && A.t !== null);
  KK.adres = A;

  let azHareket = A.azHareket;
  try { const mq = matchMedia('(prefers-reduced-motion: reduce)'); azHareket = azHareket || mq.matches; mq.addEventListener('change', (e) => { azHareket = A.azHareket || e.matches; }); } catch (e) { /* yok say */ }

  // ================================================================ eğriler
  function bezier(x1, y1, x2, y2) {
    const f = (a, b, t) => { const u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; };
    return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, t = x; for (let i = 0; i < 24; i++) { const v = f(x1, x2, t); if (Math.abs(v - x) < 1e-5) break; if (v < x) a = t; else b = t; t = (a + b) / 2; } return f(y1, y2, t); };
  }
  const E = (KK.egri = {
    dogrusal: (t) => t,
    giris: (t) => t * t * t, cikis: (t) => 1 - (1 - t) ** 3, ikili: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
    yumusak: (t) => t * t * (3 - 2 * t), agir: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2),
    usta: bezier(0.2, 0.8, 0.2, 1), firla: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)), dusus: (t) => t * t,
    geri: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
    esnek: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-9 * t) * Math.sin(((t * 8 - 0.75) * 2 * Math.PI) / 3) + 1),
    sek: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
    bezier
  });
  const egriAl = (e) => { if (typeof e === 'function') return e; if (E[e]) return E[e]; console.warn('KK: bilinmeyen eğri', e); return E.usta; };

  // ================================================================ tekrarlanabilir rastgele
  function rasgele(tohum = 1) {
    let a = typeof tohum === 'string' ? [...tohum].reduce((h, k) => Math.imul(h ^ k.codePointAt(0), 16777619), 2166136261) >>> 0 : (tohum * 2654435761) >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.aralik = (x, y) => x + (y - x) * r();
    r.tam = (x, y) => Math.floor(r.aralik(x, y + 1)); // iki uç dahil
    r.sec = (d) => d[Math.floor(r() * d.length)];
    r.gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
    r.durum = (x) => (x === undefined ? a : (a = x)); // işçiyle paylaşmak için
    r.karistir = (d) => { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
    return r;
  }
  KK.rasgele = rasgele; if (KK.isci) KK.isci.tanimla('rasgele', rasgele);

  // ================================================================ tween ve yaylar (sahne zamanına bağlı)
  const EPS = 1e-4;
  class Canli {
    constructor() { this.liste = []; this.harita = new WeakMap(); this.zamanli = []; this.anlik = false; }
    al(n, a) { const m = this.harita.get(n); return m && m.get(a); }
    koy(n, a, k) { let m = this.harita.get(n); if (!m) this.harita.set(n, (m = new Map())); const e = m.get(a); if (e) e.oldu = true; if (k) { m.set(a, k); this.liste.push(k); } else m.delete(a); }
    hedefDeger(n, a, v) {
      const o = n[a];
      if (o === undefined || o === null) throw new Error(`canlandir: nesnede "${a}" alanı yok`);
      if (o.isColor && !(v && v.isColor)) return new THREE.Color(v);
      if (typeof o === 'number' && !isFinite(v)) throw new Error(`canlandir: "${a}" hedefi sayı değil (${v})`);
      return v;
    }
    static yaz(n, a, bas, son, e) {
      const o = n[a];
      if (typeof son === 'number') n[a] = bas + (son - bas) * e;
      else if (o.isColor) o.lerpColors(bas, son, e);
      else if (o.isQuaternion) o.slerpQuaternions(bas, son, e);
      else if (o.lerpVectors) o.lerpVectors(bas, son, e);
      else if (Array.isArray(o)) for (let i = 0; i < o.length; i++) o[i] = bas[i] + (son[i] - bas[i]) * e;
      else throw new Error(`canlandir: "${a}" türü desteklenmiyor`);
    }
    static al0(n, a) { const o = n[a]; return typeof o === 'number' ? o : Array.isArray(o) ? o.slice() : o.clone(); }
    canlandir(n, alanlar, sure = 1, egri = 'usta', gecikme = 0) {
      const kayitlar = [], eg = egriAl(egri);
      for (const a in alanlar) {
        const son = this.hedefDeger(n, a, alanlar[a]);
        if (this.anlik || (sure <= 0 && gecikme <= 0)) { this.koy(n, a, null); Canli.yaz(n, a, Canli.al0(n, a), son, 1); continue; }
        const k = { n, a, son, bas: null, sure: Math.max(sure, 1e-4), eg, bekle: gecikme, g: 0, oldu: false };
        this.koy(n, a, k); kayitlar.push(k);
      }
      return { iptal() { for (const k of kayitlar) k.oldu = true; }, get bitti() { return kayitlar.every((k) => k.oldu); } };
    }
    yay(n, a, hedef, sertlik = 120, sonum = 14) {
      if (this.anlik) { this.koy(n, a, null); n[a] = hedef; return; }
      const e = this.al(n, a);
      if (e && e.yay && !e.oldu) { e.hedef = hedef; e.s = sertlik; e.d = sonum; return; }
      if (typeof n[a] !== 'number') throw new Error(`yay: "${a}" sayı değil`);
      this.koy(n, a, { n, a, yay: true, hedef, s: sertlik, d: sonum, v: 0, oldu: false });
    }
    sonra(sn, fn) { if (this.anlik) return { iptal() {} }; const k = { kalan: sn, fn, oldu: false }; this.zamanli.push(k); return { iptal() { k.oldu = true; } }; }
    ilerle(dt) {
      const L = this.liste, N = L.length; let y = 0;
      for (let i = 0; i < N; i++) {
        const k = L[i]; if (k.oldu) continue;
        if (k.yay) {
          const adet = Math.max(1, Math.ceil(dt * 240)), h = dt / adet; let x = k.n[k.a];
          for (let j = 0; j < adet; j++) { k.v += (k.s * (k.hedef - x) - k.d * k.v) * h; x += k.v * h; }
          const olc = Math.max(1, Math.abs(k.hedef)) * EPS;
          if (Math.abs(k.v) < olc * 10 && Math.abs(k.hedef - x) < olc) { x = k.hedef; k.oldu = true; const m = this.harita.get(k.n); if (m.get(k.a) === k) m.delete(k.a); }
          k.n[k.a] = x;
        } else {
          let d = dt;
          if (k.bekle > 0) { k.bekle -= dt; if (k.bekle > 0) { L[y++] = k; continue; } d = -k.bekle; k.bekle = 0; }
          if (k.bas === null) k.bas = Canli.al0(k.n, k.a);
          k.g += d; const u = Math.min(1, k.g / k.sure);
          Canli.yaz(k.n, k.a, k.bas, k.son, u >= 1 ? 1 : k.eg(u));
          if (u >= 1) { k.oldu = true; const m = this.harita.get(k.n); if (m && m.get(k.a) === k) m.delete(k.a); }
        }
        if (!k.oldu) L[y++] = k;
      }
      L.length = y;
      if (this.zamanli.length) {
        const Z = this.zamanli; this.zamanli = [];
        for (const z of Z) { if (z.oldu) continue; z.kalan -= dt; if (z.kalan <= 0) { try { z.fn(); } catch (e) { console.error('KK sonra():', e); } } else this.zamanli.push(z); }
      }
    }
    zamanliSil() { for (const z of this.zamanli) z.oldu = true; this.zamanli = []; }
  }

  // Adım tablosundan idempotent durum: her adımda her alanın değeri "o adıma kadar son yazılan"dır.
  function durumlar(canli, bas, adimlar, { sure = 1.4, egri = 'usta' } = {}) {
    const d = {}, alan = new Set(Object.keys(bas));
    for (const s of adimlar) for (const k in s || {}) if (!alan.has(k)) throw new Error(`durumlar: "${k}" başlangıçta yok`);
    const kop = (v) => (v && v.clone ? v.clone() : v);
    for (const k of alan) d[k] = kop(bas[k]);
    const coz = (v) => (Array.isArray(v) ? v : [v]);
    const git = (i, { anlik = false, onceki = null } = {}) => {
      if (onceki === -1 && !anlik) for (const k of alan) { canli.koy(d, k, null); d[k] = kop(bas[k]); }
      for (const k of alan) {
        let v = bas[k], kendi = null;
        for (let j = Math.min(i, adimlar.length - 1); j >= 0; j--) if (adimlar[j] && k in adimlar[j]) { const c = coz(adimlar[j][k]); v = c[0]; if (j === i && (onceki === null || onceki === i - 1)) kendi = c; break; }
        canli.canlandir(d, { [k]: v }, anlik ? 0 : kendi && kendi[1] !== undefined ? kendi[1] : sure, (kendi && kendi[2]) || egri, anlik ? 0 : (kendi && kendi[3]) || 0);
      }
    };
    Object.defineProperty(d, 'git', { value: git });
    return d;
  }

  // ================================================================ mesafe dönüşümü (Felzenszwalb) ve işaretler
  function edt1(f, d, v, z, n) {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let x = 1; x < n; x++) { let s; do { const r = v[k]; s = (f[x] - f[r] + x * x - r * r) / (x - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = x; z[k] = s; z[k + 1] = 1e20; }
    k = 0; for (let x = 0; x < n; x++) { while (z[k + 1] < x) k++; const r = v[k]; d[x] = (x - r) * (x - r) + f[r]; }
  }
  function edt(g, w, h) {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, d, v, z, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, d, v, z, w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
  }
  // Sonucu beklenen ortak hesaplar (mesafe alanı, ortam haritası): sahne hazır sayılmadan bitmeleri beklenir
  const beklenen = new Set(), beklet = (s) => { beklenen.add(s); const b = () => beklenen.delete(s); s.then(b, b); return s; };
  // Boş doku hemen döner, içi işçide hesaplanıp dolar
  function gecDoku(w, h, soz, tur) { const t = new THREE.DataTexture(null, w, h, THREE.RGBAFormat, tur || THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.kkHazir = beklet(soz.then((s) => { t.image.data = s.V; t.needsUpdate = true; t.kkHazir = null; })); return t; }
  function kanvastanSdfArka(kanvas, menzil) { const w = kanvas.width, h = kanvas.height, px = kanvas.getContext('2d').getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3]; return gecDoku(w, h, KK.isci.yap('alfaSdf', { a, w, h, menzil })); }
  // Kanvastaki doluluktan (alfa) SDF dokusu. R: 0.5 kenar, içi büyük, (R-0.5)*2*menzil = piksel; B: içe doğru derinlik 0..1. KK.harf.sdf ile aynı düzen.
  function kanvastanSdf(kanvas, menzil, ekG) {
    const w = kanvas.width, h = kanvas.height, px = kanvas.getContext('2d').getImageData(0, 0, w, h).data, N = w * h;
    const dis = new Float64Array(N), ic = new Float64Array(N);
    for (let i = 0; i < N; i++) { const a = px[i * 4 + 3] / 255; if (a >= 1) { dis[i] = 0; ic[i] = 1e20; } else if (a <= 0) { dis[i] = 1e20; ic[i] = 0; } else { const d = 0.5 - a; dis[i] = d > 0 ? d * d : 0; ic[i] = d < 0 ? d * d : 0; } }
    edt(dis, w, h); edt(ic, w, h);
    let enc = 1; const D = new Float32Array(N);
    for (let i = 0; i < N; i++) { const d = Math.sqrt(ic[i]) - Math.sqrt(dis[i]); D[i] = d; if (d > enc && d < 1e9) enc = d; }
    const V = new Uint16Array(N * 4), H = THREE.DataUtils.toHalfFloat, bir = H(1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // alt satır önce: v yukarı
      const s = (h - 1 - y) * w + x, o = (y * w + x) * 4, d = D[s];
      V[o] = H(kis(0.5 + (0.5 * d) / menzil, 0, 1)); V[o + 1] = ekG ? H(ekG(x / w, y / h)) : 0; V[o + 2] = H(kis(d / enc, 0, 1)); V[o + 3] = bir;
    }
    const t = new THREE.DataTexture(V, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  // SVG yolu (M L C Z, mutlak) → alt yollar
  function yolAyristir(d) {
    const p = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [], altlar = []; let i = 0, k = '', su = null; const al = () => +p[i++];
    while (i < p.length) {
      if (/[MLCZ]/.test(p[i])) { k = p[i++]; if (k === 'Z') { su = null; continue; } }
      if (k === 'M') { su = [['M', al(), al()]]; altlar.push(su); k = 'L'; } else if (k === 'L' && su) su.push(['L', al(), al()]); else if (k === 'C' && su) su.push(['C', al(), al(), al(), al(), al(), al()]); else i++;
    }
    return altlar;
  }
  const isaretBellek = new Map();
  function isaret(karakter, tur) {
    const E0 = window.ESKI || {}, kok = E0[karakter];
    if (!kok) throw new Error(`isaret: "${karakter}" js/isaretler.js içinde yok. Var olanlar: ${Object.keys(E0).join(' ')}`);
    tur = tur || Object.keys(kok)[0]; const v = kok[tur];
    if (!v) throw new Error(`isaret: ${karakter} için "${tur}" yok. Var olanlar: ${Object.keys(kok).join(', ')}`);
    const ad = karakter + '|' + tur; if (isaretBellek.has(ad)) return isaretBellek.get(ad);
    let yol2 = null, sek = null; const sdfler = new Map();
    const o = {
      karakter, tur, d: v.d, vb: v.vb, not: v.not || '', // 0..1000 kutusu, y aşağı
      get path2D() { return yol2 || (yol2 = new Path2D(v.d)); },
      ciz(ctx, x, y, boy) { ctx.save(); ctx.translate(x, y); ctx.scale(boy / 1000, boy / 1000); ctx.fill(o.path2D, 'nonzero'); ctx.restore(); },
      // Kare SDF dokusu. boyut: piksel; pay: işaretin çevresindeki boşluk (kutuya oran). uv'de işaret [s.pay, 1-s.pay] arasındadır
      sdf({ boyut = 512, pay = 0.12, menzil = 0 } = {}) {
        const a = [boyut, pay, menzil].join(); if (sdfler.has(a)) return sdfler.get(a);
        const k = document.createElement('canvas'); k.width = k.height = boyut; const x = k.getContext('2d', { willReadFrequently: true }), ic = boyut / (1 + 2 * pay);
        o.ciz(x, (boyut - ic) / 2, (boyut - ic) / 2, ic); const m = menzil || Math.round(boyut * 0.09);
        const doku = kanvastanSdfArka(k, m), s = { doku, w: boyut, h: boyut, oran: 1, menzil: m, pay: pay / (1 + 2 * pay), hazir: doku.kkHazir }; sdfler.set(a, s); return s; // doku.image.data gerekiyorsa önce await s.hazir
      },
      // THREE.Shape dizisi: merkez 0,0, yükseklik 1, y yukarı; delikler bağlı
      get sekiller() {
        if (sek) return sek; const X = (x) => x / 1000 - 0.5, Yy = (y) => 0.5 - y / 1000;
        const dis = [], del = [];
        for (const su of yolAyristir(v.d)) {
          const p = new THREE.Path();
          for (const k of su) { if (k[0] === 'M') p.moveTo(X(k[1]), Yy(k[2])); else if (k[0] === 'L') p.lineTo(X(k[1]), Yy(k[2])); else p.bezierCurveTo(X(k[1]), Yy(k[2]), X(k[3]), Yy(k[4]), X(k[5]), Yy(k[6])); }
          if (!p.curves.length) continue; const n = p.getPoints(6), al = THREE.ShapeUtils.area(n);
          (al < 0 ? dis : del).push({ p, n, al: Math.abs(al) }); // kaynakta dış artı (y aşağı); y çevrilince eksi
        }
        const icinde = (q0, n) => { let c = false; for (let i = 0, j = n.length - 1; i < n.length; j = i++) if (n[i].y > q0.y !== n[j].y > q0.y && q0.x < ((n[j].x - n[i].x) * (q0.y - n[i].y)) / (n[j].y - n[i].y) + n[i].x) c = !c; return c; };
        for (const s of dis) { s.sekil = new THREE.Shape(); s.sekil.curves = s.p.curves; s.sekil.currentPoint = s.p.currentPoint; }
        for (const h of del) { const aday = dis.filter((s) => icinde(h.n[0], s.n)).sort((a, b) => a.al - b.al)[0]; if (aday) aday.sekil.holes.push(h.p); }
        return (sek = dis.map((s) => s.sekil));
      },
      // derinlik 0 ise düz ShapeGeometry, değilse pahlı kabartma
      geometri({ derinlik = 0, pah = 0, parca = 10, pahParca = 3 } = {}) {
        return derinlik > 0 ? new THREE.ExtrudeGeometry(o.sekiller, { depth: derinlik, bevelEnabled: pah > 0, bevelSize: pah, bevelThickness: pah, bevelOffset: -pah * 0.5, bevelSegments: pahParca, curveSegments: parca }) : new THREE.ShapeGeometry(o.sekiller, parca);
      }
    };
    isaretBellek.set(ad, o); return o;
  }
  KK.isaret = isaret;

  // Başlık harflerinden SDF + darbe sırası (KK.harf). Harf dosyası yoksa sistem yazısıyla yer tutar.
  const metinBellek = new Map();
  function metinDoku(sec) {
    if (typeof sec === 'string') sec = { yazi: sec };
    const { yazi, boyut = 256, ...diger } = sec, ad = JSON.stringify([yazi, boyut, diger]); if (metinBellek.has(ad)) return metinBellek.get(ad);
    let s;
    if (KK.harf && KK.harf.sdf) {
      const sec1 = { boyutPx: boyut, ...diger }, h = KK.harf.sdf(yazi, { ...sec1, yalnizOlcu: true }), t = gecDoku(h.w, h.h, KK.isci.yap('harfSdf', { yazi, sec: sec1 }), sec1.kayan ? THREE.HalfFloatType : THREE.UnsignedByteType);
      s = { doku: t, w: h.w, h: h.h, oran: h.w / h.h, menzil: h.menzil, boyutPx: h.boyutPx, kutu: h.kutu, duzen: h.duzen, ucOrani: KK.harf.ucOrani(h.duzen), glsl: KK.harf.glsl };
    } else {
      const k = document.createElement('canvas'), x = k.getContext('2d', { willReadFrequently: true }), f = `400 ${Math.round(boyut * 1.45)}px Georgia, serif`, p = Math.round(boyut * 0.14); x.font = f;
      k.width = Math.ceil(x.measureText(yazi).width + 2 * p); k.height = Math.ceil(boyut * 1.5 + 2 * p); x.font = f; x.textBaseline = 'alphabetic'; x.fillText(yazi, p, p + boyut * 1.15);
      s = { doku: kanvastanSdf(k, p, (u) => u), w: k.width, h: k.height, oran: k.width / k.height, menzil: p, boyutPx: boyut, kutu: { x0: -p / boyut, x1: (k.width - p) / boyut, y0: -(k.height - p - boyut * 1.15) / boyut, y1: (p + boyut * 1.15) / boyut }, duzen: null, ucOrani: 0.03,
        glsl: 'float harfDerin(vec4 t,float p,float uc){float x=clamp((p*(1.+uc)-t.g)/uc,0.,1.);return max(0.,t.b-pow(1.-x,2.3));}\nfloat harfOrtu(vec4 t,float p,float uc,float kenar){return smoothstep(.5-kenar,.5+kenar,t.r)*step(t.g,p);}' };
    }
    metinBellek.set(ad, s); return s;
  }
  KK.metinDoku = metinDoku;

  // ================================================================ shader yardımcıları
  const KOSE = `in vec3 position; out vec2 uv; void main(){ uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
  const STANDART = { uOran: 'float', uZaman: 'float', uAdimZaman: 'float', uAdim: 'float', uPikselOrani: 'float', uKaydir: 'vec2', uBoyut: 'vec2', uImlec: 'vec4' };
  let ucgen = null;
  const ucgenAl = () => { if (!ucgen) { ucgen = new THREE.BufferGeometry(); ucgen.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); } return ucgen; };
  const tur = (v) => (typeof v === 'number' ? 'float' : typeof v === 'boolean' ? 'bool' : !v ? null : v.isVector2 ? 'vec2' : v.isVector3 || v.isColor ? 'vec3' : v.isVector4 || v.isQuaternion ? 'vec4' : v.isMatrix3 ? 'mat3' : v.isMatrix4 ? 'mat4' : v.isDataArrayTexture ? 'sampler2DArray' : v.isData3DTexture ? 'sampler3D' : v.isCubeTexture ? 'samplerCube' : v.isTexture ? 'sampler2D' : null);
  const sar = (u) => { const o = {}; for (const k in u) { const v = u[k]; o[k] = v && typeof v === 'object' && 'value' in v && !v.isColor ? v : { value: v }; } return o; };
  // Bildirimi unutulan uniform'ları ekler, standart olanların yinelenen bildirimini siler
  function fragKur(frag, u, standart = STANDART, parca = null) {
    frag = frag.replace(/^\s*#version.*$/m, '').replace(/^\s*precision\s+\w+\s+\w+\s*;/gm, '').replace(/\b(?:in|varying)\s+(?:(?:highp|mediump)\s+)?vec2\s+(?:vUv|uv)\s*;/g, '').replace(/\bout\s+(?:(?:highp|mediump)\s+)?vec4\s+(\w+)\s*;/g, (_, a) => (a === 'cikti' ? '' : `\n#define ${a} cikti\n`));
    for (const k in standart) frag = frag.replace(new RegExp(`uniform\\s+(?:(?:highp|mediump|lowp)\\s+)?\\w+\\s+${k}\\s*;`, 'g'), '');
    let b = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;\nin vec2 uv; out vec4 cikti;\n#define gl_FragColor cikti\n#define vUv uv\n';
    for (const k in standart) b += `uniform ${standart[k]} ${k};\n`;
    for (const k in u) { if (k in standart || new RegExp(`uniform\\s[^;]*\\b${k}\\b`).test(frag)) continue; const d = u[k].value, t = tur(d); if (t) b += `uniform ${t} ${k};\n`; else if (Array.isArray(d) && tur(d[0])) b += `uniform ${tur(d[0])} ${k}[${d.length}];\n`; else console.warn(`KK: "${k}" uniform türü çıkarılamadı (değer: ${d}), fragment içinde kendin bildir`); }
    return b + (parca ? KK.glsl.al(...parca) : KK.glsl.hepsi) + '\n#line 1\n' + frag;
  }
  const hamMalzeme = (frag, uniforms, ek) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: KOSE, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, ek));

  class Ekran { // tam ekran üçgen
    constructor(malzeme) { this.sahne = new THREE.Scene(); this.kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.ag = new THREE.Mesh(ucgenAl(), malzeme); this.ag.frustumCulled = false; this.sahne.add(this.ag); this.sahne.matrixAutoUpdate = false; }
    ciz(hedef, malzeme) { const r = M.r, ac = r.autoClear, h0 = r.getRenderTarget(), i0 = r.getActiveCubeFace(); if (malzeme) this.ag.material = malzeme; r.autoClear = false; r.setRenderTarget(hedef); r.render(this.sahne, this.kamera); r.autoClear = ac; r.setRenderTarget(h0, i0); }
  }

  const BICIM = () => ({ r8: [THREE.RedFormat, THREE.UnsignedByteType], rgba8: [THREE.RGBAFormat, THREE.UnsignedByteType], r16f: [THREE.RedFormat, THREE.HalfFloatType], rg16f: [THREE.RGFormat, THREE.HalfFloatType], rgba16f: [THREE.RGBAFormat, THREE.HalfFloatType], r32f: [THREE.RedFormat, THREE.FloatType], rgba32f: [THREE.RGBAFormat, THREE.FloatType] });
  function hedefYap(w, h, { format = 'rgba16f', mip = false, tekrar = false, ornek = 0, derinlik = false, yakin = false, derinlikDoku = false } = {}) {
    const b = BICIM()[format]; if (!b) throw new Error('hedef: bilinmeyen format ' + format);
    const sar0 = tekrar ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    const t = new THREE.WebGLRenderTarget(w, h, { format: b[0], type: b[1], samples: ornek, depthBuffer: derinlik || derinlikDoku, generateMipmaps: mip, minFilter: yakin ? THREE.NearestFilter : mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: yakin ? THREE.NearestFilter : THREE.LinearFilter, wrapS: sar0, wrapT: sar0 });
    if (mip) t.texture.anisotropy = 8;
    if (derinlikDoku) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  }

  // ================================================================ kayıtlar
  const kayitlar = SIRA.map((id, si) => ({ id, si, tanim: null, durum: 'yok', ornek: null, c: null, canli: null, t: 0, ta: 0, adim: 0, girildi: false, kaydir: { x: 0, y: 0, vx: 0, vy: 0 }, ilerleme: 0, hata: 0, cop: [], donguler: new Set(), etiketler: [], hedefler: [], dilim: 0, perde: 0, perdeYer: 'yok', isik: 0.18 }));
  const kayitAl = (id) => kayitlar[SIRA.indexOf(id)];
  KK.sahne = (tanim) => { const k = tanim && kayitAl(tanim.id); if (!k) { console.error('KK.sahne: bilinmeyen kimlik', tanim && tanim.id, 'beklenen:', SIRA.join(' ')); return; } k.tanim = tanim; };
  const adimSayisi = (k) => Math.max(1, (KK.metin && KK.metin[k.id] && KK.metin[k.id].adimlar && KK.metin[k.id].adimlar.length) || (k.tanim && k.tanim.adimSayisi) || 1);
  KK.adimSayisi = (id) => adimSayisi(kayitAl(id));
  const adimMetni = (k, a) => (KK.metin && KK.metin[k.id] && KK.metin[k.id].adimlar && KK.metin[k.id].adimlar[a]) || {};
  const sonAl = (k) => (k.ornek && k.ornek.son) || {};
  // Metnin yeri ve rengi: sahne tanımı > metin.js > bölüm
  KK.yer = (id, a) => { const k = kayitAl(id); return (k.tanim && k.tanim.yerler && k.tanim.yerler[a]) || adimMetni(k, a).yer || 'yok'; };
  KK.renk = (id, a) => { const k = kayitAl(id), r = k.tanim && k.tanim.renkler; let v = null; if (r) for (let i = a; i >= 0 && !v; i--) v = r[i]; return Object.assign({}, RENK[id], adimMetni(k, a).renk, v); };

  // ================================================================ motor durumu
  const M = (KK.motor = {
    r: null, renderer: null, gl: false, w: 1, h: 1, pw: 1, ph: 1, oran: 1, dar: false, olcek: 1, kalite: 2, zaman: 0,
    hedef: { s: 0, a: 0 }, yer: { s: 0, a: 0 }, gecis: null, acil: null, basladi: false, oynat: false, sessiz: false, donuk: false, hatalar: [], resimIste: null, gpuMs: null,
    imlec: { x: 0, y: 0, yx: 0, yy: 0, basili: false, basinc: 0, hiz: 0, iz: [], tur: 'mouse', icerde: false }, denetim: DENETIM, kayitlar
  });
  const OLCEKLER = [1, 0.85, 0.7, 0.6];
  let olcekSira = 0, olcekKilit = 0, yukBekle = 6, sonYukselme = -99;

  function hataYaz(k, nerede, e) { const m = `[${k ? k.id : 'motor'}] ${nerede}: ${(e && e.stack) || e}`; M.hatalar.push(m); console.error(m); }
  // Sahne kodunu yalıtarak çağır. Art arda 3 karede hata verirse sahne düz renge düşer.
  function guvenli(k, ad, ...ar) {
    const f = k.ornek && k.ornek[ad]; if (typeof f !== 'function') return undefined;
    try { const s = f.apply(k.ornek, ar); if (ad === 'guncelle') k.hata = 0; return s; } catch (e) {
      if (ad === 'guncelle') { k.hata++; if (k.hata <= 2) hataYaz(k, ad, e); if (k.hata >= 3) { k.durum = 'hata'; console.error(`[${k.id}] art arda hata: düz renge düşüldü`); } } else hataYaz(k, ad, e);
      return undefined;
    }
  }

  // ================================================================ bekleme / nefes
  const kanal = new MessageChannel(), kuyruk = []; kanal.port1.onmessage = () => { const f = kuyruk.shift(); if (f) f(); };
  const hemen = () => new Promise((r) => { kuyruk.push(r); kanal.port2.postMessage(0); });
  let kareKuyrugu = [], kareBas = 0; const sonrakiKare = () => new Promise((r) => kareKuyrugu.push(r));
  const KARE_PAYI = 11; // ms: arka kurulum, karenin başından bu ana kadar çalışabilir
  const arkada = (k) => !DENETIM && M.acil !== k && M.basladi;
  async function nefes(k) {
    const ark = arkada(k); if (ark ? simdi() - Math.max(k.dilim, kareBas) < 5 && simdi() - kareBas < KARE_PAYI : simdi() - k.dilim < 24) return;
    k.nefesSay = (k.nefesSay || 0) + 1; if (!k.ilerlemeElle) k.ilerleme = 0.7 * (1 - Math.exp(-k.nefesSay / 40));
    if (ark) { do await sonrakiKare(); while (arkada(k) && (M.gecis || M.acil || simdi() - kareBas > KARE_PAYI - 2)); } else await hemen();
    k.dilim = simdi();
  }

  // ================================================================ sahne bağlamı
  const soylendi = new Set(), birKez = (m) => { if (!soylendi.has(m)) { soylendi.add(m); console.warn(m); } };
  const yerTutucuMalzeme = () => new Proxy({}, { get: (_, ad) => (typeof ad === 'string' ? () => { birKez(`KK: malzeme.${ad} henüz yok, yer tutucu kullanıldı`); return new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.6 }); } : undefined) });

  // ================================================================ kurulumda çizim sırası
  // Kurulum sırasında istenen her pişirme sıraya girer: shader arkada derlenir, hazır olunca çizilir. Böylece derleme kareyi durdurmaz.
  // Uniform değerleri istendiği andaki hâliyle saklanır; sıra bozulmaz.
  let derEkran = null; const derlenen = new WeakSet();
  function derle(m) { if (derlenen.has(m)) return; derlenen.add(m); if (!derEkran) derEkran = new Ekran(m); derEkran.ag.material = m; const r = M.r, h0 = r.getRenderTarget(); r.setRenderTarget(isinmaHedef()); r.compile(derEkran.sahne, derEkran.kamera); agir++; r.setRenderTarget(h0); }
  const derli = (m) => { const p = M.r.properties.get(m).currentProgram; return !p || p.isReady(); };
  const kopyala = (v) => (Array.isArray(v) ? v.map(kopyala) : v && !v.isTexture && typeof v.clone === 'function' ? v.clone() : ArrayBuffer.isView(v) ? v.slice() : v);
  // Programın ilk kullanımı karta soru sorar ve kuyruktaki bütün derlemeleri bekletir: önce kuyruğun boşalması beklenir, sonra tek tek sorulur
  let agir = 0; const kullanilan = new WeakSet();
  async function kartBosalsin(k) {
    const gl = M.r.getContext();
    for (let i = 0; i < 30 && arkada(k); i++) {
      const no = agir, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), son = simdi() + 700; gl.flush(); if (!f) return;
      do await sonrakiKare(); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && simdi() < son); gl.deleteSync(f); if (no === agir) return;
    }
  }
  async function ilkKullanim(k, m) {
    const p = M.r.properties.get(m).currentProgram; if (!p || kullanilan.has(p)) return; kullanilan.add(p); if (!arkada(k)) return;
    await kartBosalsin(k); await nefes(k); p.getUniforms(); p.getAttributes(); k.dilim = 0;
  }
  const azBekle = (k) => (arkada(k) ? sonrakiKare() : zamanAsimi(3));
  function kuyrukla(k, is) {
    k.gpuSira.push(is); if (is.m) { is.an = {}; for (const a in is.m.uniforms) is.an[a] = kopyala(is.m.uniforms[a].value); derle(is.m); }
    if (!k.gpuSoz) k.gpuSoz = kuyrukIsle(k).finally(() => { k.gpuSoz = null; });
  }
  async function kuyrukIsle(k) {
    await hemen();
    while (k.gpuSira.length) {
      const is = k.gpuSira[0];
      if (is.m) {
        for (const a in is.an) { const v = is.an[a]; for (const t of Array.isArray(v) ? v : [v]) if (t && t.kkHazir) await t.kkHazir; }
        while (!derli(is.m)) await azBekle(k); await ilkKullanim(k, is.m); await nefes(k); if (k.durum !== 'kuruluyor') return;
        const u = is.m.uniforms, eski = {}; for (const a in is.an) { eski[a] = u[a].value; u[a].value = is.an[a]; }
        const H1 = is.h, boy = H1 ? H1.width * H1.height : 0, parca = arkada(k) && H1 && !H1.depthBuffer ? Math.ceil(boy / 1.2e6) : 1;
        try {
          if (parca < 2) is.e.ciz(H1, is.m);
          else { // büyük pişirme şerit şerit, her karede biri; mip en sonda
            const mip = H1.texture.generateMipmaps, adim = Math.ceil(H1.height / parca); H1.scissorTest = true;
            for (let i = 0; i < parca; i++) { H1.texture.generateMipmaps = mip && i === parca - 1; H1.scissor.set(0, i * adim, H1.width, adim); for (const a in is.an) u[a].value = is.an[a]; is.e.ciz(H1, is.m); for (const a in is.an) u[a].value = eski[a]; if (i < parca - 1) await sonrakiKare(); }
            H1.scissorTest = false; H1.scissor.set(0, 0, H1.width, H1.height); H1.texture.generateMipmaps = mip;
          }
        } finally { for (const a in is.an) u[a].value = eski[a]; }
      } else { for (const m of is.mal || []) { while (!derli(m)) await azBekle(k); await ilkKullanim(k, m); } await nefes(k); try { is.fn(); } catch (e) { hataYaz(k, 'c.gpu', e); } }
      k.gpuSira.shift();
    }
  }
  const kurarken = (k) => k.durum === 'kuruluyor' && !k.isiniyor;

  // Işık ortamı (PMREM): doku hemen döner, küre ve süzgeç shader'ları derlenince içi çizilir
  let pm = null;
  function ortamPisir(sahne, bulanik, yakin, uzak, bitince) {
    const r = M.r; if (!pm) pm = new THREE.PMREMGenerator(r); const h0 = r.getRenderTarget(); pm._setSize(256); const rt = pm._allocateTarget();
    const mal = []; sahne.traverse((o) => { if (o.material) mal.push(o.material); }); r.setRenderTarget(isinmaHedef()); r.compile(sahne, new THREE.PerspectiveCamera());
    if (!pm._ggxMaterial) { const c0 = pm._renderCube; pm._renderCube = () => {}; pm._getSourceTarget(true); try { pm._applyPMREM(rt); } finally { delete pm._renderCube; if (pm._renderCube !== c0) pm._renderCube = c0; } for (const m of [pm._ggxMaterial, pm._integrationMaterial]) pm._compileMaterial(m); }
    r.setRenderTarget(h0); mal.push(pm._ggxMaterial, pm._integrationMaterial);
    beklet((async () => {
      const son = simdi() + 15000; while (mal.some((m) => !derli(m)) && simdi() < son) await zamanAsimi(8);
      if (M.basladi && !DENETIM) await sonrakiKare(); const h1 = r.getRenderTarget(), al = pm._allocateTarget; pm._allocateTarget = () => rt; try { pm.fromScene(sahne, bulanik, yakin, uzak); } finally { pm._allocateTarget = al; r.setRenderTarget(h1); }
      if (bitince) bitince();
    })().catch((e) => hataYaz(null, 'ortam', e)));
    rt.texture.hedef = rt; return rt.texture;
  }
  KK.ortamPisir = ortamPisir;

  function baglamKur(k) {
    const canli = k.canli, cop = k.cop, u = { uOran: { value: 1 }, uZaman: { value: 0 }, uAdimZaman: { value: 0 }, uAdim: { value: 0 }, uPikselOrani: { value: 1 }, uKaydir: { value: new THREE.Vector2() }, uBoyut: { value: new THREE.Vector2(1, 1) }, uImlec: { value: new THREE.Vector4(0.5, 0.5, 0, 0) } };
    k.ortak = u;
    const kur = (frag, uniforms, parca) => { const uu = Object.assign({}, u, sar(uniforms || {})); return { uu, frag: fragKur(frag, uu, STANDART, parca) }; };
    const cizdir = (e, h, m) => { if (kurarken(k)) kuyrukla(k, { e, h, m: m || e.ag.material }); else e.ciz(h, m); };
    const c = {
      id: k.id, THREE, renderer: M.r, glsl: KK.glsl, yontu: KK.yontu, harf: KK.harf || null, egri: E,
      malzeme: KK.malzeme || yerTutucuMalzeme(),
      doku: (...a) => { if (typeof KK.doku === 'function') return KK.doku(...a); birKez('KK: doku() henüz yok, yer tutucu kullanıldı'); const t = new THREE.DataTexture(new Uint8Array([140, 132, 120, 255]), 1, 1); t.needsUpdate = true; return Promise.resolve({ renk: t, yukseklik: t, normal: t }); },
      get kalite() { return M.kalite; }, get azHareket() { return azHareket; }, get dar() { return M.dar; }, get imlec() { return M.imlec; },
      get t() { return k.t; }, get ta() { return k.ta; }, get adim() { return k.adim; }, get kaydir() { return k.kaydir; },
      get gecisSuresi() { const g = M.gecis; return g && !g.dondu ? g.sure * (g.yon > 0 ? 1 - g.p : g.p) : 0; }, // girişte: geçişin süresi; doğrudan açılışta 0
      get boyutlar() { return { w: M.w, h: M.h, oran: M.w / M.h, piksel: M.oran * M.olcek, pw: M.pw, ph: M.ph, dar: M.dar }; },
      uniforms: u, // standart uniform nesneleri: kendi ShaderMaterial'ında da paylaşabilirsin
      isaret, metinDoku, rasgele,
      renk: (h) => new THREE.Color(h),
      canlandir: (...a) => canli.canlandir(...a), yay: (...a) => canli.yay(...a), sonra: (...a) => canli.sonra(...a),
      durumlar: (b, a, o) => durumlar(canli, b, a, o),
      nefes: () => nefes(k),
      // Kurulumda çizimler sıraya girer (bkz. kuyrukla). gpu(fn): o ana dek istenenler çizildikten sonra çalışır (ara dokuyu bırakmak için).
      // await gpuBitti(): sıra boşalana dek bekle. await oku(hedef, dizi): hedefi işlemciye oku, ekranı durdurmadan
      // gpu(fn, sahne, kamera): fn bu sahneyi çizecekse shader'ları önce arkada derlenir
      gpu: (fn, sahne, kamera) => { if (!kurarken(k)) { fn(); return; } let mal = null; if (sahne) { const r = M.r, h0 = r.getRenderTarget(); r.setRenderTarget(isinmaHedef()); mal = [...r.compile(sahne, kamera)]; agir++; r.setRenderTarget(h0); } kuyrukla(k, { fn, mal }); },
      gpuBitti: async () => { while (k.gpuSoz) await k.gpuSoz; },
      oku: async (h, dizi) => { await c.gpuBitti(); await M.r.readRenderTargetPixelsAsync(h, 0, 0, h.width, h.height, dizi); return dizi; },
      ilerleme: (x) => { k.ilerlemeElle = true; k.ilerleme = 0.75 * kis(x, 0, 1); },
      git: (a) => { if (M.yer.s === k.si) git(k.si, a); }, ileri: () => { if (M.yer.s === k.si) ileri(); },
      // Dar ekranda nesne küçülerek sığsın: taban 16:9'daki dikey görüş açısı
      fov: (taban) => { const o = M.w / M.h; return o >= 1.6 ? taban : 2 * Math.atan(Math.tan((taban * Math.PI) / 360) * Math.pow(1.6 / o, 0.7)) * 180 / Math.PI; },
      ses: {
        cal: (ad, o) => { if (canli.anlik || DENETIM || k.isiniyor) return; try { KK.ses && KK.ses.cal && KK.ses.cal(ad, o || {}); } catch (e) { hataYaz(k, 'ses.cal ' + ad, e); } },
        dongu: (ad, o) => { let d = null; if (!DENETIM && !k.isiniyor) try { d = KK.ses && KK.ses.dongu && KK.ses.dongu(ad, o || {}); } catch (e) { hataYaz(k, 'ses.dongu ' + ad, e); } const s = { ayar: (x) => { try { d && d.ayar && d.ayar(x); } catch (e) { /* sessiz */ } }, dur: () => { try { d && d.dur && d.dur(); } catch (e) { /* sessiz */ } d = null; k.donguler.delete(s); } }; k.donguler.add(s); return s; }
      },
      tamEkran(frag, uniforms, sec = {}) {
        const x = kur(frag, uniforms, sec.parca), m = hamMalzeme(x.frag, x.uu, sec.karisim ? { blending: sec.karisim, transparent: true } : null); m.name = `${k.id}:tamEkran`;
        const e = new Ekran(m); cop.push(m);
        return { sahne: e.sahne, kamera: e.kamera, malzeme: m, ag: e.ag, u: x.uu, tamEkran: true, ciz: (h) => cizdir(e, h) };
      },
      // Bir kez dokuya pişir. format: r8 rgba8 r16f rg16f rgba16f r32f rgba32f. Dönen dokuda .yenile() ve .u var.
      pisir(frag, boyut = 1024, { format = 'rgba8', uniforms, tekrar = true, mip = true, parca } = {}) {
        const [w, h] = Array.isArray(boyut) ? boyut : [boyut, boyut], x = kur(frag, uniforms, parca), m = hamMalzeme(x.frag, x.uu); m.name = `${k.id}:pisir`; m.uniforms.uBoyut = { value: new THREE.Vector2(w, h) }; m.uniforms.uOran = { value: w / h };
        const rt = hedefYap(w, h, { format, mip, tekrar }), e = new Ekran(m); cizdir(e, rt); cop.push(rt, m); rt.texture.yenile = () => cizdir(e, rt); rt.texture.u = m.uniforms; rt.texture.hedef = rt; rt.texture.kkBoyut = [w, h]; return rt.texture;
      },
      // Yükseklik dokusundan (R) teğet uzayı normal haritası. guc: 0..1 yüksekliğin doku genişliğine oranı (tipik .005-.05)
      normalHarita(doku, guc = 0.02, { boyut, tekrar = true, mip = true } = {}) {
        const g = doku.image || {}, b0 = doku.kkBoyut || [g.width || 1024, g.height || g.width || 1024], [w, h] = boyut ? (Array.isArray(boyut) ? boyut : [boyut, boyut]) : b0;
        return c.pisir(`#define Y(a, b) texture(tY, uv + vec2(a, b) / uBoyut).r
          void main(){ float a = Y(-1, 1), b = Y(0, 1), d = Y(1, 1), e = Y(-1, 0), f = Y(1, 0), g = Y(-1, -1), h = Y(0, -1), i = Y(1, -1);
          vec2 s = vec2((d + 2. * f + i) - (a + 2. * e + g), (a + 2. * b + d) - (g + 2. * h + i)) * .125; cikti = vec4(normalize(vec3(-s * uGuc * uBoyut.x, 1.)) * .5 + .5, 1.); }`, [w, h], { format: 'rgba8', uniforms: { tY: doku, uGuc: guc }, tekrar, mip, parca: ['temel'] });
      },
      // Durum taşıyan hesap (mürekkep, dalga): frag içinde tOnceki. guncelle() içinden .adim() çağır, isle içinden DEĞİL
      hesap(frag, boyut, { format = 'rgba16f', uniforms, baslangic = null, tekrar = false, parca, yakin = false } = {}) {
        const [w, h] = Array.isArray(boyut) ? boyut : [boyut, boyut], o = { format, tekrar, yakin }, H2 = [hedefYap(w, h, o), hedefYap(w, h, o)]; let y = 0;
        const x = kur(frag, Object.assign({ tOnceki: { value: H2[0].texture } }, uniforms), parca), m = hamMalzeme(x.frag, x.uu); m.name = `${k.id}:hesap`; m.uniforms.uBoyut = { value: new THREE.Vector2(w, h) }; m.uniforms.uOran = { value: w / h };
        const e = new Ekran(m), b = kur(baslangic || 'void main(){ cikti = vec4(0.); }', uniforms, parca), bm = hamMalzeme(b.frag, Object.assign(b.uu, { uBoyut: m.uniforms.uBoyut, uOran: m.uniforms.uOran })); bm.name = `${k.id}:hesapBas`; cop.push(H2[0], H2[1], m, bm);
        const s = { u: m.uniforms, get doku() { return H2[y].texture; }, get hedef() { return H2[y]; }, sifirla() { cizdir(e, H2[0], bm); cizdir(e, H2[1], bm); }, adim(n = 1) { for (let i = 0; i < n; i++) { m.uniforms.tOnceki.value = H2[y].texture; cizdir(e, H2[1 - y], m); y = 1 - y; } return H2[y].texture; } };
        s.sifirla(); return s;
      },
      // Ekranla birlikte boyutlanan çizim hedefi. olcek: çizim çözünürlüğüne oran; sabit:[w,h] verilirse sabit kalır
      hedef(sec = {}) { const w = sec.sabit ? sec.sabit[0] : Math.max(1, Math.round(M.pw * (sec.olcek || 1))), h = sec.sabit ? sec.sabit[1] : Math.max(1, Math.round(M.ph * (sec.olcek || 1))); const rt = hedefYap(w, h, Object.assign({ derinlik: true }, sec)); rt.kkOlcek = sec.sabit ? 0 : sec.olcek || 1; cop.push(rt); k.hedefler.push(rt); return rt; },
      // Yansıma ortamı: GLSL `vec3 cevre(vec3 yon)` → scene.environment için PMREM dokusu (c.cevre() hazır stüdyo verir)
      cevre(frag = 'vec3 cevre(vec3 y){ return kkStudyo(y, 0.); }', uniforms = {}, { bulanik = 0 } = {}) {
        const uu = sar(uniforms), bil = Object.keys(uu).filter((a) => !new RegExp(`uniform\\s[^;]*\\b${a}\\b`).test(frag)).map((a) => `uniform ${tur(uu[a].value)} ${a};`).join('\n');
        const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uu, vertexShader: 'varying vec3 vYon; void main(){ vYon = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vYon;\n${bil}\n${KK.glsl.hepsi}\n${frag}\nvoid main(){ gl_FragColor = vec4(cevre(normalize(vYon)), 1.); }` }); m.name = `${k.id}:cevre`;
        const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16); s.add(new THREE.Mesh(g, m)); const t = ortamPisir(s, bulanik, 0.1, 100, () => { g.dispose(); m.dispose(); }); cop.push(t.hedef); return t;
      },
      // Sahneye bağlı DOM etiketi (yer adı, evre adı). x,y: 0..1, y YUKARI (shader uv'si). konum3 verilirse kamera izlenir.
      etiket(metin, sec = {}) { const e = Object.assign({ metin, x: 0.5, y: 0.5, konum3: null, gor: 0, olcek: 1, don: 0, sinif: '', renk: '', hizala: 'orta', el: null }, sec); k.etiketler.push(e); return e; },
      at: (n) => { cop.push(n); return n; } // sahne atılınca dispose edilecek nesne
    };
    return c;
  }

  // ================================================================ kurulum
  function dokulariTopla(sahne, g) { sahne.traverse((o) => { const L = o.material ? [].concat(o.material) : []; for (const m of L) { for (const a in m) { const v = m[a]; if (v && v.isTexture) g.add(v); } for (const U of [m.uniforms, m.userData && m.userData.kk]) for (const a in U || {}) { const v = U[a] && U[a].value; if (v && v.isTexture) g.add(v); } } }); }
  const zamanAsimi = (ms) => new Promise((r) => setTimeout(r, ms));
  // Sahnenin malzemelerini nesne nesne derlemeye ver: aynı malzeme ve köşe düzeni bir kez
  async function derleSahne(k, s, cam, mal) {
    const gor = new Set(), L = [], r = M.r, h = isinmaHedef();
    s.traverse((n) => { if (!(n.isMesh || n.isPoints || n.isLine || n.isSprite) || !n.material) return; const a = [[].concat(n.material).map((m) => m.id), n.type, !!n.isInstancedMesh, !!n.instanceColor, n.receiveShadow, n.geometry && Object.keys(n.geometry.attributes)].join('|'); if (!gor.has(a)) { gor.add(a); L.push(n); } });
    for (const n of L) { const h0 = r.getRenderTarget(); r.setRenderTarget(h); for (const m of r.compile({ traverse: (f) => f(n), traverseVisible() {} }, cam, s)) mal.add(m); agir++; r.setRenderTarget(h0); await nefes(k); }
  }
  // Büyük köşe tamponlarını karelere bölerek yükle
  async function tamponYukle(k, sahneler, cam) {
    const r = M.r, bos = new THREE.Scene(), m = tamponMal || (tamponMal = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), bay = (g) => { let t = g.index ? g.index.array.byteLength : 0; for (const a in g.attributes) { const v = g.attributes[a].array || (g.attributes[a].data && g.attributes[a].data.array); if (v) t += v.byteLength; } return t; }, G = new Set();
    for (const s of sahneler) s.traverse((n) => { if (n.geometry && n.geometry !== ucgen && n.geometry.attributes && n.geometry.attributes.position && bay(n.geometry) > 4e5) G.add(n.geometry); });
    for (const g of G) { await nefes(k); const a = new THREE.Mesh(g, m); a.frustumCulled = false; bos.add(a); r.setRenderTarget(isinmaHedef()); const dr = { s: g.drawRange.start, c: g.drawRange.count }; g.setDrawRange(0, 3); r.render(bos, cam); g.setDrawRange(dr.s, dr.c); r.setRenderTarget(null); bos.remove(a); k.dilim = 0; }
  }
  let tamponMal = null;
  function kurKayit(k) {
    if (k.kurSozu) return k.kurSozu;
    k.kurSozu = (async () => {
      k.durum = 'kuruluyor'; k.yuku = true; k.gpuSira = []; k.gpuSoz = null; k.dilim = simdi(); k.ilerleme = 0; k.nefesSay = 0; const b0 = simdi();
      if (!k.tanim) { hataYaz(k, 'kurulum', `sahne tanımı yok (js/sahneler/${k.id}.js yüklenmedi, söz dizimi hatalı ya da KK.sahne çağrılmadı)`); k.durum = 'hata'; return; }
      if (!M.gl) { k.durum = 'hata'; return; }
      const r = M.r;
      try {
        k.canli = new Canli(); k.cop = []; k.etiketler = []; k.hedefler = []; k.c = baglamKur(k); ortakYaz(k);
        const o = await k.tanim.kur(k.c); if (!o || (!o.isle && !(o.sahne && o.kamera))) throw new Error('kur() {sahne, kamera} ya da {isle} döndürmeli');
        k.ornek = o; if (!o.son) o.son = {}; k.yuku = false; k.asama = [Math.round(simdi() - b0)]; await nefes(k); // hesap bitti: sıradaki sahne başlayabilir, gerisi çoğunlukla ekran kartını beklemek
        const sahneler = [o.sahne].concat(o.sahneler || []).filter(Boolean), cam = o.kamera || new THREE.PerspectiveCamera(), h = isinmaHedef(), mal = new Set(); kameraKur(k); k.gecisM = gecisMalzemesi(k.tanim.gecis, k.id);
        // 1. Bütün programların derlenmesi aynı anda başlar (tarayıcı arkada, birkaç iş parçacığında derler)
        for (const m of [k.gecisM, ...k.cop.filter((x) => x.isMaterial)]) { derle(m); mal.add(m); await nefes(k); }
        for (const x of sahneler) await derleSahne(k, x, cam, mal); k.ilerleme = Math.max(k.ilerleme, 0.75);
        k.asama.push(Math.round(simdi() - b0)); while (k.gpuSoz) await k.gpuSoz; await Promise.all([...beklenen]); k.asama.push(Math.round(simdi() - b0));
        const tumMal = [...mal], bas = simdi(), tum = mal.size, bekle = async () => { while (mal.size && simdi() - bas < 20000) { for (const m of mal) if (derli(m)) mal.delete(m); if (mal.size) { k.ilerleme = Math.max(k.ilerleme, 0.75 + 0.15 * (1 - mal.size / tum)); await azBekle(k); } } }; await bekle();
        k.asama.push(Math.round(simdi() - b0)); // 2. Dokular tek tek karta gider
        const g = new Set(); for (const x of sahneler) dokulariTopla(x, g); for (const m of k.cop) if (m.uniforms) for (const a in m.uniforms) { const v = m.uniforms[a].value; if (v && v.isTexture) g.add(v); }
        for (const t of g) if (!t.isRenderTargetTexture && t.version > 0 && t.image) { await nefes(k); r.initTexture(t); }
        // 3. İlk adımın durumu kurulur; programlar ekrana değil MSAA'lı HDR hedefe göre derlenir, ilk karede yeniden derlenmesin
        await nefes(k); k.isiniyor = true; guvenli(k, 'boyut', M.w, M.h, M.dar); k.canli.anlik = true; k.adim = 0; guvenli(k, 'adim', 0, { anlik: true, onceki: -1 }); k.canli.anlik = false; guvenli(k, 'guncelle', { t: 0, ta: 0, dt: 0, imlec: M.imlec });
        for (const x of sahneler) await derleSahne(k, x, cam, mal); tumMal.push(...mal); await bekle(); k.ilerleme = 0.92; await nefes(k);
        k.asama.push(Math.round(simdi() - b0)); // 4. Isınma karesi: gizli nesneler dahil her şey küçük hedefe bir kez çizilir (tampon yükleme, gölge haritası)
        const geri0 = [], goster = () => { if (o.sahne && !o.isle) o.sahne.traverse((n) => { if (n.isLight) return; if (!n.visible) { geri0.push([n, 'visible', false]); n.visible = true; } if (n.frustumCulled && (n.isMesh || n.isPoints || n.isLine)) { geri0.push([n, 'frustumCulled', true]); n.frustumCulled = false; } }); };
        for (const m of tumMal) await ilkKullanim(k, m); await tamponYukle(k, sahneler, cam); await nefes(k); const hs = M.hatalar.length; try { goster(); sahneCiz(k, h); } finally { for (const [n, a, v] of geri0) n[a] = v; } await nefes(k);
        tekEkran.ciz(isinmaKucuk(), k.gecisM); if (M.shaderHata && M.shaderHata.includes(k.gecisM.name)) { console.error(`[${k.id}] geçiş shader'ı derlenmedi, 'cozulme' kullanılacak`); k.gecisM = gecisMalzemesi('cozulme', k.id); }
        else if (o.tamEkran && M.hatalar.length > hs) throw new Error('tam ekran shader derlenmedi (yukarıya bak)');
        k.isiniyor = false; k.ilerleme = 1; k.durum = 'hazir'; k.kurSuresi = simdi() - b0; k.girildi = false; k.hata = 0;
      } catch (e) { r.setRenderTarget(null); r.autoClear = true; if (k.canli) k.canli.anlik = false; k.isiniyor = k.yuku = false; hataYaz(k, 'kur', e); k.durum = 'hata'; }
    })();
    return k.kurSozu;
  }
  const sifirKayit = (k) => { if (KK.arayuz) KK.arayuz.etiketleriSil(k); for (const d of [...k.donguler]) d.dur(); Object.assign(k, { durum: 'yok', ornek: null, c: null, kurSozu: null, girildi: false, cop: [], etiketler: [], hedefler: [], ilerlemeElle: false, gecisM: null }); };
  function birak(k) { // sahneyi bellekten at (yeniden kurulabilir)
    if (k.durum !== 'hazir') return; guvenli(k, 'yoket');
    try { if (k.ornek.sahne) k.ornek.sahne.traverse((n) => { if (n.geometry && n.geometry !== ucgen) n.geometry.dispose(); for (const m of n.material ? [].concat(n.material) : []) m.dispose(); }); for (const x of k.cop) if (x.dispose) x.dispose(); } catch (e) { hataYaz(k, 'yoket', e); }
    sifirKayit(k);
  }
  const tutPenceresi = () => (M.kalite >= 2 ? SIRA.length : M.kalite === 1 ? 4 : 2); // düşük bellekte uzak sahneler bırakılır
  // Uzaktaki sahnelerin ekran boyu hedefleri bırakılır (içerik her karede yeniden çizilir), yaklaşınca boş anda geri ayrılır
  function hedefBakimi() {
    const s = M.yer.s; for (const k of kayitlar) { if (k.durum !== 'hazir') continue; const uzak = Math.abs(k.si - s) > 1 && Math.abs(k.si - M.hedef.s) > 1; if (uzak === !!k.hedefsiz) continue; k.hedefsiz = uzak; for (const t of k.hedefler) if (t.kkOlcek) { if (uzak) t.dispose(); else M.r.initRenderTarget(t); } return; }
  }
  async function arkaKurulum() {
    if (DENETIM || !M.gl) return; const suren = new Set();
    for (;;) {
      await sonrakiKare(); if (M.donuk || !M.gl) continue;
      const s = M.yer.s, pen = tutPenceresi();
      if (A.yalniz) { const k = kayitAl(A.yalniz); if (k && k.durum === 'yok') await kurKayit(k); if (!k || k.durum !== 'kuruluyor') return; continue; }
      for (const k of kayitlar) if (k.durum === 'hazir' && Math.abs(k.si - s) > pen && !(M.gecis && (M.gecis.A.k === k || M.gecis.B.k === k))) birak(k);
      if (M.acil || M.gecis || !M.basladi) continue; hedefBakimi();
      // Bir sahne derlemesini beklerken sıradakinin hesabı yürür; aynı anda en çok üç
      if (suren.size > 1 || [...suren].some((k) => k.yuku)) continue;
      let sec = null; for (let u = 0; u < SIRA.length && !sec && u <= pen; u++) for (const j of [s + u, s - u]) { const k = kayitlar[j]; if (k && k.durum === 'yok') { sec = k; break; } }
      if (sec) { suren.add(sec); kurKayit(sec).finally(() => suren.delete(sec)); }
    }
  }

  // ================================================================ hedefler ve son işlem
  const H = {}; let tekEkran = null, isinma = null, isinmaK = null;
  const ornekSayi = () => (M.kalite === 0 ? 0 : 4);
  const isinmaHedef = () => isinma || (isinma = hedefYap(96, 54, { derinlik: true, ornek: ornekSayi() }));
  const isinmaKucuk = () => isinmaK || (isinmaK = hedefYap(4, 4));
  const boyluHedef = (ad, w, h, sec) => { let t = H[ad]; if (!t) t = H[ad] = hedefYap(w, h, sec); else if (t.width !== w || t.height !== h) t.setSize(w, h); return t; };
  const hdef = (ad, msaa) => boyluHedef(ad, M.pw, M.ph, { derinlik: !!msaa, ornek: msaa ? ornekSayi() : 0 });
  const KADEME = 6, bl = []; let mInis, mCikis, mSon, mIsin, mHuzme, mUyum;

  const BAS = 'precision highp float; precision highp int; in vec2 uv; out vec4 cikti;\n';
  function sonIslemKur() {
    const V2 = () => ({ value: new THREE.Vector2() }), S = (v) => ({ value: v });
    mInis = hamMalzeme(BAS + `uniform sampler2D tGiris; uniform vec2 uPx; uniform float uEsik; uniform int uIlk;
      vec3 al(vec2 d){ vec3 c = texture(tGiris, uv + d * uPx).rgb; return any(isnan(c)) ? vec3(0.) : clamp(c, 0., 400.); }
      float kar(vec3 c){ return 1. / (1. + dot(c, vec3(.2126, .7152, .0722))); }
      void main(){
        vec3 a = al(vec2(-2, 2)), b = al(vec2(0, 2)), c = al(vec2(2, 2)), d = al(vec2(-2, 0)), e = al(vec2(0)), f = al(vec2(2, 0)), g = al(vec2(-2, -2)), h = al(vec2(0, -2)), i = al(vec2(2, -2)), j = al(vec2(-1, 1)), k = al(vec2(1, 1)), l = al(vec2(-1, -1)), m = al(vec2(1, -1));
        vec3 o;
        if (uIlk == 1) { // Karis ortalaması: tek parlak piksel titremesin
          vec3 q0 = (j + k + l + m) * .25, q1 = (a + b + d + e) * .25, q2 = (b + c + e + f) * .25, q3 = (d + e + g + h) * .25, q4 = (e + f + h + i) * .25;
          float w0 = .5 * kar(q0), w1 = .125 * kar(q1), w2 = .125 * kar(q2), w3 = .125 * kar(q3), w4 = .125 * kar(q4);
          o = (q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3 + q4 * w4) / (w0 + w1 + w2 + w3 + w4);
          float p = max(o.r, max(o.g, o.b)), z = uEsik * .5, y = clamp(p - uEsik + z, 0., 2. * z); y = y * y / (4. * z + 1e-4); o *= max(y, p - uEsik) / max(p, 1e-4);
        } else o = e * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + m) * .125;
        cikti = vec4(o, 1.); }`, { tGiris: S(null), uPx: V2(), uEsik: S(0.9), uIlk: S(0) });
    mCikis = hamMalzeme(BAS + `uniform sampler2D tGiris; uniform vec2 uPx; uniform float uGuc;
      void main(){ vec2 p = uPx; vec3 o = texture(tGiris, uv).rgb * 4.;
        o += (texture(tGiris, uv + vec2(p.x, 0)).rgb + texture(tGiris, uv - vec2(p.x, 0)).rgb + texture(tGiris, uv + vec2(0, p.y)).rgb + texture(tGiris, uv - vec2(0, p.y)).rgb) * 2.;
        o += texture(tGiris, uv + p).rgb + texture(tGiris, uv - p).rgb + texture(tGiris, uv + vec2(p.x, -p.y)).rgb + texture(tGiris, uv + vec2(-p.x, p.y)).rgb; cikti = vec4(o / 16. * uGuc, 1.); }`,
      { tGiris: S(null), uPx: V2(), uGuc: S(1) }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // Anamorfik ışın: parlak kademenin yatayda giderek seyrelen örneklemesi (3 geçiş)
    mIsin = hamMalzeme(BAS + `uniform sampler2D tGiris; uniform float uAdim, uSon; void main(){ vec3 o = vec3(0.); float t = 0.;
      for (int i = -4; i <= 4; i++) { float w = exp(-abs(float(i)) * .42); o += texture(tGiris, uv + vec2(float(i) * uAdim, 0.)).rgb * w; t += w; } cikti = vec4(o / t * uSon, 1.); }`, { tGiris: S(null), uAdim: S(0), uSon: S(1) });
    // Işık huzmesi: parlaklığın kaynaktan dışa taşınması (2 geçiş = 12×12 örnek)
    mHuzme = hamMalzeme(BAS + `uniform sampler2D tGiris; uniform vec2 uYer; uniform float uBoy, uSonum; void main(){ vec2 d = (uYer - uv) * uBoy; vec3 o = vec3(0.); float t = 0.;
      for (int i = 0; i < 12; i++) { float f = float(i) / 12., w = pow(1. - f, uSonum); vec2 p = uv + d * f; vec2 k = smoothstep(vec2(-.02), vec2(.03), p) * smoothstep(vec2(1.02), vec2(.97), p); o += texture(tGiris, p).rgb * w * k.x * k.y; t += w; } cikti = vec4(o / t, 1.); }`, { tGiris: S(null), uYer: V2(), uBoy: S(1), uSonum: S(1) });
    // Göz uyumu: karenin log ortalama parlaklığı, zamanla izlenir
    mUyum = hamMalzeme(BAS + `uniform sampler2D tGiris, tOnce; uniform float uYuk, uAl; void main(){ float t = 0., a = 0.;
      for (int y = 0; y < 9; y++) for (int x = 0; x < 16; x++) { vec2 p = (vec2(x, y) + .5) / vec2(16., 9.); vec3 c = texture(tGiris, p).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); if (!(l < 1e4)) l = 0.; vec2 d = p - .5; float w = 1.2 - dot(d, d) * 1.6; t += log(max(l, 1e-3)) * w; a += w; }
      float h = exp(t / a), o = texture(tOnce, vec2(.5)).r; if (!(o > 0.)) o = h; cikti = vec4(mix(o, h, h > o ? uYuk : uAl), 0., 0., 1.); }`, { tGiris: S(null), tOnce: S(null), uYuk: S(1), uAl: S(1) });
    mSon = hamMalzeme(BAS + `uniform sampler2D tHdr, tBloom, tGenis, tIsin, tHuzme, tUyum; uniform float uBloom, uHale, uIsin, uHuzme, uUyum, uUyumHedef, uVinyet, uTane, uSapma, uDoygun, uKontrast, uSolma, uKeskin, uPerde, uOran, uTohum, uIsi, uZ, uDalis; uniform int uTon, uMod, uPerdeYer; uniform vec3 uPerdeRenk, uIsinRenk, uHuzmeRenk, uGolgeRenk, uIsikRenk; uniform vec2 uPx, uDalisYer; uniform vec4 uSok, uIsiYer;
      ${KK.glsl.gurultu}\n${KK.glsl.renk}\n${THREE.ShaderChunk.tonemapping_pars_fragment}
      vec3 ham(vec2 u){ vec3 c = texture(tHdr, u).rgb; float s = c.r + c.g + c.b; return s < 1e7 && s > -1e7 ? clamp(c, 0., 4000.) : vec3(0.); }
      vec2 buk(vec2 u){ // ısı titreşimi ve şok halkası
        if (uIsi > 0.) { vec2 q = u * vec2(uOran, 1.), m = q - uIsiYer.xy * vec2(uOran, 1.); float k = uIsiYer.z > 0. ? exp(-dot(m, m) / (uIsiYer.z * uIsiYer.z)) : 1.;
          u += uIsi * k * .0075 * vec2(kkSimplex(vec3(q * 9. - vec2(0., uZ * 1.4), uZ * .4)) + .5 * kkSimplex(vec3(q * 23. - vec2(0., uZ * 2.6), 4.)), .6 * kkSimplex(vec3(q * 11. - vec2(0., uZ * 1.7), 9.))); }
        if (uSok.w > 0.) { vec2 d = (u - uSok.xy) * vec2(uOran, 1.); float r = length(d), x = (r - uSok.z) / .07; u -= d / max(r, 1e-3) / vec2(uOran, 1.) * uSok.w * .035 * x * exp(-x * x) * 2.; }
        return u; }
      vec3 al(vec2 u){ vec2 d = u - .5; d *= dot(d, d) * uSapma * .018; vec3 c;
        if (uDalis > 0.) { c = vec3(0.); float t = 0., j = kkHash12(gl_FragCoord.xy); for (int i = 0; i < 12; i++) { float f = (float(i) + j) / 12., w = 1. - f * .7; vec2 p = mix(u, uDalisYer, f * uDalis * .35); c += vec3(ham(p + d * (1. + f * 3.)).r, ham(p).g, ham(p - d * (1. + f * 3.)).b) * w; t += w; } return c / t; }
        c = ham(u); if (uSapma > 0.) { c.r = ham(u + d).r; c.b = ham(u - d).b; }
        if (uKeskin > 0.) { vec3 n = ham(u + vec2(0, uPx.y)), s = ham(u - vec2(0, uPx.y)), e = ham(u + vec2(uPx.x, 0)), w = ham(u - vec2(uPx.x, 0)); vec3 en = max(max(n, s), max(e, w)), az = min(min(n, s), min(e, w)); c = clamp(c + (c * 4. - n - s - e - w) * uKeskin, min(az, c), max(en, c)); }
        return c; }
      float perde(){ if (uPerdeYer == 1) return 1. - smoothstep(.16, .66, uv.x); if (uPerdeYer == 2) return smoothstep(.34, .84, uv.x); if (uPerdeYer == 3) return 1. - smoothstep(.1, .5, uv.y); if (uPerdeYer == 4) return smoothstep(.5, .9, uv.y); if (uPerdeYer == 0) return 0.; vec2 d = (uv - .5) * vec2(1.5, 2.2); return 1. - smoothstep(.25, 1.05, length(d)); }
      vec3 tasma(vec3 c){ float e = max(c.r, max(c.g, c.b)); return e > 1. ? mix(c / e, vec3(1.), 1. - exp(-(e - 1.) * .35)) : c; }
      void main(){
        vec2 u = buk(uv); vec3 c = al(u);
        if (uBloom > 0.) c += texture(tBloom, u).rgb * uBloom;
        if (uHale > 0.) { vec3 g = texture(tGenis, u).rgb; c += vec3(1., .3, .09) * dot(g, vec3(.4, .4, .2)) * uHale; }
        if (uIsin > 0.) c += texture(tIsin, u).rgb * uIsinRenk * uIsin;
        if (uHuzme > 0.) c += texture(tHuzme, u).rgb * uHuzmeRenk * uHuzme;
        if (uMod != 2) {
          if (uUyum > 0.) c *= mix(1., clamp(uUyumHedef / max(texture(tUyum, vec2(.5)).r, 1e-3), .3, 3.), uUyum);
          vec2 d = (uv - .5) * vec2(min(uOran, 1.6) / 1.2, 1.); c *= 1. - uVinyet * smoothstep(.18, .95, length(d) * 1.25);
          if (uDoygun != 1.) c = kkDoygun(c, uDoygun); if (uKontrast != 1.) c = pow(c / .18, vec3(uKontrast)) * .18;
          c = uTon == 1 ? ACESFilmicToneMapping(c) : uTon == 2 ? AgXToneMapping(c) : uTon == 3 ? NeutralToneMapping(c) : tasma(c * toneMappingExposure);
          float l = kkParlak(c); c *= mix(uGolgeRenk, uIsikRenk, smoothstep(0., .55, l)); // gölge/ışık tonu ayrımı (1,1,1 etkisiz)
          if (uPerde > 0.) c = mix(c, uPerdeRenk, perde() * uPerde); c *= 1. - uSolma;
        } else c = tasma(c);
        if (uMod == 1) { cikti = vec4(c, 1.); return; }
        c = kkSrgbye(clamp(c, 0., 1.)); vec2 px = gl_FragCoord.xy; float l = kkParlak(c);
        float g = kkHash12(px + uTohum * 61.7) + kkHash12(px + uTohum * 61.7 + 173.3) - 1.;
        c += g * uTane * mix(1., .45, smoothstep(.25, 1., l)) + (kkHash12(px + 91.7 + uTohum) - .5) / 255.;
        cikti = vec4(c, 1.); }`, { tHdr: S(null), tBloom: S(null), tGenis: S(null), tIsin: S(null), tHuzme: S(null), tUyum: S(null), uBloom: S(0), uHale: S(0), uIsin: S(0), uHuzme: S(0), uUyum: S(0), uUyumHedef: S(0.18), toneMappingExposure: S(1), uVinyet: S(0), uTane: S(0), uSapma: S(0), uDoygun: S(1), uKontrast: S(1), uSolma: S(0), uKeskin: S(0), uPerde: S(0), uPerdeYer: S(0), uPerdeRenk: S(new THREE.Color()), uIsinRenk: S(new THREE.Color(1, 1, 1)), uHuzmeRenk: S(new THREE.Color(1, 1, 1)), uGolgeRenk: S(new THREE.Color(1, 1, 1)), uIsikRenk: S(new THREE.Color(1, 1, 1)), uOran: S(1), uTohum: S(0), uTon: S(1), uMod: S(0), uPx: V2(), uIsi: S(0), uZ: S(0), uDalis: S(0), uDalisYer: V2(), uSok: S(new THREE.Vector4()), uIsiYer: S(new THREE.Vector4()) });
    [['bloomInis', mInis], ['bloomCikis', mCikis], ['isin', mIsin], ['huzme', mHuzme], ['uyum', mUyum], ['son', mSon]].forEach(([a, m]) => { m.name = 'motor:' + a; });
  }
  const TON = { yok: 0, aces: 1, agx: 2, notr: 3 }, YER = { sol: 1, sag: 2, alt: 3, ust: 4, orta: 5 };
  // Son işlem varsayılanları; sahnenin `son` nesnesi her kare okunur
  const SON0 = { poz: 1, ton: 'aces', bloom: 0.6, esik: 0.9, yayilim: 0.85, hale: 0.12, isin: 0, isinRenk: '#ffffff', huzme: 0, huzmeX: 0.5, huzmeY: 0.8, huzmeBoy: 0.8, huzmeSonum: 1.2, huzmeRenk: '#ffffff', uyum: 0, uyumHedef: 0.18, isi: 0, isiX: 0.5, isiY: 0.3, isiR: 0, sok: 0, sokR: 0, sokX: 0.5, sokY: 0.5, dalis: 0, dalisX: 0.5, dalisY: 0.5, sapma: 0.18, vinyet: 0.22, tane: 0.035, doygunluk: 1, kontrast: 1, golgeRenk: '#ffffff', isikRenk: '#ffffff', perde: 0, solma: 0 };
  const DUZ = { bloom: 0, hale: 0, ton: 'yok', vinyet: 0, tane: 0.03, sapma: 0 };
  KK.sonVarsayilan = SON0;
  // Parlak kısımdan bloom zinciri; istenirse ışın ve huzme. Dönen: bloom dengeleme çarpanı
  function isikTasmasi(doku, esik, yayilim, v) {
    let g = doku, gw = M.pw, gh = M.ph, w = M.pw, h = M.ph;
    for (let i = 0; i < KADEME; i++) { w = Math.max(2, Math.ceil(w / 2)); h = Math.max(2, Math.ceil(h / 2)); bl[i] = boyluHedef('bl' + i, w, h); const u = mInis.uniforms; u.tGiris.value = g; u.uPx.value.set(1 / gw, 1 / gh); u.uEsik.value = esik; u.uIlk.value = i ? 0 : 1; tekEkran.ciz(bl[i], mInis); g = bl[i].texture; gw = w; gh = h; }
    if (v.isin > 0.001) { let t = bl[1].texture; const u = mIsin.uniforms, iw = Math.max(4, Math.ceil(M.pw / 8)), ih = Math.max(4, Math.ceil(M.ph / 4)); for (let i = 0; i < 3; i++) { const o = boyluHedef('is' + (i % 2), iw, ih); u.tGiris.value = t; u.uAdim.value = [2, 8, 30][i] / iw / 1.6; u.uSon.value = i === 0 ? 1 : 1.35; tekEkran.ciz(o, mIsin); t = o.texture; } mSon.uniforms.tIsin.value = t; }
    if (v.huzme > 0.001) { const u = mHuzme.uniforms, hw = Math.ceil(M.pw / 4), hh = Math.ceil(M.ph / 4); u.uYer.value.set(v.huzmeX, v.huzmeY); u.uSonum.value = v.huzmeSonum; let t = bl[1].texture; for (let i = 0; i < 2; i++) { const o = boyluHedef('hz' + i, hw, hh); u.tGiris.value = t; u.uBoy.value = v.huzmeBoy * (i ? 1 / 12 : 1); tekEkran.ciz(o, mHuzme); t = o.texture; } mSon.uniforms.tHuzme.value = t; }
    for (let i = KADEME - 1; i > 0; i--) { const u = mCikis.uniforms; u.tGiris.value = bl[i].texture; u.uPx.value.set(1 / bl[i].width, 1 / bl[i].height); u.uGuc.value = yayilim; tekEkran.ciz(bl[i - 1], mCikis); }
    let t = 0, a = 1; for (let i = 0; i < KADEME; i++) { t += a; a *= yayilim; } return 2 / t;
  }
  function uyumla(k, doku) { // göz uyumu: sahne başına 1×1 iki hedef
    if (!k.uyumH) { k.uyumH = [hedefYap(1, 1, { format: 'rgba16f', yakin: true }), hedefYap(1, 1, { format: 'rgba16f', yakin: true })]; k.uyumY = 0; k.uyumT = -1; }
    if (k.uyumT !== k.t || DENETIM) { const dt = k.uyumT < 0 || DENETIM || k.t < k.uyumT ? 9 : k.t - k.uyumT, u = mUyum.uniforms; k.uyumT = k.t; u.tGiris.value = doku; u.tOnce.value = k.uyumH[k.uyumY].texture; u.uYuk.value = 1 - Math.exp(-dt * 3.2); u.uAl.value = 1 - Math.exp(-dt * 1.1); k.uyumY = 1 - k.uyumY; tekEkran.ciz(k.uyumH[k.uyumY], mUyum); }
    return k.uyumH[k.uyumY].texture;
  }
  const V = Object.assign({}, SON0);
  // HDR → ekran (hedef null, mod 0) ya da görüntü-lineer ara hedef (mod 1)
  function sonIsle(yan, hdr, hedef, mod) {
    const k = yan.k, s = yan.duz ? DUZ : sonAl(k), u = mSon.uniforms; for (const a in SON0) V[a] = s[a] === undefined ? SON0[a] : s[a];
    const isik = V.bloom > 0.001 || V.hale > 0.001 || V.isin > 0.001 || V.huzme > 0.001, den = isik ? isikTasmasi(hdr.texture, V.esik, V.yayilim, V) : 0;
    u.tHdr.value = hdr.texture; if (isik) { u.tBloom.value = bl[0].texture; u.tGenis.value = bl[2].texture; }
    u.uBloom.value = isik ? V.bloom * den : 0; u.uHale.value = isik ? V.hale * den : 0; u.uIsin.value = isik ? V.isin : 0; u.uHuzme.value = isik ? V.huzme * 3 : 0;
    u.uIsinRenk.value.set(V.isinRenk); u.uHuzmeRenk.value.set(V.huzmeRenk); u.uGolgeRenk.value.set(V.golgeRenk); u.uIsikRenk.value.set(V.isikRenk);
    u.uUyum.value = V.uyum; u.uUyumHedef.value = V.uyumHedef; if (V.uyum > 0) u.tUyum.value = uyumla(k, hdr.texture);
    u.toneMappingExposure.value = V.poz; u.uVinyet.value = V.vinyet; u.uTane.value = mod ? 0 : V.tane; u.uSapma.value = V.sapma; u.uDoygun.value = V.doygunluk; u.uKontrast.value = V.kontrast; u.uSolma.value = V.solma;
    u.uIsi.value = azHareket ? 0 : V.isi; u.uIsiYer.value.set(V.isiX, V.isiY, V.isiR, 0); u.uSok.value.set(V.sokX, V.sokY, V.sokR, azHareket ? 0 : V.sok); u.uDalis.value = azHareket ? 0 : V.dalis; u.uDalisYer.value.set(V.dalisX, V.dalisY); u.uZ.value = k.t;
    u.uPerde.value = yan.duz || !A.arayuz ? 0 : V.perde * k.perde; u.uPerdeYer.value = YER[M.dar && k.perdeYer !== 'ust' && k.perdeYer !== 'yok' ? 'alt' : k.perdeYer] || 0; u.uPerdeRenk.value.set(KK.renk(k.id, k.adim).zemin);
    u.uTon.value = TON[V.ton] === undefined ? 1 : TON[V.ton]; ortakSon(u, mod); tekEkran.ciz(hedef, mSon);
  }
  function ortakSon(u, mod) { u.uMod.value = mod; u.uOran.value = M.w / M.h; u.uTohum.value = azHareket ? 3 : Math.floor(M.zaman * 24) % 97; u.uPx.value.set(1 / M.pw, 1 / M.ph); u.uKeskin.value = M.olcek < 0.95 ? 0.18 : 0; }

  // ================================================================ geçişler (şablonlar: js/gecisler.js)
  const GSTD = { tA: 'sampler2D', tB: 'sampler2D', uOran: 'float', uZaman: 'float', uP: 'float', uYon: 'float', uBoyut: 'vec2' };
  function gecisMalzemesi(g, id) {
    if (typeof g === 'string') g = { ad: g }; g = g || {}; if (A.gecisad) g = { ad: A.gecisad };
    if (g.ad && !KK.gecisler[g.ad]) console.warn(`KK: "${g.ad}" geçişi yok. Var olanlar: ${Object.keys(KK.gecisler).join(' ')}`);
    const t = KK.gecisler[g.ad] || KK.gecisler.cozulme, kendi = {}; if (!g.glsl) for (const a in t.uniforms || {}) kendi[a] = { value: t.uniforms[a].value && t.uniforms[a].value.clone ? t.uniforms[a].value.clone() : t.uniforms[a].value !== undefined ? t.uniforms[a].value : t.uniforms[a] };
    const u = Object.assign(kendi, sar(g.uniforms || {}), { tA: { value: null }, tB: { value: null }, uOran: { value: 1 }, uZaman: { value: 0 }, uP: { value: 0 }, uYon: { value: 1 }, uBoyut: { value: new THREE.Vector2(1, 1) } });
    const m = hamMalzeme(fragKur((g.glsl || t.glsl) + '\nvoid main(){ vec3 c = gecis(uv, uP).rgb; c = mix(texture(tA, uv).rgb, clamp(c, 0., 60.), smoothstep(0., .02, uP)); cikti = vec4(mix(c, texture(tB, uv).rgb, smoothstep(.98, 1., uP)), 1.); }', u, GSTD), u);
    m.name = `${id}:gecis`; m.sure = g.sure || t.sure || 1.2; m.isin = g.isin === undefined ? 0.16 : g.isin; m.bloom = g.bloom === undefined ? 1 : g.bloom; m.egri = g.egri ? egriAl(g.egri) : null; return m;
  }
  let caprazM = null, cozulmeM = null;

  // ================================================================ sahne çizimi
  function kameraKur(k) {
    const cam = k.ornek && k.ornek.kamera; if (!cam || !cam.isPerspectiveCamera || k.ornek.tamEkran) return;
    cam.aspect = M.w / M.h; if (k.ornek.kaydirma === false) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); } else cam.setViewOffset(M.w, M.h, -k.kaydir.x * M.w, k.kaydir.y * M.h, M.w, M.h);
  }
  const renk0 = {}, zeminRenk = (k) => renk0[k.id] || (renk0[k.id] = new THREE.Color(RENK[k.id].zemin));
  function sahneCiz(k, hedef) {
    const r = M.r, o = k.ornek; kameraKur(k); r.setClearColor(zeminRenk(k), 1); r.setRenderTarget(hedef); r.autoClear = true;
    try { if (o.isle) { r.clear(); r.setRenderTarget(hedef); o.isle(r, hedef); } else r.render(o.sahne, o.kamera); } finally { r.autoClear = true; r.setScissorTest(false); r.setRenderTarget(null); }
  }
  function yanCiz(yan, hedef) {
    if (!yan.duz) { try { sahneCiz(yan.k, hedef); yan.k.cizHata = 0; return; } catch (e) { const k = yan.k; k.cizHata = (k.cizHata || 0) + 1; if (k.cizHata <= 2) hataYaz(k, 'çizim', e); if (k.cizHata >= 3) k.durum = 'hata'; } }
    M.r.setRenderTarget(hedef); M.r.setClearColor(zeminRenk(yan.k), 1); M.r.clear(); M.r.setRenderTarget(null);
  }
  const canliMi = (k) => k.durum === 'hazir' && k.girildi;
  const yanAl = (k) => ({ k, duz: !canliMi(k) });

  function ciz() {
    if (!M.gl) return; if (!M.basladi && !M.gecis && !derli(mSon)) { M.r.setRenderTarget(null); M.r.setClearColor(zeminRenk(kayitlar[M.yer.s]), 1); M.r.clear(); return; } // açılış: son işlem arkada derlenirken düz zemin
    M.r.info.reset(); sureBasla(); const g = M.gecis;
    if (g) {
      for (const y of [g.A, g.B]) if (y.k.durum === 'hata') y.duz = true;
      yanCiz(g.A, hdef('a', true)); sonIsle(g.A, H.a, hdef('la'), 1);
      yanCiz(g.B, hdef('b', true)); sonIsle(g.B, H.b, hdef('lb'), 1);
      const u = g.m.uniforms, p = g.m.egri ? g.m.egri(g.p) : g.p; u.tA.value = H.la.texture; u.tB.value = H.lb.texture; u.uOran.value = M.w / M.h; u.uZaman.value = g.z; u.uP.value = p; u.uYon.value = g.yon; u.uBoyut.value.set(M.pw, M.ph);
      tekEkran.ciz(hdef('g'), g.m); const s = mSon.uniforms, zarf = Math.min(1, Math.min(g.p, 1 - g.p) * 12), den = isikTasmasi(H.g.texture, 1.02, 0.9, { isin: g.m.isin, huzme: 0 }), tn = (y) => (y.duz ? DUZ.tane : sonAl(y.k).tane === undefined ? SON0.tane : sonAl(y.k).tane);
      s.tHdr.value = H.g.texture; s.tBloom.value = bl[0].texture; s.tGenis.value = bl[2].texture; s.uBloom.value = g.m.bloom * den * zarf; s.uHale.value = 0.25 * den * zarf * g.m.bloom; s.uIsin.value = g.m.isin * zarf; s.uIsinRenk.value.setRGB(1, 0.86, 0.72); s.uHuzme.value = 0; s.uIsi.value = 0; s.uSok.value.w = 0; s.uDalis.value = 0; s.uSapma.value = 0; s.uTane.value = tn(g.A) * (1 - g.p) + tn(g.B) * g.p;
      ortakSon(s, 2); tekEkran.ciz(null, mSon);
    } else { const y = yanAl(kayitlar[M.yer.s]); yanCiz(y, hdef('a', true)); sonIsle(y, H.a, null, 0); }
    if (M.resimIste) { const k = M.resimIste; M.resimIste = null; resimCek(k); }
    sureBit();
  }

  // Harita için sahnenin gerçek karesi (küçük, eşzamansız okuma)
  let resimH = null;
  function resimCek(k) {
    if (!M.gl || !KK.arayuz || DENETIM || !canliMi(k)) return;
    const h = 540, w = Math.round(kis(540 * (M.w / M.h), 240, 1100)), kaynak = M.gecis && M.gecis.A.k !== k ? H.b : H.a; if (!kaynak) return;
    if (!resimH || resimH.width !== w) { if (resimH) resimH.dispose(); resimH = hedefYap(w, h, { format: 'rgba8' }); }
    const p = k.perde; k.perde = 0; sonIsle({ k, duz: false }, kaynak, resimH, 0); k.perde = p;
    const b = new Uint8Array(w * h * 4); M.r.readRenderTargetPixelsAsync(resimH, 0, 0, w, h, b).then(() => KK.arayuz.resim(k, b, w, h, 0.5 + k.kaydir.x)).catch(() => {});
  }

  // ================================================================ GPU süresi
  let sureUz = null, sureGl = null, etkinSorgu = null; const sorgular = [];
  function sureBasla() { if (!sureUz || sorgular.length > 6) return; etkinSorgu = sureGl.createQuery(); sureGl.beginQuery(sureUz.TIME_ELAPSED_EXT, etkinSorgu); }
  function sureBit() {
    if (!sureUz) return; if (etkinSorgu) { sureGl.endQuery(sureUz.TIME_ELAPSED_EXT); sorgular.push(etkinSorgu); etkinSorgu = null; }
    while (sorgular.length && sureGl.getQueryParameter(sorgular[0], sureGl.QUERY_RESULT_AVAILABLE)) { const s = sorgular.shift(); if (!sureGl.getParameter(sureUz.GPU_DISJOINT_EXT)) { const ms = sureGl.getQueryParameter(s, sureGl.QUERY_RESULT) / 1e6; if (ms < 500) { M.gpuMs = M.gpuMs === null ? ms : M.gpuMs * 0.9 + ms * 0.1; if (M.gpuListe) M.gpuListe.push(ms); } } sureGl.deleteQuery(s); }
  }

  // ================================================================ boyut ve kalite
  function boyutla(zorla) {
    const el = document.getElementById('sahnelik'), w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const tavan = M.kalite >= 2 ? 5.0e6 : M.kalite === 1 ? 2.8e6 : 1.4e6, oran = Math.min(dpr, Math.sqrt(tavan / (w * h)));
    const olcek = A.olcek || OLCEKLER[olcekSira], pw = Math.max(2, Math.round(w * oran * olcek)), ph = Math.max(2, Math.round(h * oran * olcek));
    if (zorla !== true && w === M.w && h === M.h && pw === M.pw && ph === M.ph && oran === M.oran) return;
    Object.assign(M, { w, h, oran, olcek, pw, ph, dar: w / h < 0.9 });
    if (M.gl) { M.r.setPixelRatio(oran); M.r.setSize(w, h, false); }
    for (const k of kayitlar) { for (const t of k.hedefler) if (t.kkOlcek) t.setSize(Math.max(1, Math.round(pw * t.kkOlcek)), Math.max(1, Math.round(ph * t.kkOlcek))); if (k.ornek) { ortakYaz(k); guvenli(k, 'boyut', w, h, M.dar); } }
    if (KK.arayuz) KK.arayuz.boyut(w, h, M.dar);
  }
  let pencere = [], sakin = 0;
  function kaliteOlc(ham) { // ham: gerçek kare aralığı sn
    if (DENETIM || A.olcek || !M.gl || M.zaman < 2 || M.gecis || M.kuruluyor || ham > 0.25) { pencere.length = 0; return; }
    pencere.push(ham); if (pencere.length < 45) return; const ort = (pencere.reduce((a, b) => a + b, 0) / pencere.length) * 1000; pencere.length = 0;
    if (M.zaman < olcekKilit) return; const g = M.gpuMs;
    if (ort > 20 && (g === null || g > 11) && olcekSira < 3) { olcekSira++; olcekKilit = M.zaman + 1.5; sakin = 0; if (M.zaman - sonYukselme < 10) yukBekle = Math.min(60, yukBekle * 2); M.gpuMs = null; boyutla(); return; }
    const yeni = OLCEKLER[olcekSira - 1], eski = OLCEKLER[olcekSira];
    if (olcekSira > 0 && ort < 17.6 && (g === null || g * (yeni / eski) ** 2 < 11.5)) { sakin += (45 * ort) / 1000; if (sakin > yukBekle) { olcekSira--; sakin = 0; sonYukselme = M.zaman; olcekKilit = M.zaman + 2; M.gpuMs = null; boyutla(); } } else sakin = 0;
  }

  // ================================================================ gezinme
  // hedef: kullanıcının istediği yer (anında değişir). yer: ekranda olan. yonlendir() her kare hedefe yaklaşır; araya giren adımlar atlanır.
  function git(s, a) {
    s = kis(s, 0, SONB); if (A.yalniz && SIRA.includes(A.yalniz)) { const y = SIRA.indexOf(A.yalniz); if (s !== y) return; } a = kis(a, 0, adimSayisi(kayitlar[s]) - 1);
    if (M.hedef.s === s && M.hedef.a === a) return; M.hedef = { s, a }; hashYaz(); if (KK.arayuz) KK.arayuz.konum(s, a);
  }
  function ileri() { const { s, a } = M.hedef; if (a + 1 < adimSayisi(kayitlar[s])) git(s, a + 1); else if (s < SONB) git(s + 1, 0); }
  function geri() { const { s, a } = M.hedef; if (a > 0) git(s, a - 1); else if (s > 0) git(s - 1, adimSayisi(kayitlar[s - 1]) - 1); }
  function bolum(d) { const s = kis(M.hedef.s + d, 0, SONB); if (d < 0 && M.hedef.a > 0) git(M.hedef.s, 0); else if (s !== M.hedef.s) git(s, 0); }
  function hashYaz() { const { s, a } = M.hedef; try { history.replaceState(null, '', '#' + SIRA[s] + (a ? '-' + (a + 1) : '')); } catch (e) { /* sandbox */ } }
  function hashOku() { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* yok say */ } const m = /^([a-z][a-z0-9]*)(?:-(\d+))?$/.exec(h); if (!m || !SIRA.includes(m[1])) return null; const s = SIRA.indexOf(m[1]); return { s, a: kis((+m[2] || 1) - 1, 0, adimSayisi(kayitlar[s]) - 1) }; }

  function adimaGit(k, a, { anlik = false, onceki = k.adim } = {}) {
    k.adim = a; k.ta = 0; k.canli.zamanliSil(); ortakYaz(k); k.canli.anlik = anlik; guvenli(k, 'adim', a, { anlik, onceki }); k.canli.anlik = false;
  }
  function kaydirHedef(k) { const y = KK.yer(k.id, k.adim); if (M.dar) return y === 'yok' ? [0, 0] : y === 'ust' ? [0, -0.13] : [0, 0.15]; return { sol: [0.17, 0], sag: [-0.17, 0], alt: [0, 0.07], ust: [0, -0.08] }[y] || [0, 0]; }
  const ortam = (k) => { if (DENETIM) return; try { if (KK.ses && KK.ses.ortam) KK.ses.ortam(fonKapali ? null : ORTAMI[k.id]); } catch (e) { hataYaz(k, 'ses.ortam', e); } };
  function sahneyeGir(k, a, geriMi) {
    k.t = 0; k.ta = 0; k.girildi = true; k.hata = 0; k.adim = a; k.uyumT = -1; const kh = kaydirHedef(k); Object.assign(k.kaydir, { x: kh[0], y: kh[1], vx: 0, vy: 0 }); k.perde = 1; k.perdeYer = KK.yer(k.id, a);
    guvenli(k, 'giris', { geri: geriMi }); adimaGit(k, a, { anlik: a > 0 || geriMi, onceki: -1 }); ortam(k);
  }
  function sahnedenCik(k) { if (!k.girildi) return; guvenli(k, 'cikis'); if (k.canli) k.canli.zamanliSil(); for (const d of [...k.donguler]) d.dur(); k.girildi = false; }

  // Metin, adımın başından sayılan metin.js `gecikme`si kadar bekler (büyük olayı örtmesin); yalnız ileri giderken, olay oynarken
  const metinGoster = (k, a, sec, olay) => { k.metinAdim = a; if (KK.arayuz) KK.arayuz.metin(k.id, a, Object.assign({ renk: sec.gecikme || 0 }, sec, { gecikme: Math.max(sec.gecikme || 0, (olay && +adimMetni(k, a).gecikme) || 0) })); };
  const gecisYap = (AY, BY, yon, m, sure) => { M.gecis = { A: AY, B: BY, yon, p: yon > 0 ? 0 : 1, sure: Math.max(0.05, sure), hiz: 1, m, z: 0 }; };
  function yonlendir() {
    const g = M.gecis, hd = M.hedef; if (M.acil && (M.acil.durum === 'hata' || (M.acil.si !== hd.s && M.acil.si !== M.yer.s))) M.acil = null;
    if (g) {
      const v = g.yon > 0 ? g.B : g.A, o = g.yon > 0 ? g.A : g.B;
      if (hd.s === v.k.si) { if (canliMi(v.k) && hd.a !== v.k.adim) g.hiz = 8; }
      else if (hd.s === o.k.si && !o.duz && o.k !== v.k && canliMi(o.k)) { // fikir değişti: aynı geçişi geriye sar
        g.yon *= -1; g.hiz = 1.6; M.yer = { s: hd.s, a: o.k.adim }; metinGoster(o.k, o.k.adim, { gecikme: 0.25 }); ortam(o.k);
      } else g.hiz = 8;
      return;
    }
    const k = kayitlar[M.yer.s];
    if (hd.s !== M.yer.s) { // başka sahne
      const y = kayitlar[hd.s], ileriMi = hd.s > M.yer.s; if (canliMi(k)) resimCek(k); M.yer = { s: hd.s, a: hd.a };
      if (M.gl && y.durum === 'hazir') {
        const m = azHareket ? caprazM : (ileriMi ? y : k).gecisM || cozulmeM, yk = yanAl(k); gecisYap(yk, { k: y, duz: false }, 1, m, m.sure); // c.gecisSuresi girişte okunabilsin
        sahneyeGir(y, hd.a, !ileriMi); const yy = yanAl(y); gecisYap(ileriMi ? yk : yy, ileriMi ? yy : yk, ileriMi ? 1 : -1, m, m.sure); if (M.acil === y) M.acil = null; metinGoster(y, hd.a, { gecikme: m.sure * 0.55 }, ileriMi && hd.a === 0);
      } else {
        if (M.gl) gecisYap(yanAl(k), { k: y, duz: true }, 1, azHareket ? caprazM : cozulmeM, 0.5); else if (k.girildi) k.girildi = false;
        if (M.gl && y.durum !== 'hata') { M.acil = y; kurKayit(y); y.metinAdim = -1; if (KK.arayuz) KK.arayuz.metinSil(); } else { y.adim = hd.a; metinGoster(y, hd.a, { gecikme: 0.3 }); }
      }
      return;
    }
    if (!M.gl || k.durum === 'hata') { if (M.acil === k) M.acil = null; if (!M.basladi || k.metinAdim !== hd.a || M.yer.a !== hd.a) { M.basladi = true; M.yer.a = hd.a; k.adim = hd.a; metinGoster(k, hd.a, {}); } return; }
    if (k.durum === 'hazir' && !k.girildi) { // beklenen sahne kuruldu: düz renkten sahneye açıl
      const ilk = !M.basladi, sure = ilk ? 1.4 : 0.9, m = azHareket ? caprazM : cozulmeM; M.basladi = true; if (M.acil === k) M.acil = null; sahneyeGir(k, hd.a, false); gecisYap({ k, duz: true }, { k, duz: false }, 1, m, sure); M.yer.a = hd.a; metinGoster(k, hd.a, { gecikme: ilk ? 0.9 : 0.4 }, hd.a === 0); return;
    }
    if (k.durum === 'yok') { M.acil = k; kurKayit(k); return; }
    if (canliMi(k) && hd.a !== k.adim) { const olay = hd.a === k.adim + 1; adimaGit(k, hd.a); M.yer.a = hd.a; metinGoster(k, hd.a, { gecikme: 0.12 }, olay); }
  }

  // ================================================================ zaman
  function ortakYaz(k) {
    const u = k.ortak; if (!u) return; u.uOran.value = M.w / M.h; u.uZaman.value = k.t; u.uAdimZaman.value = k.ta; u.uAdim.value = k.adim; u.uPikselOrani.value = M.oran * M.olcek; u.uBoyut.value.set(M.pw || 1, M.ph || 1);
    if (k.ornek && k.ornek.kaydirma === false) u.uKaydir.value.set(0, 0); else u.uKaydir.value.set(k.kaydir.x, k.kaydir.y); const i = M.imlec; u.uImlec.value.set(i.x * 0.5 + 0.5, i.y * 0.5 + 0.5, i.basili ? 1 : 0, i.hiz);
  }
  function sahneIlerle(k, dt) {
    k.t += dt; k.ta += dt; const kh = kaydirHedef(k), s = k.kaydir, w = 3.4; // kritik sönümlü yay
    for (const [x, v, h] of [['x', 'vx', kh[0]], ['y', 'vy', kh[1]]]) { const d = s[x] - h, e = Math.exp(-w * dt), j = (s[v] + w * d) * dt; s[v] = (s[v] - w * j) * e; s[x] = h + (d + j) * e; }
    const py = KK.yer(k.id, k.adim); if (py !== k.perdeYer) { k.perde -= dt / 0.35; if (k.perde <= 0) { k.perde = 0; k.perdeYer = py; } } else if (k.perde < 1) k.perde = Math.min(1, k.perde + dt / 0.6);
    try { k.canli.ilerle(dt); } catch (e) { hataYaz(k, 'canlandir', e); }
    ortakYaz(k); guvenli(k, 'guncelle', { t: k.t, ta: k.ta, dt, imlec: M.imlec });
  }
  function ilerle(dt) {
    M.zaman += dt; imlecIlerle(dt); yonlendir(); const g = M.gecis;
    if (g) {
      g.z += dt; for (const y of g.A.k === g.B.k ? [g.B] : [g.A, g.B]) if (!y.duz && canliMi(y.k)) sahneIlerle(y.k, dt);
      g.p = kis(g.p + (g.yon * dt * g.hiz) / g.sure, 0, 1);
      if ((g.yon > 0 && g.p >= 1) || (g.yon < 0 && g.p <= 0)) { const v = g.yon > 0 ? g.B : g.A, o = g.yon > 0 ? g.A : g.B; M.gecis = null; if (o.k !== v.k && !o.duz) sahnedenCik(o.k); }
    } else { const k = kayitlar[M.yer.s]; if (canliMi(k)) sahneIlerle(k, dt); else k.ta += dt; }
    M.imlec.iz.length = 0;
    if (M.oynat && !M.gecis) { const k = kayitlar[M.yer.s], s = adimMetni(k, M.yer.a).sure || 8; if ((canliMi(k) || !M.gl || k.durum === 'hata') && M.hedef.a === k.adim && M.hedef.s === k.si && k.ta >= s) { if (k.si === SONB && k.adim === adimSayisi(k) - 1) oynatAyarla(false); else { k.ta = 0; ileri(); } } }
  }

  // ================================================================ girdi
  let hedefImlec = { x: 0, y: 0 }, hamHiz = 0;
  function imlecIlerle(dt) { const i = M.imlec; if (dt <= 0) return; const px = i.x, py = i.y; i.x = hedefImlec.x; i.y = hedefImlec.y; const v = Math.hypot(i.x - px, i.y - py) / dt; hamHiz += (v - hamHiz) * Math.min(1, dt * 12); i.hiz = hamHiz; const e = 1 - Math.exp(-dt * 7); i.yx += (i.x - i.yx) * e; i.yy += (i.y - i.yy) * e; }
  const sahneTus = (ad, e) => { const k = kayitlar[M.yer.s]; return canliMi(k) && !M.gecis ? guvenli(k, ad, e) === true : false; };
  const bildir = (m) => { if (KK.arayuz) KK.arayuz.bildir(m); };
  let sesAcildi = false;
  function sesAc() { if (sesAcildi || DENETIM) return; sesAcildi = true; try { if (KK.ses && KK.ses.ac) KK.ses.ac(); } catch (e) { hataYaz(null, 'ses.ac', e); } ortam(kayitlar[M.yer.s]); }
  function tamEkranAcKapa() { try { const d = document; if (!(d.fullscreenEnabled || d.webkitFullscreenEnabled)) { bildir('Tam ekran burada açılamıyor'); return; } const el = d.documentElement, p = d.fullscreenElement || d.webkitFullscreenElement ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (p && p.catch) p.catch(() => bildir('Tam ekrana izin verilmedi')); } catch (e) { bildir('Tam ekran burada açılamıyor'); } }
  let fonKapali = false; // B: yalnız fon; adım sesleri kalır
  function fonAyarla() { fonKapali = !fonKapali; ortam(kayitlar[M.yer.s]); bildir(fonKapali ? 'Arka plan sesi kapalı' : 'Arka plan sesi açık'); }
  function sesAyarla() { M.sessiz = !M.sessiz; try { if (KK.ses && KK.ses.sustur) KK.ses.sustur(M.sessiz); } catch (e) { hataYaz(null, 'ses', e); } bildir(M.sessiz ? 'Ses kapalı' : 'Ses açık'); }
  function oynatAyarla(v) { M.oynat = v; if (KK.arayuz) KK.arayuz.oynatDurumu(v); bildir(v ? 'Kendiliğinden ilerliyor, durdurmak için A' : 'Kendiliğinden ilerleme durdu'); }
  const KOMUT = { ileri, geri, bolumIleri: () => bolum(1), bolumGeri: () => bolum(-1), bas: () => git(0, 0), son: () => git(SONB, 99), tamEkran: tamEkranAcKapa, ses: sesAyarla, oynat: () => oynatAyarla(!M.oynat), notlar: () => KK.arayuz && KK.arayuz.notlar(), harita: () => KK.arayuz && KK.arayuz.harita(), yardim: () => KK.arayuz && KK.arayuz.yardim(), fon: fonAyarla };
  const TUS = { ArrowRight: 'ileri', PageDown: 'ileri', ' ': 'ileri', Enter: 'ileri', ArrowLeft: 'geri', PageUp: 'geri', Backspace: 'geri', ArrowDown: 'bolumIleri', ArrowUp: 'bolumGeri', Home: 'bas', End: 'son', f: 'tamEkran', m: 'ses', n: 'notlar', o: 'harita', a: 'oynat', b: 'fon', h: 'yardim', '?': 'yardim' };
  function komut(ad) { if (KOMUT[ad]) KOMUT[ad](); }
  const kullanildi = () => KK.arayuz && KK.arayuz.kullanildi();
  function girdiKur() {
    const el = document.getElementById('sahnelik'), kok = document.documentElement;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const t = e.target, yakin = (s) => t && t.closest && t.closest(s); sesAc();
      if (yakin('input,textarea,select,[contenteditable]')) return;
      const au = KK.arayuz && KK.arayuz.tus(e); if (au) { if (au !== 'dogal') e.preventDefault(); return; }
      if ((e.key === ' ' || e.key === 'Enter') && yakin('button,a')) return;
      if (sahneTus('tus', e)) { e.preventDefault(); return; }
      let ad = TUS[e.key] || TUS[e.key.length === 1 ? e.key.toLocaleLowerCase('en') : '']; if (!ad) return; if (e.key === ' ' && e.shiftKey) ad = 'geri';
      e.preventDefault(); if (e.repeat) return; komut(ad); kullanildi();
    });
    addEventListener('keyup', (e) => sahneTus('tusBirak', e));
    let b = null, sonHareket = 0, gizli = false;
    const konum = (e) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
    const goster = () => { sonHareket = simdi(); if (gizli) { gizli = false; kok.classList.remove('imlec-gizli'); } kok.classList.add('fare'); };
    setInterval(() => { if (!gizli && sonHareket && simdi() - sonHareket > 2500 && !(KK.arayuz && KK.arayuz.acikMi())) { gizli = true; kok.classList.add('imlec-gizli'); kok.classList.remove('fare'); } }, 250);
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') goster(); const [x, y] = konum(e), i = M.imlec; hedefImlec = { x, y }; i.tur = e.pointerType; i.icerde = true; i.basinc = e.pressure || 0;
      if (i.basili) { const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const o of L.length ? L : [e]) { const p = konum(o); i.iz.push({ x: p[0], y: p[1], basinc: o.pressure || 0.5 }); } }
      if (b) b.yol = Math.max(b.yol, Math.hypot(e.clientX - b.x, e.clientY - b.y));
    }, { passive: true });
    el.addEventListener('pointerdown', (e) => {
      sesAc(); if (e.button !== 0 || (e.target.closest && e.target.closest('button,a,[data-ustte]'))) return; const [x, y] = konum(e), i = M.imlec; hedefImlec = { x, y }; Object.assign(i, { x, y, yx: x, yy: y, basili: true, icerde: true, tur: e.pointerType, basinc: e.pressure || 0.5 }); i.iz.push({ x, y, basinc: e.pressure || 0.5, bas: true });
      b = { x: e.clientX, y: e.clientY, t: e.timeStamp, yol: 0, tur: e.pointerType, id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch (_) { /* yok say */ }
    });
    const kaldir = (e) => {
      const i = M.imlec; if (!b || e.pointerId !== b.id) return; i.basili = false; i.basinc = 0; const v = b; b = null; if (e.type === 'pointercancel') return;
      const dx = e.clientX - v.x, dy = e.clientY - v.y, sure = e.timeStamp - v.t, k = kayitlar[M.yer.s], benim = canliMi(k) && k.ornek.suruklemeSahnenin;
      if (!benim && v.tur !== 'mouse' && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4 && sure < 900) { if (dx < 0) ileri(); else geri(); kullanildi(); return; }
      if (v.yol > 9 || sure > 380) return; // sürükleme ya da basılı tutma tık sayılmaz
      if (canliMi(k) && !M.gecis) { const [x, y] = konum(e); if (guvenli(k, 'tikla', x, y) === true) return; } ileri(); kullanildi();
    };
    el.addEventListener('pointerup', kaldir); el.addEventListener('pointercancel', kaldir); el.addEventListener('contextmenu', (e) => { if (M.imlec.tur !== 'mouse') e.preventDefault(); });
    addEventListener('hashchange', () => { const h = hashOku(); if (h) git(h.s, h.a); });
    addEventListener('blur', () => { M.imlec.basili = false; });
  }

  // ================================================================ döngü
  let oncekiKare = 0, ornekler = null;
  function kare(z) {
    requestAnimationFrame(kare); kareBas = simdi(); const ham = oncekiKare ? (z - oncekiKare) / 1000 : 1 / 60; oncekiKare = z; if (M.donuk) return;
    M.kuruluyor = kayitlar.some((k) => k.durum === 'kuruluyor'); const c0 = simdi();
    ilerle(Math.min(ham, 1 / 20)); if (M.resimIste || !(KK.arayuz && KK.arayuz.ortulu && KK.arayuz.ortulu())) ciz(); if (ornekler) ornekler.push([ham * 1000, simdi() - c0]);
    if (KK.arayuz) KK.arayuz.kare(Math.min(ham, 1 / 20), ham); kaliteOlc(ham); const K = kareKuyrugu; if (K.length) { kareKuyrugu = []; for (const f of K) f(); }
  }
  // Gerçek zamanlı ölçüm (cek.cjs --fps)
  M.olc = (sn = 5) => new Promise((coz) => { ornekler = []; M.gpuListe = []; setTimeout(() => {
    const L = ornekler, g = M.gpuListe.slice().sort((a, b) => a - b); ornekler = null; M.gpuListe = null; const s = (d) => d.sort((a, b) => a - b), y = (d, q0) => d[Math.min(d.length - 1, Math.floor(d.length * q0))] || 0, a = s(L.map((x) => x[0])), i = s(L.map((x) => x[1])), o = (d) => d.reduce((p, x) => p + x, 0) / Math.max(1, d.length), inf = M.r.info, n = (x) => +x.toFixed(2);
    coz({ kare: L.length, ortMs: n(o(a)), p95Ms: n(y(a, 0.95)), islemciMs: n(o(i)), islemciP95: n(y(i, 0.95)), gpuMs: g.length ? n(o(g)) : null, gpuP95: g.length ? n(y(g, 0.95)) : null, cizim: inf.render.calls, ucgen: inf.render.triangles, geometri: inf.memory.geometries, doku: inf.memory.textures, piksel: M.pw + '×' + M.ph, kurSuresi: Math.round(kayitlar[M.yer.s].kurSuresi || 0) }); }, sn * 1000); });

  async function denetim() {
    const dt = 1 / 60, benzet = async (k, sn) => { const n = Math.round(sn * 60); for (let i = 0; i < n; i++) { M.zaman += dt; imlecIlerle(dt); sahneIlerle(k, dt); if (A.hercizim) { M.yer.s = k.si; ciz(); } if (i % 30 === 29) await hemen(); } };
    if (A.imlec) { const p = A.imlec.split(',').map(Number); hedefImlec = { x: p[0] * 2 - 1, y: p[1] * 2 - 1 }; Object.assign(M.imlec, { x: hedefImlec.x, y: hedefImlec.y, yx: hedefImlec.x, yy: hedefImlec.y, basili: !!p[2], basinc: p[2] ? 0.5 : 0, icerde: true }); }
    M.basladi = true; const U = KK.arayuz; if (U) await U.fontHazir;
    if (A.gecis !== null) {
      const b = kayitAl(A.gecis); if (!b || b.si === 0) throw new Error('gecis: önceki sahnesi olan bir kimlik ver'); const a = kayitlar[b.si - 1]; await kurKayit(a); await kurKayit(b);
      if (a.durum === 'hazir') { sahneyeGir(a, adimSayisi(a) - 1, true); await benzet(a, 2); }
      const m = b.gecisM || cozulmeM; if (b.durum === 'hazir') { gecisYap({ k: a }, { k: b }, 1, m, m.sure); sahneyeGir(b, 0, false); M.gecis = null; await benzet(b, A.p * m.sure); }
      gecisYap(yanAl(a), yanAl(b), 1, m, m.sure); M.gecis.p = kis(A.p, 0, 1); M.gecis.z = A.p * m.sure; M.gecis.dondu = true; M.hedef = { s: b.si, a: 0 }; M.yer = { s: b.si, a: 0 }; if (U) U.konum(b.si, 0);
    } else {
      const k = kayitAl(A.s); if (!k) throw new Error('s: bilinmeyen sahne ' + A.s); const a = kis(A.a, 0, adimSayisi(k) - 1); M.yer = { s: k.si, a }; M.hedef = { s: k.si, a }; if (U) U.konum(k.si, a); await kurKayit(k);
      if (k.durum === 'hazir') { if (a > 0) { sahneyeGir(k, a - 1, true); await benzet(k, 1); adimaGit(k, a); } else sahneyeGir(k, 0, false); await benzet(k, A.t); } else k.adim = a;
      if (U) U.metin(k.id, a, { gecikme: +adimMetni(k, a).gecikme || 0, renk: 0 });
    }
    try { await document.fonts.ready; } catch (e) { /* yok say */ }
    if (U) U.dondur(A.gecis !== null ? 9 : A.t); for (let i = 0; i < 2; i++) { ciz(); if (U) U.kare(0, 0); await new Promise((r) => requestAnimationFrame(r)); }
    M.donuk = true; addEventListener('resize', () => { boyutla(); ciz(); }); document.documentElement.dataset.hazir = '1';
  }

  // ================================================================ açılış
  function shaderHatasi(r, g, prog, vs, fs) {
    let ozet = ''; for (const [t, s] of [['vertex', vs], ['fragment', fs]]) {
      const l = (g.getShaderInfoLog(s) || '').replace(/\0/g, '').trim(); if (!l) continue; const src = g.getShaderSource(s).split('\n'); let sif = 0; src.forEach((x, i) => { if (/^#line 1$/.test(x.trim())) sif = i + 1; }); ozet += `${t}:\n${l}\n`;
      for (const m of [...l.matchAll(/ERROR: \d+:(\d+)/g)].slice(0, 3)) { const n = +m[1] + sif - 1; ozet += src.slice(Math.max(0, n - 2), n + 2).map((x, i) => `   ${Math.max(0, n - 2) + i + 1 - sif}| ${x}`).join('\n') + '\n'; }
    }
    const p = (r.info.programs || []).find((x) => x.program === prog), kim = (p && p.name) || 'adsız malzeme'; (M.shaderHata = M.shaderHata || []).push(kim); const msj = `SHADER DERLENMEDİ (${kim})\n${ozet || g.getProgramInfoLog(prog)}`; M.hatalar.push(msj); console.error(msj);
  }
  function glKur() {
    const tuval = document.getElementById('tuval');
    try {
      const gl = q.get('gl') === '0' ? null : tuval.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return false;
      const r = (M.r = M.renderer = new THREE.WebGLRenderer({ canvas: tuval, context: gl, antialias: false, alpha: false })); r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 1);
      let ad = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); ad = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { /* yok say */ } M.kart = ad;
      const dokunmatik = matchMedia('(pointer: coarse)').matches; M.kalite = A.kalite !== null ? A.kalite : /swiftshader|basic render|llvmpipe|software/i.test(ad) ? 0 : dokunmatik ? 1 : /intel(?!.*arc)|mali|adreno|powervr/i.test(ad) ? 1 : 2;
      sureGl = gl; sureUz = gl.getExtension('EXT_disjoint_timer_query_webgl2'); r.debug.onShaderError = (g, prog, vs, fs) => shaderHatasi(r, g, prog, vs, fs);
      tuval.addEventListener('webglcontextlost', (e) => { e.preventDefault(); M.gl = false; M.gecis = null; console.warn('WebGL bağlamı kayboldu'); });
      tuval.addEventListener('webglcontextrestored', () => { for (const a in H) delete H[a]; bl.length = 0; isinma = isinmaK = resimH = null; for (const k of kayitlar) { sifirKayit(k); k.uyumH = null; } isaretBellek.clear(); metinBellek.clear(); pm = null; if (KK.malzeme && KK.malzeme.sifirla) KK.malzeme.sifirla(); M.acil = null; M.gl = true; });
      return true;
    } catch (e) { console.warn('WebGL2 açılamadı:', e); return false; }
  }

  KK.baslat = function () {
    KK.metin = KK.metin || {}; for (const id of SIRA) if (!KK.metin[id]) console.warn(`metin.js içinde "${id}" bölümü yok`);
    if (!KK.ses) KK.ses = { ac() {}, ortam() {}, cal() {}, dongu() { return { ayar() {}, dur() {} }; }, sessizAyarla() {} };
    M.gl = !!window.THREE && glKur(); document.documentElement.classList.toggle('gl-yok', !M.gl);
    if (M.gl) { tekEkran = new Ekran(new THREE.MeshBasicMaterial()); sonIslemKur(); caprazM = gecisMalzemesi('capraz', 'motor'); cozulmeM = gecisMalzemesi('cozulme', 'motor'); for (const m of [mSon, cozulmeM, caprazM, mInis, mCikis, mIsin, mHuzme, mUyum]) derle(m); if (THREE.RectAreaLightUniformsLib) THREE.RectAreaLightUniformsLib.init(); }
    if (KK.arayuz) KK.arayuz.kur(); boyutla(true); girdiKur();
    if (DENETIM) { denetim().catch((e) => { hataYaz(null, 'denetim', e); document.documentElement.dataset.hazir = '1'; }); return; }
    const h = hashOku(), ilkS = A.s || A.yalniz, b = SIRA.includes(ilkS) ? { s: SIRA.indexOf(ilkS), a: kis(A.a, 0, adimSayisi(kayitAl(ilkS)) - 1) } : h || { s: 0, a: 0 };
    M.hedef = { ...b }; M.yer = { ...b }; if (KK.arayuz) KK.arayuz.konum(b.s, b.a); if (M.gl) M.acil = kayitlar[b.s];
    try { new ResizeObserver(() => boyutla()).observe(document.getElementById('sahnelik')); } catch (e) { addEventListener('resize', () => boyutla()); }
    requestAnimationFrame(kare); arkaKurulum();
    (async () => { do await sonrakiKare(); while (!M.basladi || M.gecis); if (M.gl) for (const [a, m] of [['b', 1], ['la', 0], ['lb', 0], ['g', 0]]) { await sonrakiKare(); M.r.initRenderTarget(hdef(a, m)); } })(); // ilk geçiş takılmasın
  };
  Object.assign(M, { git: (id, a = 0) => git(typeof id === 'string' ? SIRA.indexOf(id) : id, a), ileri, geri, bolum, komut, boyutla, kayitAl, adimSayisi, oynatAyarla, canliMi });
})();
