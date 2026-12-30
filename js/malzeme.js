/* =====================================================================
   KEMİKTEN KÂĞIDA — malzeme kütüphanesi
   Yükleme sırası: vendor/three.js → js/doku/*.js → js/malzeme.js
   (THREE çağrı anında aranır; dosya THREE olmadan da hatasız yüklenir.)

   Malzemeler: kemik · bronz · bambu · kil · ipek · kagit · toprak
   (bronz, 'pas' dokusunu kullanır; ipek tümüyle hesaplanır.)

   1) TAM EKRAN / ShaderMaterial
   ---------------------------------------------------------------------
     await KK.malzeme.hazir(['kemik']);                 // dokular çözülsün
     const u = Object.assign({ uIsik:{value:new THREE.Vector3(-.8,.3,.35)} },
                             KK.malzeme.uniformlar(['kemik'], { ortam:'studyo' }));
     const frag = KK.malzeme.glslSec(['kemik']) + `     // ya da hepsi: KK.malzeme.glsl
       in vec2 vUv; uniform vec3 uIsik;
       void main(){
         vec2 uv = vUv * vec2(1.78,1.) * 1.5;           // 1 uv = 1 döşeme
         KKYuzey y = kkKemik(uv, 0.0, 0.0);
         vec3 V = vec3(0.,0.,1.), L = normalize(uIsik); // teğet uzay: x=u, y=v, z=yüzeyden dışarı
         vec3 c = kkOrtamIsik(y, V) + kkIsikla(y, V, L, vec3(3.));
         c += ...;  gl_FragColor = vec4(c, 1.);         // doğrusal HDR; ton eşleme motorda
       }`;
     Işık birimi three.js ile aynı: rengi 3 olan yönlü ışık, dik gelince
     yüzeyi yaklaşık kendi renginde gösterir.

     1 döşemenin gerçek ölçüsü: kemik 8 cm, bronz 6 cm, bambu 2,5 cm (lif v
     boyunca), kil 12 cm, toprak 50 cm (5 tabaka, u boyunca), kâğıt 7 cm;
     ipekte 1 birim = 48 çözgü ipliği. Keskinlik için ekrana en az 1,5–2
     döşeme sığdır (1024 px doku); daha yakında ayrıntı katmanı devreye girer.

   GLSL işlevleri (hepsi teğet uzayda KKYuzey döndürür):
     kkKemik (uv)  kkKemik (uv, yanik, girinti)
         yanik 0..1: bal → kahve → kömür → kül mavisi/beyaz kireçleşme
     kkBronz (uv, yas)  kkBronz (uv, yas, girinti, asinma)
         yas 0: yeni dökülmüş altınsı, 1: tam patina; pas girintiden başlar,
         alanla yaklaşık doğru orantılı yayılır. asinma 1: pas tutmaz (köşe).
     kkBambu (uv)  kkBambu (uv, taze, girinti)      taze 1: yeşil kabuk
     kkKil   (uv, boya, boyaMiktari)  kkKil(uv, boya, boyaMiktari, girinti, asinma)
         boya doğrusal renk; miktar 1: sağlam, 0: tümü dökülmüş. Kenarlar
         kıvrık, altında açık astar ve koyu lak katı görünür.
     kkIpek  (uv, renk)  kkIpek(uv, zeminRenk, desenRenk, desen)
         desen 0..1 maskesi: 0 çözgü yüzlü zemin, 1 atkı yüzlü desen (damask)
     kkKagit (uv, murekkep)  kkKagit(uv, murekkep, islak)
         murekkep 0..1; yumuşak kenarlı maske ver (SDF), kenarı lif bozar
     kkToprak(uv)  kkToprak(uv, girinti)
     "girinti": sahnenin kendi oyuğunun derinliği 0..1 → kir/pas orada birikir.
     uv süreksizse (fract, atlas) önce kkTurev(dx,dy) çağırıp kkm… sürümünü
     kullan: kkTurev(dFdx(q),dFdy(q)); y = kkmKemik(fract(q),0.,0.,0.);

     void kkIsit(inout KKYuzey y, float isi, vec2 uv)   ısıt: .3 kızıl … 1 ergimiş (HDR isima)
     vec3 kkAkkor(float t)                              yalnız akkor rengi
     void kkEgimle(inout KKYuzey y, vec2 egim)   sahnenin kabartması: egim = ∂h/∂uv
     KKYuzey kkKaristir(a, b, t)
     vec3 kkTegetten(vec3 nT, vec3 N, vec3 poz, vec2 uv)  teğet → dünya (türevle)
     float kkMikroGolge(sampler2D kkXxxN, vec2 uv, vec3 L, float derinlik)
         yalayan ışıkta gözenek/çatlak kendi gölgesini düşürür; kkXxx()'ten
         HEMEN SONRA çağır (aynı doku kaymasını kullanır).
     vec3 kkIsikla(y, V, L, isikRengi)
     vec3 kkIsikla(y, V, L, isikRengi, teget, aniso)
     vec3 kkIpekIsikla(y, V, L, isikRengi, T, desen)       T: çözgü yönü
     vec3 kkIpekOrtam(y, V, T, desen)
     vec3 kkOrtamIsik(y, V)     ortam (yaygın + yansıma) + y.isima
     vec3 kkArkaIsik(y, isikRengi)   ince malzeme arkadan aydınlanınca
     vec3 kkOrtam(yon, puruz)        3 yumuşak kutulu stüdyo yansıması
     Ortam uniform'ları: kkOUst, kkOUfuk, kkOAlt (vec3) ve üçer elemanlı
     kkOYon[] (yön), kkORenk[] (HDR renk), kkOBoy[] (yarı en, yarı boy, dönüş).
     Dünya uzayında çalışır; teğet uzayla dünya aynıysa (düz ekran) hazırdır.

   Doku uniform'ları: kk<Ad>R renk (sRGB→doğrusal), kk<Ad>N normal.rgb +
     yükseklik.a; <Ad>: Kemik Pas Bambu Kil Toprak Kagit. Ortak: kkGurultuA,
     kkGurultuB. Dokular aynı nesnedir; sonradan yüklenirse yerinde dolar.

   2) 3B NESNELER
   ---------------------------------------------------------------------
     const m = KK.malzeme.fiziksel('bronz', { olcek:.5, yas:0 });
     m.yas = .7;                       // canlı; c.canlandir(m,{yas:1},4) olur
     Ortak seçenekler:
       olcek     1 döşemenin nesne birimi (vars. 1)
       uzay      'nesne' (vars.) | 'dunya'
       eksen     'y' (vars.) | 'x' | 'z': bambu lifi / toprak tabaka dikeyi
       kose      köşe verisi: {ao:'nitelikAdı', asinma:'…', girinti:'…'}  (float)
                 KK.yontu ağları için: kose:{ao:'ao'}
                 ya da 'renk': color.r=ao, .g=asinma, .b=girinti
       egrilik   0..1, ekran türevinden köşe aşınması/oyuk kiri (vars. 0)
       ornek     true: InstancedMesh'te her örnek dokunun başka yerini alır (vars.)
       isi       0..1 akkor (kızıl → ergimiş); bronz dökümü, kor kemik
       toz       0..1 yukarı bakan yüzeye lös tozu; tozRenk
       kabartma  doku normalinin gücü (vars. 1)
       ek        MeshPhysicalMaterial'e olduğu gibi geçen alanlar
     bronz: yas · kemik: yanik · bambu: taze · kil: boya, boyaMiktari ·
     ipek: renk, desenRenk, desen(Texture), iplik (uv başına) — ipek uv ister.
     kil + InstancedMesh.setColorAt → örnek rengi boya rengi olur.
     Canlı alanlar: yas yanik taze boya boyaMiktari isi toz kabartma olcek desenGuc.
     clone() KULLANMA; aynı seçeneklerle fiziksel()'i yeniden çağır (program paylaşılır).

   3) scene.environment = KK.malzeme.ortam(renderer, 'studyo'|'gunisigi'|'magara'|'safak')
   4) const {renk,yukseklik,normal} = await KK.doku('kemik')   (normal.a = yükseklik)
   ===================================================================== */
(function () {
  'use strict';
  var KK = (window.KK = window.KK || {});
  KK.dokuVeri = KK.dokuVeri || {};
  var M = (KK.malzeme = KK.malzeme || {});

  /* ---------------------------------------------------------------- *
   *  DOKULAR
   * ---------------------------------------------------------------- */
  // normal eğim gücü: yükseklik 0..1 iken 1 döşemedeki piksel başına
  var EGIM = { kemik: .75, pas: 1.3, bambu: .85, kil: 1.3, toprak: 1.9, kagit: .36 };
  var onbellek = {}, sozler = {};

  function ayarla(t, srgb) {
    var T = THREE;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t;
  }
  function yuva(ad) { // dokunun kalıcı nesneleri; veri gelince içi değişir
    if (onbellek[ad]) return onbellek[ad];
    var T = THREE, k = document.createElement('canvas'); k.width = k.height = 2;
    var g = k.getContext('2d'); g.fillStyle = '#8a8072'; g.fillRect(0, 0, 2, 2);
    var d = {
      renk: ayarla(new T.Texture(k), true),
      normal: ayarla(new T.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1), false),
      yukseklik: ayarla(new T.DataTexture(new Uint8Array([128]), 1, 1, T.RedFormat), false)
    };
    d.renk.name = ad + ' renk'; d.normal.name = ad + ' normal'; d.yukseklik.name = ad + ' yukseklik';
    return (onbellek[ad] = d);
  }
  function doldur(t, resim) { t.dispose(); t.image = resim; t.needsUpdate = true; }

  function resimYukle(uri) {
    return new Promise(function (c, r) {
      var im = new Image();
      im.onload = function () { c(im); }; im.onerror = function () { r(new Error('doku çözülemedi')); };
      im.src = uri;
    });
  }

  // Ağır hesaplar işçide (js/isci.js): tarayıcı burada donmaz
  var ISCI = KK.isci, YAP = ISCI.YAP;
  // {px: RGBA baytlar, w, h, egim} → {N: normal + yükseklik, Y: yükseklik}; satırlar çevrilir (v yukarı), 3x3 yumuşatılır
  ISCI.tanimla('dokuHesap', function (g) {
    var px = g.px, w = g.w, h = g.h, ham = new Float32Array(w * h), y, x, i, a, b, c, l, r;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) ham[(h - 1 - y) * w + x] = px[(y * w + x) * 4] / 255;
    var H = new Float32Array(w * h), mx = w - 1, my = h - 1;
    for (y = 0; y < h; y++) {
      a = ((y - 1) & my) * w; b = y * w; c = ((y + 1) & my) * w;
      for (x = 0; x < w; x++) { l = (x - 1) & mx; r = (x + 1) & mx; H[b + x] = (ham[b + x] * 4 + (ham[b + l] + ham[b + r] + ham[a + x] + ham[c + x]) * 2 + ham[a + l] + ham[a + r] + ham[c + l] + ham[c + r]) / 16; }
    }
    var N = new Uint8Array(w * h * 4), Y = new Uint8Array(w * h), s = g.egim * (w / 1024);
    for (y = 0; y < h; y++) {
      a = ((y - 1) & my) * w; b = y * w; c = ((y + 1) & my) * w;
      for (x = 0; x < w; x++) {
        l = (x - 1) & mx; r = (x + 1) & mx;
        var dx = ((H[b + r] - H[b + l]) * 2 + H[a + r] - H[a + l] + H[c + r] - H[c + l]) * s;
        var dy = ((H[c + x] - H[a + x]) * 2 + H[c + l] - H[a + l] + H[c + r] - H[a + r]) * s;
        var q = 127.5 / Math.sqrt(dx * dx + dy * dy + 1); i = (b + x) * 4;
        N[i] = 128 - dx * q; N[i + 1] = 128 - dy * q; N[i + 2] = 127.5 + q;
        Y[b + x] = N[i + 3] = H[b + x] * 255 + .5;
      }
    }
    return { N: N, Y: Y, w: w, h: h };
  });
  // {renk, yukseklik: data URI, egim} → {resim: çevrilmiş ImageBitmap, N, Y, w, h}
  ISCI.tanimla('dokuCoz', async function (g) {
    var coz = function (u, sec) { var b = atob(u.slice(u.indexOf(',') + 1)), n = b.length, d = new Uint8Array(n); for (var i = 0; i < n; i++) d[i] = b.charCodeAt(i); return createImageBitmap(new Blob([d], { type: /^data:([^;,]+)/.exec(u)[1] }), sec); };
    var im = await Promise.all([coz(g.renk, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), coz(g.yukseklik, { colorSpaceConversion: 'none' })]);
    var w = im[1].width, h = im[1].height, x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); x.drawImage(im[1], 0, 0); im[1].close();
    return Object.assign(YAP.dokuHesap({ px: x.getImageData(0, 0, w, h).data, w: w, h: h, egim: g.egim }), { resim: im[0] });
  });

  KK.doku = function (ad) {
    if (ad === 'bronz') ad = 'pas';
    if (sozler[ad]) return sozler[ad];
    if (ad === 'gurultu') return (sozler[ad] = gurultuKur());
    var v = KK.dokuVeri[ad];
    if (!v) return Promise.reject(new Error('doku yok: ' + ad));
    var d = yuva(ad), egim = EGIM[ad] || 3;
    return (sozler[ad] = (async function () {
      var s;
      try { s = await ISCI.yap('dokuCoz', { renk: v.renk, yukseklik: v.yukseklik, egim: egim }); } catch (e) { // ImageBitmap seçenekleri yoksa <img> ile
        var ik = await Promise.all([resimYukle(v.renk), resimYukle(v.yukseklik)]), k = document.createElement('canvas'), w = (k.width = ik[1].naturalWidth), h = (k.height = ik[1].naturalHeight), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(ik[1], 0, 0);
        s = Object.assign(await ISCI.yap('dokuHesap', { px: g.getImageData(0, 0, w, h).data, w: w, h: h, egim: egim }), { resim: ik[0] });
      }
      d.renk.flipY = typeof ImageBitmap === 'undefined' || !(s.resim instanceof ImageBitmap);
      doldur(d.renk, s.resim); doldur(d.normal, { data: s.N, width: s.w, height: s.h }); doldur(d.yukseklik, { data: s.Y, width: s.w, height: s.h });
      return d;
    })());
  };

  /* Döşenir yardımcı gürültü (RGBA16F, 512²)
     A: r = yumuşak gürültü, eşit dağılımlı 0..1 · g,b = ∂r/∂u, ∂r/∂v · a = ince gürültü 0..1
     B: r = hücre sınırına uzaklık (hücre birimi, 14x14 hücre) · g,b = türevi · a = hücre kimliği 0..1 */
  function gurultuYuva() {
    if (onbellek.gurultu) return onbellek.gurultu;
    var T = THREE, hf = T.DataUtils.toHalfFloat;
    function bos(v) { return ayarla(new T.DataTexture(new Uint16Array(v.map(hf)), 1, 1, T.RGBAFormat, T.HalfFloatType), false); }
    var d = { A: bos([.5, 0, 0, .5]), B: bos([.3, 0, 0, .5]) };
    d.A.anisotropy = d.B.anisotropy = 4; d.A.name = 'kk gurultu A'; d.B.name = 'kk gurultu B';
    return (onbellek.gurultu = d);
  }
  ISCI.tanimla('gurultu', function () {
    function karma(x, y, t) {
      var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(t | 0, 1274126177);
      h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
    }
    var n = 512, x, y, i, sonuc = {};
    function oktav(cik, per, guc, toh) { // periyodik gradyan gürültüsü
      var gx = new Float32Array(per * per), gy = new Float32Array(per * per);
      for (var j = 0; j < per * per; j++) { var a = karma(j % per, (j / per) | 0, toh) * 6.2831853; gx[j] = Math.cos(a); gy[j] = Math.sin(a); }
      for (var y = 0; y < n; y++) {
        var fy = y / n * per, iy = fy | 0; fy -= iy; var iy1 = (iy + 1) % per, uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
        for (var x = 0; x < n; x++) {
          var fx = x / n * per, ix = fx | 0; fx -= ix; var ix1 = (ix + 1) % per, ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
          var p = iy * per + ix, q = iy * per + ix1, r = iy1 * per + ix, s = iy1 * per + ix1;
          var a0 = gx[p] * fx + gy[p] * fy, b0 = gx[q] * (fx - 1) + gy[q] * fy, c0 = gx[r] * fx + gy[r] * (fy - 1), d0 = gx[s] * (fx - 1) + gy[s] * (fy - 1);
          var e = a0 + (b0 - a0) * ux; cik[y * n + x] += (e + (c0 + (d0 - c0) * ux - e) * uy) * guc;
        }
      }
    }
    function esitle(a) { // dağılımı eşitle: eşik = kaplanan alan
      var lo = 1e9, hi = -1e9, B = 4096, k = new Float64Array(B + 1), i;
      for (i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
      var s = (B - 1) / (hi - lo); for (i = 0; i < a.length; i++) k[((a[i] - lo) * s | 0) + 1]++;
      for (i = 1; i <= B; i++) k[i] += k[i - 1];
      for (i = 0; i < a.length; i++) { var t = (a[i] - lo) * s, j = t | 0; a[i] = (k[j] + (k[j + 1] - k[j]) * (t - j)) / a.length; }
    }
    function yaz(ad, r, son, guc) { // r + türev + son kanal
      var o = new Float32Array(n * n * 4);
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var i = y * n + x, dx = (r[y * n + ((x + 1) & 511)] - r[y * n + ((x + 511) & 511)]) * n / 2, dy = (r[((y + 1) & 511) * n + x] - r[((y + 511) & 511) * n + x]) * n / 2;
        o[i * 4] = r[i]; o[i * 4 + 1] = dx * guc; o[i * 4 + 2] = dy * guc; o[i * 4 + 3] = son[i];
      }
      sonuc[ad] = YAP.yarim(o);
    }
    var a = new Float32Array(n * n), b = new Float32Array(n * n);
    [[3, 1], [6, .62], [12, .42], [24, .28], [48, .17], [96, .09]].forEach(function (o, i) { oktav(a, o[0], o[1], 11 + i); });
    esitle(a);
    [[34, 1], [68, .7], [136, .45]].forEach(function (o, i) { oktav(b, o[0], o[1], 31 + i); });
    esitle(b); yaz('A', a, b, 1); 
    // hücre sınırına gerçek uzaklık
    var P = 14, ox = new Float32Array(P * P), oy = new Float32Array(P * P), kim = new Float32Array(P * P);
    for (i = 0; i < P * P; i++) { ox[i] = .12 + .76 * karma(i % P, (i / P) | 0, 71); oy[i] = .12 + .76 * karma(i % P, (i / P) | 0, 72); kim[i] = karma(i % P, (i / P) | 0, 73); }
    var md = new Float32Array(n * n), id = new Float32Array(n * n);
    for (y = 0; y < n; y++) {
      for (x = 0; x < n; x++) {
        // sınırı hafif dalgalandır, düz kenarlı çokgen kalmasın
        var wx = (b[((y * 3 + 40) & 511) * n + ((x * 3) & 511)] - .5) * .1 + (a[((y * 2 + 90) & 511) * n + ((x * 2 + 17) & 511)] - .5) * .5, wy = (b[((y * 3) & 511) * n + ((x * 3 + 80) & 511)] - .5) * .1 + (a[((y * 2 + 300) & 511) * n + ((x * 2 + 170) & 511)] - .5) * .5;
        var fx = x / n * P + wx + P, fy = y / n * P + wy + P, ix = Math.floor(fx), iy = Math.floor(fy); fx -= ix; fy -= iy;
        var en = 9, mx = 0, my = 0, mi = 0, u, v, k, rx, ry, dd;
        for (v = -1; v <= 1; v++) for (u = -1; u <= 1; u++) { k = ((iy + v) % P) * P + (ix + u) % P; rx = u + ox[k] - fx; ry = v + oy[k] - fy; dd = rx * rx + ry * ry; if (dd < en) { en = dd; mx = rx; my = ry; mi = k; } }
        var sn = 9;
        for (v = -2; v <= 2; v++) for (u = -2; u <= 2; u++) { k = ((iy + v + P) % P) * P + (ix + u + P) % P; rx = u + ox[k] - fx; ry = v + oy[k] - fy; var ex = rx - mx, ey = ry - my, el = ex * ex + ey * ey; if (el > 1e-5) { dd = ((mx + rx) * .5 * ex + (my + ry) * .5 * ey) / Math.sqrt(el); if (dd < sn) sn = dd; } }
        md[y * n + x] = Math.max(0, sn); id[y * n + x] = kim[mi];
      }
    }
    yaz('B', md, id, 1);
    return sonuc;
  });
  async function gurultuKur() {
    var d = gurultuYuva(), s = await ISCI.yap('gurultu', {});
    doldur(d.A, { data: s.A, width: 512, height: 512 }); doldur(d.B, { data: s.B, width: 512, height: 512 });
    return d;
  }

  /* ---------------------------------------------------------------- *
   *  GLSL
   * ---------------------------------------------------------------- */
  var G = {};
  G.cekirdek = /* glsl */`
#ifndef KK_MALZEME_CEKIRDEK
#define KK_MALZEME_CEKIRDEK
struct KKYuzey { vec3 renk; float puruz; float metal; vec3 normal; float ao; float gecirgen; vec3 isima; };
uniform highp sampler2D kkGurultuA; // r yumuşak, gb türev, a ince
uniform highp sampler2D kkGurultuB; // r çatlak uzaklığı, gb türev, a hücre
vec2 kkmDx, kkmDy, kkmKay = vec2(0.);
void kkTurev(vec2 dx, vec2 dy){ kkmDx = dx; kkmDy = dy; }
void kkmTurevAl(vec2 uv){ kkmDx = dFdx(uv); kkmDy = dFdy(uv); }
vec4 kkmGA(vec2 uv, float s){ return textureGrad(kkGurultuA, uv*s, kkmDx*s, kkmDy*s); }
vec4 kkmGB(vec2 uv, float s){ return textureGrad(kkGurultuB, uv*s, kkmDx*s, kkmDy*s); }
vec4 kkmGA2(vec2 uv, vec2 s){ return textureGrad(kkGurultuA, uv*s, kkmDx*s, kkmDy*s); }
// yalnız iri dalgalar (ince oktavlar mip ile süzülür): el işi yüzeyin salınımı
vec4 kkmGYum(vec2 uv, float s){ vec2 m = vec2(.0125, 0.); return textureGrad(kkGurultuA, uv*s, max(m.xy, abs(kkmDx*s)), max(m.yx, abs(kkmDy*s))); }
float kkmSat(float x){ return clamp(x, 0., 1.); }
float kkmLum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
// 1: doku piksel piksel yeter, 0..: yakın plan (ayrıntı katmanı açılır)
float kkmYakin(){ return 1. - smoothstep(.22, 1.05, max(length(kkmDx), length(kkmDy))*1024.); }

mat2 kkmDonTers(mat2 m){ return transpose(m)*(1./dot(m[0],m[0])); }
struct KKmOrnek { vec3 renk; vec3 n; float h; float cukur; };
/* Tekrarı kıran örnekleme: yavaş bir gürültü dokunun hangi kaymasının
   kullanılacağını seçer, geçişte yüksek olan yüzey üstte kalır.
   eksen: kaymanın izinli yönleri, gs: seçici gürültünün ölçeği */
KKmOrnek kkmOrnekle(sampler2D R, sampler2D N, vec2 uv, vec2 eksen, vec2 gs, mat2 don, float guc){
  float k = textureGrad(kkGurultuA, uv*gs + .37, kkmDx*gs, kkmDy*gs).r*5.;
  float i = floor(k), f = k - i;
  vec2 oa = fract(sin(vec2(3.1,7.7)*(i+1.))*43.17)*eksen, ob = fract(sin(vec2(3.1,7.7)*(i+2.))*43.17)*eksen;
  vec4 n = textureGrad(N, uv+oa, kkmDx, kkmDy); vec3 c = textureGrad(R, uv+oa, kkmDx, kkmDy).rgb;
  kkmKay = oa;
  if (f > .5) {
    vec4 nb = textureGrad(N, uv+ob, kkmDx, kkmDy); vec3 cb = textureGrad(R, uv+ob, kkmDx, kkmDy).rgb;
    float t = smoothstep(.66, .84, f + (nb.a - n.a)*.35);
    n = mix(n, nb, t); c = mix(c, cb, t); if (t > .5) kkmKay = ob;
  }
  KKmOrnek o; o.renk = c; o.h = n.a;
  // geniş ortalamaya göre çukurluk
  float r = max(.02, max(length(kkmDx), length(kkmDy))*8.);
  float hb = textureGrad(N, uv+kkmKay, vec2(r,0.), vec2(0.,r)).a;
  o.cukur = clamp((hb - n.a)*3.2, 0., 1.);
  vec3 nn = n.rgb*2. - 1.; nn.xy *= guc;
  float y = kkmYakin();
  if (y > .01) { // yakın planda daha ince ikinci kat
    vec4 d = textureGrad(N, don*uv + .21, don*kkmDx, don*kkmDy);
    nn.xy += (kkmDonTers(don)*(d.rg*2. - 1.))*guc*.55*y;
    o.renk *= 1. + (d.a - hb)*.5*y; o.h += (d.a - .5)*.18*y;
  }
  o.n = normalize(vec3(nn.xy, max(nn.z, .05)));
  return o;
}
KKYuzey kkmBos(){ return KKYuzey(vec3(.5), .6, 0., vec3(0.,0.,1.), 1., 0., vec3(0.)); }
KKYuzey kkKaristir(KKYuzey a, KKYuzey b, float t){
  return KKYuzey(mix(a.renk,b.renk,t), mix(a.puruz,b.puruz,t), mix(a.metal,b.metal,t), normalize(mix(a.normal,b.normal,t)), mix(a.ao,b.ao,t), mix(a.gecirgen,b.gecirgen,t), mix(a.isima,b.isima,t));
}
void kkEgimle(inout KKYuzey y, vec2 egim){ // sahne kabartması + malzeme normali (RNM)
  vec3 t = normalize(vec3(-egim, 1.)) + vec3(0.,0.,1.), u = y.normal*vec3(-1.,-1.,1.);
  y.normal = normalize(t*dot(t,u)/t.z - u);
}
vec3 kkTegetten(vec3 nT, vec3 N, vec3 poz, vec2 uv){
  vec3 a = dFdx(poz), b = dFdy(poz); vec2 s = dFdx(uv), t = dFdy(uv);
  vec3 bp = cross(b, N), ap = cross(N, a), T = bp*s.x + ap*t.x, B = bp*s.y + ap*t.y;
  float m = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20));
  return normalize(T*m*nT.x + B*m*nT.y + N*nT.z);
}
// akkor renk (HDR): .2 koyu kızıl · .5 turuncu · .8 altın · 1 sarı-beyaz
vec3 kkAkkor(float t){ t = kkmSat(t); return exp2(vec3(0.,-2.5,-6.)*(1.55 - t*1.2))*pow(t, 2.7)*7.; }
// yüzeyi ısıt; kkXxx()'ten hemen sonra. 1: ergimiş, düşükte kabuk kararır, oyuk sıcak kalır
void kkIsit(inout KKYuzey y, float s, vec2 uv){
  if (s <= .001) return;
  vec4 g = kkmGA(uv, .55), z = kkmGA(uv, 2.7); float k = smoothstep(.30,.78, g.r*.65 + z.r*.35);
  float t = s*mix(1.12, mix(.40,.68,s), k) + (1.-y.ao)*.12*s;
  y.isima += kkAkkor(t)*(1. - .35*k*(1.-s));
  y.renk *= 1. - .8*smoothstep(0.,.5,s); y.puruz = mix(y.puruz, mix(.75,.12,smoothstep(.6,1.,s)), smoothstep(0.,.35,s));
  y.normal = normalize(vec3(mix(y.normal.xy, -kkmGYum(uv,.55).gb*.02, smoothstep(.6,1.,s)), max(y.normal.z,.2)));
}
float kkMikroGolge(sampler2D N, vec2 uv, vec3 L, float derinlik){
  vec2 p = uv + kkmKay, a = L.xy/max(L.z, .08)*derinlik; float h = textureGrad(N, p, kkmDx, kkmDy).a, g = 0.;
  for (int i = 1; i <= 6; i++) { float t = float(i)/6.; t *= t; g = max(g, textureGrad(N, p + a*t, kkmDx, kkmDy).a - h - t); }
  return 1. - smoothstep(.03, .45, g)*.7;
}
#endif
`;

  G.kemik = /* glsl */`
#ifndef KK_KEMIK
#define KK_KEMIK
uniform sampler2D kkKemikR, kkKemikN;
KKYuzey kkmKemik(vec2 uv, float yanik, float girinti, float asinma){
  KKmOrnek o = kkmOrnekle(kkKemikR, kkKemikN, uv, vec2(1.), vec2(.17,.23), mat2(4.1,1.3,-1.3,4.1), .8);
  vec4 g = kkmGA(uv, .31), g2 = kkmGA(uv, 1.7);
  vec3 c = o.renk;
  float leke = kkmSat(1.25 - kkmLum(c)*1.75);
  c *= mix(vec3(1.0,.95,.85), vec3(.86,.70,.50), smoothstep(.40,1.,g.r)); // geniş, yumuşak toprak boyası
  // kir: gözeneklerde ve oyuklarda
  float kir = kkmSat(girinti*(.55 + .75*g2.r) + o.cukur*.22 - asinma*.6);
  c = mix(c, c*vec3(.36,.225,.13) + vec3(.012,.006,.002), kir);
  c = mix(c, c*1.1 + .03, asinma*.35);
  float cila = kkmSat(.85 - leke*.55 - o.cukur - girinti*.5 + asinma*.3 + (g2.a-.5)*.25);
  float p = mix(.62, .19, cila), gec = .85*(1. - kir*.55), ao = 1. - o.cukur*.35;
  vec3 n = normalize(vec3(o.n.xy - kkmGYum(uv,.7).gb*.010, o.n.z));
  // yanma
  float y = yanik + (g2.r-.5)*.24*smoothstep(0.,.15,yanik)*(1.-smoothstep(.9,1.,yanik)) + (o.cukur-.15)*.12*yanik;
  if (y > .004) {
    vec4 b = kkmGB(uv, .85);
    float catlak = (1. - smoothstep(.012, .05, b.r + (g2.a-.5)*.03))*smoothstep(.45,.75,y);
    c = mix(c, c*vec3(.80,.52,.27), smoothstep(.0,.3,y));
    c = mix(c, vec3(.085,.034,.014)*(.5+o.h), smoothstep(.22,.5,y));
    c = mix(c, vec3(.011,.0095,.0095)*(.5+o.h), smoothstep(.46,.64,y));
    vec3 kul = mix(vec3(.24,.26,.29), vec3(.47,.46,.44), smoothstep(.3,.8,g2.r + (y-.9)*2.))*(.55+.55*o.h);
    c = mix(c, kul, smoothstep(.80,.96,y));
    c *= 1. - catlak*.85; ao *= 1. - catlak*.6;
    p = mix(p, .9, smoothstep(.3,.6,y)); p = mix(p, .5, smoothstep(.5,.62,y)*(1.-smoothstep(.66,.8,y))*.6);
    n = normalize(n + vec3(-b.gb/14.*.8*catlak, 0.)); gec *= 1. - smoothstep(.1,.5,y);
  }
  return KKYuzey(c, p, 0., n, ao, gec, vec3(0.));
}
KKYuzey kkKemik(vec2 uv, float yanik, float girinti){ kkmTurevAl(uv); return kkmKemik(uv, yanik, girinti, 0.); }
KKYuzey kkKemik(vec2 uv){ return kkKemik(uv, 0., 0.); }
#endif
`;

  G.bronz = /* glsl */`
#ifndef KK_BRONZ
#define KK_BRONZ
uniform sampler2D kkPasR, kkPasN;
KKYuzey kkmBronz(vec2 uv, float yas, float girinti, float asinma){
  KKmOrnek o = kkmOrnekle(kkPasR, kkPasN, uv, vec2(1.), vec2(.15,.19), mat2(3.7,1.9,-1.9,3.7), 1.);
  vec4 a = kkmGA(uv, .43), b = kkmGA(uv, 1.9), z = kkmGA(uv, 5.3);
  // paslanma sırası 0..1: önce oyuk ve gözenek, en son aşınan köşe
  float sira = a.r*.42 + b.r*.26 + (1.-z.a)*.08 + .24*kkmSat(1. - o.cukur*1.6) - girinti*.75 + asinma*.85;
  sira = max(sira*.9 + .04, .012*(1.-girinti));
  vec2 egim = -(a.gb*.43*.42 + b.gb*1.9*.26)*.9;  // sırası gelen yüzey yüksek
  float d = yas*1.30 - .13 - sira;                // >0: pas buraya ulaştı
  float karar = kkmSat(smoothstep(.02,.42,yas)*.78 + smoothstep(-.40, .02, d)*.6*smoothstep(0.,.12,yas) - asinma*.25);
  float kup   = smoothstep(-.10, .0, d + (z.a-.5)*.05);
  float yes   = smoothstep(.035, .10, d + (o.h-.5)*.10 + (z.a-.5)*.04);
  float toz   = yes*(1. - smoothstep(.08, .24, d));

  // yeni döküm: altınsı, elde perdahlanmış
  float cizik = kkmGA2(uv + b.gb*.0006, vec2(.9,17.)).a*.6 + kkmGA2(uv.yx, vec2(1.3,13.)).a*.4;
  vec3 met = mix(vec3(.96,.575,.205), vec3(.90,.475,.145), a.r);
  met = mix(met, mix(vec3(.46,.235,.092), vec3(.27,.125,.055), b.r), karar*.9);
  met = mix(met, met*vec3(.55,.47,.42), kkmSat(o.cukur*.6*(.3+karar) + girinti*.7*smoothstep(.0,.2,yas+.08)));
  float mp = .13 + cizik*.09 + b.r*.06 + o.cukur*.10 + karar*.20 - asinma*.05;
  vec3 mn = normalize(vec3(o.n.xy*mix(.055,.42,karar) - kkmGYum(uv,.5).gb*.0110 - b.gb*.0004, 1.));

  // kuprit: kızıl kahve ara kat
  vec3 kupr = mix(vec3(.105,.030,.017), vec3(.20,.075,.032), z.r)*(.65+.7*o.h);
  vec3 c = mix(met, kupr, kup*.93); float m = 1. - kup*.88; float p = mix(mp, .62, kup);

  // malakit + azurit
  vec3 pc = o.renk;
  float ciplak = smoothstep(.0,.045, pc.r - pc.g*.98)*smoothstep(.62,.35,o.h); // dokudaki çıplak metal
  pc = mix(pc, vec3(.27,.46,.33)*(.55+.8*o.h), toz*.62);                      // taze, tozlu açık yeşil sınır
  pc *= mix(.8, 1.16, b.r);
  pc = mix(pc, pc*vec3(.62,.60,.52), kkmSat(girinti*.55 + o.cukur*.7));       // oyukta toprak
  float pp = mix(.27, .86, smoothstep(.48,.70,o.h + (b.a-.5)*.2)); pp = mix(pp, .92, toz);
  c = mix(c, pc, yes); m = mix(m, ciplak*.45*(1.-toz), yes); p = mix(p, pp, yes);
  // aşınan köşede el değmiş koyu metal parlar
  float el = smoothstep(.35,.85, asinma + (b.r-.5)*.5)*smoothstep(.2,.8,yas)*(1.-girinti);
  c = mix(c, vec3(.42,.235,.095)*(.7+.5*o.h), el*.8); m = mix(m, 1., el*.8); p = mix(p, .36, el*.7);

  float kenar = kup*(1.-smoothstep(.0,.16,d));                                 // pas adasının kabaran sınırı
  vec3 n = normalize(vec3(mix(mn.xy, o.n.xy*.85 - kkmGYum(uv,.5).gb*.012, max(kup*.7,yes)) - egim*kenar*.16, 1.));
  float ao = 1. - o.cukur*mix(.25,.6,yes) - (1.-smoothstep(.0,.05,abs(d-.02)))*.25*yes;
  return KKYuzey(c, clamp(p,.12,1.), m, n, kkmSat(ao), 0., vec3(0.));
}
KKYuzey kkBronz(vec2 uv, float yas, float girinti, float asinma){ kkmTurevAl(uv); return kkmBronz(uv, yas, girinti, asinma); }
KKYuzey kkBronz(vec2 uv, float yas){ return kkBronz(uv, yas, 0., 0.); }
#endif
`;

  G.bambu = /* glsl */`
#ifndef KK_BAMBU
#define KK_BAMBU
uniform sampler2D kkBambuR, kkBambuN;
KKYuzey kkmBambu(vec2 uv, float taze, float girinti, float asinma){
  KKmOrnek o = kkmOrnekle(kkBambuR, kkBambuN, uv, vec2(1.), vec2(.31,.055), mat2(4.7,0.,0.,1.6), .85);
  vec4 g = kkmGA2(uv, vec2(.35,.13)), lif = kkmGA2(uv, vec2(7.3,.21)), ince = kkmGA2(uv, vec2(23.,.8));
  vec3 c = o.renk*mix(.90,1.10,g.r)*mix(.95,1.05,lif.a);
  float kir = kkmSat(girinti*.9 + o.cukur*.45);
  c = mix(c, c*vec3(.42,.30,.19), kir);
  float p = mix(.44,.70, kkmSat(o.cukur*1.5 + g.r*.4)), gec = .28;
  vec3 n = o.n;
  if (taze > .001) { // yeşil dış kabuk: mumlu, boyuna ince damarlı, ağımsı beyaz pus
    vec3 yes = mix(vec3(.155,.285,.045), vec3(.34,.44,.10), g.r*.7 + lif.r*.3);
    yes = mix(yes, vec3(.44,.46,.13), smoothstep(.55,1.,g.r)*.5);
    yes *= mix(.86,1.1,ince.a)*(1. - .35*o.cukur);
    float pus = smoothstep(.55,.95, kkmGA2(uv, vec2(1.7,.35)).r)*.17;
    yes = mix(yes, vec3(.50,.58,.46), pus);
    yes = mix(yes, vec3(.09,.10,.03), kkmSat(girinti*.8));
    c = mix(c, yes, taze); p = mix(p, .27 + pus*.7 + ince.a*.09, taze);
    n = normalize(mix(n, vec3(o.n.xy*.28 + vec2(-ince.g*.00035, 0.), 1.), taze)); gec = mix(gec, .42, taze);
  }
  return KKYuzey(c, p, 0., n, 1. - o.cukur*.5, gec, vec3(0.));
}
KKYuzey kkBambu(vec2 uv, float taze, float girinti){ kkmTurevAl(uv); return kkmBambu(uv, taze, girinti, 0.); }
KKYuzey kkBambu(vec2 uv){ return kkBambu(uv, 0., 0.); }
#endif
`;

  G.kil = /* glsl */`
#ifndef KK_KIL
#define KK_KIL
uniform sampler2D kkKilR, kkKilN;
KKYuzey kkmKil(vec2 uv, vec3 boya, float miktar, float girinti, float asinma){
  KKmOrnek o = kkmOrnekle(kkKilR, kkKilN, uv, vec2(1.), vec2(.16,.21), mat2(3.9,1.7,-1.7,3.9), 1.);
  vec4 a = kkmGA(uv, .55);
  vec3 c = o.renk*mix(.86,1.14,a.r);
  // oyukta lös, sırtta aşınma
  float los = kkmSat(girinti*.8 + o.cukur*.35 - .1);
  c = mix(c, vec3(.44,.315,.195)*(.6+.6*o.h), los*.5);
  c = mix(c, c*1.16 + .012, asinma*.5);
  float p = .86 - .12*smoothstep(.5,.8,o.h) - asinma*.12, ao = 1. - o.cukur*.6;
  vec3 n = o.n;
  if (miktar > .001) {
    vec4 b = kkmGA(uv, 2.3), k = kkmGB(uv, .62), k2 = kkmGB(uv + .31, 1.9), z = kkmGA(uv, 6.1);
    // dayanım alanı: yüksek = boya en son dökülür
    float dy = a.r*.50 + b.r*.22 + k.a*.16 + k2.a*.09 + o.cukur*.10 + girinti*.22 - asinma*.55;
    vec2 gr = a.gb*.55*.50 + b.gb*2.3*.22;               // alanın uv türevi (hücre sıçramaları hariç)
    float e = mix(1.12, -.02, pow(miktar, .9));
    float s = dy - e;                                     // >0 boyalı
    float u = s/max(length(gr), .35);                     // kenara yaklaşık uzaklık (uv)
    float en = .0015 + length(kkmDx) + length(kkmDy);     // kenar yumuşaklığı
    float B = smoothstep(-en*.35, en*.35, u);
    // lak astarı: boyanın altından bir parmak taşan koyu kahve kat
    float lak = smoothstep(-.055, -.045, s + (z.r-.5)*.05 + (k2.a-.5)*.05)*step(.12, fract(k.a*7.3));
    float lakC = smoothstep(.0,.02,k2.r);
    c = mix(c, vec3(.050,.027,.016)*(.6+.8*o.h), lak*(.5+.5*lakC)*.88); p = mix(p, .48, lak*.8);
    // boya katı: kalkmış pullar, kılcal çatlak, solma
    float kal = smoothstep(.55,.95,k.a)*(1.-miktar*.6);   // kalkık pul
    float cat = (1. - smoothstep(.0,.022 + kal*.02, k.r + (z.a-.5)*.03))*smoothstep(.98,.80,miktar + (a.r-.5)*.3);
    float cat2 = (1. - smoothstep(.0,.028, k2.r + (z.a-.5)*.04))*smoothstep(.35,.7,b.r)*.7*smoothstep(1.02,.9,miktar);
    vec3 bc = boya*(.80 + .28*b.r + .14*(z.a-.5) + .30*(o.h-.5));
    bc = mix(bc, vec3(kkmLum(bc))*1.05 + .02, .18*a.r + .12*(1.-miktar));
    bc = mix(bc, bc*.6 + vec3(.11,.078,.048), smoothstep(.45,.9,z.r*.4 + o.cukur*.7 + girinti*.5)*.6);
    float kenar = exp(-max(u,0.)/.0045), dis = exp(-max(-u,0.)/.0065);
    bc = mix(bc, vec3(.66,.61,.52), smoothstep(.45,.95,kenar)*(.25+.45*z.r));               // astarın açık kırığı
    float par = B*(1. - max(cat, cat2));
    c = mix(c, bc, par);
    c *= 1. - (1.-B)*dis*.62;                                                       // kıvrığın altına düşen gölge
    c = mix(c, c*.28, max(cat, cat2*.8)*B);
    ao *= 1. - (1.-B)*dis*.5 - max(cat,cat2)*B*.35;
    p = mix(p, .60 + .18*z.a, par);
    vec2 yon = gr/max(length(gr), 1e-4);
    vec2 pn = o.n.xy*.45 + yon*kenar*1.15 + k.gb/14.*(exp(-k.r/.07)*(.18+.55*kal)) - b.gb*.004;
    n = normalize(vec3(mix(o.n.xy - yon*dis*.35*(1.-B), pn, B), 1.));
  }
  return KKYuzey(c, p, 0., n, kkmSat(ao), 0., vec3(0.));
}
KKYuzey kkKil(vec2 uv, vec3 boya, float boyaMiktari, float girinti, float asinma){ kkmTurevAl(uv); return kkmKil(uv, boya, boyaMiktari, girinti, asinma); }
KKYuzey kkKil(vec2 uv, vec3 boya, float boyaMiktari){ return kkKil(uv, boya, boyaMiktari, 0., 0.); }
KKYuzey kkKil(vec2 uv){ return kkKil(uv, vec3(0.), 0., 0., 0.); }
#endif
`;

  G.toprak = /* glsl */`
#ifndef KK_TOPRAK
#define KK_TOPRAK
uniform sampler2D kkToprakR, kkToprakN;
KKYuzey kkmToprak(vec2 uv, float girinti, float asinma){
  vec4 g = kkmGA2(uv, vec2(.11,.23));
  vec2 q = uv + vec2(0., (g.r-.5)*.035);                                 // tabakalar cetvelle çizilmiş gibi durmasın
  KKmOrnek o = kkmOrnekle(kkToprakR, kkToprakN, q, vec2(1.,0.), vec2(.27,.031), mat2(3.6,1.1,-1.1,3.6), 1.15);
  vec4 b = kkmGA(uv, .37), s = kkmGA2(uv, vec2(1.1,.12));
  vec3 c = o.renk*mix(.80,1.20,b.r);
  c = mix(c, c*vec3(.80,.74,.70), smoothstep(.62,.95,s.r)*.55);          // yağmur izi
  c = mix(c, c*vec3(.45,.38,.33), kkmSat(o.cukur*.7 + girinti*.8));
  c = mix(c, c*1.15 + .015, asinma*.4);
  return KKYuzey(c, .93, 0., o.n, 1. - o.cukur*.7, 0., vec3(0.));
}
KKYuzey kkToprak(vec2 uv, float girinti){ kkmTurevAl(uv); return kkmToprak(uv, girinti, 0.); }
KKYuzey kkToprak(vec2 uv){ return kkToprak(uv, 0.); }
#endif
`;

  G.kagit = /* glsl */`
#ifndef KK_KAGIT
#define KK_KAGIT
uniform sampler2D kkKagitR, kkKagitN;
KKYuzey kkmKagit(vec2 uv, float murekkep, float islak, float girinti){
  KKmOrnek o = kkmOrnekle(kkKagitR, kkKagitN, uv, vec2(1.), vec2(.19,.17), mat2(3.3,2.1,-2.1,3.3), 1.);
  vec4 g = kkmGA(uv, .6), z = kkmGA(uv, 3.7);
  vec3 c = o.renk*mix(.965,1.025,g.r);
  c = mix(c, c*vec3(.86,.80,.70), kkmSat(o.cukur*.35 + girinti*.5));
  float p = .84, gec = mix(.45,.8, kkmSat(1.3 - kkmLum(c) + (g.r-.5)*.5)), ao = 1. - o.cukur*.3; vec3 n = o.n;
  // ıslak kâğıt koyulaşır, parlar
  float w = kkmSat(islak); c *= mix(vec3(1.), vec3(.80,.77,.72), w); p = mix(p, .34, w*.8); gec = mix(gec, .95, w*.6);
  if (murekkep > .001) {
    // mürekkep lif boyunca kaçar: kenarda eşik yüksekliğe ve gürültüye bağlı
    float ar = 4.*murekkep*(1.-murekkep);
    float t = murekkep + ((.5-o.h)*1.1 + (z.a-.5)*.14 + (z.r-.5)*.16)*ar*.32;
    float m = smoothstep(.30, .62, t);
    float yog = m*mix(.80, 1., smoothstep(.45,.9,murekkep)) * (1. - .16*smoothstep(.58,.80,o.h)*(1.-w));
    yog = kkmSat(yog + .16*m*(1.-smoothstep(.55,.80,t)));                  // kuruyan kenar koyu
    vec3 mur = vec3(.0125,.0112,.0125);
    c = c*exp(-yog*vec3(3.5,3.7,3.75)*(1.+.25*z.r)) ; c = mix(c, mur*(.7+.6*o.h), yog*yog*.75);
    p = mix(p, mix(.52,.12,w), yog*.9); gec *= 1. - yog*.95;
    n = normalize(vec3(n.xy*mix(1.,mix(.75,.12,w),yog), 1.));
  }
  return KKYuzey(c, p, 0., n, ao, gec, vec3(0.));
}
KKYuzey kkKagit(vec2 uv, float murekkep, float islak){ kkmTurevAl(uv); return kkmKagit(uv, murekkep, islak, 0.); }
KKYuzey kkKagit(vec2 uv, float murekkep){ return kkKagit(uv, murekkep, 0.); }
KKYuzey kkKagit(vec2 uv){ return kkKagit(uv, 0., 0.); }
#endif
`;

  G.ipek = /* glsl */`
#ifndef KK_IPEK
#define KK_IPEK
#ifndef KK_COZGU
#define KK_COZGU 48.
#define KK_ATKI 34.
#endif
float kkmKarma(float x){ return fract(sin(x*12.9898 + 4.1)*4375.85); }
KKYuzey kkmIpek(vec2 uv, vec3 zemin, vec3 desenR, float desen){
  vec2 d = vec2(KK_COZGU, KK_ATKI), q = uv*d;
  // iplik kalınlığı düzensiz: ham ipek
  vec4 cz = kkmGA2(uv, vec2(1.35,.045)), at = kkmGA2(uv.yx, vec2(1.1,.04));
  q += vec2(cz.r-.5, at.r-.5)*vec2(1.1,.9);
  vec2 px = vec2(length(vec2(kkmDx.x,kkmDy.x)), length(vec2(kkmDx.y,kkmDy.y)))*d;
  float goz = 1. - smoothstep(.14,.42, max(px.x,px.y));                 // iplikler seçiliyor mu
  float tel = 1. - smoothstep(.35,1.1, px.x);
  vec2 i = floor(q), f = q - i - .5;
  float D = smoothstep(.35,.65,desen);
  // çözgü yüzlü saten (5'li) zemin, desende tersi
  float atl = mod(i.x*2. + i.y, 5.), zUst = step(.5, atl), dUst = 1. - step(.5, mod(i.x*3. + i.y, 5.));
  float ust = mix(zUst, dUst, step(.5,D));                              // 1: çözgü üstte
  float ka = kkmKarma(i.x), kb = kkmKarma(i.y + 71.3);
  // kesit yuvarlak, uçlarda dalış
  vec2 nc = vec2(f.x*1.9, 0.), na = vec2(0., f.y*1.9);
  vec2 nxy = mix(na, nc, ust);
  float bas = mix(1.-4.*f.y*f.y, 1.-4.*f.x*f.x, ust);
  float bukum = sin((ust > .5 ? f.x*6. + q.y*5. : f.y*6. + q.x*5.)*3.14)*.5+.5; // çok ince lif demeti
  vec3 cC = zemin*(.86 + .28*mix(cz.a, ka, tel)), cA = desenR*(.86 + .28*mix(at.a, kb, tel));
  float ort = mix(.80, .20, D);
  vec3 c = mix(mix(cA, cC, ort), mix(cA, cC, ust), goz);
  c *= mix(1., (.52 + .55*bas)*(.93+.12*bukum), goz*.8);
  vec3 n = normalize(vec3(nxy*goz*.62 - vec2(cz.g*.0022, at.g*.0022) + (vec2(cz.a,at.a)-.5)*.05*(1.-goz), 1.));
  return KKYuzey(c*mix(vec3(1.), c/max(max(c.r,max(c.g,c.b)),.02), .45), .30 + .08*D + .06*(cz.a-.5), 0., n, mix(1., .45+.55*bas, goz*.6), .45, vec3(0.));
}
KKYuzey kkIpek(vec2 uv, vec3 zemin, vec3 desenR, float desen){ kkmTurevAl(uv); return kkmIpek(uv, zemin, desenR, desen); }
KKYuzey kkIpek(vec2 uv, vec3 renk){ return kkIpek(uv, renk, renk, 0.); }
#endif
`;

  G.isik = /* glsl */`
#ifndef KK_ISIK
#define KK_ISIK
#ifndef KK_PI
#define KK_PI 3.14159265
#endif
uniform vec3 kkOUst, kkOUfuk, kkOAlt; uniform vec3 kkOYon[3]; uniform vec3 kkORenk[3]; uniform vec3 kkOBoy[3];
float kkmKutu(vec3 d, vec3 y, vec3 b, float p){
  float z = dot(d,y); if (z <= .01) return 0.;
  vec3 s = normalize(cross(abs(y.y) > .95 ? vec3(0.,0.,1.) : vec3(0.,1.,0.), y)), u = cross(y,s);
  vec2 q = vec2(dot(d,s), dot(d,u))/z; float cs = cos(b.z), sn = sin(b.z); q = mat2(cs,-sn,sn,cs)*q;
  float w = .05 + p*.18 + p*p*1.6;
  vec2 e = 1. - smoothstep(b.xy - w, b.xy + w, abs(q)), r = min(vec2(1.), b.xy/(b.xy*.35 + w*.8));
  float ic = 1. - .55*smoothstep(0., 1.6, dot(q/b.xy, q/b.xy));                // ortası parlak, kenarı sönük
  return e.x*e.y*r.x*r.y*ic*smoothstep(.01,.3,z);
}
vec3 kkOrtam(vec3 d, float p){
  float w = .12 + p*.9;
  vec3 c = mix(kkOUfuk, kkOUst, smoothstep(0., w + .55, d.y)); c = mix(c, kkOAlt, smoothstep(.02, -w, d.y));
  float t = dot(d, kkOYon[0])*.5 + .5; c += kkORenk[0]*.045*t*t*t;             // ana ışığın odadaki yansısı
  for (int i = 0; i < 3; i++) c += kkORenk[i]*kkmKutu(d, kkOYon[i], kkOBoy[i], p);
  return c;
}
vec3 kkmIsinim(vec3 n){ // yaygın ışınım
  vec3 c = mix(kkOAlt, kkOUst, n.y*.5+.5)*.6 + kkOUfuk*.4;
  for (int i = 0; i < 3; i++) { vec2 b = kkOBoy[i].xy; float k = max(0., dot(n,kkOYon[i])*.75+.25);
    c += kkORenk[i]*k*k*4.*b.x*b.y/(KK_PI*(1.+b.x*b.x+b.y*b.y)); }
  return c;
}
vec2 kkmAB(float p, float nv){ vec4 r = p*vec4(-1.,-.0275,-.572,.022) + vec4(1.,.0425,1.04,-.04); float a = min(r.x*r.x, exp2(-9.28*nv))*r.x + r.y; return vec2(-1.04,1.04)*a + r.zw; }
float kkmPuruzAA(float p, vec3 n){ vec3 a = dFdx(n), b = dFdy(n); float a2 = p*p*p*p; return sqrt(sqrt(min(1., a2 + min(.5*(dot(a,a)+dot(b,b)), .16)))); }
float kkmSarma(float nl, float g){ float w = g*.45; float s = (nl + w)/((1.+w)*(1.+w)); return max(0., s); }
vec3 kkmYaygin(KKYuzey y, float nl){ // kemik/kâğıt: ışık yüzeyin altında dağılır, gölge sınırı ısınır
  vec3 k = mix(vec3(1.), clamp(y.renk*1.25, 0., 1.), .75);
  return mix(vec3(max(nl,0.)), vec3(kkmSarma(nl, y.gecirgen*1.15), kkmSarma(nl, y.gecirgen*.75), kkmSarma(nl, y.gecirgen*.45))*mix(vec3(1.), k, .25), step(.001,y.gecirgen));
}
vec3 kkIsikla(KKYuzey y, vec3 V, vec3 L, vec3 isik){
  vec3 N = y.normal, H = normalize(V+L); float nl = dot(N,L), nv = max(dot(N,V),.02), nh = kkmSat(dot(N,H)), vh = kkmSat(dot(V,H));
  float p = kkmPuruzAA(max(y.puruz,.06), N), a = p*p, a2 = a*a, d = (nh*a2 - nh)*nh + 1., s = max(nl,0.);
  vec3 F0 = mix(vec3(.042), y.renk, y.metal), F = F0 + (1.-F0)*pow(1.-vh, 5.);
  float vis = .5/max(s*sqrt(nv*nv*(1.-a2)+a2) + nv*sqrt(s*s*(1.-a2)+a2), 1e-4);
  vec3 sp = F*(a2/(KK_PI*d*d)*vis*s)*mix(.35,1.,y.ao);
  vec3 df = y.renk/KK_PI*(1.-y.metal)*(1.-F)*kkmYaygin(y, nl)*mix(1.,y.ao,.55);
  vec3 ge = vec3(0.);
  if (y.gecirgen > .001) { float k = kkmSat(dot(V, -normalize(L + N*.35))); ge = y.renk*vec3(1.,.50,.20)*y.gecirgen*(k*k*k*1.6 + .10*(1.-nv)*kkmSat(nl+.6)); }
  return (df + sp + ge)*isik;
}
float kkmDA(float th, float bh, float nh, float at, float ab){ vec3 v = vec3(ab*th, at*bh, at*ab*nh); float a2 = at*ab, w = a2/dot(v,v); return a2*w*w/KK_PI; }
float kkmVA(float at, float ab, float tv, float bv, float tl, float bl, float nv, float nl){
  return clamp(.5/max(nl*length(vec3(at*tv, ab*bv, nv)) + nv*length(vec3(at*tl, ab*bl, nl)), 1e-4), 0., 8.); }
vec3 kkmLob(vec3 N, vec3 T, vec3 V, vec3 L, float at, float ab, vec3 F0){
  T = normalize(T - N*dot(N,T)); vec3 B = cross(N,T), H = normalize(V+L); float nl = kkmSat(dot(N,L)), nv = max(dot(N,V),.03);
  vec3 F = F0 + (1.-F0)*pow(1.-kkmSat(dot(V,H)),5.);
  return F*kkmDA(dot(T,H),dot(B,H),kkmSat(dot(N,H)),at,ab)*kkmVA(at,ab,dot(T,V),dot(B,V),dot(T,L),dot(B,L),nv,nl)*nl;
}
vec3 kkIsikla(KKYuzey y, vec3 V, vec3 L, vec3 isik, vec3 teget, float aniso){
  float nl = dot(y.normal,L), a = y.puruz*y.puruz, k = sqrt(1.-.9*kkmSat(abs(aniso)));
  vec3 F0 = mix(vec3(.042), y.renk, y.metal);
  vec3 sp = kkmLob(y.normal, teget, V, L, max(aniso > 0. ? a/k : a*k,.02), max(aniso > 0. ? a*k : a/k,.02), F0);
  return (y.renk/KK_PI*(1.-y.metal)*kkmYaygin(y,nl)*mix(1.,y.ao,.55) + sp*mix(.35,1.,y.ao))*isik;
}
vec3 kkmIpekF0(KKYuzey y){ return min(y.renk*1.5 + vec3(.032,.015,.012), 1.); }
/* ipek: iplik silindirdir, parıltı ipliğe dik yönde yayılır.
   Zeminde çözgü (T), desende atkı (B) yüzde olduğu için desen, ışık
   döndükçe yer değiştirerek parlar. */
vec3 kkIpekIsikla(KKYuzey y, vec3 V, vec3 L, vec3 isik, vec3 T, float desen){
  vec3 N = y.normal, B = cross(N,T); float w = mix(.18,.85,smoothstep(.35,.65,desen)), nl = dot(N,L);
  vec3 F0 = kkmIpekF0(y);
  vec3 s = (kkmLob(N,T,V,L,.10,.46,F0) + kkmLob(N,T,V,L,.30,.75,F0)*.5)*(1.-w) + (kkmLob(N,B,V,L,.10,.46,F0) + kkmLob(N,B,V,L,.30,.75,F0)*.5)*w;
  s += y.renk*.10*pow(1.-max(dot(N,V),0.), 3.)*max(nl*.6+.4,0.);               // kenar tüyü
  return (y.renk/KK_PI*.80*kkmYaygin(y,nl)*mix(1.,y.ao,.5) + s*y.ao)*isik;
}
vec3 kkOrtamIsik(KKYuzey y, vec3 V){
  vec3 N = y.normal; float nv = max(dot(N,V),.02), p = kkmPuruzAA(y.puruz, N); vec3 F0 = mix(vec3(.042), y.renk, y.metal), R = reflect(-V,N);
  vec2 ab = kkmAB(p,nv); float so = kkmSat(pow(nv + y.ao, exp2(-16.*p-1.)) - 1. + y.ao);
  return y.renk*(1.-y.metal)*kkmIsinim(N)*y.ao + kkOrtam(R,p)*(F0*ab.x + ab.y)*so + y.isima;
}
vec3 kkIpekOrtam(KKYuzey y, vec3 V, vec3 T, float desen){
  vec3 N = y.normal, B = cross(N,T), c = vec3(0.); float w = mix(.18,.85,smoothstep(.35,.65,desen));
  vec3 F0 = kkmIpekF0(y) + .16*pow(1.-max(dot(N,V),0.),4.);
  for (int i = -2; i <= 2; i++) { float t = float(i)*.24; c += kkOrtam(reflect(-V, normalize(N + B*t)), .25)*(1.-w) + kkOrtam(reflect(-V, normalize(N + T*t)), .25)*w; }
  return y.renk*kkmIsinim(N)*y.ao*.85 + c/5.*F0*y.ao*1.1 + y.isima;
}
vec3 kkArkaIsik(KKYuzey y, vec3 isik){ return isik*y.gecirgen*y.renk*mix(vec3(1.,.42,.16), vec3(1.,.88,.70), y.gecirgen)*(.5+.5*y.ao)*.6; }
#endif
`;

  var SIRA = ['kemik', 'bronz', 'bambu', 'kil', 'toprak', 'kagit', 'ipek'];
  var DOKU = { kemik: ['kemik', 'Kemik'], bronz: ['pas', 'Pas'], bambu: ['bambu', 'Bambu'], kil: ['kil', 'Kil'], toprak: ['toprak', 'Toprak'], kagit: ['kagit', 'Kagit'] };
  function duzelt(l) { return (l == null ? SIRA : [].concat(l)).map(function (a) { return a === 'pas' ? 'bronz' : a; }); }

  /** Yalnız istenen malzemelerin GLSL'i (daha çabuk derlenir). isikli=false: aydınlatma bölümü olmadan */
  M.glslSec = function (adlar, isikli) {
    return G.cekirdek + duzelt(adlar).map(function (a) { return G[a] || ''; }).join('') + (isikli === false ? '' : G.isik);
  };
  M.glsl = M.glslSec(SIRA);
  M.adlar = SIRA.slice();

  /* ---------------------------------------------------------------- *
   *  ORTAM
   * ---------------------------------------------------------------- */
  // kutu: yön, HDR renk, (yarı en, yarı boy, dönüş)
  var ORTAM = {
    studyo:   { ust: [.085, .095, .115], ufuk: [.040, .040, .046], alt: [.030, .024, .018],
                kutu: [[[-.62, .62, .50], [7.2, 6.4, 5.4], [.62, .40, .25]], [[.93, .22, -.12], [3.0, 3.6, 4.7], [.10, 1.0, 0]], [[.30, .12, .95], [.56, .50, .44], [.90, .70, -.2]]] },
    gunisigi: { ust: [.42, .62, .98], ufuk: [1.05, 1.08, 1.06], alt: [.34, .29, .20],
                kutu: [[[.48, .74, .42], [46, 41, 33], [.085, .085, 0]], [[-.6, .55, .35], [1.5, 1.55, 1.6], [.8, .35, .3]], [[.1, .35, -.95], [1.1, 1.15, 1.2], [1.2, .25, 0]]] },
    magara:   { ust: [.004, .005, .007], ufuk: [.010, .007, .005], alt: [.030, .014, .006],
                kutu: [[[.55, -.12, .75], [13, 5.0, 1.35], [.26, .34, .1]], [[-.8, .35, -.3], [.42, .50, .62], [.12, .7, 0]], [[-.2, .95, .2], [.10, .10, .12], [.5, .5, 0]]] },
    safak:    { ust: [.085, .085, .155], ufuk: [.50, .33, .335], alt: [.050, .045, .055],
                kutu: [[[-.35, .06, -.93], [6.2, 2.9, 1.5], [1.0, .055, 0]], [[-.5, .30, -.75], [1.1, .62, .58], [1.4, .20, 0]], [[.3, .85, .4], [.16, .17, .27], [1.0, .8, 0]]] }
  };
  M.ortamAyarlari = ORTAM;
  function ortamUniform(ad) {
    var o = ORTAM[ad] || ORTAM.studyo, V = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };
    return {
      kkOUst: { value: V(o.ust) }, kkOUfuk: { value: V(o.ufuk) }, kkOAlt: { value: V(o.alt) },
      kkOYon: { value: o.kutu.map(function (k) { return V(k[0]).normalize(); }) },
      kkORenk: { value: o.kutu.map(function (k) { return V(k[1]); }) },
      kkOBoy: { value: o.kutu.map(function (k) { return V(k[2]); }) }
    };
  }

  /** Sahne shader'ları için hazır uniform'lar. secenek.ortam: ön ayar adı | false */
  M.uniformlar = function (adlar, secenek) {
    var g = gurultuYuva(), u = { kkGurultuA: { value: g.A }, kkGurultuB: { value: g.B } };
    KK.doku('gurultu');
    duzelt(adlar).forEach(function (a) {
      var d = DOKU[a]; if (!d) return; var y = yuva(d[0]);
      u['kk' + d[1] + 'R'] = { value: y.renk }; u['kk' + d[1] + 'N'] = { value: y.normal };
      KK.doku(d[0]).catch(function (e) { console.warn('[malzeme]', e.message); });
    });
    var o = secenek && secenek.ortam;
    if (o !== false) Object.assign(u, ortamUniform(o || 'studyo'));
    return u;
  };
  /** Dokular çözülüp hazır olunca çözülür. */
  M.hazir = function (adlar) {
    return Promise.all([KK.doku('gurultu')].concat(duzelt(adlar).filter(function (a) { return DOKU[a]; }).map(function (a) { return KK.doku(DOKU[a][0]); })));
  };

  var pmrem = new WeakMap();
  M.sifirla = function () { pmrem = new WeakMap(); }; // ekran kartı bağlamı yenilenince
  /** Kodla üretilen ortam haritası (PMREM dokusu), kkOrtam() ile aynı ışık düzeni. */
  M.ortam = function (renderer, ad) {
    ad = ORTAM[ad] ? ad : 'studyo';
    var k = pmrem.get(renderer); if (!k) pmrem.set(renderer, (k = {})); if (k[ad]) return k[ad];
    var T = THREE, s = new T.Scene(), g = new T.SphereGeometry(10, 48, 32);
    var m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: ortamUniform(ad),
      vertexShader: 'varying vec3 vY; void main(){ vY = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'struct KKYuzey { vec3 renk; float puruz; float metal; vec3 normal; float ao; float gecirgen; vec3 isima; };\nfloat kkmSat(float x){ return clamp(x,0.,1.); }\n' + G.isik + '\nvarying vec3 vY; void main(){ gl_FragColor = vec4(kkOrtam(normalize(vY), .02), 1.); }'
    });
    s.add(new T.Mesh(g, m));
    if (KK.ortamPisir) return (k[ad] = KK.ortamPisir(s, 0, .1, 50, function () { g.dispose(); m.dispose(); })); // motor: shader derlenince çizilir
    var p = new T.PMREMGenerator(renderer), h = p.fromScene(s, 0, .1, 50);
    p.dispose(); g.dispose(); m.dispose();
    return (k[ad] = h.texture);
  };

  /* ---------------------------------------------------------------- *
   *  3B MALZEME
   * ---------------------------------------------------------------- */
  var VARS = { yas: 1, yanik: 0, taze: 0, boyaMiktari: 0, toz: 0, isi: 0, kabartma: 1, olcek: 1, desenGuc: 1 };
  var CAGRI = { // u: uv, kkGir, kkAs: girinti ve aşınma
    kemik: 'kkmKemik(u, kkUYanik, kkGir, kkAs)',
    bronz: 'kkmBronz(u, kkUYas, kkGir, kkAs)',
    bambu: 'kkmBambu(u, kkUTaze, kkGir, kkAs)',
    kil: 'kkmKil(u, kkBoyaR, kkUBoyaMiktari, kkGir, kkAs)',
    toprak: 'kkmToprak(u, kkGir, kkAs)',
    kagit: 'kkmKagit(u, 0., 0., kkGir)'
  };
  var RAKAM = { yas: 'kkUYas', yanik: 'kkUYanik', taze: 'kkUTaze', boyaMiktari: 'kkUBoyaMiktari', toz: 'kkUToz', isi: 'kkUIsi', kabartma: 'kkUKabartma', olcek: 'kkUOlcek', desenGuc: 'kkUDesenGuc' };

  M.fiziksel = function (ad, secenek) {
    var T = THREE, s = secenek || {}, ipek = ad === 'ipek';
    if (ad === 'pas') ad = 'bronz';
    if (!ipek && !CAGRI[ad]) throw new Error('bilinmeyen malzeme: ' + ad);
    var renk = function (v, y) { return v && v.isColor ? v.clone() : new T.Color(v == null ? y : v); };
    var u = Object.assign(M.uniformlar([ad], { ortam: false }), {
      kkUBoya: { value: renk(s.boya, '#8f2a1c') }, kkUTozRenk: { value: renk(s.tozRenk, '#b79a72') },
      kkURenk: { value: renk(s.renk, '#a3231b') }, kkUDesenRenk: { value: renk(s.desenRenk != null ? s.desenRenk : s.renk, '#a3231b') },
      kkUDesen: { value: s.desen || null }, kkUEgrilik: { value: s.egrilik || 0 }, kkUIplik: { value: s.iplik || 12 }
    });
    Object.keys(RAKAM).forEach(function (k) { u[RAKAM[k]] = { value: s[k] != null ? s[k] : VARS[k] }; });
    if (ad === 'bronz' && s.yas == null) u.kkUYas.value = 0;

    var temel = { roughness: 1, metalness: 0, envMapIntensity: 1 };
    var mat = ipek
      ? new T.MeshPhysicalMaterial(Object.assign(temel, { anisotropy: .78, anisotropyRotation: 0, ior: 2.1, specularColor: renk(s.renk, '#a3231b').lerp(new T.Color(1, .80, .62), .22), sheen: .45, sheenRoughness: .38, sheenColor: renk(s.renk, '#a3231b').lerp(new T.Color(1, .8, .6), .15), side: T.DoubleSide }, s.ek))
      : new (s.ek ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign(temel, s.ek));
    mat.name = 'kk ' + ad;
    var kose = s.kose, kr = kose === 'renk'; if (kr) mat.vertexColors = true;
    var nit = kr || !kose ? {} : kose;
    var bay = [ad, s.uzay === 'dunya' ? 'D' : 'N', s.eksen || 'y', kr ? 'renk' : JSON.stringify(nit), s.ornek === false ? 0 : 1, s.desen ? 1 : 0, s.egrilik ? 1 : 0].join('|');
    mat.customProgramCacheKey = function () { return 'kk1|' + bay; };

    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, u);
      var orn = s.ornek !== false, dunya = s.uzay === 'dunya';
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float kkUOlcek;
varying vec3 vKkPoz; varying vec3 vKkNor; varying mat3 vKkM; varying vec3 vKkEk; varying vec2 vKkUv;
${nit.ao ? 'attribute float ' + nit.ao + ';' : ''}${nit.asinma ? 'attribute float ' + nit.asinma + ';' : ''}${nit.girinti ? 'attribute float ' + nit.girinti + ';' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
{
  vKkUv = uv; vKkPoz = transformed; vKkNor = objectNormal; mat3 kkI = mat3(1.);
  vec3 kkO = vec3(0.);
#ifdef USE_INSTANCING
  kkI = mat3(instanceMatrix); kkI = mat3(normalize(kkI[0]), normalize(kkI[1]), normalize(kkI[2]));
  ${orn && !dunya ? 'kkO = fract(sin(vec3(dot(instanceMatrix[3].xyz,vec3(12.99,78.2,37.7)), dot(instanceMatrix[3].xyz,vec3(26.65,18.3,59.1)), dot(instanceMatrix[3].xyz,vec3(93.99,67.3,11.1))))*437.585)*7.;' : ''}
#endif
  mat3 kkMd = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
${dunya ? `  vec4 kkW = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  kkW = instanceMatrix*kkW;
  #endif
  vKkPoz = (modelMatrix*kkW).xyz; vKkNor = kkMd*kkI*objectNormal; vKkM = mat3(viewMatrix);` : '  vKkM = mat3(viewMatrix)*kkMd*kkI;'}
  vKkPoz = vKkPoz/kkUOlcek + kkO;
  vKkEk = vec3(${kr ? 'color.rgb' : [nit.ao || '1.', nit.asinma || '0.', nit.girinti || '0.'].join(', ')});
}`);
      if (kr) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.rgb = vec3(1.);\n #ifdef USE_INSTANCING_COLOR\n vColor.rgb = instanceColor.rgb;\n #endif\n#endif');

      var sw = { y: 'xyz', x: 'yxz', z: 'xzy' }[s.eksen || 'y'];
      var ornekle = function (u, e, isle) {
        return `if (kkW.${e} > .015) { ${isle || ''} vec2 u = ${u[0]}; kkTurev(${u[1]}, ${u[2]}); KKYuzey k = ${CAGRI[ad]}; float a = kkW.${e}; k.normal.xy *= kkUKabartma; kkIsit(k, kkUIsi, u);
    kkY.renk += k.renk*a; kkY.puruz += k.puruz*a; kkY.metal += k.metal*a; kkY.ao += k.ao*a; kkY.gecirgen += k.gecirgen*a; kkY.isima += k.isima*a; ${u[3]} }`;
      };
      var govde = ipek ? `
KKYuzey kkY; float kkDsn = 0.;
{ vec2 u = vKkUv*kkUIplik; kkmTurevAl(u);
  ${s.desen ? 'kkDsn = texture2D(kkUDesen, vKkUv).r*kkUDesenGuc;' : ''}
  kkY = kkmIpek(u, kkURenk, kkUDesenRenk, kkDsn); kkY.ao *= vKkEk.x; }
diffuseColor.rgb *= kkY.renk;` : `
KKYuzey kkY = KKYuzey(vec3(0.), 0., 0., vec3(0.), 0., 0., vec3(0.));
{
  vec3 p = vKkPoz.${sw}, N = normalize(vKkNor).${sw}, px = dFdx(p), py = dFdy(p), kkNs = vec3(0.);
  float kkAo = clamp(vKkEk.x,0.,1.), kkAs = clamp(vKkEk.y,0.,1.), kkGir = clamp(vKkEk.z + (1.-kkAo)*.55, 0., 1.);
  ${s.egrilik ? `{ vec3 nx = dFdx(N), ny = dFdy(N); float e = (dot(nx,px)/max(dot(px,px),1e-9) + dot(ny,py)/max(dot(py,py),1e-9))*.06*kkUEgrilik; kkAs = clamp(kkAs + e, 0., 1.); kkGir = clamp(kkGir - e, 0., 1.); }` : ''}
  vec3 kkW = pow(abs(N), vec3(5.)); kkW /= kkW.x + kkW.y + kkW.z; kkW = max(kkW - .015, 0.); kkW /= kkW.x + kkW.y + kkW.z;
  ${ad === 'kil' ? `vec3 kkBoyaR = kkUBoya;
  #if defined(USE_INSTANCING_COLOR) || defined(USE_COLOR)
  kkBoyaR = ${kr ? 'vColor.rgb*(vColor.r + vColor.g + vColor.b > 2.999 ? kkUBoya : vec3(1.))' : 'vColor.rgb'};
  #endif` : ''}
  ${ornekle(['p.zy', 'px.zy', 'py.zy', 'kkNs += vec3(k.normal.z*N.x, k.normal.y + N.y, k.normal.x + N.z)*a;'], 'x')}
  ${ad === 'toprak' // üst yüzde tabaka çizgisi görünmesin: tek tabakanın içinde gidip gel
    ? ornekle(['vec2(p.x + p.z*.83, .375 + .11*(abs(fract(p.z*1.8)*2.-1.) - .5))', 'vec2(px.x + px.z*.83, px.z*.4)', 'vec2(py.x + py.z*.83, py.z*.4)', 'kkNs += vec3(k.normal.x + N.x, k.normal.z*N.y, k.normal.y + N.z)*a;'], 'y')
    : ornekle(['p.xz', 'px.xz', 'py.xz', 'kkNs += vec3(k.normal.x + N.x, k.normal.z*N.y, k.normal.y + N.z)*a;'], 'y')}
  ${ornekle(['p.xy', 'px.xy', 'py.xy', 'kkNs += vec3(k.normal.xy + N.xy, k.normal.z*N.z)*a;'], 'z')}
  kkY.normal = normalize(kkNs).${sw}; kkY.ao *= kkAo;
  if (kkUToz > .001) { // yukarı bakan yüzeye ince lös
    float yk = (inverseTransformDirection(normalize(vKkM*kkY.normal), viewMatrix)).y; vec4 g = textureGrad(kkGurultuA, p.xz*.9 + p.y*.3, px.xz*.9, py.xz*.9);
    float t = clamp(smoothstep(.15,.95, yk*.75 + (g.r-.5)*.7 + kkGir*.35)*kkUToz*1.2, 0., 1.);
    kkY.renk = mix(kkY.renk, kkUTozRenk*(.8+.3*g.a), t*.85); kkY.puruz = mix(kkY.puruz, .97, t); kkY.metal *= 1. - t; kkY.normal = normalize(mix(kkY.normal, normalize(vKkNor), t*.6));
  }
}
diffuseColor.rgb *= kkY.renk;`;

      var isikB = T.ShaderChunk.lights_physical_pars_fragment, ara = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
      var gec = isikB.indexOf(ara) >= 0;
      if (gec) isikB = isikB.replace(ara, 'reflectedLight.directDiffuse += ( kkmGec > 0.001 ? ( kkmSarma3(dot(geometryNormal, directLight.direction), kkmGec, kkmRenk) + kkmGecis(geometryNormal, geometryViewDir, directLight.direction, kkmGec) ) * directLight.color : irradiance ) * diffuseBRDF * ( 1.0 - F );');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vKkPoz; varying vec3 vKkNor; varying mat3 vKkM; varying vec3 vKkEk; varying vec2 vKkUv;
uniform float kkUYas, kkUYanik, kkUTaze, kkUBoyaMiktari, kkUToz, kkUIsi, kkUKabartma, kkUEgrilik, kkUDesenGuc, kkUIplik; uniform vec3 kkUBoya, kkUTozRenk, kkURenk, kkUDesenRenk;
${s.desen ? 'uniform sampler2D kkUDesen;' : ''}
float kkmGec = 0.; vec3 kkmRenk = vec3(1.);
vec3 kkmSarma3(float nl, float g, vec3 r){ vec3 w = g*vec3(.60,.34,.17); vec3 s = max((nl + w)/((1.+w)*(1.+w)), 0.); ${ipek ? 's += vec3(max(-nl,0.)*g*.8)*sqrt(r);' : ''} return s*mix(vec3(1.), clamp(r*1.25,0.,1.), .2*g); }
vec3 kkmGecis(vec3 N, vec3 V, vec3 L, float g){ float k = clamp(dot(V, -normalize(L + N*.35)),0.,1.), e = 1. - clamp(dot(N,V),0.,1.); return vec3(1.,.50,.20)*g*(k*k*k*mix(.8,3.2,e) + .35*e*e*clamp(dot(N,L)+.55,0.,1.)); }
` + M.glslSec([ad], false))
        .replace('#include <lights_physical_pars_fragment>', isikB)
        .replace('#include <map_fragment>', govde)
        .replace('#include <color_fragment>', ad === 'kil' || kr ? '' : '#include <color_fragment>')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness*kkY.puruz, .05, 1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kkY.metal; kkmGec = kkY.gecirgen; kkmRenk = kkY.renk;')
        .replace('#include <normal_fragment_maps>', ipek
          ? 'normal = normalize(tbn[0]*kkY.normal.x + tbn[1]*kkY.normal.y + normal*kkY.normal.z);'
          : `normal = normalize(vKkM*kkY.normal);
#ifdef DOUBLE_SIDED
normal *= faceDirection;
#endif
{ vec3 a = dFdx(normal), b = dFdy(normal); float q = roughnessFactor*roughnessFactor; roughnessFactor = sqrt(sqrt(min(1., q*q + min(.4*(dot(a,a)+dot(b,b)), .16)))); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += kkY.isima;')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float o = kkY.ao; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), o, material.roughness);
  reflectedLight.directDiffuse *= mix(1., o, .5); reflectedLight.directSpecular *= mix(.3, 1., o); }`);
    };
    if (ipek) mat.defines = Object.assign(mat.defines || {}, { USE_UV: '' });
    // canlı alanlar
    Object.keys(RAKAM).forEach(function (k) { Object.defineProperty(mat, k, { get: function () { return u[RAKAM[k]].value; }, set: function (v) { u[RAKAM[k]].value = v; }, configurable: true }); });
    Object.defineProperty(mat, 'boya', { get: function () { return u.kkUBoya.value; }, set: function (v) { u.kkUBoya.value.set(v); }, configurable: true });
    mat.userData.kk = u; // bütün uniform'lar
    return mat;
  };
})();
