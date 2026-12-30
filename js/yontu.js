// KK.yontu: JS uzaklık alanından (SDF) pürüzsüz ağ. SDF imzası: (x, y, z) => sayı; içerisi eksi.
// Sayılarla çalışır, nesne ayırmaz; bir yontu 100 bin üstü kez çağrılır, içinde nesne/dizi yaratma.
(function () {
  const KK = (window.KK = window.KK || {});
  const { abs, min, max, sqrt, floor, sin, cos, atan2, PI } = Math;
  const Y = {};

  // ------------------------------------------------------------ ilkeller
  const kis = (x, a, b) => (x < a ? a : x > b ? b : x);
  Y.kis = kis;
  Y.karis = (a, b, t) => a + (b - a) * t;
  Y.es = (x, a, b) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  Y.kure = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
  Y.elipsoid = (x, y, z, rx, ry, rz) => {
    const a = x / rx, b = y / ry, c = z / rz, k0 = sqrt(a * a + b * b + c * c);
    if (k0 < 1e-6) return -min(rx, ry, rz);
    const d = a / rx, e = b / ry, f = c / rz;
    return (k0 * (k0 - 1)) / sqrt(d * d + e * e + f * f);
  };
  // Kapsül: a ucunda ra, b ucunda rb yarıçap (kol, bacak, parmak, boyun)
  Y.kapsul = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
    const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
    const h = kis((px * dx + py * dy + pz * dz) / max(dx * dx + dy * dy + dz * dz, 1e-9), 0, 1);
    const qx = px - dx * h, qy = py - dy * h, qz = pz - dz * h;
    return sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
  };
  // Yuvarlak kutu: yarı ölçüler, köşe yarıçapı r (ölçüye dahil)
  Y.kutu = (x, y, z, hx, hy, hz, r = 0) => {
    const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r;
    const A = max(a, 0), B = max(b, 0), C = max(c, 0);
    return sqrt(A * A + B * B + C * C) + min(max(a, b, c), 0) - r;
  };
  // Halka y ekseni çevresinde
  Y.torus = (x, y, z, R, r) => { const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y) - r; };
  Y.silindir = (x, y, z, r, h, k = 0) => {
    const a = sqrt(x * x + z * z) - r + k, b = abs(y) - h + k, A = max(a, 0), B = max(b, 0);
    return min(max(a, b), 0) + sqrt(A * A + B * B) - k;
  };
  // Kesik koni: y -h..h, altta r1, üstte r2, k köşe yuvarlaması
  Y.koni = (x, y, z, h, r1, r2, k = 0) => {
    r1 = max(r1 - k, 1e-4); r2 = max(r2 - k, 1e-4); h -= k;
    const q = sqrt(x * x + z * z), k2x = r2 - r1, k2y = 2 * h;
    const cax = q - min(q, y < 0 ? r1 : r2), cay = abs(y) - h;
    const t = kis(((r2 - q) * k2x + (h - y) * k2y) / (k2x * k2x + k2y * k2y), 0, 1);
    const cbx = q - r2 + k2x * t, cby = y - h + k2y * t;
    return (cbx < 0 && cay < 0 ? -1 : 1) * sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - k;
  };
  Y.duzlem = (x, y, z, nx, ny, nz, d) => x * nx + y * ny + z * nz - d;

  // ------------------------------------------------------------ birleştirme
  Y.smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  Y.smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
  Y.oyma = (a, b, k) => (k > 0 ? Y.smax(a, -b, k) : max(a, -b)); // a'dan b'yi çıkar
  Y.kesisim = (a, b, k) => (k > 0 ? Y.smax(a, b, k) : max(a, b));
  Y.kabuk = (d, kalin) => abs(d) - kalin;
  // Yüzeye yiv: d gövde, c yiv çizgisine uzaklık, en yarı genişlik, derin derinlik (zırh pulu, saç, kumaş kıvrımı)
  Y.yiv = (d, c, en, derin) => { const t = kis(1 - abs(c) / en, 0, 1); return d + derin * t * t * (3 - 2 * t); };
  // Alt yontuyu taşı/döndür/ölçekle. konum:[x,y,z], donus:[rx,ry,rz] (XYZ Euler, radyan), olcek: tek sayı
  Y.yerlestir = (sdf, { konum = [0, 0, 0], donus = [0, 0, 0], olcek = 1 } = {}) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...konum), new THREE.Quaternion().setFromEuler(new THREE.Euler(...donus)), new THREE.Vector3(olcek, olcek, olcek)).invert().elements;
    return (x, y, z) => sdf(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]) * olcek;
  };

  // ------------------------------------------------------------ gürültü (aşınma, el izi)
  const kar = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Değer gürültüsü -1..1
  Y.gurultu = (x, y, z) => {
    const ix = floor(x), iy = floor(y), iz = floor(z); let u = x - ix, v = y - iy, w = z - iz;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = kar(ix, iy, iz), b = kar(ix + 1, iy, iz), c = kar(ix, iy + 1, iz), d = kar(ix + 1, iy + 1, iz);
    const e = kar(ix, iy, iz + 1), f = kar(ix + 1, iy, iz + 1), g = kar(ix, iy + 1, iz + 1), h = kar(ix + 1, iy + 1, iz + 1);
    const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v;
    return (m + (n - m) * w) * 2 - 1;
  };
  Y.fbm = (x, y, z, oktav = 4) => { let a = 0.5, t = 0; for (let i = 0; i < oktav; i++) { t += a * Y.gurultu(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 - 3.7; z = z * 2.03 + 1.9; a *= 0.5; } return t; };

  // ------------------------------------------------------------ surface nets
  // Üreteç: ara sıra `yield` eder; eşzamanlı ve parçalı sürüm aynı gövdeyi kullanır.
  function* uret(sdf, o) {
    const { sinir, coz = 64, uvModu = 'kutu', uvOlcek = 1, ao = true, aoUzak = 0.12, aoGuc = 1, kapali = true, guven = 1.25, ozellik = null, ilerleme = null } = o;
    if (!sinir) throw new Error('KK.yontu.ag: sinir gerekli, ör. sinir:{min:[-1,-1,-1], max:[1,1,1]}');
    const dizi = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
    const [x0, y0, z0] = dizi(sinir.min), [x1, y1, z1] = dizi(sinir.max);
    const boy = max(x1 - x0, y1 - y0, z1 - z0), h = boy / coz;
    const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
    if (nx * ny * nz > 4.2e7) throw new Error('KK.yontu.ag: ızgara çok büyük (' + nx + '×' + ny + '×' + nz + '), coz değerini düşür');
    const sy = nx, sz = nx * ny, D = new Float32Array(nx * ny * nz);
    let is = 0; const DUR = 6000; // bu kadar SDF çağrısında bir nefes

    // 1) örnekle: yüzeyden uzak 8³ blokları tek çağrıyla geç
    const B = 8, yk = (sqrt(3) * B * h) / 2 * guven, toplamBlok = Math.ceil(nz / B);
    for (let bz = 0; bz < nz; bz += B) {
      for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
        const ex = min(bx + B, nx), ey = min(by + B, ny), ez = min(bz + B, nz);
        const d = sdf(x0 + (bx + (B - 1) / 2) * h, y0 + (by + (B - 1) / 2) * h, z0 + (bz + (B - 1) / 2) * h); is++;
        const uzak = abs(d) > yk;
        for (let k = bz; k < ez; k++) for (let j = by; j < ey; j++) {
          let q = bx + j * sy + k * sz;
          if (uzak) for (let i = bx; i < ex; i++) D[q++] = d;
          else for (let i = bx; i < ex; i++) D[q++] = sdf(x0 + i * h, y0 + j * h, z0 + k * h);
        }
        if (!uzak) is += B * B * B;
        if (is > DUR) { is = 0; yield; }
      }
      if (ilerleme) ilerleme(0.6 * min(1, (bz / B + 1) / toplamBlok));
    }
    if (kapali) {
      const e = h * 0.5, zor = (q) => { if (D[q] < e) D[q] = e; };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { zor(i + j * sy); zor(i + j * sy + (nz - 1) * sz); }
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { zor(i + k * sz); zor(i + (ny - 1) * sy + k * sz); }
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { zor(j * sy + k * sz); zor(nx - 1 + j * sy + k * sz); }
      yield;
    }

    // 2) hücre köşeleri
    const hucre = new Int32Array(nx * ny * nz).fill(-1), P = [];
    const K = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
    const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    let kose = 0;
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const q = i + j * sy + k * sz; let m = 0;
        for (let c = 0; c < 8; c++) if (D[q + K[c]] < 0) m |= 1 << c;
        if (m === 0 || m === 255) continue;
        let X = 0, Yy = 0, Z = 0, n = 0;
        for (let e = 0; e < 24; e += 2) {
          const a = E[e], b = E[e + 1];
          if (((m >> a) & 1) === ((m >> b) & 1)) continue;
          const da = D[q + K[a]], db = D[q + K[b]], t = da / (da - db);
          X += (a & 1) + ((b & 1) - (a & 1)) * t; Yy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
        }
        hucre[q] = kose++; P.push(x0 + (i + X / n) * h, y0 + (j + Yy / n) * h, z0 + (k + Z / n) * h);
      }
      if ((k & 7) === 7) yield;
    }

    // 3) yüzeye oturt, normal, AO
    const poz = new Float32Array(P), nor = new Float32Array(poz.length), kap = new Float32Array(kose);
    P.length = 0;
    const eps = h * 0.45, tavan = h * 0.6;
    for (let v = 0; v < kose; v++) {
      let x = poz[v * 3], y = poz[v * 3 + 1], z = poz[v * 3 + 2], gx = 0, gy = 1, gz = 0; const ax = x, ay = y, az = z;
      for (let tur = 0; tur < 3; tur++) {
        gx = sdf(x + eps, y, z) - sdf(x - eps, y, z); gy = sdf(x, y + eps, z) - sdf(x, y - eps, z); gz = sdf(x, y, z + eps) - sdf(x, y, z - eps);
        const u = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= u; gy /= u; gz /= u;
        if (tur === 2) break;
        const d = sdf(x, y, z) / max(u / (2 * eps), 0.5);
        x = kis(x - gx * d, ax - tavan, ax + tavan); y = kis(y - gy * d, ay - tavan, ay + tavan); z = kis(z - gz * d, az - tavan, az + tavan);
      }
      // kenara dayanan (kapatılmış) köşeler sınırda kalsın
      if (kapali) { x = kis(x, x0, x1); y = kis(y, y0, y1); z = kis(z, z0, z1); }
      poz[v * 3] = x; poz[v * 3 + 1] = y; poz[v * 3 + 2] = z; nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
      if (ao) {
        let t = 0, w = 0.5; const s = boy * aoUzak;
        for (let a = 1; a <= 5; a++) { const r = (s * a * a) / 25; t += w * kis(1 - sdf(x + gx * r, y + gy * r, z + gz * r) / r, 0, 1); w *= 0.72; }
        kap[v] = kis(1 - aoGuc * t / 1.45, 0, 1);
      } else kap[v] = 1;
      is += 26; if (is > DUR) { is = 0; if (ilerleme) ilerleme(0.65 + (0.3 * v) / kose); yield; }
    }

    // 4) yüzler
    const I = [];
    const dort = (a, b, c, d, ters) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (ters) { const t = b; b = d; d = t; }
      const u = (p, q) => (poz[p * 3] - poz[q * 3]) ** 2 + (poz[p * 3 + 1] - poz[q * 3 + 1]) ** 2 + (poz[p * 3 + 2] - poz[q * 3 + 2]) ** 2;
      if (u(a, c) <= u(b, d)) I.push(a, b, c, a, c, d); else I.push(a, b, d, b, c, d);
    };
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const q = i + j * sy + k * sz, ic = D[q] < 0;
        if (j && k && ic !== D[q + 1] < 0) dort(hucre[q - sy - sz], hucre[q - sz], hucre[q], hucre[q - sy], !ic);
        if (i && k && ic !== D[q + sy] < 0) dort(hucre[q - 1 - sz], hucre[q - 1], hucre[q], hucre[q - sz], !ic);
        if (i && j && ic !== D[q + sz] < 0) dort(hucre[q - 1 - sy], hucre[q - sy], hucre[q], hucre[q - 1], !ic);
      }
      if ((k & 7) === 7) yield;
    }

    // 5) UV: 'kutu' (baskın eksene göre, dikişte köşe çoğaltılır), 'silindir' (y ekseni), 'duzlem' (xy), 'yok'
    let pz = poz, nr = nor, ka = kap, uv = null, idx = I;
    if (uvModu === 'kutu' || uvModu === 'silindir') {
      const harita = new Map(), kay = [], U = [], yeni = new Uint32Array(I.length);
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; let dal = 0, orta = 0;
        if (uvModu === 'kutu') {
          const X = abs(nor[a] + nor[b] + nor[c]), Yk = abs(nor[a + 1] + nor[b + 1] + nor[c + 1]), Z = abs(nor[a + 2] + nor[b + 2] + nor[c + 2]);
          dal = X >= Yk && X >= Z ? 0 : Yk >= Z ? 1 : 2;
        } else orta = atan2(poz[a + 2] + poz[b + 2] + poz[c + 2], poz[a] + poz[b] + poz[c]);
        for (let s = 0; s < 3; s++) {
          const v = I[t + s], x = poz[v * 3], y = poz[v * 3 + 1], z = poz[v * 3 + 2]; let uu, vv, anahtar;
          if (uvModu === 'kutu') { uu = dal === 0 ? z : x; vv = dal === 1 ? z : y; anahtar = v * 3 + dal; }
          else { let f = atan2(z, x); if (f - orta > PI) f -= 2 * PI; else if (orta - f > PI) f += 2 * PI; const tur = f > PI ? 2 : f < -PI ? 0 : 1; uu = f / (2 * PI); vv = y; anahtar = v * 3 + tur; }
          let n = harita.get(anahtar);
          if (n === undefined) { n = kay.length; harita.set(anahtar, n); kay.push(v); U.push(uu * uvOlcek, vv * uvOlcek); }
          yeni[t + s] = n;
        }
        if (t % 30000 === 0) yield;
      }
      const N = kay.length; pz = new Float32Array(N * 3); nr = new Float32Array(N * 3); ka = new Float32Array(N); uv = new Float32Array(U);
      for (let n = 0; n < N; n++) { const v = kay[n]; pz[n * 3] = poz[v * 3]; pz[n * 3 + 1] = poz[v * 3 + 1]; pz[n * 3 + 2] = poz[v * 3 + 2]; nr[n * 3] = nor[v * 3]; nr[n * 3 + 1] = nor[v * 3 + 1]; nr[n * 3 + 2] = nor[v * 3 + 2]; ka[n] = kap[v]; }
      idx = yeni;
    } else if (uvModu === 'duzlem') {
      uv = new Float32Array(kose * 2);
      for (let v = 0; v < kose; v++) { uv[v * 2] = poz[v * 3] * uvOlcek; uv[v * 2 + 1] = poz[v * 3 + 1] * uvOlcek; }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pz, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    g.setAttribute('ao', new THREE.BufferAttribute(ka, 1));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // ek köşe özellikleri: {boya:(x,y,z,nx,ny,nz)=>sayı|dizi}
    if (ozellik) for (const ad in ozellik) {
      const N = pz.length / 3; let dz = null, b = 1;
      for (let v = 0; v < N; v++) {
        const s = ozellik[ad](pz[v * 3], pz[v * 3 + 1], pz[v * 3 + 2], nr[v * 3], nr[v * 3 + 1], nr[v * 3 + 2]);
        if (!dz) { b = Array.isArray(s) ? s.length : 1; dz = new Float32Array(N * b); }
        if (b === 1) dz[v] = s; else for (let c = 0; c < b; c++) dz[v * b + c] = s[c];
        if ((v & 2047) === 2047) yield;
      }
      if (dz) g.setAttribute(ad, new THREE.BufferAttribute(dz, b));
    }
    g.setIndex(new THREE.BufferAttribute(idx instanceof Uint32Array ? idx : new Uint32Array(idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    if (!g.index.count) console.warn('KK.yontu.ag: boş ağ; sinir yontuyu içeriyor mu, işaret doğru mu (içerisi eksi)?');
    if (ilerleme) ilerleme(1);
    return g;
  }

  // Tek seferde (ana iş parçacığını tutar; yalnız küçük ağlar için, coz <= 32)
  Y.ag = (sdf, secenek) => { const u = uret(sdf, secenek); let r; do r = u.next(); while (!r.done); return r.value; };
  // Parça parça: nefes = c.nefes. Sahnelerde bunu kullan.
  Y.agParcali = async (sdf, secenek, nefes) => {
    const u = uret(sdf, secenek); let r = u.next();
    while (!r.done) { await nefes(); r = u.next(); }
    return r.value;
  };

  // Malzemeyi `ao` köşe özelliğini kullanır hale getirir. Var olan onBeforeCompile'ı korur. guc: 0..1.5
  Y.aoUygula = (m, guc = 1) => {
    const eski = m.onBeforeCompile, eskiAnahtar = m.customProgramCacheKey.bind(m)();
    const u = { value: guc }; m.userData.uKkAo = u;
    m.onBeforeCompile = function (s, r) {
      if (eski) eski.call(this, s, r);
      s.uniforms.uKkAo = u;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vKkAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKkAo = ao;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uKkAo; varying float vKkAo;')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float a = clamp(mix(1.0, vKkAo, uKkAo), 0.0, 1.0);
          reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a * a;
          reflectedLight.directDiffuse *= mix(1.0, a, 0.45); reflectedLight.directSpecular *= mix(1.0, a, 0.6); }`);
    };
    m.customProgramCacheKey = () => 'kkao|' + eskiAnahtar;
    m.needsUpdate = true;
    return m;
  };

  Y.birlestir = (dizi) => THREE.BufferGeometryUtils.mergeGeometries(dizi);
  // fn(u, v) → yükseklik; Float dokusu (R). Büyük haritalar için c.pisir çok daha hızlı.
  Y.yukseklik = (fn, w, h = w, tekrar = false) => {
    const d = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = fn((i + 0.5) / w, (j + 0.5) / h);
    const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; if (tekrar) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  };

  KK.yontu = Y;
})();
