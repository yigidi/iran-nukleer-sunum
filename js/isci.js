// İşçi havuzu: ağır saf hesaplar (doku normali, gürültü, mesafe alanı) ana iş parçacığını durdurmasın.
//   KK.isci.tanimla('ad', fn)            fn kendi kendine yeter: dış değişken kullanmaz, yalnız öteki tanımlara YAP.ad(..) ile ulaşır
//   await KK.isci.yap('ad', girdi, [aktarılacak tamponlar])
// İşçi açılamazsa (ör. sıkı güvenlik kuralı) aynı işlev ana iş parçacığında çalışır; sonuç değişmez.
(function () {
  'use strict';
  const KK = (window.KK = window.KK || {}), YAP = {}, bekleyen = new Map();
  let havuz = null, no = 0;
  const cekirdek = navigator.hardwareConcurrency || 4, ADET = Math.min(5, Math.max(1, cekirdek - 2));
  // Sonuçtaki büyük tamponlar kopyalanmadan taşınır
  const aktar = (s) => Object.values(s && typeof s === 'object' ? s : {}).map((v) => (ArrayBuffer.isView(v) ? v.buffer : typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap ? v : null)).filter((v, i, d) => v && d.indexOf(v) === i);

  function burada(is) { new Promise((c) => setTimeout(c, 0)).then(() => YAP[is.ad](is.girdi)).then(is.coz, is.at); }
  function birak() { // havuz çalışmıyor: bekleyenleri burada bitir
    for (const h of havuz) try { h.isci.terminate(); } catch (e) { /* yok say */ }
    havuz = []; const L = [...bekleyen.values()]; bekleyen.clear(); L.forEach(burada);
  }
  function ac() {
    havuz = [];
    try {
      const kod = `'use strict';const YAP={};const aktar=${aktar};\n${Object.keys(YAP).map((a) => `YAP[${JSON.stringify(a)}]=${YAP[a]};`).join('\n')}
        onmessage=async(e)=>{const{no,ad,girdi}=e.data;try{const s=await YAP[ad](girdi);postMessage({no,s},aktar(s))}catch(x){postMessage({no,hata:String(x&&x.stack||x)})}};`;
      const url = URL.createObjectURL(new Blob([kod], { type: 'text/javascript' }));
      for (let i = 0; i < ADET; i++) {
        const isci = new Worker(url), h = { isci, yuk: 0 };
        isci.onmessage = (e) => { const is = bekleyen.get(e.data.no); h.yuk--; if (!is) return; bekleyen.delete(e.data.no); if (e.data.hata) { console.warn('KK.isci', is.ad, e.data.hata); if (is.kopya) burada(is); else is.at(new Error(e.data.hata)); } else is.coz(e.data.s); };
        isci.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (havuz.length) birak(); };
        havuz.push(h);
      }
      setTimeout(() => URL.revokeObjectURL(url), 20000);
    } catch (e) { havuz = []; }
  }
  KK.isci = {
    tanimla(ad, fn) { YAP[ad] = fn; }, YAP,
    // {p, i, n?, ao?} → BufferGeometry
    ag(THREE, s) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); if (s.n) g.setAttribute('normal', new THREE.BufferAttribute(s.n, 3)); if (s.ao) g.setAttribute('ao', new THREE.BufferAttribute(s.ao, 1)); g.setIndex(new THREE.BufferAttribute(s.i, 1)); return g; },
    yap(ad, girdi, tasinan) {
      if (!havuz) ac();
      return new Promise((coz, at) => {
        const is = { ad, girdi, coz, at, kopya: !(tasinan && tasinan.length) }; if (!havuz.length) { burada(is); return; }
        const h = havuz.reduce((a, b) => (b.yuk < a.yuk ? b : a)); h.yuk++; no++; bekleyen.set(no, is);
        h.isci.postMessage({ no, ad, girdi }, tasinan || []);
      });
    }
  };

  // ---------------------------------------------------------------- ortak işler
  // three'nin yarım duyarlıklı sayısı (toHalfFloat ile aynı düzen)
  KK.isci.tanimla('yarim', function (dizi) {
    const n = dizi.length, F = new Float32Array(1), I = new Uint32Array(F.buffer), o = new Uint16Array(n);
    for (let i = 0; i < n; i++) { F[0] = dizi[i]; const b = I[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112; o[i] = e <= 0 ? (e < -10 ? s : s | (((b & 0x7fffff) | 0x800000) >> (14 - e))) : e >= 31 ? s | 0x7bff : s | (e << 10) | ((b >>> 13) & 0x3ff); }
    return o;
  });
  // Yatay ızgara (y = 0, PlaneGeometry ile aynı üçgenler): yalnız yer ve sıra
  KK.isci.tanimla('duzlem', function ({ en, boy, nx, ny, x = 0, z = 0 }) {
    const p = new Float32Array((nx + 1) * (ny + 1) * 3), i = new Uint32Array(nx * ny * 6); let o = 0;
    for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx; a++) { p[o++] = x + (a / nx - 0.5) * en; p[o++] = 0; p[o++] = z + (b / ny - 0.5) * boy; }
    o = 0; for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { const q = a + (nx + 1) * b, w = q + nx + 1; i[o++] = q; i[o++] = w; i[o++] = q + 1; i[o++] = w; i[o++] = w + 1; i[o++] = q + 1; }
    return { p, i };
  });
  // Değer gürültüsü -1..1 (yontu.gurultu ile aynı)
  KK.isci.tanimla('gurultu3', function (x, y, z) {
    const kar = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let u = x - ix, v = y - iy, w = z - iz; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = kar(ix, iy, iz), b = kar(ix + 1, iy, iz), c = kar(ix, iy + 1, iz), d = kar(ix + 1, iy + 1, iz), e = kar(ix, iy, iz + 1), f = kar(ix + 1, iy, iz + 1), g = kar(ix, iy + 1, iz + 1), h = kar(ix + 1, iy + 1, iz + 1);
    const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v; return (m + (n - m) * w) * 2 - 1;
  });
  // Köşe normalleri (computeVertexNormals ile aynı)
  KK.isci.tanimla('koseNormal', function (p, i) {
    const n = new Float32Array(p.length);
    for (let k = 0; k < i.length; k += 3) { const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3, ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
    return n;
  });
  // Felzenszwalb mesafe dönüşümü. {a: alfa baytları, w, h, menzil} → {V: RGBA16F, alt satır önce}
  KK.isci.tanimla('alfaSdf', function ({ a, w, h, menzil }) {
    const N = w * h, dis = new Float64Array(N), ic = new Float64Array(N), n0 = Math.max(w, h), f = new Float64Array(n0), d = new Float64Array(n0), v = new Int32Array(n0), z = new Float64Array(n0 + 1);
    const tek = (n) => {
      let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let x = 1; x < n; x++) { let s; do { const r = v[k]; s = (f[x] - f[r] + x * x - r * r) / (x - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = x; z[k] = s; z[k + 1] = 1e20; }
      k = 0; for (let x = 0; x < n; x++) { while (z[k + 1] < x) k++; const r = v[k]; d[x] = (x - r) * (x - r) + f[r]; }
    };
    const donustur = (g) => { for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; tek(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; tek(w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; } };
    for (let i = 0; i < N; i++) { const p = a[i] / 255; if (p >= 1) { dis[i] = 0; ic[i] = 1e20; } else if (p <= 0) { dis[i] = 1e20; ic[i] = 0; } else { const q = 0.5 - p; dis[i] = q > 0 ? q * q : 0; ic[i] = q < 0 ? q * q : 0; } }
    donustur(dis); donustur(ic); let enc = 1; const D = new Float32Array(N), V = new Float32Array(N * 4), kis = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
    for (let i = 0; i < N; i++) { const q = Math.sqrt(ic[i]) - Math.sqrt(dis[i]); D[i] = q; if (q > enc && q < 1e9) enc = q; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = D[(h - 1 - y) * w + x]; V[o] = kis(0.5 + (0.5 * q) / menzil); V[o + 2] = kis(q / enc); V[o + 3] = 1; }
    return { V: YAP.yarim(V) };
  });
})();
