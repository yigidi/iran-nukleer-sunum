/* KEMİKTEN KÂĞIDA · ses motoru (KK.ses). Dosya yok; her ses burada hesaplanır.

   KK.ses.ac()                    ilk kullanıcı hareketinde. Öncesinde her çağrı sessizce yutulur
                                  (son ortam ve durdurulmamış döngüler akılda tutulur, açılınca başlar).
   KK.ses.acikMi · sessizMi       salt okunur doğru/yanlış
   KK.ses.sustur(bool)            yumuşak; susmuşken de ses akar, analiz() çalışmayı sürdürür
   KK.ses.duzey(0..1)             ana düzey (boş çağrılırsa okur)
   KK.ses.ortam(id)               bölüm ortamı, ~2 sn çapraz geçiş; null = sessizlik
   KK.ses.ortamDuzey(0..1, sn)    yalnız ortamı kıs/aç (ör. kemik 3. adımdaki sessizlik); bölüm değişince 1 olur
   KK.ses.cal(ad, {guc, pan, perde, gecikme, hiz, yanki})
        perde: çanda 0..9; ötekilerde yarım ses kaydırma. yanki: bölümün yankı payına çarpan (0 = kuru).
        can   {perde, yan: bool ya da 0..1 (vuruş yeri)}
        kazi  {kisa:true}  tek çentik (60 ms); uzun darbe varsayılan
        gok   {yakin:0..1} yakın yıldırım yırtığı eklenir (şimşek için 0.6–1)
        son   ~10 sn'lik kapanış
        ruzgar, yagmur, nal da cal ile çağrılabilir: kısa bir esinti / sağanak / geçiş çalar (sure ile)
   KK.ses.dongu(ad, {guc, pan, hiz, giris}) → {ayar({guc, pan, hiz}, yumusama), dur(sn)}
        kor ates ruzgar yagmur nal su civa dokum lif firca ipek; başka adlar kendi dokusunu döndürür.
        kor: guc 0→1 ısınma (parlaklık, gerilim, çıtırtı birlikte yükselir).
        nal: hiz 1 = adım döngüsü 0,46 sn; vuruşlar döngünün 0 / .16 / .37 / .53 kesrinde.
        firca: hiz = fırça hızı 0..1. Bölüm değişince sahipsiz kalan döngü kendiliğinden söner.
   KK.ses.canlar = [{ad, on, yan, onNota, yanNota}]   pesten tize 10 çan (Hz: eşit düzenle hesap, ölçüm değil)
   KK.ses.ezgi('can', (perde, yan, an) => {}) → {sure, notalar, dur()}   geri çağırma nota duyulurken gelir
   KK.ses.analiz() → {duzey, bas, tiz}  0..1
   KK.ses.cevrimdisi(sure, fn, oran) → Promise<AudioBuffer>; fn(ses) aynı arayüzü alır,
        ses.zamanla(t, f): f içindeki çağrılar t. saniyede olmuş sayılır. */
(function () {
  'use strict';
  var KK = window.KK = window.KK || {};

  var CANLAR = [
    { ad: 'M3-10', on: 192.1, yan: 242.0, onNota: 'Sol3', yanNota: 'Si3' },
    { ad: 'M3-9', on: 215.6, yan: 271.6, onNota: 'La3', yanNota: 'Do♯4' },
    { ad: 'M3-8', on: 256.4, yan: 304.9, onNota: 'Do4', yanNota: 'Mi♭4' },
    { ad: 'M3-7', on: 287.8, yan: 342.2, onNota: 'Re4', yanNota: 'Fa4' },
    { ad: 'M3-6', on: 323.0, yan: 384.2, onNota: 'Mi4', yanNota: 'Sol4' },
    { ad: 'M3-5', on: 431.2, yan: 512.8, onNota: 'La4', yanNota: 'Do5' },
    { ad: 'M3-4', on: 575.6, yan: 684.5, onNota: 'Re5', yanNota: 'Fa5' },
    { ad: 'M3-3', on: 646.1, yan: 768.3, onNota: 'Mi5', yanNota: 'Sol5' },
    { ad: 'M3-2', on: 725.2, yan: 913.7, onNota: 'Fa♯5', yanNota: 'Si♭5' },
    { ad: 'M3-1', on: 862.4, yan: 1025.6, onNota: 'La5', yanNota: 'Do6' }
  ];

  /* ================================================================== *
   *  1 · SENTEZ: saf hesap, dış dünyaya dokunmaz. Metni olduğu gibi     *
   *  bir işçiye (Worker) verilir; işçi açılmazsa ana iş parçacığında.   *
   * ================================================================== */
  function SENTEZ(CANLAR) {
    var TAU = 2 * Math.PI, HD = 48000, ORTA = 32000, KOYU = 24000;

    /* ---- tohumlu zar ---- */
    function zar(tohum) {
      var s = 2166136261, i;
      tohum = String(tohum);
      for (i = 0; i < tohum.length; i++) { s ^= tohum.charCodeAt(i); s = Math.imul(s, 16777619); }
      function r() {
        s = (s + 0x6D2B79F5) | 0;
        var t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
      r.ara = function (a, b) { return a + (b - a) * r(); };
      r.us = function (a, b) { return a * Math.pow(b / a, r()); };       // logaritmik aralık
      r.sap = function (x, o) { return x * (1 + o * (2 * r() - 1)); };   // x ± %o
      r.can = function () { return (r() + r() + r() + r() - 2) / 0.58; }; // yaklaşık normal
      return r;
    }

    /* ---- yüzey: tek ya da iki kanal; dongu ise yazılan her şey başa sarar ---- */
    function yuzey(sr, sure, iki, dongu) {
      var n = Math.round(sr * sure);
      return { sr: sr, n: n, L: new Float32Array(n), R: iki ? new Float32Array(n) : null, dongu: !!dongu };
    }
    function yaz(Y, i, v, gl, gr) {
      if (i >= Y.n) { if (!Y.dongu) return false; i %= Y.n; }
      Y.L[i] += v * gl; if (Y.R) Y.R[i] += v * gr;
      return true;
    }
    function panL(Y, p) { return Y.R ? Math.SQRT2 * Math.cos((Math.max(-1, Math.min(1, p || 0)) + 1) * Math.PI / 4) : 1; }
    function panR(Y, p) { return Y.R ? Math.SQRT2 * Math.sin((Math.max(-1, Math.min(1, p || 0)) + 1) * Math.PI / 4) : 1; }

    /* ---- gürültüler ---- */
    function beyaz(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = 2 * r() - 1; return x; }
    function pembe(n, r) {
      var x = new Float32Array(n), a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, w;
      for (var i = 0; i < n; i++) {
        w = 2 * r() - 1;
        a = .99886 * a + w * .0555179; b = .99332 * b + w * .0750759; c = .969 * c + w * .153852;
        d = .8665 * d + w * .3104856; e = .55 * e + w * .5329522; f = -.7616 * f - w * .016898;
        x[i] = (a + b + c + d + e + f + g + w * .5362) * .16; g = w * .115926;
      }
      return x;
    }
    function kahve(n, r) { var x = new Float32Array(n), a = 0; for (var i = 0; i < n; i++) { a = .996 * a + (2 * r() - 1) * .09; x[i] = a; } return x; }
    /* yumuşak rasgele salınım, −1..1, saniyede hz yeni değer */
    function salinim(n, sr, hz, r) {
      var x = new Float32Array(n), adim = sr / hz, a = 2 * r() - 1, b = 2 * r() - 1, k = 0, u;
      for (var i = 0; i < n; i++) {
        u = (i - k) / adim;
        if (u >= 1) { k += adim; a = b; b = 2 * r() - 1; u = (i - k) / adim; }
        u = u * u * (3 - 2 * u); x[i] = a + (b - a) * u;
      }
      return x;
    }

    /* ---- süzgeçler ---- */
    function kats(sr, tip, f, q, db) {
      f = Math.min(f, sr * .47); q = q || .707;
      var w = TAU * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (db || 0) / 40), b0, b1, b2, a0, a1, a2;
      if (tip === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (tip === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (tip === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; } // 'tepe'
      return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
    }
    /* yerinde süzer; dongu=true ise önce kuyruğu ısıtır, dikiş kalmaz */
    function suz(x, sr, tip, f, q, db, dongu) {
      var k = kats(sr, tip, f, q, db), b0 = k[0], b1 = k[1], b2 = k[2], a1 = k[3], a2 = k[4], z1 = 0, z2 = 0, n = x.length, i, v, y;
      if (dongu) for (i = Math.max(0, n - sr); i < n; i++) { v = x[i]; y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; }
      for (i = 0; i < n; i++) { v = x[i]; y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
      return x;
    }
    /* zamanla kayan süzgeç (SVF); fn(sn) → Hz */
    function suzK(x, sr, tip, fn, q) {
      var s1 = 0, s2 = 0, g = 0, k = 1 / (q || .707), a1 = 0, a2 = 0, a3 = 0, v1, v2, v3;
      for (var i = 0; i < x.length; i++) {
        if ((i & 15) === 0) { g = Math.tan(Math.PI * Math.min(.45, Math.max(10, fn(i / sr)) / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
        v3 = x[i] - s2; v1 = a1 * s1 + a2 * v3; v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        x[i] = tip === 'lp' ? v2 : v1 * k;
      }
      return x;
    }
    function zarfla(x, sr, fn) {
      var a = fn(0), b, i, j, n = x.length;
      for (i = 0; i < n; i += 32) { b = fn((i + 32) / sr); for (j = 0; j < 32 && i + j < n; j++) x[i + j] *= a + (b - a) * j / 32; a = b; }
      return x;
    }
    function kat(Y, x, t, g, p) {
      var i0 = Math.round(t * Y.sr), gl = panL(Y, p) * g, gr = panR(Y, p) * g;
      for (var i = 0; i < x.length; i++) if (!yaz(Y, i0 + i, x[i], gl, gr)) break;
      return Y;
    }
    function yumusak(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
    /* 0'dan kalkar, tepe t=a, iner t=b */
    function tumsek(t, a, b, us) { return t <= 0 || t >= b ? 0 : t < a ? yumusak(0, a, t) : Math.pow(.5 + .5 * Math.cos(Math.PI * (t - a) / (b - a)), us || 1); }

    /* ---- olaylar ---- */
    /* sönen kip: vurulan cismin tek titreşimi */
    function kip(Y, t, f, t60, a, p, tc) {
      if (f > Y.sr * .45 || !a) return;
      var sr = Y.sr, w = TAU * f / sr, k = Math.exp(-6.9078 / (t60 * sr)), c = Math.cos(w) * k, s = Math.sin(w) * k, x = 1, y = 0, z;
      var i0 = Math.round(t * sr), n = Math.ceil(t60 * 1.5 * sr), at = Math.max(1, (tc || .0004) * sr), gl = panL(Y, p) * a, gr = panR(Y, p) * a, v;
      for (var i = 0; i < n; i++) {
        z = c * x - s * y; y = s * x + c * y; x = z; v = y;
        if (i < at) v *= .5 - .5 * Math.cos(Math.PI * i / at);
        if (!yaz(Y, i0 + i, v, gl, gr)) break;
      }
    }
    /* perdesi f0'dan f1'e kayan sönen ton (kabarcık, gümbürtü) */
    function civil(Y, t, f0, f1, tauF, t60, a, p, at) {
      var sr = Y.sr, i0 = Math.round(t * sr), n = Math.ceil(t60 * 1.4 * sr), k = Math.exp(-6.9078 / (t60 * sr)), kf = Math.exp(-1 / (tauF * sr)), e = 1, d = f0 - f1, faz = 0, v;
      var gl = panL(Y, p) * a, gr = panR(Y, p) * a; at = Math.max(1, (at || .002) * sr);
      for (var i = 0; i < n; i++) {
        faz += TAU * (f1 + d) / sr; d *= kf; e *= k; v = Math.sin(faz) * e;
        if (i < at) v *= .5 - .5 * Math.cos(Math.PI * i / at);
        if (!yaz(Y, i0 + i, v, gl, gr)) break;
      }
    }
    /* tane: bant geçiren, üstel sönen gürültü kırpıntısı */
    function tane(Y, t, tau, f, q, a, p, r, at) {
      var sr = Y.sr, i0 = Math.round(t * sr), n = Math.ceil(tau * 7 * sr), k = kats(sr, 'bp', f, q), z1 = 0, z2 = 0, e = 1, ke = Math.exp(-1 / (tau * sr)), v, y;
      var g = a * Math.min(6, Math.sqrt(sr * q / (Math.PI * f))), gl = panL(Y, p) * g, gr = panR(Y, p) * g; at = Math.max(1, (at || .0003) * sr);
      for (var i = 0; i < n; i++) {
        v = 2 * r() - 1; y = k[0] * v + z1; z1 = -k[3] * y + z2; z2 = k[2] * v - k[4] * y;
        v = y * e; e *= ke; if (i < at) v *= i / at;
        if (!yaz(Y, i0 + i, v, gl, gr)) break;
      }
    }
    /* tut–bırak sürtünmesi: bıçak, gıcırtı, lif yırtılması. fz(u) darbe/sn, ge(u) genlik; u 0..1 */
    function surtunme(Y, t, sure, fz, ge, form, a, p, r, hava) {
      var sr = Y.sr, n = Math.ceil(sure * sr), x = new Float32Array(n + Math.ceil(.03 * sr)), i = 0, j, u, g, m, top = new Float32Array(x.length), k, y;
      while (i < n) {
        u = i / n; g = ge(u) * r.ara(.45, 1); m = Math.ceil(sr * r.ara(.0004, .0013));
        for (j = 0; j < m && i + j < x.length; j++) x[i + j] += g * (1 - j / m) * (2 * r() - 1) * 1.6;
        i += Math.max(4, Math.round(sr / (fz(u) * r.ara(.7, 1.35))));
      }
      if (hava) for (i = 0; i < n; i++) x[i] += (2 * r() - 1) * ge(i / n) * hava;
      for (k = 0; k < form.length; k++) {
        y = suz(new Float32Array(x), sr, 'bp', form[k][0], form[k][1]);
        for (i = 0; i < y.length; i++) top[i] += y[i] * form[k][2];
      }
      kat(Y, top, t, a, p);
    }
    /* düzgün ıslık: kuş */
    function islik(Y, t, sure, fn, ge, a, p) {
      var sr = Y.sr, i0 = Math.round(t * sr), n = Math.round(sure * sr), faz = 0, gl = panL(Y, p) * a, gr = panR(Y, p) * a, u, v;
      for (var i = 0; i < n; i++) {
        u = i / n; faz += TAU * fn(u) / sr;
        v = (Math.sin(faz) + .06 * Math.sin(2 * faz)) * ge(u) * Math.min(1, u * n / 90, (1 - u) * n / 160);
        if (!yaz(Y, i0 + i, v, gl, gr)) break;
      }
    }

    /* ---- telli: ipek telli guqin akrabası (Karplus–Strong + tahta gövde) ----
       o: {sure, sonum, parlak, a, p, kay:[[sn, yarım ses],…], fan: armonik} */
    function tel(Y, t, f, o, r) {
      var sr = Y.sr, n = Math.round(o.sure * sr), L = Math.ceil(sr / (f * .84)) + 8, h = new Float32Array(L), w = 0;
      var b = o.fan ? .3 : .42, P = Math.round(sr / f), g, ys = 0, i, j, d, fr, k, y, v, lp = 0, cik = new Float32Array(n), oran = 1, kay = o.kay, c0, c1, c2, c3, s, st, q;
      var ex = new Float32Array(P * 2), be = Math.max(1, Math.round(P * (o.fan ? .5 : .13))), al = 1 - Math.exp(-TAU * (o.parlak || 1500) / sr);
      for (i = 0; i < P; i++) { v = (2 * r() - 1) * .55 + (i < P * .5 ? 1 : -1) * .3; lp += al * (v - lp); ex[i] += lp; if (i + be < 2 * P) ex[i + be] += lp * (o.fan ? 1 : -1) * .8; }
      g = Math.pow(10, -3 / (f * o.sonum));
      for (i = 0; i < n; i++) {
        if ((i & 31) === 0 && kay) {
          s = i / sr; st = 0;
          for (j = 0; j < kay.length; j++) if (s >= kay[j][0]) { q = kay[j + 1]; st = q ? kay[j][1] + (q[1] - kay[j][1]) * yumusak(kay[j][0], q[0], s) : kay[j][1]; }
          oran = Math.pow(2, st / 12);
        }
        d = sr / (f * oran) - b; j = Math.floor(d); fr = d - j;
        // 3. derece Lagrange okuma
        c0 = h[(w - j + 1 + 2 * L) % L]; c1 = h[(w - j + 2 * L) % L]; c2 = h[(w - j - 1 + 2 * L) % L]; c3 = h[(w - j - 2 + 2 * L) % L];
        y = c0 * (-fr * (fr - 1) * (fr - 2) / 6) + c1 * ((fr + 1) * (fr - 1) * (fr - 2) / 2) + c2 * (-(fr + 1) * fr * (fr - 2) / 2) + c3 * ((fr + 1) * fr * (fr - 1) / 6);
        v = g * ((1 - b) * y + b * ys); ys = y;
        if (i < 2 * P) v += ex[i];
        h[w] = v; w = (w + 1) % L; cik[i] = v;
      }
      var gov = [[112, 2.2, .55], [238, 3, .5], [436, 3.2, .3], [905, 2.5, .16]], top = new Float32Array(cik), z;
      for (k = 0; k < gov.length; k++) { z = suz(new Float32Array(cik), sr, 'bp', gov[k][0], gov[k][1]); for (i = 0; i < n; i++) top[i] += z[i] * gov[k][2]; }
      suz(top, sr, 'lp', o.fan ? 3200 : 4200, .6);
      zarfla(top, sr, function (s) { return Math.min(1, s / .0015) * (1 - yumusak(o.sure * .72, o.sure, s)); });
      kat(Y, top, t, o.a, o.p);
      if (!o.fan) tane(Y, t, .006, 190, 1.2, o.a * .1, o.p, r); // parmağın tahtaya değişi
      if (kay) for (j = 0; j < kay.length - 1; j++) if (Math.abs(kay[j][1] - kay[j + 1][1]) > .5) { // kayan parmağın ipek sesi
        var u0 = kay[j][0], D = kay[j + 1][0] - u0, x = suz(pembe(Math.round(D * sr), r), sr, 'bp', 1500, 1.4);
        zarfla(x, sr, function (s) { return Math.sin(Math.PI * Math.min(1, s / D)); }); kat(Y, x, t + u0, o.a * .05, o.p);
      }
    }

    /* ---- bitiriş ---- */
    function hepsi(Y, fn) { fn(Y.L); if (Y.R) fn(Y.R); return Y; }
    function doyur(Y, k) { var u = Math.tanh(k), i; return hepsi(Y, function (x) { for (i = 0; i < x.length; i++) x[i] = Math.tanh(k * x[i]) / u; }); }
    function tepe(Y) { var m = 0, i; hepsi(Y, function (x) { for (i = 0; i < x.length; i++) if (Math.abs(x[i]) > m) m = Math.abs(x[i]); }); return m; }
    function olcekle(Y, g) { var i; return hepsi(Y, function (x) { for (i = 0; i < x.length; i++) x[i] *= g; }); }
    function etkin(Y) { var s = 0, i; for (i = 0; i < Y.n; i++) s += Y.L[i] * Y.L[i]; return Math.sqrt(s / Y.n); }
    /* tek ses: DC kesilir, kuyruk kırpılır, uçlar yumuşar, tepe 1 */
    function bitir(Y, hp, cikis) {
      hepsi(Y, function (x) { suz(x, Y.sr, 'hp', hp || 28, .707); });
      var m = tepe(Y) || 1, son = Y.n, i, e = m * .00035, sr = Y.sr, c = Math.round((cikis || .04) * sr), gi = Math.round(.00025 * sr);
      while (son > c * 2 && Math.abs(Y.L[son - 1]) < e && (!Y.R || Math.abs(Y.R[son - 1]) < e)) son--;
      son = Math.min(Y.n, son + c);
      function al(x) { x = x.slice(0, son); for (i = 0; i < gi; i++) x[i] *= i / gi; for (i = 0; i < c; i++) x[son - 1 - i] *= .5 - .5 * Math.cos(Math.PI * i / c); return x; }
      Y.L = al(Y.L); if (Y.R) Y.R = al(Y.R); Y.n = son;
      return olcekle(Y, 1 / m);
    }
    /* döngü dokusu: rms ya da tepe ile ölçeklenir */
    function bitirD(Y, hp, rms) {
      hepsi(Y, function (x) { suz(x, Y.sr, 'hp', hp || 28, .707, 0, true); });
      return olcekle(Y, rms ? rms / (etkin(Y) || 1) : 1 / (tepe(Y) || 1));
    }
    function dikissiz(uret, sr, sure, r) { // gürültüyü uçlarında eşit güçle birleştir
      var n = Math.round(sr * sure), f = Math.round(sr * .8), x = uret(n + f, r), y = x.slice(0, n), u, i;
      for (i = 0; i < f; i++) { u = i / f * Math.PI / 2; y[i] = x[i] * Math.sin(u) + x[n + i] * Math.cos(u); }
      return y;
    }

    /* katı bir şeyin kırılma anı. kip = [Hz alt, üst, adet, t60] */
    function kirik(Y, t, a, p, r, o) {
      tane(Y, t, o.tau || .0013, o.f || 2600, .55, a * 1.1, p, r, .00012);
      tane(Y, t, (o.tau || .0013) * 3.2, (o.f || 2600) * .42, .7, a * .7, p, r, .0002);
      for (var i = 0; i < o.kip[2]; i++) {
        var f = r.us(o.kip[0], o.kip[1]);
        kip(Y, t, f, o.kip[3] * r.ara(.6, 1.4) * Math.pow(o.kip[0] / f, .45), a * .5 * Math.pow(o.kip[0] / f, .5) * r.ara(.4, 1), p + r.ara(-.12, .12), .0002);
      }
    }

    /* ================= TEK SESLER ================= */
    var S = {};

    /* sunumun imzası: ısınan kemik bir anda verir. Vuruş 0. saniyede, altında yer sarsıntısı, ardı kısalan artçılar */
    S.catlak = function (r) {
      var Y = yuzey(HD, 2.1, true), i, t, a, s = r.ara(.92, 1.1), K = { tau: .0012, f: 2300, kip: [430 * s, 3100 * s, 9, .05] };
      kirik(Y, 0, 1.15, 0, r, K);
      kirik(Y, r.ara(.021, .034), .55, r.ara(-.3, .3), r, K);
      kirik(Y, r.ara(.055, .085), .7, r.ara(-.45, .45), r, K);
      kirik(Y, r.ara(.13, .2), .36, r.ara(-.7, .7), r, K);
      // gövde: levhanın kendisi, çabuk sönen tok kipler
      [[151, .21, .9], [228, .16, .85], [337, .12, .7], [498, .085, .55], [742, .06, .4]].forEach(function (k) { kip(Y, 0, r.sap(k[0], .04) * s, k[1], k[2], r.ara(-.1, .1), .0009); });
      civil(Y, 0, 134, 56, .035, .34, 1.1, 0, .0016);
      civil(Y, .006, 62, 36, .16, 1.5, .62, 0, .012); // derinden gelen sarsıntı
      // artçılar: Omori yasası, seyrelerek uzaklaşır, iki yana yayılır
      for (i = 0; i < 95; i++) {
        t = .012 * (Math.pow(140, r()) - 1); if (t > 1.7) continue;
        a = .36 * Math.pow(r(), 2.3) * Math.pow(1 + t / .05, -.5);
        var p = r.ara(-1, 1) * Math.min(1, .25 + t * 2.4);
        tane(Y, t, r.us(.0004, .0016), r.us(1500, 6000), 1.4, a, p, r, .0001);
        if (r() < .4) kip(Y, t, r.us(520, 3200), r.ara(.008, .026), a * .9, p, .0002);
      }
      // çatlaktan kaçan sıcak hava
      kat(Y, zarfla(suz(suz(pembe(HD * .8, r), HD, 'hp', 1500), HD, 'lp', 6200), HD, function (t) { return Math.min(1, t / .006) * Math.exp(-t / .12); }), .004, .32, 0);
      doyur(Y, 1.9); hepsi(Y, function (x) { suz(x, HD, 'tepe', 3300, .9, -2.5); suz(x, HD, 'lp', 10500, .6); });
      return bitir(Y, 28, .12);
    };

    function kazi(r, sure, tok) {
      var Y = yuzey(HD, sure + .3), hz = r.ara(120, 165), i, k = r.ara(.9, 1.12);
      tane(Y, 0, .0016, 2100, .7, .5 * tok, 0, r, .0002); kip(Y, 0, 236 * k, .045, .34 * tok, 0, .0007); kip(Y, 0, 610 * k, .026, .26 * tok, 0, .0005);
      surtunme(Y, .003, sure, function (u) { return hz * (1 + 1.1 * u); },
        function (u) { return Math.min(1, u / .08) * (.62 + .38 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (1 - yumusak(.82, 1, u)); },
        [[720 * k, 2.2, .7], [1480 * k, 4, 1], [2650 * k, 4.5, .75], [4300 * k, 3, .38]], 1.05, 0, r, .1);
      tane(Y, sure * .98, .0011, 3300, 1, .3, 0, r, .0002); // bıçağın çıkışı
      for (i = 0; i < 7; i++) tane(Y, sure + r() * r() * .25, .0007, r.us(2200, 6000), 1.6, .07 * r(), 0, r); // talaş
      suz(Y.L, HD, 'lp', 8200, .6);
      return bitir(Y, 90, .03);
    }
    S.kazi = function (r) { return kazi(r, r.ara(.15, .27), 1); };
    S.kazik = function (r) { return kazi(r, r.ara(.045, .075), 1.5); };

    /* korun kemiğe değişi: boğuk nefes, cızırtı, küçük gerilmeler */
    S.kor = function (r) {
      var Y = yuzey(ORTA, 1.7, true), i, t;
      civil(Y, 0, 92, 61, .09, .5, .7, 0, .02);
      kat(Y, zarfla(suzK(pembe(ORTA * 1.5, r), ORTA, 'bp', function (t) { return 700 + 2900 * Math.exp(-t / .3); }, .7), ORTA, function (t) { return yumusak(0, .025, t) * Math.exp(-t / .36); }), 0, 1.5, 0);
      for (i = 0; i < 34; i++) { t = r.us(.01, 1.4); tane(Y, t, r.us(.0005, .003), r.us(1400, 6000), 1.3, .5 * r() * r() * Math.exp(-t / .7), r.ara(-.5, .5), r); }
      return bitir(Y, 34, .1);
    };

    /* erimiş tunç: ağır, koyu, yavaş kabarcıklı akış; potanın devrilişiyle başlar */
    S.dokum = function (r) {
      var sr = ORTA, T = 6.5, Y = yuzey(sr, T, true), i, t, f, dal = salinim(T * sr, sr, 5, r);
      function z(t) { return yumusak(0, .4, t) * (.72 + .28 * tumsek(t, 1.3, 4)) * (1 - yumusak(3.7, 6.2, t)); }
      [-.5, .5].forEach(function (p) {
        var x = suz(suz(kahve(T * sr, r), sr, 'hp', 40), sr, 'lp', 340, .9);
        for (i = 0; i < x.length; i++) x[i] *= 1 + .55 * dal[i]; kat(Y, zarfla(x, sr, z), 0, 1.1, p);
        x = suz(kahve(T * sr, r), sr, 'bp', 74, 2.2); kat(Y, zarfla(x, sr, z), 0, 1.3, p);                 // kütle
        kat(Y, zarfla(suzK(pembe(T * sr, r), sr, 'bp', function (t) { return 1500 + 2100 * Math.exp(-t / 1.6); }, .7), sr, function (t) { return z(t) * (.55 + .45 * Math.exp(-t)); }), 0, .24, p); // yanan hava
      });
      for (i = 0; i < 95; i++) { t = r.ara(.05, 5); f = r.us(58, 240); civil(Y, t, f * .7, f * 1.3, .05, r.ara(.12, .32), .4 * z(t) * r.ara(.3, 1), r.ara(-.6, .6), .008); }
      for (i = 0; i < 170; i++) { t = r.ara(.02, 6); tane(Y, t, r.us(.0008, .005), r.us(1100, 5400), 1.5, .14 * r() * r() * (z(t) + .1), r.ara(-.9, .9), r); }
      [287.8, 431.2, 646.1].forEach(function (q, j) { var x = suz(beyaz(T * sr, r), sr, 'bp', q * .5, 34); suz(x, sr, 'bp', q * .5, 24); kat(Y, zarfla(x, sr, function (t) { return tumsek(t, 3.2, 6.4, 1.2); }), 0, .8 / (1 + j), j * .4 - .4); }); // soğurken tunç inler
      civil(Y, 0, 82, 40, .24, 1.6, .95, 0, .03);
      doyur(Y, 1.4);
      return bitir(Y, 28, .3);
    };

    /* kil kalıp: pişmiş toprak ayrılır, parçalar düşer */
    S.kalip = function (r) {
      var Y = yuzey(HD, 2.3, true), i, t = 0, K = { tau: .002, f: 1700, kip: [640, 3900, 9, .075] };
      kirik(Y, 0, 1, -.1, r, K); kirik(Y, .045, .5, .3, r, K); civil(Y, 0, 150, 82, .02, .2, .8, 0, .001); civil(Y, .004, 70, 42, .1, .8, .5, 0, .01);
      for (i = 0; i < 6; i++) {
        t += r.ara(.14, .3); var g = Math.pow(.74, i), p = r.ara(-.8, .8);
        kirik(Y, t, .62 * g, p, r, { tau: .003, f: 1200, kip: [r.ara(420, 700), 2900, 6, .09] }); civil(Y, t, 170, 96, .015, .13, .5 * g, p, .001);
      }
      for (i = 0; i < 130; i++) { t = r.us(.03, 2); tane(Y, t, r.us(.0006, .003), r.us(900, 4800), 1.2, .13 * r() * Math.exp(-t / .8), r.ara(-1, 1), r); }
      kat(Y, zarfla(suz(pembe(HD * 1.6, r), HD, 'bp', 900, .5), HD, function (t) { return yumusak(0, .05, t) * Math.exp(-t / .4); }), .02, .16, 0);
      doyur(Y, 1.4); hepsi(Y, function (x) { suz(x, HD, 'lp', 9000, .6); });
      return bitir(Y, 32, .1);
    };

    /* üç bin yıl on saniyede: kristal kristal büyüyen pas, altında yaşlanan tunç */
    S.pas = function (r) {
      var sr = ORTA, T = 10, Y = yuzey(sr, T, true), i, t, z = function (t) { return tumsek(t, 5.2, 9.8, 1.4); };
      for (i = 0; i < 1500; i++) {
        t = 5.2 + r.can() * 1.9; if (t < .1 || t > 9.7) continue;
        if (r() < .3) kip(Y, t, r.us(1500, 5600), r.us(.008, .05), .05 * r() * r(), r.ara(-1, 1), .0004);
        else tane(Y, t, r.us(.0004, .002), r.us(1600, 7000), 2, .085 * r() * r(), r.ara(-1, 1), r);
      }
      [1, 1.503, 2.37, 3.12, 4.19, 5.6].forEach(function (o, j) { // çanla aynı tunç, yayla sürtülmüş gibi
        [-.5, .5].forEach(function (p) {
          var f = 96.05 * o * (1 + p * .003), x = suz(beyaz(T * sr, r), sr, 'bp', f, 55 + j * 10), s = salinim(T * sr, sr, .9, r); suz(x, sr, 'bp', f, 40);
          for (i = 0; i < x.length; i++) x[i] *= .7 + .3 * s[i];
          kat(Y, zarfla(x, sr, function (t) { return tumsek(t, 4.4 + j * .35, 9.6, 1.2); }), 0, 1.5 / Math.sqrt(1 + j * .8), p);
        });
      });
      [-.7, .7].forEach(function (p) { kat(Y, zarfla(suzK(pembe(T * sr, r), sr, 'bp', function (t) { return 260 + 900 * z(t); }, .8), sr, z), 0, .3, p); });
      return bitir(Y, 34, .4);
    };

    /* gök: uzaktan yuvarlanan, üstten açılan gürleme */
    S.gok = function (r) {
      var sr = KOYU, T = 7, Y = yuzey(sr, T, true), i, t = 0;
      function parca(d, ilk, kes) {
        var x = suz(suz(kahve(Math.round(d * 2.2 * sr), r), sr, 'lp', kes, .8), sr, 'lp', kes * 1.6);
        return zarfla(x, sr, function (s) { return yumusak(0, ilk ? .05 : d * .22, s) * Math.exp(-s / (d * .5)) * (1 - yumusak(d * 1.9, d * 2.2, s)); });
      }
      for (i = 0; i < 17; i++) {
        kat(Y, parca(r.ara(.5, 1.5), i === 0, r.us(130, 460) * Math.exp(-t / 5)), t, (i ? r.ara(.25, 1) * Math.exp(-t / 2.4) : .8) * 1.5, r.ara(-.75, .75)); t += r.ara(.06, .5);
      }
      kat(Y, zarfla(suz(pembe(T * sr, r), sr, 'bp', 520, .5), sr, function (t) { return tumsek(t, .5, 5, 1.5); }), 0, .14, 0);
      civil(Y, 0, 58, 37, .3, 2.2, .5, 0, .05); doyur(Y, 1.3);
      return bitir(Y, 26, .5);
    };
    S.gokyakin = function (r) { // yırtılan hava
      var Y = yuzey(HD, 1.1, true), i, t;
      for (i = 0; i < 90; i++) { t = r() * r() * .55; tane(Y, t, r.us(.001, .008), r.us(500, 4200), .8, r.ara(.2, 1) * Math.exp(-t / .22), r.ara(-.8, .8), r); }
      civil(Y, 0, 160, 52, .04, .5, 1, 0, .001); doyur(Y, 1.8); hepsi(Y, function (x) { suz(x, HD, 'lp', 6500, .6); });
      return bitir(Y, 34, .1);
    };

    /* yongzhong. Badem kesit iki titreşim ailesi verir; ön vuruş A'yı, yan vuruş B'yi uyarır.
       Kesit yuvarlak olmadığı için uğultu yok: esas ton 1–2,7 sn, üst kipler çok daha kısa. */
    S.can = function (r, no) {
      var i = +no[0], yan = no[1] === 'y', c = CANLAR[i], f = yan ? c.yan : c.on, fo = yan ? c.on : c.yan, boy = 192.1 / c.on, Y = yuzey(HD, 3.4 * Math.pow(boy, .5) + .35), k;
      var T = 2.75 * Math.pow(boy, .56) * (yan ? .86 : 1), tc = .0007 + .0011 * Math.pow(boy, .6);
      function H(f) { var x = 2 * f * tc; return Math.abs(Math.abs(x - 1) < .02 ? Math.PI / 4 : Math.cos(Math.PI * f * tc) / (1 - x * x)); } // tokmağın değme süresi üstleri törpüler
      var A = [[1, 1, 1], [2.07, .3, .34], [2.46, .36, .27], [2.93, .22, .2], [3.71, .24, .15], [4.33, .16, .115], [5.21, .17, .09], [6.3, .11, .07], [7.55, .09, .055]];
      var B = [[1, 1, 1], [1.83, .2, .4], [2.24, .46, .3], [2.69, .4, .23], [3.4, .3, .17], [4.08, .27, .13], [4.96, .2, .1], [5.87, .17, .075], [6.9, .12, .06]];
      (yan ? B : A).forEach(function (q, j) {
        var ff = f * q[0] * (j ? 1 + r.ara(-.006, .006) : 1);
        kip(Y, 0, ff, T * q[2], q[1] * (j ? H(ff) / H(f) * .95 : 1), 0, tc);
        if (!j) kip(Y, 0, ff * 1.0021, T * .8, .07, 0, tc); // döküm kusursuz değil
      });
      kip(Y, 0, fo, T * .8, yan ? .1 : .055, 0, tc);       // öteki sesin gölgesi
      kip(Y, 0, fo * (yan ? 2.46 : 2.24), T * .2, .08, 0, tc);
      for (k = 0; k < 30; k++) { // 36 meme: kısa, parlak saçılma
        var fk = r.us(Math.max(1900, f * 5), 9800); kip(Y, 0, fk, r.ara(.03, .13) * Math.pow(boy, .25), (yan ? .075 : .1) * r.ara(.3, 1) * Math.pow(2600 / fk, .7), 0, .0004);
      }
      tane(Y, 0, .0024, yan ? 1500 : 1150, .6, .34, 0, r, .0004); // tahta tokmak
      [[218, .05, .24], [415, .034, .24], [880, .024, .18], [1530, .016, .1]].forEach(function (q) { kip(Y, 0, r.sap(q[0], .05), q[1], q[2], 0, .0008); });
      return bitir(Y, 60, .25);
    };

    /* bambu: boğum boğum yarılır */
    S.bambu = function (r) {
      var Y = yuzey(HD, 1.5, true), t = 0, i, ad = 6 + Math.floor(r() * 3), f0 = r.ara(300, 390), T;
      for (i = 0; i < ad; i++) {
        var g = i === 0 ? 1 : r.ara(.45, .85), f = f0 * r.ara(.82, 1.25), p = -.5 + i / ad + r.ara(-.1, .1);
        tane(Y, t, .0017, 2300, .7, .75 * g, p, r, .00015);
        [[1, .1, 1], [2.94, .045, .55], [4.87, .028, .34], [6.7, .018, .2]].forEach(function (q) { kip(Y, t, f * q[0], q[1], .62 * g * q[2], p, .0005); });
        civil(Y, t, 190, 120, .01, .09, .5 * g, p, .001);
        T = r.ara(.055, .12) * (1 + i * .16);
        surtunme(Y, t + .004, T, function () { return 330; }, function (u) { return .35 + .65 * u; }, [[1700, 2, .7], [3100, 2.5, .8], [5200, 2, .4]], .5 * g, p, r, .15);
        t += T;
      }
      for (i = 0; i < 26; i++) tane(Y, t + r() * r() * .5, .001, r.us(1500, 5200), 1.5, .11 * r(), r.ara(-.8, .8), r);
      doyur(Y, 1.25); hepsi(Y, function (x) { suz(x, HD, 'lp', 9500, .6); });
      return bitir(Y, 60, .06);
    };
    S.bambut = function (r) { // iki gövdenin rüzgârda birbirine değişi
      var Y = yuzey(ORTA, .5), f = r.ara(290, 460), t = 0, n = r() < .5 ? 1 : 2, i;
      for (i = 0; i < n; i++) { [[1, .13, 1], [2.92, .05, .4], [4.8, .026, .2]].forEach(function (q) { kip(Y, t, f * q[0], q[1], q[2] * (i ? .5 : 1), 0, .0012); }); tane(Y, t, .002, 1300, .8, .25, 0, r); t += r.ara(.08, .16); }
      return bitir(Y, 80, .05);
    };
    /* şeritler: ince, kuru, birbirine değen tahtalar */
    S.serit = function (r) {
      var Y = yuzey(HD, .55, true), t = 0, i, n = 3 + Math.floor(r() * 3);
      for (i = 0; i < n; i++) {
        var g = r.ara(.45, 1) * (i ? .8 : 1), f = r.ara(880, 1350), p = r.ara(-.45, .45);
        [[1, .034, 1], [2.71, .02, .6], [5.2, .011, .32]].forEach(function (q) { kip(Y, t, f * q[0], q[1], .6 * g * q[2], p, .0003); });
        tane(Y, t, .001, 3000, .8, .4 * g, p, r, .00015); kip(Y, t, 330, .03, .28 * g, p, .0008); t += r.ara(.022, .075);
      }
      surtunme(Y, 0, t + .06, function () { return 210; }, function (u) { return Math.sin(Math.PI * u); }, [[2400, 1.5, .6], [4300, 2, .4]], .22, 0, r, .3);
      return bitir(Y, 110, .04);
    };

    /* fırça: ıslak kılın kâğıda oturuşu, sürüşü, kalkışı */
    S.firca = function (r) {
      var T = r.ara(.42, .75), Y = yuzey(HD, T + .12), n = Math.round(HD * T), x = pembe(n, r), kil = salinim(n, HD, 85, r), yav = salinim(n, HD, 9, r), i;
      for (i = 0; i < n; i++) x[i] *= (.72 + .28 * kil[i]) * (.8 + .2 * yav[i]);
      suzK(x, HD, 'bp', function (t) { var u = t / T; return 950 + 1500 * Math.sin(Math.PI * Math.min(1, u * .9)) + 1700 * yumusak(.7, 1, u); }, .55);
      kat(Y, zarfla(x, HD, function (t) { var u = t / T; return yumusak(0, .16, u) * (1 - yumusak(.62, 1, u)); }), 0, 1, 0);
      tane(Y, 0, .012, 240, .8, .3, 0, r, .004);
      for (i = 0; i < 16; i++) tane(Y, T * r.ara(.6, 1), .0008, r.us(2500, 6500), 1.5, .09 * r(), 0, r);
      return bitir(Y, 90, .06);
    };

    /* su: bir şey suya girer, kabarcıklar çıkar */
    S.su = function (r) {
      var Y = yuzey(ORTA, 1.7, true), i, t, f;
      kat(Y, zarfla(suzK(beyaz(ORTA * .5, r), ORTA, 'bp', function (t) { return 700 + 1900 * Math.exp(-t / .07); }, .7), ORTA, function (t) { return yumusak(0, .008, t) * Math.exp(-t / .075); }), 0, .4, 0);
      f = r.ara(300, 400); civil(Y, .02, f * .75, f * 1.9, .05, .2, .75, 0, .005); civil(Y, 0, 130, 90, .03, .16, .4, 0, .004);
      for (i = 0; i < 26; i++) { t = .05 + 1.3 * r() * r(); f = r.us(520, 2300); civil(Y, t, f, f * r.ara(1.15, 1.6), .03, r.us(.03, .11), .32 * r() * Math.exp(-t / .7) * Math.pow(600 / f, .3), r.ara(-.6, .6), .002); }
      return bitir(Y, 50, .08);
    };

    /* büyük savaş davulu: gövdeyle duyulur; küçük hoparlörde de seçilsin diye doygun */
    S.davul = function (r) {
      var sr = ORTA, Y = yuzey(sr, 3, true), f0 = r.sap(55, .02), sa = r.ara(-.05, .05), i;
      [[1, 1.7, 1], [1.594, 1, .78], [2.136, .72, .6], [2.296, .6, .46], [2.653, .48, .4], [2.918, .38, .32], [3.156, .32, .24], [3.5, .26, .22], [4.06, .2, .18], [4.6, .15, .13]].forEach(function (q, j) {
        var f = f0 * q[0]; civil(Y, 0, f * 1.2, f, .055, q[1], q[2] * r.ara(.85, 1.1), (j % 2 ? .35 : -.35) * Math.min(1, j / 3) + sa, .0022);
      });
      civil(Y, 0, 96, 33, .07, 1.3, .7, 0, .003);                                                       // yerin karşılığı
      tane(Y, 0, .006, 620, .6, .65, 0, r, .0005); tane(Y, 0, .0025, 1900, .7, .4, 0, r, .0003);         // tokmağın deriye inişi
      for (i = 0; i < 5; i++) tane(Y, r.ara(.004, .022), .005, r.ara(300, 900), .8, .3, r.ara(-.7, .7), r, .0006); // tek değil, bir sıra davulcu
      kat(Y, zarfla(suz(pembe(sr * .8, r), sr, 'bp', 240, .8), sr, function (t) { return yumusak(0, .006, t) * Math.exp(-t / .13); }), .002, .6, 0);
      doyur(Y, 2.2); hepsi(Y, function (x) { suz(x, sr, 'lp', 5200, .6); });
      return bitir(Y, 27, .2);
    };

    /* yutul: siyah lake bir ülkeyi içine çeker */
    S.yutul = function (r) {
      var sr = ORTA, T = 2.4, Y = yuzey(sr, T, true), son = r.ara(1.24, 1.36), i, t, f, faz = 0, x;
      [-.5, .5].forEach(function (p) {
        kat(Y, zarfla(suzK(pembe(sr * 1.5, r), sr, 'lp', function (t) { return 90 + 1700 * Math.pow(Math.max(0, 1 - t / son), 1.7); }, 2.2), sr, function (t) { return tumsek(t, son * .62, son + .06, .6); }), 0, .9, p);
      });
      x = new Float32Array(sr * 1.5);
      for (i = 0; i < x.length; i++) { t = i / sr; faz += TAU * (34 + 110 * Math.pow(Math.max(0, 1 - t / son), 1.4) + 3 * Math.sin(t * 31)) / sr; x[i] = Math.sin(faz) + .3 * Math.sin(2 * faz); }
      kat(Y, zarfla(x, sr, function (t) { return tumsek(t, son * .7, son + .05, .5); }), 0, .5, 0);
      for (i = 0; i < 26; i++) { t = r.ara(.1, son); f = 420 * (1 - .75 * t / son) * r.ara(.7, 1.3); civil(Y, t, f, f * .62, .04, r.ara(.06, .16), .2 * t, r.ara(-.7, .7), .006); }
      civil(Y, son + .01, 108, 42, .04, .75, 1.2, 0, .004); tane(Y, son + .01, .01, 260, .8, .4, 0, r, .002); // kapanış
      doyur(Y, 1.5);
      return bitir(Y, 28, .15);
    };

    /* mühür: taş iner, boya ezilir, yapışarak kalkar */
    S.muhur = function (r) {
      var Y = yuzey(HD, 1, true), k = r.ara(.36, .44);
      civil(Y, 0, 145, 74, .016, .26, 1.1, 0, .0015);
      [[168, .11, .5], [246, .085, .5], [412, .055, .4], [690, .035, .26]].forEach(function (q) { kip(Y, 0, r.sap(q[0], .04), q[1], q[2], r.ara(-.2, .2), .001); });
      kip(Y, 0, 1870, .022, .22, 0, .0003); kip(Y, 0, 3120, .014, .14, 0, .0002); tane(Y, 0, .003, 1100, .6, .5, 0, r, .0003);
      kat(Y, zarfla(suz(pembe(HD * .3, r), HD, 'bp', 760, .8), HD, function (t) { return yumusak(0, .02, t) * Math.exp(-t / .05); }), .006, .5, 0);
      surtunme(Y, k, .13, function (u) { return 60 + 260 * u; }, function (u) { return u * (1 - yumusak(.9, 1, u)); }, [[900, 2, .7], [1900, 2.5, .6], [3300, 2.5, .3]], .2, 0, r, .1);
      tane(Y, k + .13, .0014, 1700, 1, .13, 0, r); doyur(Y, 1.6);
      return bitir(Y, 34, .06);
    };

    /* toprak: kazma girer ya da tokmak döver, taneler dökülür */
    S.toprak = function (r) {
      var Y = yuzey(ORTA, 2, true), i, t;
      civil(Y, 0, 128, 58, .02, .3, 1.1, 0, .0016); tane(Y, 0, .012, 330, .6, .8, 0, r, .001); tane(Y, 0, .004, 1000, .6, .45, 0, r, .0006);
      for (i = 0; i < 300; i++) { t = .05 + 1.8 * Math.pow(r(), 1.7); tane(Y, t, r.us(.0008, .006), r.us(260, 2600), 1.1, .16 * r() * r() * Math.exp(-t / .75) * yumusak(.03, .16, t), r.ara(-.8, .8), r); }
      for (i = 0; i < 5; i++) { t = r.ara(.25, 1.2); civil(Y, t, 210, 130, .01, .06, .15 * r(), r.ara(-.8, .8), .001); }
      kat(Y, zarfla(suz(pembe(ORTA * 1.6, r), ORTA, 'bp', 640, .5), ORTA, function (t) { return yumusak(0, .12, t) * Math.exp(-t / .4); }), .02, .22, 0);
      doyur(Y, 1.5);
      return bitir(Y, 32, .12);
    };

    /* ordu: binlerce ayak tek vuruş, ardından zırh pullarının dinişi */
    S.ordu = function (r) {
      var sr = ORTA, T = 5.5, Y = yuzey(sr, T, true), i, t, p;
      for (i = 0; i < 170; i++) { t = Math.max(0, .075 + .038 * r.can()); p = r.ara(-1, 1); civil(Y, t, r.ara(105, 170), r.ara(48, 74), .015, r.ara(.16, .36), r.ara(.05, .14), p, .002); if (i % 2) tane(Y, t, .006, r.us(240, 900), .8, .1, p, r, .001); }
      for (i = 0; i < 900; i++) { t = .08 + Math.min(3.4, -Math.log(1 - r()) * .55); kip(Y, t, r.us(620, 2900), r.us(.008, .03), .06 * r() * Math.exp(-t / 1.6), r.ara(-1, 1), .0004); }
      civil(Y, .05, 66, 34, .25, 2.4, .9, 0, .03);
      [-.7, .7].forEach(function (p) {
        kat(Y, zarfla(suz(suz(kahve(T * sr, r), sr, 'lp', 85, .9), sr, 'hp', 30), sr, function (t) { return tumsek(t, .35, 5.2, 2); }), 0, 1.6, p);
        kat(Y, zarfla(suz(pembe(3 * sr, r), sr, 'bp', 1500, .5), sr, function (t) { return yumusak(0, .08, t) * Math.exp(-t / .6); }), .05, .12, p);
      });
      doyur(Y, 1.6);
      return bitir(Y, 28, .4);
    };

    /* boya: toz pigment dalgası, altında sıcak bir beşli (yayla değil, nefesle) */
    S.boya = function (r) {
      var sr = ORTA, T = 5, Y = yuzey(sr, T, true), i, t;
      [128.2, 192.1, 256.4, 384.2, 576.6].forEach(function (f, j) {
        [-.4, .4].forEach(function (p) { var x = suz(beyaz(T * sr, r), sr, 'bp', f * (1 + p * .002), 26 + j * 6); suz(x, sr, 'bp', f, 22); kat(Y, zarfla(x, sr, function (t) { return tumsek(t, 1.5 + j * .25, 4.9, 1.3); }), 0, 1.35 / (1 + j * .35), p); });
      });
      [-.8, .8].forEach(function (p) { kat(Y, zarfla(suzK(pembe(T * sr, r), sr, 'bp', function (t) { return 900 + 3400 * tumsek(t, 1.4, 4.8); }, .6), sr, function (t) { return tumsek(t, 1.3, 4.4, 1.6); }), 0, .34, p); });
      for (i = 0; i < 500; i++) { t = r.ara(.2, 4); tane(Y, t, r.us(.0008, .004), r.us(2000, 7000), 1.6, .07 * r() * tumsek(t, 1.5, 4.4), r.ara(-1, 1), r); }
      return bitir(Y, 50, .3);
    };

    /* pul: kuruyan boya kıvrılır ve kopar */
    S.pul = function (r) {
      var Y = yuzey(HD, .4), i, t = 0, n = 2 + Math.floor(r() * 4), d = .16, x;
      for (i = 0; i < n; i++) { kip(Y, t, r.us(1700, 4200), r.ara(.006, .016), r.ara(.4, 1), 0, .0002); tane(Y, t, .0008, r.us(2400, 5200), 1.2, .5, 0, r, .0001); t += r.us(.008, .05); }
      kip(Y, 0, r.ara(520, 760), .02, .4, 0, .0005);
      x = suz(pembe(Math.round(HD * d), r), HD, 'bp', 2600, .7); for (i = 0; i < x.length; i++) x[i] *= .5 + .5 * Math.sin(TAU * 46 * i / HD);
      kat(Y, zarfla(x, HD, function (t) { return Math.sin(Math.PI * Math.min(1, t / d)); }), t, .3, 0);
      return bitir(Y, 160, .03);
    };

    /* cıva: sudan on üç kat ağır; damla kabarmaz, yuvarlanır ve birleşir */
    S.civa = function (r) {
      var sr = ORTA, Y = yuzey(sr, 2.2, true), i, t = 0, n = 3 + Math.floor(r() * 2);
      function damla(t, g) {
        var f = r.us(72, 150), p = r.ara(-.5, .5);
        civil(Y, t, f * 1.5, f, .03, r.ara(.26, .42), g, p, .006); civil(Y, t + .035, f * 1.1, f * 2.15, .07, .2, .42 * g, p, .012);
        [1243, 1871, 2714].forEach(function (q, j) { civil(Y, t + .01, q * r.ara(.94, 1.02), q * 1.05, .08, .24 - j * .06, .05 * g / (1 + j), p, .008); }); // yüzeyin aynası
        tane(Y, t, .012, 420, .8, .16 * g, p, r, .003);
      }
      for (i = 0; i < n; i++) { damla(t, i ? r.ara(.4, .8) : 1); t += r.ara(.13, .38); }
      hepsi(Y, function (x) { suz(x, sr, 'lp', 3800, .6); });
      return bitir(Y, 34, .12);
    };

    /* işaret ateşi tutuşur: hava içeri çekilir, alev patlar, sonra yanmaya oturur */
    S.ates = function (r) {
      var sr = ORTA, T = 4.2, Y = yuzey(sr, T, true), i, t, z = function (t) { return yumusak(0, .1, t) * (.3 + .7 * Math.exp(-Math.max(0, t - .12) / .45)) * (1 - yumusak(2, 4.1, t)); };
      [-.55, .55].forEach(function (p) {
        var x = suzK(pembe(T * sr, r), sr, 'lp', function (t) { return 260 + 2900 * tumsek(t, .15, 1.7, 1.3); }, 1), s = salinim(T * sr, sr, 19, r); for (i = 0; i < x.length; i++) x[i] *= .7 + .45 * s[i];
        kat(Y, zarfla(x, sr, z), 0, 1.35, p);
        x = suz(kahve(T * sr, r), sr, 'bp', 88, 1.1); s = salinim(T * sr, sr, 11, r); for (i = 0; i < x.length; i++) x[i] *= .75 + .4 * s[i]; kat(Y, zarfla(x, sr, z), 0, 1.3, p); // alevin göğsü
      });
      civil(Y, 0, 118, 41, .13, 1.1, 1.05, 0, .02);
      for (i = 0; i < 110; i++) { t = r.ara(.06, 3.8); tane(Y, t, r.us(.0005, .004), r.us(900, 5400), 1.2, .4 * r() * r() * (1 - t / 4.2), r.ara(-.8, .8), r); }
      doyur(Y, 1.5);
      return bitir(Y, 30, .3);
    };

    /* ipek: havada açılan kumaş; ince "ipek gıcırtısı" ile */
    S.ipek = function (r) {
      var T = 1.9, Y = yuzey(HD, T, true);
      function dalga(t0, d, g, p) {
        var u = d * 2.4, m = Math.round(u * HD), x = suzK(pembe(m, r), HD, 'bp', function (t) { return 1500 + 2900 * tumsek(t, d * .7, u); }, .5), s = salinim(m, HD, 48, r), i;
        for (i = 0; i < m; i++) x[i] *= .75 + .3 * s[i]; kat(Y, zarfla(x, HD, function (t) { return tumsek(t, d * .6, u, 1.5); }), t0, g, p);
        kat(Y, zarfla(suz(pembe(m, r), HD, 'bp', 210, .8), HD, function (t) { return tumsek(t, d * .35, u * .7, 1.4); }), t0, .8 * g, p);
        surtunme(Y, t0 + .05, d, function () { return 420; }, function (v) { return Math.sin(Math.PI * v); }, [[3100, 2.5, .7], [5200, 2.5, .5]], .16 * g, p, r, 0);
      }
      dalga(0, .3, 1, -.45); dalga(r.ara(.36, .5), .26, .72, 0); dalga(r.ara(.82, 1), .4, .45, .45);
      hepsi(Y, function (x) { suz(x, HD, 'lp', 9000, .6); });
      return bitir(Y, 70, .12);
    };

    /* dokuma: mekik kayar, yakalanır, tarak vurur */
    S.dokuma = function (r) {
      var Y = yuzey(HD, .85, true), k = r.ara(.15, .19), v = r.ara(.33, .38), s = r.ara(.95, 1.06), i;
      surtunme(Y, 0, k, function () { return 260; }, function (u) { return .4 + .6 * u; }, [[980, 1.6, .8], [2100, 1.8, .5]], .3, -.2, r, .35);
      [[640, .05, .7], [1420, .032, .5], [2350, .02, .3]].forEach(function (q) { kip(Y, k, q[0] * s, q[1], q[2], .35, .0004); }); tane(Y, k, .0014, 2100, .8, .35, .35, r, .0002);
      [[118, .16, .6], [194, .12, .9], [332, .085, .75], [521, .055, .5], [930, .03, .25]].forEach(function (q) { kip(Y, v, q[0] * s, q[1], q[2], 0, .0009); }); tane(Y, v, .003, 900, .6, .5, 0, r, .0004);
      for (i = 0; i < 9; i++) tane(Y, v + .01 + r() * .07, .0009, r.us(1800, 4200), 1.6, .15 * r(), r.ara(-.6, .6), r); // tarağın telleri
      doyur(Y, 1.2);
      return bitir(Y, 60, .06);
    };

    /* yıldız: inciye değen ışık; vurulmaz, belirir */
    S.yildiz = function (r) {
      var Y = yuzey(ORTA, 3), f = 1025.6;
      kip(Y, 0, f, 2, 1, 0, .035); kip(Y, 0, f * 1.0017, 1.7, .5, 0, .06); kip(Y, .004, f * r.sap(2.41, .01), .75, .22, 0, .012); kip(Y, .002, f * r.sap(3.93, .01), .32, .1, 0, .006); kip(Y, 0, f / 2, 1.1, .16, 0, .05);
      kat(Y, zarfla(suz(pembe(ORTA * .3, r), ORTA, 'bp', 4200, 1), ORTA, function (t) { return tumsek(t, .04, .28, 2); }), 0, .1, 0);
      return bitir(Y, 200, .3);
    };

    /* sönme: bir ışık eksilir. İncecik, düşen bir iz */
    S.sonme = function (r) {
      var Y = yuzey(ORTA, 1.2), f = r.ara(1180, 1420);
      civil(Y, .012, f, f * .8, .3, .75, .55, 0, .02); civil(Y, .012, f * 2.41, f * 1.9, .2, .3, .1, 0, .01);
      kat(Y, zarfla(suzK(pembe(ORTA * .5, r), ORTA, 'bp', function (t) { return 700 + 2600 * Math.exp(-t / .07); }, .9), ORTA, function (t) { return yumusak(0, .012, t) * Math.exp(-t / .07); }), 0, .8, 0);
      civil(Y, 0, 230, 150, .03, .09, .22, 0, .004);
      return bitir(Y, 110, .12);
    };

    /* lif: suyun altında çözülen elyaf */
    S.lif = function (r) {
      var sr = KOYU, T = 3, Y = yuzey(sr, T, true), i, t, f, z = function (t) { return tumsek(t, .7, 2.9, 1.3); };
      [0, 1].forEach(function (k) {
        var x = suzK(pembe(T * sr, r), sr, 'bp', function (t) { return 420 + 260 * Math.sin(t * 2.6 + k * 2); }, 1.1), L = new Float32Array(x), R = new Float32Array(x), s;
        for (i = 0; i < x.length; i++) { s = Math.sin(i / sr * 2.9 + k * Math.PI); L[i] *= .6 + .4 * s; R[i] *= .6 - .4 * s; }
        kat(Y, zarfla(L, sr, z), 0, .6, -1); kat(Y, zarfla(R, sr, z), 0, .6, 1);
      });
      for (i = 0; i < 64; i++) { t = r.ara(.02, 2.6); f = r.us(280, 1300); civil(Y, t, f, f * 1.35, .04, r.us(.04, .13), .26 * r() * z(t + .3), r.ara(-.8, .8), .004); }
      hepsi(Y, function (x) { suz(x, sr, 'lp', 2600, .6); });
      return bitir(Y, 60, .2);
    };

    /* terazi: kolun gıcırtısı, tunç kefelerin yatışması */
    S.terazi = function (r) {
      var Y = yuzey(HD, 2.4, true), t = r.ara(.2, .28), i, g = 1;
      surtunme(Y, 0, .3, function (u) { return 48 + 46 * Math.sin(Math.PI * u); }, function (u) { return Math.sin(Math.PI * u); }, [[460, 5, .8], [1130, 6, .7], [2050, 5, .35]], .5, 0, r, .03);
      for (i = 0; i < 6; i++) {
        var p = i % 2 ? .5 : -.5, s = i % 2 ? 1.09 : 1;
        [[1181, .62, .5], [2304, .4, .34], [2333, .36, .16], [3487, .26, .24], [5010, .15, .13], [6820, .08, .07]].forEach(function (q) { kip(Y, t, q[0] * s, q[1] * (1 - .07 * i), q[2] * g, p, .0008); });
        kip(Y, t, 320 * s, .06, .3 * g, p, .001); tane(Y, t, .0015, 2400, .8, .16 * g, p, r, .0003);
        t += .33 * Math.pow(.78, i); g *= .6;
      }
      return bitir(Y, 90, .2);
    };

    /* kâğıt: bir yaprak kalkar ve yatar */
    S.kagit = function (r) {
      var T = r.ara(.75, 1.15), Y = yuzey(HD, T + .1, true), i, u, x, s, n = Math.round(T * HD), k = r.ara(.25, .4), z = function (u) { return tumsek(u, k * .6, k * 1.6) + .7 * tumsek(u - k * 1.3, .15, 1 - k * 1.3); };
      for (i = 0; i < 330; i++) { u = r(); tane(Y, u * T, r.us(.0003, .0028), r.us(1100, 6800), 1.1, .5 * Math.pow(r(), 3) * z(u), r.ara(-.45, .45) + (u - .5) * .6, r, .0001); }
      x = suz(pembe(n, r), HD, 'bp', 2700, .5); s = salinim(n, HD, 70, r); for (i = 0; i < n; i++) x[i] *= .55 + .5 * s[i];
      kat(Y, zarfla(x, HD, function (t) { return z(t / T); }), 0, .5, 0);
      x = suz(pembe(n, r), HD, 'bp', 290, 1.2); s = salinim(n, HD, 24, r); for (i = 0; i < n; i++) x[i] *= s[i];
      kat(Y, zarfla(x, HD, function (t) { return z(t / T); }), 0, .6, 0);
      return bitir(Y, 110, .06);
    };

    /* kapanış: pes açık tel, beşli, uzakta bir armonik; kor bir kez daha soluk alır */
    S.son = function (r) {
      var sr = ORTA, T = 11, Y = yuzey(sr, T, true), i, t;
      tel(Y, 0, 64.1, { sure: 9.5, sonum: 8, parlak: 1300, a: 1, p: -.15 }, r);
      tel(Y, 1.15, 96.05, { sure: 8.5, sonum: 7, parlak: 1500, a: .62, p: .12 }, r);
      tel(Y, 2.5, 161.5, { sure: 7.5, sonum: 5.5, parlak: 1700, a: .42, p: .2, kay: [[0, 0], [.55, 0], [1.05, 3], [7, 3]] }, r);
      tel(Y, 4.7, 256.4, { sure: 6, sonum: 5, parlak: 1500, a: .4, p: -.25, fan: true }, r);
      kat(Y, zarfla(suz(kahve(T * sr, r), sr, 'bp', 105, .9), sr, function (t) { return tumsek(t, 5, 10.8, 1.5); }), 0, .32, 0);
      for (i = 0; i < 30; i++) { t = r.ara(4, 10); tane(Y, t, r.us(.0006, .002), r.us(1400, 4800), 1.4, .035 * r() * tumsek(t - 3.5, 2.5, 7), r.ara(-.5, .5), r); }
      return bitir(Y, 32, .6);
    };

    /* ================= ORTAM PARÇALARI ================= */
    /* tel notaları (do = 256,4 Hz: çanlarla aynı akort) */
    var NOTA = { A1: 53.9, C2: 64.1, D2: 71.95, E2: 80.75, G2: 96.05, A2: 107.8, C3: 128.2, D3: 143.9, E3: 161.5, G3: 192.1, A3: 215.6, D4: 287.8, G4: 384.2, A4: 431.2, C5: 512.8, D5: 575.6, E5: 646.1 };
    S.tel = function (r, no) {
      var f = NOTA[no[0]], k = +no[1] || 0, fan = f > 250, T = fan ? 4.2 : f < 100 ? 6.5 : 5.2, Y = yuzey(KOYU, T);
      var o = { sure: T, sonum: fan ? 4 : f < 100 ? 7 : 5, parlak: fan ? 1700 : 1150, a: 1, fan: fan };
      if (k) o.kay = [[0, 0], [.7, 0], [1.25, k], [1.6, k + .16], [1.95, k - .12], [2.3, k + .1], [2.7, k], [T, k]]; // kayma ve "yin" titretmesi
      tel(Y, 0, f, o, r);
      return bitir(Y, 34, .3);
    };
    /* bambu korusunun ötleğeni: uzun bir ıslık, kısa bir kıvrım */
    S.kus = function (r) {
      var Y = yuzey(ORTA, 1.8), f = r.ara(1480, 1720), d = r.ara(.62, .85), t = d + .05;
      islik(Y, 0, d, function (u) { return f * (1 + .012 * u); }, function (u) { return Math.pow(u, 1.6) * .8; }, 1, 0);
      islik(Y, t, .075, function (u) { return f * (1.25 + .75 * u); }, function () { return .8; }, 1, 0); t += .1;
      islik(Y, t, .12, function (u) { return f * (2.05 - .55 * u + .1 * Math.sin(u * 9)); }, function (u) { return 1 - .2 * u; }, 1, 0); t += .14;
      islik(Y, t, .16, function (u) { return f * (1.42 + .3 * Math.sin(Math.PI * u)); }, function (u) { return .85 * (1 - u * .6); }, 1, 0);
      return bitir(Y, 400, .03);
    };
    S.kus2 = function (r) { // ikinci kuş: iki üç kısa çağrı
      var Y = yuzey(ORTA, 1.2), n = 2 + Math.floor(r() * 2), i, t = 0, f = r.ara(2500, 3100);
      for (i = 0; i < n; i++) { islik(Y, t, .07, function (u) { return f * (1.12 - .24 * u); }, function (u) { return Math.sin(Math.PI * u); }, 1 - i * .2, 0); t += r.ara(.17, .26); }
      return bitir(Y, 600, .03);
    };

    /* ================= DOKULAR (dikişsiz döngü) ================= */
    var D = {};
    D.pembe = function (r) { var Y = yuzey(HD, 11, true, true); Y.L = dikissiz(pembe, HD, 11, r); Y.R = dikissiz(pembe, HD, 11, r); return bitirD(Y, 25, .1); };
    D.kahve = function (r) { var Y = yuzey(KOYU, 13, true, true); Y.L = dikissiz(kahve, KOYU, 13, r); Y.R = dikissiz(kahve, KOYU, 13, r); return bitirD(Y, 24, .1); };
    D.kontrol = function (r) { // yavaş rasgele eğri; hızı playbackRate ile seçilir
      var sr = 8000, n = sr * 24, Y = yuzey(sr, 24, false, true), x = salinim(n, sr, 1.6, r), i, f = sr * 2, u;
      for (i = 0; i < n; i++) { u = yumusak(n - f, n, i); Y.L[i] = x[i] * (1 - u) + x[0] * u; } return Y;
    };
    D.citirti = function (r) {
      var Y = yuzey(ORTA, 13, false, true), t = 0, i, m, u, a;
      while (t < 13) { // öbek öbek çıtırtı
        m = r() < .3 ? 2 + Math.floor(r() * 6) : 1; u = t;
        for (i = 0; i < m; i++) { a = Math.pow(r(), 2.6); tane(Y, u, r.us(.0004, .0028), r.us(900, 5200), 1.1, a, 0, r, .0001); if (a > .45) kip(Y, u, r.us(240, 640), .024, a * .5, 0, .0006); u += r.us(.006, .07); }
        t += -Math.log(1 - r()) * .11;
      }
      return bitirD(Y, 120);
    };
    D.yagmur = function (r) {
      var Y = yuzey(HD, 6, true, true), i, f;
      function yatak() { return suz(suz(dikissiz(pembe, HD, 6, r), HD, 'hp', 700, .6, 0, true), HD, 'lp', 7500, .6, 0, true); }
      Y.L = yatak(); Y.R = yatak(); olcekle(Y, .55);
      for (i = 0; i < 7000; i++) tane(Y, r() * 6, r.us(.0003, .0016), r.us(1300, 8200), 1.3, .3 * Math.pow(r(), 3.2), r.ara(-1, 1), r, .0001);
      for (i = 0; i < 130; i++) { f = r.us(500, 1500); civil(Y, r() * 6, f, f * 1.4, .02, r.ara(.02, .06), .12 * r(), r.ara(-1, 1), .001); } // su birikintisi
      return bitirD(Y, 80, .1);
    };
    D.nal = function (r) {
      var A = .46, N = 12, Y = yuzey(ORTA, A * N, true, true), i, j;
      function vur(t, g, p) {
        var k = r.ara(.92, 1.1);
        civil(Y, t, 165 * k, 70 * k, .012, .14, g, p, .0015); tane(Y, t, .007, 420 * k, .8, .5 * g, p, r, .0008);
        kip(Y, t, 560 * k, .03, .24 * g, p, .0008); kip(Y, t, 985 * k, .018, .12 * g, p, .0006);
        for (j = 0; j < 7; j++) tane(Y, t + .015 + r() * .09, r.us(.0008, .004), r.us(700, 3200), 1, .09 * r(), p + r.ara(-.5, .5), r); // savrulan toprak
      }
      for (i = 0; i < N; i++) [[0, .8, -.18], [.16, .9, .12], [.37, .85, -.1], [.53, 1, .2]].forEach(function (q) { vur((i + q[0]) * A + r.ara(0, .009), q[1] * r.ara(.82, 1.08), q[2]); });
      return bitirD(Y, 40);
    };
    D.kabarcik = function (r) {
      var Y = yuzey(ORTA, 9, true, true), i, f;
      Y.L = suz(dikissiz(pembe, ORTA, 9, r), ORTA, 'bp', 900, .6, 0, true); Y.R = suz(dikissiz(pembe, ORTA, 9, r), ORTA, 'bp', 900, .6, 0, true); olcekle(Y, .16);
      for (i = 0; i < 420; i++) { f = r.us(330, 2100); civil(Y, r() * 9, f, f * r.ara(1.1, 1.6), .03, r.us(.03, .14), .3 * Math.pow(r(), 1.6) * Math.pow(500 / f, .35), r.ara(-.8, .8), .003); }
      return bitirD(Y, 60, .1);
    };
    D.yaprak = function (r) {
      var Y = yuzey(HD, 8, false, true), i; for (i = 0; i < 4200; i++) tane(Y, r() * 8, r.us(.002, .022), r.us(2100, 8200), .9, .2 * Math.pow(r(), 2), 0, r, .0012);
      return bitirD(Y, 500, .1);
    };
    /* sürü: bir sesin yüzlercesi üst üste. 13.000 çentik, dökülen pullar */
    function suru(ad, r) {
      var say = { kazik: 26, kazi: 9, pul: 34, sonme: 8, serit: 16, catlak: 4, lif: 2, toprak: 4, kagit: 5, yildiz: 6 }[ad] || 4, kay = [], i, v, k, j, T = 4;
      for (i = 0; i < 4; i++) kay.push(S[ad](zar(ad + '#' + i), []));
      var sr = kay[0].sr, Y = yuzey(sr, T, true, true);
      for (i = 0; i < say * T * 4; i++) {
        k = kay[i % 4]; var i0 = Math.floor(r() * Y.n), hiz = r.ara(.8, 1.25), g = r.ara(.25, 1), p = r.ara(-1, 1), gl = panL(Y, p) * g, gr = panR(Y, p) * g;
        for (j = 0; j * hiz < k.n - 2; j++) { v = Math.floor(j * hiz); yaz(Y, i0 + j, k.L[v] + (k.L[v + 1] - k.L[v]) * (j * hiz - v), gl, gr); }
      }
      return bitirD(Y, 60, .1);
    }

    /* ================= DARBE YANITLARI ================= */
    /* ilk yansımalar + bant bant ayrı sönen gürültü; bant: [Hz, t60] */
    var MEKAN = {
      oda: { sure: .75, on: .003, erken: [.005, .028, 11, .55], kuyruk: .5, bant: [[160, .3], [420, .42], [1100, .45], [2600, .36], [6000, .2]] },
      salon: { sure: 2.6, on: .012, erken: [.014, .085, 14, .5], kuyruk: .8, bant: [[150, 1.7], [420, 2], [1100, 1.7], [2600, 1.1], [6000, .5]] },
      mezar: { sure: 7.5, on: .03, erken: [.035, .2, 12, .35], kuyruk: 1, bant: [[110, 7.5], [320, 7], [800, 5.2], [2000, 2.8], [5000, 1]] },
      vadi: { sure: 4.6, on: .06, erken: [.09, .3, 5, .12], kuyruk: .4, yankilar: [[.36, .8, -.6, 1500], [.63, .55, .7, 1100], [1.08, .4, -.3, 800], [1.62, .24, .5, 600]], bant: [[140, 2.6], [400, 3], [1000, 2.2], [2300, 1.1], [5200, .4]] }
    };
    function yanki(ad, r) {
      var m = MEKAN[ad], sr = HD, Y = yuzey(sr, m.sure, true), i, e = m.erken, s = 0;
      m.bant.forEach(function (b, j) {
        ['L', 'R'].forEach(function (k) {
          var x = suz(beyaz(Y.n, r), sr, 'bp', b[0], .55), tau = b[1] / 6.9078, ag = m.kuyruk * [1, .9, .7, .45, .25][j] * Math.sqrt(1000 / b[0]);
          zarfla(x, sr, function (t) { return yumusak(m.on, m.on + .03 + m.sure * .012, t) * Math.exp(-t / tau) * (1 - yumusak(m.sure * .85, m.sure, t)); });
          for (i = 0; i < Y.n; i++) Y[k][i] += x[i] * ag;
        });
      });
      for (i = 0; i < e[2]; i++) tane(Y, r.us(e[0], e[1]), .0006, r.us(500, 2600), .5, e[3] * 9 * r.ara(.4, 1) / (1 + i * .12), r.ara(-1, 1), r, .00008);
      (m.yankilar || []).forEach(function (q) { for (i = 0; i < 26; i++) tane(Y, q[0] + .035 * r.can(), .004, q[3] * r.ara(.5, 1.4), .6, q[1] * r.ara(.3, 1), q[2] + r.ara(-.3, .3), r, .001); });
      hepsi(Y, function (x) { suz(x, sr, 'hp', 70, .6); });
      for (i = 0; i < Y.n; i++) s += Y.L[i] * Y.L[i] + Y.R[i] * Y.R[i];
      return olcekle(Y, 1 / Math.sqrt(s / 2)); // birim enerji
    }

    /* anahtar: 'ad#çeşit' · 'can#3#o' · 'tel#C2#2' · 'doku#pembe' · 'suru#pul' · 'yanki#oda' */
    function uret(k) {
      var p = k.split('#'), r = zar(k), Y = p[0] === 'doku' ? D[p[1]](r) : p[0] === 'suru' ? suru(p[1], r) : p[0] === 'yanki' ? yanki(p[1], r) : S[p[0]](r, p.slice(1));
      return { k: k, sr: Y.sr, ch: Y.R ? [Y.L, Y.R] : [Y.L] };
    }
    return { uret: uret, zar: zar };
  }

  /* ================================================================== *
   *  2 · DEPO: hazır tamponlar. Sayfa açılınca işçi hepsini sırayla     *
   *  hesaplar; ilk çalışta ana iş parçacığı takılmaz.                   *
   * ================================================================== */
  /* ad: [çeşit, tepe dBFS, yankı payı, aynı anda en çok, perde oynaması, ek] */
  var AD = {
    catlak:  { n: 5, db: -5.5,   y: .5,  az: 4, oy: .035, kis: [.16, .9, 2.4], suru: 1 },
    kazi:    { n: 7, db: -15,   y: .28, az: 5, oy: .07, suru: 1 },
    kazik:   { n: 8, db: -16,   y: .25, az: 6, oy: .09, suru: 1 },
    kor:     { n: 3, db: -14,   y: .35, az: 3, oy: .05 },
    dokum:   { n: 2, db: -8,    y: .4,  az: 2, oy: .03, kis: [.45, 3, 3] },
    kalip:   { n: 2, db: -9,    y: .45, az: 3, oy: .05, kis: [.4, .5, 2] },
    pas:     { n: 1, db: -14,   y: .5,  az: 1, oy: 0 },
    gok:     { n: 3, db: -9,    y: .5,  az: 3, oy: .06, kis: [.5, 1.2, 3] },
    gokyakin:{ n: 2, db: -9,    y: .6,  az: 2, oy: .08 },
    can:     { n: 0, db: -12, y: .42, az: 14, oy: 0 },
    bambu:   { n: 4, db: -10,   y: .4,  az: 6, oy: .1 },
    bambut:  { n: 4, db: -14,   y: .5,  az: 4, oy: .08 },
    serit:   { n: 6, db: -16,   y: .3,  az: 6, oy: .1, suru: 1 },
    firca:   { n: 5, db: -18,   y: .15, az: 4, oy: .08 },
    su:      { n: 4, db: -14,   y: .4,  az: 5, oy: .1 },
    davul:   { n: 3, db: -6.5,   y: .45, az: 5, oy: .025, kis: [.4, .25, 1.4] },
    yutul:   { n: 3, db: -9,    y: .4,  az: 4, oy: .06, kis: [.45, 1.1, 1.4] },
    muhur:   { n: 3, db: -8.5,  y: .4,  az: 3, oy: .03, kis: [.4, .3, 1.5] },
    toprak:  { n: 4, db: -9.5,  y: .4,  az: 6, oy: .08, suru: 1 },
    ordu:    { n: 1, db: -7.5,  y: .5,  az: 2, oy: .02, kis: [.35, 1.5, 3] },
    boya:    { n: 1, db: -13,   y: .45, az: 2, oy: .02 },
    pul:     { n: 7, db: -23,   y: .35, az: 7, oy: .14, suru: 1 },
    civa:    { n: 4, db: -13,  y: .6,  az: 5, oy: .1 },
    ates:    { n: 3, db: -8,    y: .5,  az: 6, oy: .07, kis: [.55, .5, 2] },
    ipek:    { n: 3, db: -15,   y: .3,  az: 4, oy: .07 },
    dokuma:  { n: 4, db: -13,   y: .3,  az: 4, oy: .05 },
    yildiz:  { n: 3, db: -22,   y: .9,  az: 8, oy: 0, suru: 1 },
    sonme:   { n: 5, db: -22,   y: .7,  az: 9, oy: .05, suru: 1 },
    lif:     { n: 2, db: -14,   y: .4,  az: 3, oy: .08 },
    terazi:  { n: 2, db: -14,   y: .35, az: 2, oy: .03 },
    kagit:   { n: 5, db: -17,   y: .25, az: 5, oy: .1, suru: 1 },
    son:     { n: 1, db: -12,   y: .6,  az: 1, oy: 0, kis: [.4, 6, 5] },
    kus:     { n: 3, db: 0,     y: 0,   az: 2, oy: .04 },
    kus2:    { n: 3, db: 0,     y: 0,   az: 2, oy: .06 }
  };
  /* bölümlerin telli notaları: [nota, kayma (yarım ses)]. Hepsi aynı dizinin (do re mi sol la) parçası */
  var TELLER = {
    soru: ['C2'], kemik: ['C2', 'G2', 'A2#3', 'C3'], bronz: ['D2', 'A2', 'D3', 'C3#2'], can: ['G2'],
    bambu: ['G3', 'E3#3', 'D4', 'A3', 'G4'], yedi: ['D2', 'C3#2', 'A2'], kil: ['A1', 'E2'], civa: ['E2', 'E5', 'A4', 'D5'],
    sur: ['D2', 'G2', 'D3', 'E3#-2'], ipek: ['A2', 'C3#2', 'E3', 'D3', 'A3', 'G3#2'], kagit: ['G4', 'C5', 'D5'], son: ['C2', 'G2', 'C3', 'G4']
  };

  function sira() { // hesap sırası: önce ilk iki sahne
    var s = ['doku#pembe', 'doku#kahve', 'doku#kontrol', 'doku#citirti', 'catlak#0', 'kor#0', 'yanki#mezar', 'yanki#oda', 'catlak#1', 'tel#C2'], a, i, gor = {};
    ['kazi', 'kazik', 'kor', 'catlak', 'dokum', 'kalip', 'pas', 'gok'].concat(Object.keys(AD)).forEach(function (ad) { for (i = 0; i < AD[ad].n; i++) s.push(ad + '#' + i); if (ad === 'kor') s.push('suru#kazik', 'yanki#salon'); });
    for (i = 0; i < 10; i++) s.push('can#' + i + '#o', 'can#' + i + '#y');
    for (a in TELLER) TELLER[a].forEach(function (t) { s.push('tel#' + t); });
    s.push('doku#yaprak', 'doku#kabarcik', 'doku#yagmur', 'doku#nal', 'yanki#mezar', 'yanki#vadi', 'suru#pul', 'suru#sonme');
    return s.filter(function (k) { return gor[k] ? false : (gor[k] = true); });
  }

  var DOKULAR = { pembe: 1, kahve: 1, kontrol: 1, citirti: 1, yagmur: 1, nal: 1, kabarcik: 1, yaprak: 1 };
  var depo = {}, bekleyen = {}, isci = null, yerli = null, hesapBasladi = false;
  function hesapci() { return yerli || (yerli = SENTEZ(CANLAR)); }
  function koy(o) {
    if (depo[o.k]) return;
    var b = new AudioBuffer({ numberOfChannels: o.ch.length, length: o.ch[0].length, sampleRate: o.sr });
    for (var i = 0; i < o.ch.length; i++) b.copyToChannel(o.ch[i], i);
    depo[o.k] = b;
    var w = bekleyen[o.k]; if (w) { delete bekleyen[o.k]; w.forEach(function (f) { f(b); }); }
  }
  function simdiUret(k) { if (!depo[k]) koy(hesapci().uret(k)); return depo[k]; }
  function hesapla() {
    if (hesapBasladi) return; hesapBasladi = true;
    var liste = sira();
    try {
      var kod = 'var S=(' + SENTEZ.toString() + ')(' + JSON.stringify(CANLAR) + '),q=[],c=false;' +
        'function adim(){var k=q.shift();if(!k){c=false;postMessage({bitti:1});return;}try{var o=S.uret(k);postMessage(o,o.ch.map(function(x){return x.buffer;}));}catch(e){postMessage({hata:k});}setTimeout(adim,0);}' +
        'onmessage=function(e){if(e.data.once){var i=q.indexOf(e.data.once);if(i>0){q.splice(i,1);q.unshift(e.data.once);}else if(i<0)q.unshift(e.data.once);}else q=q.concat(e.data);if(!c){c=true;adim();}};';
      var url = URL.createObjectURL(new Blob([kod], { type: 'text/javascript' }));
      isci = new Worker(url);
      isci.onmessage = function (e) { if (e.data.ch) koy(e.data); };
      isci.onerror = function () { if (isci) { isci.terminate(); isci = null; bosta(liste); } };
      isci.postMessage(liste);
    } catch (e) { isci = null; bosta(liste); }
  }
  /* işçi yoksa: boş anlarda birer birer */
  function bosta(liste) {
    var bos = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 400 }); } : function (f) { setTimeout(f, 60); };
    (function adim() { while (liste.length && depo[liste[0]]) liste.shift(); if (!liste.length) return; simdiUret(liste.shift()); bos(adim); })();
  }
  function iste(k, f) { (bekleyen[k] = bekleyen[k] || []).push(f); if (isci) isci.postMessage({ once: k }); else simdiUret(k); }

  function dB(x) { return Math.pow(10, x / 20); }
  function sinirla(x, a, b) { x = +x; return x !== x ? a : x < a ? a : x > b ? b : x; }
  var HARF = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i' };
  function sade(ad) { return String(ad == null ? '' : ad).toLowerCase().replace(/[çğıöşüâî]/g, function (h) { return HARF[h]; }); }

  /* bölüm: yankı mekânı, tek seslerin yankı payı, dönüş düzeyi */
  var BOLUM = {
    soru: ['mezar', .55], kemik: ['oda', 1.1], bronz: ['salon', .9], can: ['salon', 1], bambu: ['vadi', .5], yedi: ['salon', .9],
    kil: ['mezar', .9], civa: ['mezar', 1.35], sur: ['vadi', 1.3], ipek: ['vadi', .75], kagit: ['oda', .8], son: ['salon', .9]
  };
  /* ölçülmüş düzeltme (dB): bütün ortamlar −34…−28 LUFS yöresinde */
  var ORTAM_DB = { soru: -7, kemik: -1.3, bronz: -4, can: -2.2, bambu: -4.5, yedi: -7.7, kil: -13, civa: -16.5, sur: -4, ipek: -1.5, kagit: 1.8, son: -2.3 };

  /* 12–18 sn; seyrek, beş perdeli (la merkezli), sonu açık beşli: soru gibi biter */
  var EZGILER = { can: [
    [0, 1, 0, .78], [1.5, 4, 0, .6], [2.25, 4, 1, .52], [3, 5, 0, .7],
    [4.8, 6, 0, .62], [5.4, 5, 1, .5], [6.15, 5, 0, .55], [7.65, 4, 1, .5], [8.25, 4, 0, .5], [9, 3, 0, .62], [9.03, 0, 0, .55],
    [10.9, 4, 0, .45], [11.5, 5, 0, .5], [12.1, 7, 0, .5], [12.85, 6, 0, .42], [13.6, 5, 0, .45], [15.1, 1, 0, .7], [15.16, 4, 0, .42]
  ] };

  /* ================================================================== *
   *  3 · MOTOR: bir AudioContext'e bağlı çalgı. Canlı ve çevrimdışı     *
   *  aynı kod.                                                         *
   * ================================================================== */
  function Motor(ctx, cevrimdisi) {
    var M = {}, sanal = 0, r = hesapci().zar('motor');
    function simdi() { return cevrimdisi ? sanal : ctx.currentTime; }
    function kazanc(v, hedef) { var g = ctx.createGain(); g.gain.value = v; if (hedef) g.connect(hedef); return g; }
    function suzgec(tip, f, q, db) { var b = ctx.createBiquadFilter(); b.type = tip; b.frequency.value = f; if (q != null) b.Q.value = q; if (db != null) b.gain.value = db; return b; }
    function panla(p, hedef) { var n = ctx.createStereoPanner(); n.pan.value = p; if (hedef) n.connect(hedef); return n; }
    function tampon(k) { return depo[k] || (cevrimdisi || (!isci && hesapBasladi) ? simdiUret(k) : null); }

    /* ---- ana yol: karışım → sınırlayıcı → tavan → çözümleyici → çıkış ---- */
    var cikis = kazanc(1, ctx.destination), cozum = ctx.createAnalyser(), karisim = kazanc(1), sinir = ctx.createDynamicsCompressor(), telafi, tavan = ctx.createWaveShaper();
    var ESIK = -7.5, ORAN = 14;
    sinir.threshold.value = ESIK; sinir.ratio.value = ORAN; sinir.knee.value = 0; sinir.attack.value = .002; sinir.release.value = .16;
    telafi = kazanc(dB(.6 * ESIK * (1 - 1 / ORAN)) / 4); // tarayıcının kendi eklediği kazancı geri al; /4 tavan eğrisinin aralığı
    var egri = new Float32Array(8193), i, x, K0 = .72, KT = .89; // −1 dBFS üstüne hiçbir şey çıkmaz
    for (i = 0; i < 8193; i++) { x = (i / 4096 - 1) * 4; var ax = Math.abs(x); egri[i] = (x < 0 ? -1 : 1) * (ax <= K0 ? ax : K0 + (KT - K0) * Math.tanh((ax - K0) / (KT - K0))); }
    tavan.curve = egri;
    karisim.connect(sinir); sinir.connect(telafi); telafi.connect(tavan); tavan.connect(cozum); cozum.connect(cikis);
    cozum.fftSize = 2048; cozum.smoothingTimeConstant = .72; cozum.minDecibels = -96; cozum.maxDecibels = -18;

    var tekYol = kazanc(1, karisim), donguYol = kazanc(1, karisim), ortamKis = kazanc(1, karisim), ortamYol = kazanc(1, ortamKis), ekKis = kazanc(1), ekYol = kazanc(1, ekKis), ekMekan = null;

    /* ---- mekânlar: ilk gerektiğinde kurulur ---- */
    var mekanlar = {}, bolum = null, mekan = 'oda', pay = 1;
    function mekanAl(ad) {
      if (mekanlar[ad]) return mekanlar[ad].giris;
      var b = tampon('yanki#' + ad); if (!b) { iste('yanki#' + ad, function () { mekanAl(ad); }); return null; }
      if (b.sampleRate !== ctx.sampleRate) { // evriştirici aynı hızı ister
        var o = ctx.sampleRate / b.sampleRate, n = Math.floor(b.length * o) - 2, c = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: ctx.sampleRate });
        for (var k = 0; k < 2; k++) { var u = b.getChannelData(k), v = c.getChannelData(k); for (var j = 0; j < n; j++) { var q = j / o, m = Math.floor(q); v[j] = (u[m] + (u[m + 1] - u[m]) * (q - m)) / Math.sqrt(o); } }
        b = c;
      }
      var e = ctx.createConvolver(), g = suzgec('highpass', ad === 'mezar' ? 90 : 130, .6); e.normalize = false; e.buffer = b; g.connect(e); e.connect(karisim);
      mekanlar[ad] = { giris: g }; return g;
    }

    /* ---- tek ses ---- */
    var canli = [], sayac = {}, sonCesit = {};
    function birak(d) { d.forEach(function (n) { try { n.disconnect(); } catch (e) { /* zaten kopuk */ } }); }
    function ver(k, o) { // o: {t, g, p, hiz, alc, yanki, hedef, ofs, sure, zarf, ad}
      var b = tampon(k), s, g, d, p, y, m;
      if (!b) return null;
      s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = o.hiz || 1; g = kazanc(o.g); d = [s, g];
      if (o.alc && o.alc < 16000) { var f = suzgec('lowpass', o.alc, .6); s.connect(f); f.connect(g); d.push(f); } else s.connect(g);
      p = panla(sinirla(o.p || 0, -1, 1), o.hedef || tekYol); d.push(p);
      if (o.zarf) { var z = kazanc(0, p); g.connect(z); d.push(z); z.gain.setValueAtTime(0, o.t); z.gain.linearRampToValueAtTime(1, o.t + o.sure * .33); z.gain.setValueAtTime(1, o.t + o.sure * .6); z.gain.linearRampToValueAtTime(0, o.t + o.sure); } else g.connect(p);
      if (o.yanki && (m = o.ek || mekanAl(mekan))) { y = kazanc(o.yanki, m); p.connect(y); d.push(y); }
      s.start(o.t, o.ofs || 0); if (o.sure) s.stop(o.t + o.sure + .01);
      var kayit = { ad: o.ad || '', t: o.t, son: o.t + (o.sure || b.duration / (o.hiz || 1)), g: g, s: s, guc: o.g };
      s.onended = function () { birak(d); var i = canli.indexOf(kayit); if (i >= 0) canli.splice(i, 1); };
      canli.push(kayit); return kayit;
    }
    function kes(v, t) { try { v.g.gain.setTargetAtTime(0, t, .018); v.s.stop(t + .14); v.son = t + .1; } catch (e) { /* bitmiş */ } }

    /* ---- kalabalık: aynı adın sık çağrıları 80 ms'lik gözlerde birleşir ---- */
    var gozler = {};
    function suruye(ad, t, guc, pan) {
      var G = gozler[ad] = gozler[ad] || {}, no = Math.floor(t / .08), g = G[no], k, simdiki = Math.floor(simdi() / .08);
      if (!g) {
        for (k in G) if (+k < simdiki - 4) delete G[k];
        g = G[no] = { say: 0, v: null, son: 0 };
        g.v = ver('suru#' + ad, { ad: 'suru', t: Math.max(simdi(), no * .08), g: 0, p: 0, ofs: r() * 3.6, sure: .3, zarf: true, yanki: .25 * pay });
        if (!g.v && !cevrimdisi) iste('suru#' + ad, function () { });
      }
      g.say++; if (!g.v) return;
      var h = dB(AD[ad].db + 3.5) * guc * Math.min(2.1, .5 * Math.sqrt(g.say)); // doku rms 0,1 → tepe yaklaşık −20 dB
      if (h > g.son * 1.08) { g.son = h; g.v.g.gain.setValueAtTime(h, g.v.t); }
    }

    function kis(o, t, guc) { // güçlü vuruşta ortam nefesini tutar
      var h = 1 - (1 - o[0]) * Math.min(1, guc);
      [ortamKis.gain, ekKis.gain].forEach(function (g) { g.cancelScheduledValues(t); g.setTargetAtTime(h, t, .025); g.setTargetAtTime(1, t + o[1], o[2] / 3); });
    }

    M.cal = function (ad, o) {
      ad = sade(ad); o = o || {};
      if (o.gecikme > 600) return;
      var guc = sinirla(o.guc == null ? 1 : o.guc, 0, 1.4), T = simdi(), t = T + Math.max(0, +o.gecikme || 0) + .003, pan = sinirla(o.pan || 0, -1, 1);
      if (guc <= .001) return;
      if (ad === 'can') return canVur(o, guc, t);
      if (ad === 'ruzgar' || ad === 'yagmur' || ad === 'nal') { // döngüden kısa kesit
        var L = M.dongu(ad, { guc: guc, pan: pan, giris: ad === 'nal' ? .5 : .9, gecikme: t - T }); L.sonra(t + (o.sure || 3), 1.4); return;
      }
      if (ad === 'kazi' && o.kisa) ad = 'kazik';
      var a = AD[ad]; if (!a || !a.n) return;
      if (ad === 'gok' && o.yakin > 0) M.cal('gokyakin', { guc: guc * o.yakin, pan: pan, gecikme: o.gecikme });
      // aynı anda çalan aynı ad
      var ayni = 0, yakin = 0, eski = null, i, v;
      for (i = 0; i < canli.length; i++) { v = canli[i]; if (v.ad === ad && v.son > t && v.t < t + 1.5) { ayni++; if (Math.abs(v.t - t) < .022) yakin++; if (!eski || v.t < eski.t) eski = v; } }
      if (yakin >= 2 || ayni >= a.az) { if (a.suru) return suruye(ad, t, guc, pan); if (yakin >= 2) return; kes(eski, t); }
      if (canli.length > 44) kes(canli[0], T);
      // çeşit: bir öncekinin aynısı gelmez; hazır olmayan atlanır
      var c = Math.floor(r() * a.n), dene = 0; if (c === sonCesit[ad]) c = (c + 1) % a.n;
      while (!tampon(ad + '#' + c) && ++dene < a.n) c = (c + 1) % a.n;
      sonCesit[ad] = c;
      var hiz = Math.pow(2, (+o.perde || 0) / 12) * (1 + a.oy * (2 * r() - 1)) * sinirla(o.hiz || 1, .25, 4);
      if (ad === 'yildiz' && o.perde == null) hiz *= [1, 1.1225, 1.2599, .75, .8409][Math.floor(r() * 5)]; // do re mi sol la
      var p = { ad: ad, t: t, g: dB(a.db) * guc * dB((a.kis ? .7 : 2.4) * (r() - 1)), p: pan, hiz: hiz, alc: guc < .75 ? 1400 + 15000 * guc * guc : 0, yanki: a.y * pay * (o.yanki == null ? 1 : o.yanki) };
      if (!ver(ad + '#' + c, p) && !cevrimdisi) iste(ad + '#' + c, function () { if (ctx.currentTime < t + .35) { p.t = Math.max(t, ctx.currentTime + .003); ver(ad + '#' + c, p); } });
      if (a.kis && guc > .45) kis(a.kis, t, guc);
    };

    /* ---- çan: iki titreşim ailesi vuruş yerine göre karışır ---- */
    function canVur(o, guc, t) {
      var i = Math.round(sinirla(o.perde || 0, 0, 9)), yan = sinirla(o.yan === true ? 1 : +o.yan || 0, 0, 1), pan = o.pan == null ? (i / 9 - .5) * .7 : sinirla(o.pan, -1, 1), ayni = [], v, k;
      for (k = 0; k < canli.length; k++) { v = canli[k]; if (v.ad === 'can' && v.no === i && v.son > t) ayni.push(v); }
      while (ayni.length >= 4) kes(ayni.shift(), t); // aynı çan en çok iki vuruş taşır
      var top = 0; canli.forEach(function (v) { if (v.ad === 'can' && v.son > t) top++; }); if (top > 26) kes(canli.filter(function (v) { return v.ad === 'can'; })[0], t);
      var g = dB(AD.can.db) * guc * (1 - .16 * i / 9), sap = dB(-r.ara(23, 31)); // tokmak hep aynı yere inmez
      var ort = { t: t, p: pan, alc: 1500 + 14500 * Math.pow(Math.min(1, guc), 1.4), yanki: AD.can.y * pay * (o.yanki == null ? 1 : o.yanki), ad: 'can' };
      [['o', Math.cos(yan * Math.PI / 2)], ['y', Math.sin(yan * Math.PI / 2)]].forEach(function (q) {
        var a = Math.max(q[1], sap), v; v = ver('can#' + i + '#' + q[0], { ad: 'can', t: ort.t, p: ort.p, alc: ort.alc, yanki: ort.yanki, g: g * a }); if (v) v.no = i;
      });
    }

    /* ---- katman: sürekli seslerin düğüm takımı ---- */
    function katman(t, hedef, ek) {
      var K = { s: [], d: [], cikis: kazanc(0, hedef), ek: kazanc(0, ek), t: t }; // ek: yankı kolu, çıkışla birlikte açılır kapanır
      K.d.push(K.cikis, K.ek);
      K.duzey = function (v, t, tau) { [K.cikis.gain, K.ek.gain].forEach(function (g) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tau); }); };
      function ekle(n) { K.d.push(n); return n; }
      function kaynak(doku, hiz) {
        var b = tampon((DOKULAR[doku] ? 'doku#' : 'suru#') + doku), s = ctx.createBufferSource(); if (!b) return null;
        s.buffer = b; s.loop = true; s.playbackRate.value = hiz || 1; s.start(t, r() * b.duration * .95); K.s.push(s); K.d.push(s); return s;
      }
      K.sal = function (param, hiz, derin) { var s = kaynak('kontrol', hiz), g = ekle(kazanc(derin)); if (s) { s.connect(g); g.connect(param); } return g; };
      K.lfo = function (param, hz, derin) { var o = ctx.createOscillator(), g = ekle(kazanc(derin)); o.frequency.value = hz; o.connect(g); g.connect(param); o.start(t); K.s.push(o); K.d.push(o); };
      /* yatak: kaynak → süzgeçler → salınan kazanç → pan. Döner: {g, f[], s} ayarlanabilir uçlar */
      K.yat = function (doku, o) {
        var s = kaynak(doku, o.hiz), n = s, f = [], g = ekle(kazanc(o.g)), p = ekle(panla(o.p || 0, o.hedef || K.cikis));
        if (!s) return { g: g, f: f, s: { playbackRate: { setTargetAtTime: function () { } } } };
        (o.suz || []).forEach(function (q) { var b = ekle(suzgec(q[0], q[1], q[2], q[3])); n.connect(b); n = b; f.push(b); });
        n.connect(g); g.connect(p);
        if (o.yanki) p.connect(ekle(kazanc(o.yanki, K.ek)));
        if (o.sal) K.sal(g.gain, o.sal[0], o.g * o.sal[1]);
        if (o.fsal) { var fr = f[o.fsal[0]].frequency; try { fr.automationRate = 'k-rate'; } catch (e) { /* olsun */ } K.sal(fr, o.fsal[1], o.fsal[2]); }
        return { g: g, f: f, s: s };
      };
      K.sustur = function (t, tau) {
        K.duzey(0, t, tau);
        var kalan = K.s.length; if (!kalan) birak(K.d);
        K.s.forEach(function (s) { s.onended = function () { if (--kalan === 0) birak(K.d); }; s.stop(t + tau * 7); });
      };
      return K;
    }

    /* ---- döngüler ---- */
    var DONGU = {
      kor: { db: -3, kur: function (K) {
        var h = K.yat('pembe', { g: .1, suz: [['highpass', 1600], ['lowpass', 2600]], sal: [2, .35] }), n = K.yat('kahve', { g: 1.1, suz: [['bandpass', 74, 1.1]], sal: [3, .3] }),
          c1 = K.yat('citirti', { g: .22, p: -.3, suz: [['lowpass', 5200]] }), c2 = K.yat('citirti', { g: .1, p: .35, hiz: 1.3, suz: [['lowpass', 5200]] }), e = K.yat('pembe', { g: 0, suz: [['bandpass', 310, 16], ['bandpass', 310, 9]] });
        return function (o, t, tau) { // ısındıkça: hava açılır, çıtırtı sıklaşır, kemik ince ince gerilir
          var u = Math.min(1, o.guc); h.f[1].frequency.setTargetAtTime(2200 + 4600 * u * u, t, tau); n.f[0].frequency.setTargetAtTime(62 + 34 * u, t, tau); c1.s.playbackRate.setTargetAtTime(.75 + .7 * u, t, tau); c2.g.gain.setTargetAtTime(.32 * u * u, t, tau);
          e.g.gain.setTargetAtTime(5.5 * u * u * u, t, tau); e.f[0].frequency.setTargetAtTime(290 + 330 * u, t, tau); e.f[1].frequency.setTargetAtTime(290 + 330 * u, t, tau);
        };
      } },
      ates: { db: -3.5, kur: function (K) {
        K.yat('pembe', { g: .85, p: -.35, suz: [['lowpass', 950, .8], ['highpass', 90]], sal: [9, .55], fsal: [0, 5, 420] }); K.yat('pembe', { g: .7, p: .35, suz: [['lowpass', 800, .8], ['highpass', 90]], sal: [7, .55] });
        K.yat('kahve', { g: 1.5, suz: [['bandpass', 82, .9]], sal: [8, .5] }); K.yat('citirti', { g: .36, p: -.4 }); K.yat('citirti', { g: .26, p: .45, hiz: .8 });
      } },
      ruzgar: { db: -6, kur: function (K) {
        var a = K.yat('pembe', { g: 1.5, p: -.4, suz: [['bandpass', 430, 1]], sal: [.5, .7], fsal: [0, .45, 190] }), b = K.yat('pembe', { g: 1.2, p: .45, hiz: .9, suz: [['bandpass', 620, 1.2]], sal: [.38, .75], fsal: [0, .6, 260] });
        K.yat('kahve', { g: .7, suz: [['lowpass', 170]], sal: [.6, .6] }); K.yat('pembe', { g: .13, suz: [['highpass', 2600], ['lowpass', 7500]], sal: [.7, .8] });
        return function (o, t, tau) { var h = o.hiz == null ? 1 : o.hiz; a.f[0].frequency.setTargetAtTime(430 * h, t, tau); b.f[0].frequency.setTargetAtTime(620 * h, t, tau); };
      } },
      yagmur: { db: -7.5, kur: function (K) { K.yat('yagmur', { g: 1.1, suz: [['lowpass', 8500]], sal: [.5, .25] }); K.yat('yagmur', { g: .55, hiz: .62, sal: [.4, .3] }); K.yat('pembe', { g: .35, suz: [['lowpass', 420]], sal: [.5, .4] }); } },
      nal: { db: 3, kur: function (K) { var n = K.yat('nal', { g: .3, yanki: .1 }); return function (o, t, tau) { n.s.playbackRate.setTargetAtTime(sinirla(o.hiz == null ? 1 : o.hiz, .5, 1.6), t, tau); }; } },
      su: { db: -8, kur: function (K) { K.yat('kabarcik', { g: .75 }); K.yat('kabarcik', { g: .4, hiz: .7, p: .4 }); K.yat('pembe', { g: .25, suz: [['bandpass', 1300, .6]], sal: [1.5, .4] }); } },
      civa: { db: -11, kur: function (K) {
        K.yat('kabarcik', { g: 2, hiz: .2, suz: [['lowpass', 620, .7]], yanki: .5 }); K.yat('kabarcik', { g: 1, hiz: .29, p: -.5, suz: [['lowpass', 800, .7]], yanki: .5 });
        K.yat('kahve', { g: 1.1, suz: [['bandpass', 64, 1.4]], sal: [.6, .5] }); K.yat('pembe', { g: .7, p: .4, suz: [['bandpass', 1243, 45]], sal: [.8, .8] }); K.yat('pembe', { g: .5, p: -.4, suz: [['bandpass', 1871, 55]], sal: [.7, .8] });
      } },
      dokum: { db: -5, kur: function (K) {
        K.yat('kahve', { g: 1.5, p: -.3, suz: [['bandpass', 120, .7]], sal: [6, .45] }); K.yat('kahve', { g: 1.2, p: .3, suz: [['bandpass', 74, 1.6]], sal: [3, .4] }); K.yat('kabarcik', { g: 1.2, hiz: .27, suz: [['lowpass', 900]] });
        K.yat('pembe', { g: .22, suz: [['bandpass', 2300, .7]], sal: [5, .4] }); K.yat('citirti', { g: .16, p: .3 });
      } },
      lif: { db: -8, kur: function (K) { K.yat('pembe', { g: 1.1, p: -.5, suz: [['bandpass', 480, 1.1]], sal: [1.1, .7], fsal: [0, 1, 200] }); K.yat('pembe', { g: 1, p: .5, suz: [['bandpass', 620, 1.1]], sal: [1.3, .7], fsal: [0, .8, 240] }); K.yat('kabarcik', { g: .5, hiz: .62, suz: [['lowpass', 1500]] }); } },
      firca: { db: -4, kur: function (K) {
        var a = K.yat('pembe', { g: 0, suz: [['bandpass', 1500, .55]], sal: [26, 0] }), b = K.yat('yaprak', { g: 0, suz: [['bandpass', 3400, .7]] });
        return function (o, t, tau) { var h = sinirla(o.hiz == null ? .4 : o.hiz, 0, 1); a.g.gain.setTargetAtTime(.9 * Math.sqrt(h), t, tau); a.f[0].frequency.setTargetAtTime(900 + 1900 * h, t, tau); b.g.gain.setTargetAtTime(.35 * h * h, t, tau); };
      } },
      ipek: { db: -7, kur: function (K) { K.yat('pembe', { g: .9, p: -.4, suz: [['bandpass', 2300, .6]], sal: [2.6, .85] }); K.yat('pembe', { g: .7, p: .4, suz: [['bandpass', 3100, .6]], sal: [2.1, .85] }); K.yat('pembe', { g: 1, suz: [['bandpass', 210, .9]], sal: [4.5, .8] }); } }
    };
    var donguler = [];
    M.dongu = function (ad, o) {
      ad = sade(ad); o = o || {};
      var D = { bolum: bolum, dogus: simdi() }, st = { guc: 0, pan: 0, hiz: null }, K = null, fn = null, tanim = DONGU[ad], pn = null, sonGuc = -1, bitti = false;
      if (!tanim && !AD[ad]) return { ayar: function () { }, dur: function () { }, sonra: function () { } };
      if (!tanim) tanim = { db: -10, kur: function (K) { K.yat(ad, { g: 1 }); } };
      function kur(t) {
        var gerek = DONGU[ad] ? ['doku#kontrol'].concat((tanim.kur.toString().match(/yat\('\w+/g) || []).map(function (k) { return 'doku#' + k.slice(5); })) : ['suru#' + ad];
        for (var i = 0; i < gerek.length; i++) if (!tampon(gerek[i])) { iste(gerek[i], function () { if (!bitti && !K && D.bolum === bolum) kur(simdi()); }); return; }
        pn = panla(st.pan, donguYol); K = katman(t, pn, mekanAl(mekan)); K.d.push(pn); fn = tanim.kur(K) || null; sonGuc = -1; uygula(t, o.giris == null ? .25 : o.giris / 3, true); donguler.push(D);
        if (donguler.length > 9) donguler[0].uyut(.4);
      }
      function uygula(t, tau, ilk) {
        if (!K) return;
        if (Math.abs(st.guc - sonGuc) > .004 || ilk) { K.duzey(dB(tanim.db) * st.guc, t, tau); sonGuc = st.guc; }
        else if (!D.degisti) return;
        pn.pan.setTargetAtTime(st.pan, t, .06); if (fn) fn(st, t, ilk ? .01 : tau); D.degisti = false;
      }
      function al(o) { if (o.guc != null) st.guc = sinirla(o.guc, 0, 1.4); if (o.pan != null && Math.abs(o.pan - st.pan) > .01) { st.pan = sinirla(o.pan, -1, 1); D.degisti = true; } if (o.hiz != null && Math.abs(o.hiz - (st.hiz == null ? -9 : st.hiz)) > .004) { st.hiz = +o.hiz; D.degisti = true; } }
      D.uyut = function (tau, t) { if (!K) return; K.sustur(t || simdi(), tau); K = null; fn = null; var i = donguler.indexOf(D); if (i >= 0) donguler.splice(i, 1); };
      D.ayar = function (o, yumusama) { if (bitti) return; al(o || {}); if (!K && st.guc > .01 && D.bolum === bolum) kur(simdi()); else uygula(simdi(), yumusama == null ? .07 : yumusama / 3); };
      D.dur = function (sn) { if (bitti) return; bitti = true; D.uyut(sinirla(sn == null ? .7 : sn, .03, 20) / 4); };
      D.sonra = function (t, sn) { bitti = true; if (!K) return; D.uyut(sn / 4, t); };
      al({ guc: o.guc == null ? 1 : o.guc, pan: o.pan || 0, hiz: o.hiz }); kur(simdi() + (o.gecikme || 0));
      return D;
    };

    /* ---- ortamlar: ezgi değil mekân ---- */
    /* olay: [ilk (sn), en az ara, en çok ara, fn(t, güç, hedef)] */
    var ORTAM = {
      soru: function (K) {
        K.yat('kahve', { g: .7, suz: [['lowpass', 95]], sal: [.35, .4] }); K.yat('pembe', { g: .06, suz: [['bandpass', 380, .6]], sal: [.3, .4] });
        K.yat('citirti', { g: .05, hiz: .7, p: .1, suz: [['highpass', 1200], ['lowpass', 4600]] }); K.yat('pembe', { g: .03, suz: [['bandpass', 3400, .8]], sal: [1.4, .6] });
        return [];
      },
      kemik: function (K) { // kuru oda; ateş duvarın ötesinde
        K.yat('pembe', { g: .12, suz: [['lowpass', 480], ['highpass', 90]], sal: [.2, .25] }); K.yat('kahve', { g: .55, p: .45, suz: [['bandpass', 150, .8]], sal: [8, .55], yanki: .25 });
        K.yat('citirti', { g: .16, p: .55, suz: [['lowpass', 1700]], yanki: .3 }); K.yat('citirti', { g: .06, p: .4, hiz: .8, suz: [['lowpass', 3600]] });
        return [];
      },
      bronz: function (K) { // körük soluk alır, ocak karşılık verir
        var a = K.yat('kahve', { g: .75, suz: [['bandpass', 105, .7]], sal: [5, .3] }), b = K.yat('pembe', { g: .2, p: -.35, suz: [['bandpass', 520, .8]], sal: [2, .25] }), c = K.yat('pembe', { g: .05, p: .3, suz: [['bandpass', 2600, .8]], sal: [6, .4] });
        K.lfo(a.g.gain, .17, .28); K.lfo(b.g.gain, .17, .13); K.lfo(c.g.gain, .17, .03); K.yat('citirti', { g: .07, p: .3, suz: [['lowpass', 4200]], yanki: .2 });
        return [];
      },
      can: function (K) { // salonun havası; çanlar kimse vurmadan hafifçe inler
        K.yat('pembe', { g: .09, suz: [['lowpass', 520]], sal: [.2, .3] }); K.yat('kahve', { g: .35, suz: [['lowpass', 110]], sal: [.25, .35] });
        [192.1, 256.4, 384.2, 431.2, 646.1].forEach(function (f, i) { K.yat('pembe', { g: .42 / (1 + i * .25), p: i * .3 - .6, suz: [['bandpass', f, 70], ['bandpass', f, 30]], sal: [.35 + i * .07, .95], yanki: .4 }); });
        return [];
      },
      bambu: function (K) {
        K.yat('yaprak', { g: .3, p: -.5, suz: [['lowpass', 7000]], sal: [.42, .85] }); K.yat('yaprak', { g: .26, p: .5, hiz: .86, suz: [['lowpass', 6200]], sal: [.33, .85] });
        K.yat('pembe', { g: .22, suz: [['bandpass', 720, .6]], sal: [.4, .7], fsal: [0, .5, 260] }); K.yat('kahve', { g: .22, suz: [['bandpass', 190, .7]], sal: [.4, .5] });
        return [
          [4.5, 13, 23, function (t, h) { ver('kus#' + Math.floor(r() * 3), { t: t, g: .021, p: r.ara(-.8, .8), hiz: r.ara(.96, 1.04), hedef: h.cikis, ek: h.ek, yanki: .035, alc: 5200 }); }],
          [9, 11, 21, function (t, h) { ver('kus2#' + Math.floor(r() * 3), { t: t, g: .008, p: r.ara(-1, 1), hiz: r.ara(.94, 1.06), hedef: h.cikis, ek: h.ek, yanki: .025, alc: 6000 }); }],
          [2.5, 5, 12, function (t, h) { ver('bambut#' + Math.floor(r() * 4), { t: t, g: r.ara(.02, .055), p: r.ara(-.9, .9), hiz: r.ara(.8, 1.1), hedef: h.cikis, ek: h.ek, yanki: .03, alc: 2600 }); }]
        ];
      },
      yedi: function (K) { // sancak bezi, ufukta davul
        K.yat('pembe', { g: .3, p: -.4, suz: [['bandpass', 520, .8]], sal: [6, .8] }); K.yat('pembe', { g: .22, p: .5, suz: [['bandpass', 380, .8]], sal: [4.4, .85] }); K.yat('kahve', { g: .8, suz: [['lowpass', 120]], sal: [.4, .5] });
        return [[2.2, 4.4, 7.5, function (t, h) { var g = r.ara(.05, .085); ver('davul#' + Math.floor(r() * 3), { t: t, g: g, p: r.ara(-.5, .5), hedef: h.cikis, ek: h.ek, alc: 420, yanki: g * 5 }); if (r() < .5) ver('davul#0', { t: t + .42, g: g * .6, hedef: h.cikis, ek: h.ek, alc: 360, yanki: g * 3 }); }]];
      },
      kil: function (K) { // toprağın altı: kulakta basınç
        K.yat('kahve', { g: 1.5, suz: [['lowpass', 78]], sal: [.22, .5] }); K.yat('kahve', { g: 1.1, suz: [['bandpass', 57, 5]], sal: [.3, .7] }); K.yat('pembe', { g: .06, suz: [['bandpass', 260, .7]], sal: [.25, .5], yanki: .2 });
        return [[3, 6, 14, function (t, h) { ver('toprak#' + Math.floor(r() * 4), { t: t, g: r.ara(.012, .03), p: r.ara(-1, 1), hiz: r.ara(1.1, 1.5), ofs: .12, hedef: h.cikis, ek: h.ek, alc: 1500, yanki: .03 }); }]];
      },
      civa: function (K) {
        K.yat('kabarcik', { g: .55, hiz: .17, suz: [['lowpass', 420, .7]], sal: [.4, .6], yanki: .5 }); K.yat('kahve', { g: .9, suz: [['bandpass', 54, 3]], sal: [.3, .6] }); K.yat('kahve', { g: .6, suz: [['bandpass', 81, 5]], sal: [.36, .7] });
        [1243, 1871, 2714].forEach(function (f, i) { K.yat('pembe', { g: .14 / (1 + i * .5), p: i * .6 - .6, suz: [['bandpass', f, 60]], sal: [.4 + i * .1, .95], yanki: .8 }); });
        return [[3, 5, 11, function (t, h) { var g = r.ara(.03, .06); ver('civa#' + Math.floor(r() * 4), { t: t, g: g, p: r.ara(-.9, .9), hiz: r.ara(.7, .95), hedef: h.cikis, ek: h.ek, alc: 1600, yanki: g * 1.6 }); }]];
      },
      sur: function (K) { // vadi: iki yamaç arasında dolaşan rüzgâr
        K.yat('pembe', { g: .5, p: -.5, suz: [['bandpass', 360, 1.1]], sal: [.36, .85], fsal: [0, .4, 160] }); K.yat('pembe', { g: .42, p: .55, suz: [['bandpass', 540, 1.3]], sal: [.3, .85], fsal: [0, .5, 220] });
        K.yat('pembe', { g: .32, p: .15, suz: [['bandpass', 860, 13]], sal: [.45, .95], fsal: [0, .55, 150], yanki: .3 }); K.yat('kahve', { g: .6, suz: [['lowpass', 150]], sal: [.4, .6] });
        return [];
      },
      ipek: function (K) { // sıcak rüzgâr, kum sırtında ince akış
        K.yat('pembe', { g: .34, p: -.35, suz: [['bandpass', 270, .6]], sal: [.32, .7], fsal: [0, .3, 90] }); K.yat('kahve', { g: .4, p: .3, suz: [['bandpass', 140, .7]], sal: [.3, .6] });
        K.yat('pembe', { g: .16, p: .45, suz: [['highpass', 3400], ['lowpass', 8200]], sal: [.55, .95] }); K.yat('pembe', { g: .11, p: -.55, suz: [['highpass', 4300], ['lowpass', 9000]], sal: [.7, .95] });
        return [];
      },
      kagit: function (K) { // neredeyse hiç
        K.yat('pembe', { g: .1, suz: [['bandpass', 900, .35]], sal: [.2, .3] }); K.yat('kahve', { g: .12, suz: [['lowpass', 160]], sal: [.2, .3] });
        return [[3.5, 7, 15, function (t, h) { ver('kagit#' + Math.floor(r() * 5), { t: t, g: r.ara(.018, .042), p: r.ara(-.8, .8), hiz: r.ara(.8, 1.1), hedef: h.cikis, ek: h.ek, alc: 5200, yanki: .012 }); }]];
      },
      son: function (K) {
        K.yat('pembe', { g: .11, suz: [['bandpass', 420, .5]], sal: [.2, .3] }); K.yat('kahve', { g: .4, suz: [['lowpass', 105]], sal: [.3, .45] }); K.yat('citirti', { g: .035, hiz: .7, p: .2, suz: [['lowpass', 3800]] });
        return [];
      }
    };
    var TEL_ARA = { soru: [5, 13, 21], can: [9, 24, 38], kil: [5, 15, 24], civa: [4, 10, 18], kagit: [5, 13, 22], bambu: [5, 9, 16], ipek: [4, 8, 14] };
    var TEL_GUC = { soru: .085, kemik: .07, bronz: .08, can: .05, bambu: .055, yedi: .075, kil: .09, civa: .06, sur: .08, ipek: .07, kagit: .045, son: .08 };

    var suan = null, eskiler = [];
    function ortamKur(id, t) {
      var K = katman(t, ortamYol, ekYol), a = TEL_ARA[id] || [4, 9, 17], sr = 0, L = TELLER[id];
      K.id = id; K.olay = (ORTAM[id](K) || []).map(function (q) { return { t: t + q[0] * r.ara(.8, 1.2), a: q[1], b: q[2], f: q[3] }; });
      K.olay.push({ t: t + a[0], a: a[1], b: a[2], f: function (z, h) { // telli: sırayla ama ara sıra şaşırır
        var g = TEL_GUC[id] * r.ara(.65, 1); ver('tel#' + L[sr % L.length], { t: z, g: g, p: r.ara(-.35, .35), hedef: h.cikis, ek: h.ek, yanki: g * (mekan === 'mezar' ? 1.3 : .7) }); sr += r() < .75 ? 1 : 2;
      } });
      K.duzey(dB(ORTAM_DB[id]), t, .62);
      return K;
    }
    M.ortam = function (id) {
      id = id == null ? null : sade(id); if (id !== null && !ORTAM[id]) return;
      if (id === bolum && (suan || id === null)) return;
      var t = simdi(), gerek = ['doku#pembe', 'doku#kahve', 'doku#kontrol', 'doku#citirti', 'doku#yaprak', 'doku#kabarcik'], eksik = null;
      gerek.forEach(function (k) { if (!tampon(k)) eksik = k; });
      donguler.slice().forEach(function (D) { if (t - D.dogus < 1.2 && !D.tasindi) { D.bolum = id; D.tasindi = true; } // yeni sahne ortamdan önce başlatmış olabilir
         else if (D.bolum !== id) D.uyut(.45); }); // sahipsiz döngü söner
      ezgiDur();
      if (suan) { suan.sustur(t, .55); eskiler.push(suan); suan = null; }
      bolum = id; if (!id) return;
      mekan = BOLUM[id][0]; pay = BOLUM[id][1]; ekBagla();
      ortamAyar(1, t, .3);
      if (eksik) { iste(eksik, function () { if (bolum === id && !suan) { bolum = null; M.ortam(id); } }); return; }
      suan = ortamKur(id, t); pompala();
    };
    function ortamAyar(v, t, tau) { [ortamYol.gain, ekYol.gain].forEach(function (g) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tau); }); }
    M.ortamDuzey = function (v, sn) { ortamAyar(sinirla(v, 0, 1), simdi(), (sn == null ? .8 : Math.max(.02, sn)) / 3); };
    function ekBagla() { // ortam yankısı bölümün mekânına
      var m = mekanAl(mekan), ad = mekan; if (!m) { iste('yanki#' + ad, function () { if (mekan === ad) ekBagla(); }); return; }
      if (ekMekan !== m) { if (ekMekan) ekKis.disconnect(ekMekan); ekKis.connect(m); ekMekan = m; }
    }
    /* sıradaki olayları önceden sıraya koy */
    function pompala(ufuk) {
      if (!suan) return; var u = ufuk || simdi() + 1.6, n = 0;
      suan.olay.forEach(function (q) { while (q.t < u && n++ < 400) { if (q.t >= simdi() - .1) q.f(Math.max(q.t, simdi() + .003), suan); q.t += r.ara(q.a, q.b); } });
    }

    /* ---- ezgi ---- */
    var ezgi = null;
    function ezgiDur() { if (ezgi) { ezgi.bitti = true; clearTimeout(ezgi.z); ezgi = null; } }
    M.ezgi = function (ad, geri) {
      ezgiDur(); var N = EZGILER[sade(ad)], E = { bitti: false, z: 0, i: 0 }, t0 = simdi() + .06, son = 0; if (!N) return { sure: 0, notalar: [], dur: function () { } };
      var L = N.map(function (n, i) { return { t: n[0] + (i ? (r() - .5) * .026 : 0), perde: n[1], yan: !!n[2], guc: n[3] * r.ara(.94, 1.05) }; });
      if (cevrimdisi) L.forEach(function (n) { M.cal('can', { perde: n.perde, yan: n.yan, guc: n.guc, gecikme: .06 + n.t }); if (geri) geri(n.perde, n.yan, n.t); });
      else { ezgi = E; (function adim() { // notalar ses saatinden, geri çağırma nota duyulurken
        if (E.bitti) return; var t = simdi() - t0;
        while (son < L.length && L[son].t < t + .35) { M.cal('can', { perde: L[son].perde, yan: L[son].yan, guc: L[son].guc, gecikme: Math.max(0, L[son].t - t) }); son++; }
        while (E.i < L.length && L[E.i].t <= t + .01) { var n = L[E.i++]; if (geri) try { geri(n.perde, n.yan, n.t); } catch (e) { console.error(e); } if (E.bitti) return; }
        if (E.i < L.length) E.z = setTimeout(adim, 24); else if (ezgi === E) ezgi = null;
      })(); }
      return { sure: 17.6, notalar: L, dur: function () { E.bitti = true; clearTimeout(E.z); if (ezgi === E) ezgi = null; } };
    };

    /* ---- çözümleme ---- */
    var zd = new Float32Array(1024), fr = new Uint8Array(cozum.frequencyBinCount), sonuc = { duzey: 0, bas: 0, tiz: 0 }, sonAn = -1;
    M.analiz = function () {
      var t = ctx.currentTime; if (t - sonAn < .008) return sonuc; sonAn = t;
      cozum.getFloatTimeDomainData(zd); cozum.getByteFrequencyData(fr);
      var s = 0, b = 0, z = 0, i, hz = ctx.sampleRate / cozum.fftSize, a1 = Math.max(1, Math.round(28 / hz)), a2 = Math.round(170 / hz), c1 = Math.round(2200 / hz), c2 = Math.min(fr.length, Math.round(9000 / hz));
      for (i = 0; i < 1024; i++) s += zd[i] * zd[i]; for (i = a1; i <= a2; i++) b += fr[i]; for (i = c1; i < c2; i++) z += fr[i];
      sonuc.duzey = sinirla((20 * Math.log10(Math.sqrt(s / 1024) + 1e-7) + 46) / 38, 0, 1); sonuc.bas = b / (a2 - a1 + 1) / 255; sonuc.tiz = Math.min(1, z / (c2 - c1) / 255 * 1.5);
      return sonuc;
    };
    M.cikis = cikis; M.pompala = pompala; M.canlar = CANLAR; M.simdi = simdi; M.bolum = function () { return bolum; };
    M.durum = function () { return { ses: canli.length, dongu: donguler.length, bolum: bolum }; };
    M.zamanla = function (t, f) { pompala(t); sanal = t; f(M); };
    return M;
  }

  /* ================================================================== *
   *  4 · KK.ses                                                        *
   * ================================================================== */
  var ctx = null, M = null, sessiz = false, duzeyi = 1, istenen = null, erken = [], bosAnaliz = { duzey: 0, bas: 0, tiz: 0 };
  function cikisAyarla(tau) { if (M) { var g = M.cikis.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(sessiz ? 0 : duzeyi * duzeyi, t, tau || .09); } }
  function korun(f) { return function () { if (!M) return; try { return f.apply(null, arguments); } catch (e) { console.warn('[ses]', e); } }; }

  var ses = {
    canlar: CANLAR, adlar: Object.keys(AD).filter(function (a) { return !/^(kazik|gokyakin|bambut|kus2?)$/.test(a); }), ortamlar: Object.keys(BOLUM),
    ac: function () {
      if (ctx) { if (ctx.state !== 'running' && ctx.resume) { var q = ctx.resume(); if (q && q.catch) q.catch(function () { }); } return true; }
      var A = window.AudioContext || window.webkitAudioContext; if (!A || !window.AudioBuffer) return false;
      try { ctx = new A({ sampleRate: 48000, latencyHint: 'interactive' }); } catch (e) { try { ctx = new A(); } catch (e2) { ctx = null; return false; } }
      hesapla();
      try { M = Motor(ctx, false); } catch (e) { console.warn('[ses]', e); M = null; return false; }
      M.cikis.gain.value = 0; cikisAyarla(.12);
      if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () { }); }
      if (istenen) ses.ortam(istenen);
      erken.forEach(function (f) { f(); }); erken = [];
      setInterval(function () { if (ctx.state === 'running') M.pompala(); }, 400);
      document.addEventListener('visibilitychange', function () { // arka plandaki sekmede sahne durur, ses de dinlensin
        if (document.hidden) { M.cikis.gain.setTargetAtTime(0, ctx.currentTime, .1); setTimeout(function () { if (document.hidden && ctx.state === 'running') ctx.suspend(); }, 600); } else { ctx.resume(); cikisAyarla(.25); }
      });
      return true;
    },
    sustur: function (b) { sessiz = b == null ? !sessiz : !!b; cikisAyarla(); return sessiz; },
    duzey: function (v) { if (v != null) { duzeyi = sinirla(v, 0, 1); cikisAyarla(); } return duzeyi; },
    ortam: function (id) { istenen = id; if (M) try { M.ortam(id); } catch (e) { console.warn('[ses]', e); } },
    ortamDuzey: korun(function (v, sn) { M.ortamDuzey(v, sn); }),
    cal: korun(function (ad, o) { M.cal(ad, o); }),
    dongu: function (ad, o) { // açılmadan istenirse durumu tutar, açılınca başlar
      var L = null, son = Object.assign({}, o), bitti = false;
      function baslat() { if (!bitti) try { L = M.dongu(ad, son); } catch (e) { console.warn('[ses]', e); } }
      if (M) baslat(); else { erken.push(baslat); if (erken.length > 40) erken.shift(); }
      return { ayar: function (a, y) { Object.assign(son, a); if (L) try { L.ayar(a, y); } catch (e) { /* sus */ } }, dur: function (sn) { bitti = true; if (L) try { L.dur(sn); } catch (e) { /* sus */ } } };
    },
    ezgi: function (ad, geri) {
      if (M && ctx.state === 'running') return M.ezgi(ad, geri);
      // ses kapalıyken yalnız geri çağırmalar: çanlar yine sallanır
      var N = EZGILER[sade(ad)] || [], z = N.map(function (n) { return setTimeout(function () { if (geri) geri(n[1], !!n[2], n[0]); }, n[0] * 1000); });
      return { sure: N.length ? 17.6 : 0, notalar: N.map(function (n) { return { t: n[0], perde: n[1], yan: !!n[2], guc: n[3] }; }), dur: function () { z.forEach(clearTimeout); } };
    },
    analiz: function () { return M ? M.analiz() : bosAnaliz; },
    durum: function () { return M ? Object.assign(M.durum(), { ctx: ctx.state, hazir: Object.keys(depo).length }) : { ctx: 'kapali', hazir: Object.keys(depo).length }; },
    cevrimdisi: function (sure, fn, oran) {
      var sr = oran || 48000, c = new OfflineAudioContext(2, Math.ceil(sure * sr), sr), m = Motor(c, true);
      m.cevrimdisi = true; fn(m); m.pompala(sure); return c.startRendering();
    }
  };
  Object.defineProperty(ses, 'acikMi', { enumerable: true, get: function () { return !!M && ctx.state === 'running'; } });
  Object.defineProperty(ses, 'sessizMi', { enumerable: true, get: function () { return sessiz; } });
  KK.ses = ses;

  /* sayfa yüklenince hesaba başla; dondurulmuş denetim karelerinde (?s= / ?gecis=) boşuna çalışma */
  var soru = ''; try { soru = String(location.search); } catch (e) { /* sandbox */ }
  if (!/[?&](s|gecis)=/.test(soru)) { if (document.readyState === 'complete') setTimeout(hesapla, 200); else window.addEventListener('load', function () { setTimeout(hesapla, 200); }); }
})();
