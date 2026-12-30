// Hazır geçiş şablonları: KK.gecisler. Sahne `gecis: 'yanma'` ya da `gecis: { ad:'yanma', sure:2.4, uniforms:{...} }` der.
// Girdi görüntü-lineer (0..1). 1'i aşan çıktı ışık taşması (bloom + ışın) üretir. Motor p=0'da A'ya, p=1'de B'ye kusursuz bağlar.
(function () {
  const KK = (window.KK = window.KK || {});
  const renk = (h) => ({ value: new THREE.Color(h) }), v2 = (x, y) => ({ value: new THREE.Vector2(x, y) });
  // Q: ortalanmış, oranı düzeltilmiş koordinat; AL/BL: örnek
  const O = `
#define AL(u) texture(tA, u).rgb
#define BL(u) texture(tB, u).rgb
vec2 Q(vec2 u){ return (u - .5) * vec2(uOran, 1.); }
`;
  const G = (KK.gecisler = KK.gecisler || {});

  G.capraz = { sure: 0.6, glsl: O + `vec4 gecis(vec2 uv, float p){ return vec4(mix(AL(uv), BL(uv), smoothstep(0., 1., p)), 1.); }` };

  G.cozulme = { sure: 1.1, glsl: O + `vec4 gecis(vec2 uv, float p){
    float n = kkFbmUcuz(Q(uv) * 3.4, 4), m = smoothstep(0., 1., p * 1.7 - n * .7);
    vec2 k = vec2(kkFbm(Q(uv) * 2.1, 3), kkFbm(Q(uv) * 2.1 + 9., 3)) * .02;
    return vec4(mix(AL(uv + k * m), BL(uv - k * (1. - m)), m), 1.); }` };

  G.karartma = { sure: 1.4, glsl: O + `vec4 gecis(vec2 uv, float p){
    vec2 d = uv - .5; float a = smoothstep(.5, 0., p), b = smoothstep(.5, 1., p);
    return vec4(AL(.5 + d * (1. - .06 * p)) * a * a + BL(.5 + d * (1.06 - .06 * p)) * b * b, 1.); }` };

  // Işık patlaması: A yanıp beyaza taşar, B ışığın içinden çıkar
  G.flas = { sure: 1.6, uniforms: { uMerkez: v2(0.5, 0.5) }, glsl: O + `uniform vec2 uMerkez; vec4 gecis(vec2 uv, float p){
    float r = length(Q(uv) - Q(uMerkez)), a = smoothstep(0., .4, p), b = smoothstep(.3 - .12 * min(r, 1.), .8, p), kal = pow(1. - b, 3.);
    vec3 A = AL(uv + (uMerkez - uv) * a * a * .12), B = BL(uv);
    vec3 is = vec3(1.25, 1.02, .78) * (pow(a, 9.) * 12. + exp(-r * 6.) * a * a * 12.);
    return vec4(mix(A * (1. + a * a * a * 14.) + is, B * (1. + kal * 8.) + vec3(1.2, 1., .8) * kal * mix(4., 9., exp(-r * 3.)), smoothstep(.34, .42, p)), 1.); }` };

  // Yanma: kahverengileşir, delinir, kenarı kor
  G.yanma = { sure: 2.4, uniforms: { uMerkez: v2(0.5, 0.42) }, glsl: O + `uniform vec2 uMerkez; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); float n = kkFbm(q * 2.3 + 1.7, 5) * .55 + kkFbm(q * 12., 3) * .11;
    float d = length(q - Q(uMerkez)) * .62 + n * .62, e = mix(-.5, 1.35, p) - d;
    vec2 isi = vec2(kkSimplex(vec3(q * 7. - vec2(0., uZaman * 1.6), 1.)), 0.) * .006 * exp(-abs(e) * 9.);
    vec3 a = AL(uv + isi), b = BL(uv + isi);
    float k = smoothstep(-.3, -.01, e); a = mix(a, a * vec3(.5, .27, .13), k); a = mix(a, vec3(.008, .005, .004), smoothstep(-.06, -.012, e));
    float tit = .55 + .9 * kkDeger(vec3(q * 22., uZaman * 3.)), h = exp(-pow((e + .004) / .012, 2.)), h2 = exp(-pow((e + .02) / .06, 2.)) * .22;
    vec3 c = mix(a, b, smoothstep(0., .008, e)); c += kkKor(.62 + .3 * tit) * h * tit * 1.6 + kkKor(.45) * h2 * tit;
    vec2 kg = vec2(q.x * 26. + kkSimplex(vec2(q.y * 3., uZaman)) * 1.5, q.y * 26. - uZaman * 9.); vec2 kid = floor(kg); vec3 kh = kkHash32(kid);
    float koz = step(.965, kh.z) * smoothstep(.16, .02, length(fract(kg) - .25 - kh.xy * .5)) * smoothstep(-.35, .05, e) * smoothstep(.5, .1, e); c += kkKor(.75) * koz * 2.;
    return vec4(c, 1.); }` };

  // Çatlak: ışık çatlaklardan fışkırır, parçalar ayrılıp düşer
  G.catlak = { sure: 2.2, uniforms: { uMerkez: v2(0.5, 0.5), uIsik: renk('#ff9a45') }, glsl: O + `uniform vec2 uMerkez; uniform vec3 uIsik; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv), m = Q(uMerkez); float r = length(q - m);
    vec2 w = q * 3.1 + 5. + .13 * vec2(kkSimplex(q * 7.), kkSimplex(q * 7. + 19.)) + .03 * vec2(kkSimplex(q * 28.), kkSimplex(q * 28. + 7.));
    vec4 v = kkVoronoi(w); float yay = smoothstep(0., .42, p) * 1.5, acik = smoothstep(yay, yay - .35, r);
    float t0 = .4 + .16 * v.z + r * .16, d = clamp((p - t0) / .34, 0., 1.), dd = d * d;
    vec2 kay = (normalize(q - m + 1e-4) * .1 + (v.zw - .5) * .12) * dd + vec2(0., -.42) * dd * d; float don = (v.w - .5) * 1.1 * dd;
    vec2 g = kkDon(don) * (q - m) + m - kay; vec3 a = AL(clamp(g / vec2(uOran, 1.) + .5, 0., 1.));
    float ay = .012 * acik + d * .62, parca = smoothstep(ay, ay + .012, v.y);
    vec3 b = BL(uv) * (1. + 1.2 * smoothstep(.7, .4, p));
    float isik = acik * smoothstep(1., .5, p); vec3 is = uIsik * isik * (exp(-v.y * 16.) * .9 + (1. - parca) * mix(8., .15, smoothstep(.36, .66, p)));
    a *= 1. - .65 * d; a += a * (1. - smoothstep(0., .05, v.y - ay)) * d;
    return vec4(mix(b, a, parca) + is, 1.); }` };

  // Eriyik: akkor metal üstten dolar, soğuyunca B
  G.eriyik = { sure: 2.6, glsl: O + `vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); float dam = kkDeger(vec2(q.x * 5.5, 1.)) * .3 + kkDeger(vec2(q.x * 15., 4.)) * .12 + kkSimplex(vec2(q.x * 2.2, uZaman * .35)) * .06;
    float on = 1.12 - p * 2.05 - dam * smoothstep(0., .3, p) * smoothstep(1., .6, p) + .1, e = uv.y - on; // e>0: metalin içi
    float yas = clamp(e / .62, 0., 1.); vec2 ak = vec2(q.x * 3.2, q.y * 2.1 + uZaman * 1.1); vec2 ara; float n = kkBukFbm(ak * .8, ara);
    float isi = mix(1.05, .28, yas) + n * .22; float kab = smoothstep(.1, .5, n + yas * .9 - .28);
    vec3 met = kkKor(isi) * mix(1.25, .1, kab * smoothstep(.15, .8, yas));
    met += vec3(1.6, 1.25, .8) * exp(-pow((e - .012) / .014, 2.)) * 3.;
    vec3 a = AL(uv + vec2(kkSimplex(vec3(q * 6. - vec2(0., uZaman * 1.5), 2.)) * .005 * exp(e * 7.), 0.)); a += kkKor(.5) * exp(min(e, 0.) * 7.) * .55; // önündeki yüzeye ışık vurur
    return vec4(mix(a, mix(met, BL(uv), smoothstep(.45, .98, yas + n * .15)), smoothstep(0., .004, e)), 1.); }` };

  // Mürekkep: siyah yayılır, içinden B açılır
  G.murekkep = { sure: 2.2, uniforms: { uMerkez: v2(0.5, 0.5), uRenk: renk('#0d0b0a') }, glsl: O + `uniform vec2 uMerkez; uniform vec3 uRenk; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); vec2 b = kkBuk(q * 1.7, .55); float n = kkFbm(b, 5) * .5 + kkFbm(q * 16., 3) * .06, r = length(q - Q(uMerkez)) * .8 + n * .7;
    float d1 = mix(-.5, 2.1, smoothstep(0., .72, p)) - r, d2 = mix(-.5, 2.1, smoothstep(.28, 1., p)) - r - .1 * kkFbm(q * 5. + 3., 4);
    vec3 a = AL(uv), c = a * mix(vec3(1.), uRenk + .12, smoothstep(-.09, 0., d1) * .55);
    float kenar = exp(-pow(d1 / .012, 2.)); c = mix(c, uRenk * (1. + .6 * n), smoothstep(-.004, .02, d1)); c *= 1. - .5 * kenar;
    vec3 y = BL(uv); y = mix(uRenk, y, smoothstep(0., .35, d2)); return vec4(mix(c, y, smoothstep(-.02, .05, d2)), 1.); }` };

  // Lake: sıvı siyah (ya da uRenk) cephe, parlak dudak
  G.lake = { sure: 2.0, uniforms: { uRenk: renk('#050505'), uYonu: v2(1, 0.12) }, glsl: O + `uniform vec3 uRenk; uniform vec2 uYonu; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv), y = normalize(uYonu); float s = dot(q, y) / (uOran * .5), yan = dot(q, vec2(-y.y, y.x));
    vec2 bk = q + .16 * vec2(kkSimplex(q * 1.9 + 4.), kkSimplex(q * 1.9 + 11.)); float ny = dot(bk, vec2(-y.y, y.x)), n = kkSimplex(vec2(ny * 1.5, 1. + uZaman * .2)) * .26 + kkSimplex(vec2(ny * 4.2, 3. + uZaman * .4)) * .1 + kkSimplex(q * 5.5) * .025;
    float e1 = mix(-1.55, 1.7, smoothstep(0., .7, p)) + n - s, e2 = mix(-1.6, 1.75, smoothstep(.34, 1., p)) + n * .7 - s;
    float kal = .05 + .05 * (.5 + .5 * kkSimplex(vec2(ny * 3., 8.))), dud = clamp(e1 / kal, 0., 1.), eg = cos(dud * 1.5708); vec2 su = vec2(kkSimplex(vec3(q * 1.6, uZaman * .35)), kkSimplex(vec3(q * 1.6 + 7., uZaman * .35))); vec3 N = normalize(vec3(y * eg * 2.2 + vec2(-y.y, y.x) * eg * n * 1.6 + su * .16, 1.));
    float kir = smoothstep(-.35, .5, kkSimplex(vec2(ny * 4.5, 20. + uZaman * .3))); vec3 lak = uRenk * (1. + 1.3 * eg * eg * kir) + kkStudyo(reflect(normalize(vec3(q * .55, -1.)), N), .1) * mix(.07, .12, eg); lak += vec3(1.7, 1.6, 1.4) * exp(-pow((dud - .34) / mix(.05, .16, kir), 2.)) * kir * step(.001, e1); lak *= mix(.55, 1., smoothstep(0., .16, dud));
    vec3 a = AL(uv - y * .025 * exp(min(e1, 0.) * 22.)); a *= 1. - .55 * exp(min(e1, 0.) * 14.);
    vec3 c = mix(a, lak, smoothstep(0., .006, e1)); return vec4(mix(c, BL(uv), smoothstep(0., .5, e2)), 1.); }` };

  // Kumaş: rüzgârda savrulan ipek ekranı süpürür
  G.kumas = { sure: 2.4, uniforms: { uRenk: renk('#cfe0db'), uRenk2: renk('#3d7f86') }, glsl: O + `uniform vec3 uRenk, uRenk2; float KIV(vec2 q, float z){ float b = q.x * 1.5 + q.y * .55 + .32 * sin(q.y * 2.6 + z * 1.7) + .12 * sin(q.y * 6.1 - z * 2.3);
      return sin(b * 5.2 - z * 3.4) * .5 + sin(b * 11.3 - z * 5.1 + 1.) * .22 + sin(b * 23. + q.y * 3. - z * 4.) * .06; }
    vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); float z = uZaman, x = q.x / (uOran * .5); float dalga = .16 * sin(q.y * 3.1 + z * 2.6) + .07 * sin(q.y * 8. - z * 4.);
    float on = mix(2.1, -1.5, smoothstep(0., .74, p)) + dalga, arka = mix(2.3, -1.6, smoothstep(.28, 1., p)) + dalga * 1.5 + .1 * sin(q.y * 5. + 2. - z * 3.);
    float h = KIV(q, z), e = .004; vec2 g = vec2(KIV(q + vec2(e, 0), z) - h, KIV(q + vec2(0, e), z) - h) / e; vec3 N = normalize(vec3(-g * .19, 1.)), L = normalize(vec3(-.6, .55, .55)), V = vec3(0, 0, 1);
    vec3 T = normalize(vec3(1., 0., g.x * .19)); float nl = dot(N, L); vec3 kum = kkKaristir(uRenk2, uRenk, smoothstep(-.35, .85, nl)) * (.16 + .84 * kkSarili(nl, .35)) + kkGGXYonlu(N, T, V, L, .55, .22, vec3(.16)) * uRenk * 1.5;
    kum *= .93 + .07 * sin(gl_FragCoord.x * 1.6) * sin(gl_FragCoord.y * 1.6);
    float ic = smoothstep(0., .006, x - on), dis = smoothstep(0., .006, arka - x);
    vec3 a = AL(uv) * (1. - .5 * exp(-max(on - x, 0.) * 7.)), b = BL(uv) * (1. - .5 * exp(-max(x - arka, 0.) * 6.));
    kum *= mix(.35, 1., smoothstep(0., .12, x - on)) + .8 * exp(-pow((x - on - .012) / .01, 2.));
    return vec4(mix(mix(a, kum, ic), b, 1. - dis), 1.); }` };

  // Kum: görüntü rüzgârla tanelere ayrılıp savrulur
  G.kum = { sure: 2.4, uniforms: { uRenk: renk('#d9a76a') }, glsl: O + `uniform vec3 uRenk; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); float s = q.x / uOran + .5, n = kkFbm(vec2(q.x * 1.6, q.y * 5.), 5) * .3 + kkFbm(q * 21., 2) * .09, e = mix(-.45, 1.5, p) - (1. - s) - n; // sağdan sola
    float sav = smoothstep(-.02, .34, e); vec2 t = vec2(sav * (.18 + .3 * kkHash12(floor(gl_FragCoord.xy * .5))), sav * .07 * kkSimplex(q * 3. + uZaman));
    vec3 a = AL(clamp(uv + t, 0., 1.)), b = BL(uv); float tane = kkHash12(floor(gl_FragCoord.xy * .5) + 7.); float kal = step(sav * 1.05, tane);
    float cizgi = kkDeger(vec2(q.x * 3. + uZaman * 7., q.y * 90.)) * kkDeger(vec2(q.x * 7. + uZaman * 13., q.y * 220.)); float toz = smoothstep(-.12, .12, e) * smoothstep(.75, .1, e);
    vec3 c = mix(b, mix(a, uRenk * (.5 + tane * .7), smoothstep(0., .25, sav) * .8), kal * (1. - smoothstep(.3, .5, sav)));
    return vec4(c + uRenk * toz * (.16 + 1.1 * cizgi), 1.); }` };

  // Dalış: kamera A'nın içine çekilir, B öteden gelir
  G.dalis = { sure: 1.8, uniforms: { uMerkez: v2(0.5, 0.5) }, glsl: O + `uniform vec2 uMerkez; vec4 gecis(vec2 uv, float p){
    vec2 d = uv - uMerkez; float j = kkHash12(gl_FragCoord.xy), a = p * p, b = (1. - p) * (1. - p), g = sin(p * KK_PI); vec3 A = vec3(0.), B = vec3(0.); float t = 0.;
    for (int i = 0; i < 14; i++) { float f = (float(i) + j) / 14., w = 1. - f * .6; A += AL(uMerkez + d * mix(1., .1, a) * (1. - f * .3 * g)) * w; B += BL(uMerkez + d * (1. + b * .9) * (1. - f * .3 * g)) * w; t += w; }
    A /= t; B /= t; float r = length(Q(uv) - Q(uMerkez)), m = smoothstep(-.18, .18, p * 1.7 - .35 - r * .75 + .12 * kkFbm(Q(uv) * 3., 3));
    return vec4(mix(A * (1. + a * 1.4), B * (1. + b * 1.8), m), 1.); }` };

  // Şeritler: ekran bambu şeritlere yarılır, her şerit kendi ekseninde döner
  G.seritler = { sure: 2.2, uniforms: { uAdet: 26 }, glsl: O + `uniform float uAdet; vec4 gecis(vec2 uv, float p){
    float n = floor(uAdet * min(uOran, 1.78) / 1.78), x = uv.x * n, c = floor(x), l = fract(x) - .5, h = kkHash11(c + 3.);
    float t0 = (c / n) * .5 + h * .08, a = clamp((p - t0) / .4, 0., 1.); a = a * a * (3. - 2. * a); float th = a * KK_PI, w = abs(cos(th)), u = l / max(w, .001);
    float g = sin(a * KK_PI), y = uv.y + g * .02 * (h - .5); if (abs(u) > .5) return vec4(vec3(.012, .01, .006), 1.);
    vec2 s = vec2((c + .5 + u) / n, y); vec3 k = a < .5 ? AL(s) : BL(s); float yan = u * 2.; vec3 N = normalize(vec3(sin(th) * (a < .5 ? 1. : -1.) + yan * .55 * g, 0., w + .15));
    k *= mix(1., .3 + .9 * max(dot(N, normalize(vec3(-.5, .3, .8))), 0.), g); k += vec3(1., .95, .75) * pow(max(dot(N, normalize(vec3(-.35, .1, .9))), 0.), 40.) * g * .8;
    return vec4(k * mix(1., smoothstep(.5, .44, abs(u)), g), 1.); }` };

  // Dokuma: B satır satır atkı ipliğiyle örülür, mekiğin başı parlar
  G.dokuma = { sure: 2.6, uniforms: { uSatir: 96 }, glsl: O + `uniform float uSatir; vec4 gecis(vec2 uv, float p){
    float y = uv.y * uSatir, r = floor(y), f = fract(y) - .5, t0 = (r / uSatir) * .62 + kkHash11(r) * .06, k = clamp((p - t0) / .3, 0., 1.); k = k * k * (3. - 2. * k); float ters = mod(r, 2.), x = ters > .5 ? 1. - uv.x : uv.x, e = k * 1.1 - .03 - x;
    float ic = smoothstep(0., .004, e), taze = exp(-max(e, 0.) * 5.) * ic * smoothstep(1., .75, p); float ip = sqrt(max(0., 1. - f * f * 4.)), at = .5 + .5 * cos(uv.x * uSatir * uOran * KK_PI + ters * KK_PI);
    vec3 a = AL(uv) * (1. - .35 * ic), b = BL(uv); vec3 c = mix(a, b * mix(1., ip * (.65 + .6 * at) * 1.3, max(taze, smoothstep(1., .6, p) * .5)), ic);
    c += b * taze * .8 + vec3(1.6, 1.5, 1.3) * exp(-pow((e - .004) / .006, 2.)) * ip * step(.001, k) * step(k, .999) * 1.8; return vec4(c, 1.); }` };

  // Sis: katman katman örter, açılır
  G.sis = { sure: 2.6, uniforms: { uRenk: renk('#a7a1ad') }, glsl: O + `uniform vec3 uRenk; vec4 gecis(vec2 uv, float p){
    vec2 q = Q(uv); float n1 = kkFbm(vec2(q.x * 1.3 + uZaman * .22, q.y * 3.2), 5), n2 = kkFbm(vec2(q.x * 2.4 - uZaman * .3, q.y * 5.) + 7., 5), y = uv.y;
    float m1 = smoothstep(0., .7, p * 2.7 - y * .9 - .25 + n1 * .8), m2 = smoothstep(0., .8, (p - .4) * 2.9 - (1. - y) * .8 + n2 * .8);
    vec3 s = uRenk * (.88 + .3 * n1 + .22 * n2 + .16 * y), c = mix(AL(uv), s, m1); return vec4(mix(c, BL(uv), m2), 1.); }` };
})();
