// Ortak GLSL parçaları (GLSL ES 3.00). Her ad `kk` ile başlar; her parça koruma (#ifndef) altındadır,
// iki kez eklense de tekrar tanım hatası çıkmaz. Kullanım: KK.glsl.hepsi ya da KK.glsl.al('gurultu','isik').
(function () {
  const KK = (window.KK = window.KK || {});
  const G = {};

  // ---------------------------------------------------------------- temel
  G.temel = /* glsl */ `
#ifndef KKG_TEMEL
#define KKG_TEMEL
#ifndef KK_PI
#define KK_PI 3.14159265359
#endif
#define KK_TAU 6.28318530718
float kkSat(float x){ return clamp(x, 0.0, 1.0); }
vec3  kkSat(vec3 x){ return clamp(x, 0.0, 1.0); }
// a..b aralığını 0..1'e taşır (kırpılmış); kkEs: aynısının yumuşağı
float kkAra(float x, float a, float b){ return clamp((x - a) / (b - a), 0.0, 1.0); }
float kkEs(float x, float a, float b){ float t = kkAra(x, a, b); return t * t * (3.0 - 2.0 * t); }
// x çevresinde g genişliğinde yumuşak tepe
float kkTepe(float x, float m, float g){ float d = (x - m) / g; return exp(-d * d); }
mat2 kkDon(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
mat3 kkDonX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 kkDonY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 kkDonZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
// kenar yumuşatmalı eşik: d<0 içerisi. fwidth kullanır (yalnız fragment'ta, döngü/dal dışında çağır)
#define kkKenar(d) (1.0 - smoothstep(-0.75, 0.75, (d) / max(fwidth(d), 1e-6)))
// sin'siz hash (Hoskins)
float kkHash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float kkHash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float kkHash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2  kkHash21(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec2  kkHash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3  kkHash31(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec3  kkHash32(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec3  kkHash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
#endif
`;

  // ---------------------------------------------------------------- gürültü
  G.gurultu = G.temel + /* glsl */ `
#ifndef KKG_GURULTU
#define KKG_GURULTU
// Değer gürültüsü 0..1 (ucuz)
float kkDeger(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(kkHash12(i), kkHash12(i + vec2(1,0)), f.x), mix(kkHash12(i + vec2(0,1)), kkHash12(i + vec2(1,1)), f.x), f.y);
}
float kkDeger(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(kkHash13(i), kkHash13(i + vec3(1,0,0)), f.x), mix(kkHash13(i + vec3(0,1,0)), kkHash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kkHash13(i + vec3(0,0,1)), kkHash13(i + vec3(1,0,1)), f.x), mix(kkHash13(i + vec3(0,1,1)), kkHash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// Döşenebilir değer gürültüsü: tam sayı devirli (pişirilecek dokular için)
float kkDegerDoner(vec2 p, vec2 devir){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec2 a = mod(i, devir), b = mod(i + 1., devir);
  return mix(mix(kkHash12(a), kkHash12(vec2(b.x, a.y)), f.x), mix(kkHash12(vec2(a.x, b.y)), kkHash12(b), f.x), f.y);
}
// Simplex -1..1
float kkSimplex(vec2 v){
  const vec2 C = vec2(0.211324865405187, 0.366025403784439);
  vec2 i = floor(v + dot(v, C.yy)), x0 = v - i + dot(i, C.xx);
  vec2 i1 = x0.x > x0.y ? vec2(1., 0.) : vec2(0., 1.);
  vec2 x1 = x0 - i1 + C.xx, x2 = x0 - 1. + 2. * C.xx;
  vec3 m = max(.5 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.); m = m * m; m = m * m;
  vec2 g0 = kkHash22(i) * 2. - 1., g1 = kkHash22(i + i1) * 2. - 1., g2 = kkHash22(i + 1.) * 2. - 1.;
  return 90. * dot(m, vec3(dot(g0, x0), dot(g1, x1), dot(g2, x2)));
}
float kkSimplex(vec3 v){
  const vec2 C = vec2(1. / 6., 1. / 3.);
  vec3 i = floor(v + dot(v, C.yyy)), x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz), l = 1. - g, i1 = min(g.xyz, l.zxy), i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx, x2 = x0 - i2 + C.yyy, x3 = x0 - .5;
  vec4 m = max(.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.); m = m * m; m = m * m;
  return 52. * dot(m, vec4(dot(kkHash33(i) - .5, x0), dot(kkHash33(i + i1) - .5, x1), dot(kkHash33(i + i2) - .5, x2), dot(kkHash33(i + 1.) - .5, x3)));
}
// fbm -1..1 (yaklaşık). oktav <= 8
float kkFbm(vec2 p, int oktav){
  float a = .5, t = 0.; const mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 8; i++) { if (i >= oktav) break; t += a * kkSimplex(p); p = m * p + 17.3; a *= .5; }
  return t;
}
float kkFbm(vec3 p, int oktav){
  float a = .5, t = 0.; const mat3 m = mat3(0., 1.6, 1.2, -1.6, .72, -.96, -1.2, -.96, 1.28);
  for (int i = 0; i < 8; i++) { if (i >= oktav) break; t += a * kkSimplex(p); p = m * p + 11.7; a *= .5; }
  return t;
}
float kkFbm(vec2 p){ return kkFbm(p, 5); }
float kkFbm(vec3 p){ return kkFbm(p, 5); }
// Ucuz fbm, 0..1 (değer gürültüsü)
float kkFbmUcuz(vec2 p, int oktav){
  float a = .5, t = 0., n = 0.; const mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 8; i++) { if (i >= oktav) break; t += a * kkDeger(p); n += a; p = m * p + 9.1; a *= .5; }
  return t / n;
}
float kkFbmDoner(vec2 p, vec2 devir, int oktav){
  float a = .5, t = 0., n = 0.;
  for (int i = 0; i < 8; i++) { if (i >= oktav) break; t += a * kkDegerDoner(p, devir); n += a; p *= 2.; devir *= 2.; p += 3.; a *= .5; }
  return t / n;
}
// Sırtlı fbm 0..1: dağ sırtı, damar, kırışık
float kkSirt(vec2 p, int oktav){
  float a = .5, t = 0., o = 1.; const mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 8; i++) { if (i >= oktav) break; float n = 1. - abs(kkSimplex(p)); n *= n; t += a * n * o; o = n; p = m * p + 5.7; a *= .5; }
  return t;
}
// Eğri (curl) gürültü: ıraksamasız akış alanı
vec2 kkEgri(vec2 p){
  const float e = .01;
  float a = kkSimplex(p + vec2(0, e)), b = kkSimplex(p - vec2(0, e)), c = kkSimplex(p + vec2(e, 0)), d = kkSimplex(p - vec2(e, 0));
  return vec2(a - b, d - c) / (2. * e);
}
vec3 kkEgri(vec3 p){
  const float e = .02; const vec3 k1 = vec3(31.4, 17.7, -9.2), k2 = vec3(-11.8, 41.3, 23.9);
  vec3 dx = vec3(e, 0, 0), dy = vec3(0, e, 0), dz = vec3(0, 0, e);
  float zy = kkSimplex(p + k2 + dy) - kkSimplex(p + k2 - dy), yz = kkSimplex(p + k1 + dz) - kkSimplex(p + k1 - dz);
  float xz = kkSimplex(p + dz) - kkSimplex(p - dz), zx = kkSimplex(p + k2 + dx) - kkSimplex(p + k2 - dx);
  float yx = kkSimplex(p + k1 + dx) - kkSimplex(p + k1 - dx), xy = kkSimplex(p + dy) - kkSimplex(p - dy);
  return vec3(zy - yz, xz - zx, yx - xy) / (2. * e);
}
// Alan bükme: p'yi gürültüyle kaydırır (mermer, pas, mürekkep)
vec2 kkBuk(vec2 p, float guc){ return p + guc * vec2(kkFbm(p + 3.1, 3), kkFbm(p + vec2(7.7, -4.2), 3)); }
vec3 kkBuk(vec3 p, float guc){ return p + guc * vec3(kkFbm(p + 3.1, 3), kkFbm(p + vec3(7.7, -4.2, 1.9), 3), kkFbm(p - 6.6, 3)); }
// İki kademeli bükülmüş fbm; q ara değeri renk ayırmak için
float kkBukFbm(vec2 p, out vec2 q){
  q = vec2(kkFbm(p, 4), kkFbm(p + vec2(5.2, 1.3), 4));
  vec2 r = vec2(kkFbm(p + 3. * q + vec2(1.7, 9.2), 4), kkFbm(p + 3. * q + vec2(8.3, 2.8), 4));
  return kkFbm(p + 3. * r, 4);
}
#endif
`;

  // ---------------------------------------------------------------- voronoi ve çatlak
  G.voronoi = G.gurultu + /* glsl */ `
#ifndef KKG_VORONOI
#define KKG_VORONOI
// x: en yakın nokta uzaklığı, y: HÜCRE KENARINA gerçek uzaklık (çatlak için), zw: hücre kimliği (0..1)
vec4 kkVoronoi(vec2 p, float duzensiz){
  vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), o = (kkHash22(n + g) - .5) * duzensiz + .5, r = g + o - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  float me = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(i, j), o = (kkHash22(n + g) - .5) * duzensiz + .5, r = g + o - f;
    if (dot(mr - r, mr - r) > 1e-5) me = min(me, dot(.5 * (mr + r), normalize(r - mr)));
  }
  return vec4(sqrt(md), me, kkHash22(n + mg + 7.7));
}
vec4 kkVoronoi(vec2 p){ return kkVoronoi(p, 1.); }
// x: F1, y: F2-F1, z: kimlik
vec3 kkVoronoi(vec3 p){
  vec3 n = floor(p), f = fract(p); float a = 8., b = 8., id = 0.;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(i, j, k), r = g + kkHash33(n + g) - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; id = kkHash13(n + g + 3.3); } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
}
// Çatlak ağı 0..1 (1 = çatlağın içi). en: hücre birimi cinsinden yarı genişlik. Kenar gürültüyle kırıklaşır.
float kkCatlak(vec2 p, float en){
  vec2 q = p + .12 * vec2(kkSimplex(p * 2.3), kkSimplex(p * 2.3 + 19.)) + .035 * vec2(kkSimplex(p * 9.), kkSimplex(p * 9. + 7.));
  float e = kkVoronoi(q).y, w = en * (.45 + .9 * kkDeger(p * 1.7 + 4.));
  return 1. - smoothstep(w * .35, w, e);
}
#endif
`;

  // ---------------------------------------------------------------- SDF ilkelleri
  G.sdf = G.temel + /* glsl */ `
#ifndef KKG_SDF
#define KKG_SDF
float kkSmin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / max(k, 1e-5); return min(a, b) - h * h * k * .25; }
float kkSmax(float a, float b, float k){ return -kkSmin(-a, -b, k); }
float kkOy(float a, float b, float k){ return kkSmax(a, -b, k); } // a'dan b'yi yumuşakça oyar
// 2B
float kkCember(vec2 p, float r){ return length(p) - r; }
float kkKutu(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float kkParca(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-8), 0., 1.)); }
// ucu incelen darbe: a'da ra, b'de rb yarıçap
float kkDarbe(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / max(dot(d, d), 1e-8), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
float kkUcgen(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.), q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.), q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float kkYay(vec2 p, float r, float aci, float kalin){ p.x = abs(p.x); vec2 s = vec2(sin(aci), cos(aci)); return (s.y * p.x > s.x * p.y ? length(p - s * r) : abs(length(p) - r)) - kalin; }
// 3B
float kkKure(vec3 p, float r){ return length(p) - r; }
float kkElips(vec3 p, vec3 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-6); }
float kkKutu(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float kkKapsul(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 q = p - a, d = b - a; float h = clamp(dot(q, d) / max(dot(d, d), 1e-8), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
float kkHalka(vec3 p, float R, float r){ return length(vec2(length(p.xz) - R, p.y)) - r; }
float kkSilindir(vec3 p, float r, float h, float k){ vec2 d = vec2(length(p.xz) - r, abs(p.y) - h) + k; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - k; }
#endif
`;

  // ---------------------------------------------------------------- renk
  G.renk = G.temel + /* glsl */ `
#ifndef KKG_RENK
#define KKG_RENK
float kkParlak(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kkSrgbden(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 kkSrgbye(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
// 0xRRGGBB → lineer. Örnek: kkHex(0xB3261A)
vec3 kkHex(int h){ return kkSrgbden(vec3((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255.); }
vec3 kkOklab(vec3 c){
  vec3 l = pow(max(mat3(.4122214708, .2119034982, .0883024619, .5363325363, .6806995451, .2817188376, .0514459929, .1073969566, .6299787005) * c, 0.), vec3(1. / 3.));
  return mat3(.2104542553, 1.9779984951, .0259040371, .7936177850, -2.4285922050, .7827717662, -.0040720468, .4505937099, -.8086757660) * l;
}
vec3 kkOklabdan(vec3 c){
  vec3 l = mat3(1., 1., 1., .3963377774, -.1055613458, -.0894841775, .2158037573, -.0638541728, -1.2914855480) * c; l = l * l * l;
  return mat3(4.0767416621, -1.2684380046, -.0041960863, -3.3077115913, 2.6097574011, -.7034186147, .2309699292, -.3413193965, 1.7076147010) * l;
}
// Çamurlaşmayan renk karışımı (lineer girer, lineer çıkar)
vec3 kkKaristir(vec3 a, vec3 b, float t){ return max(kkOklabdan(mix(kkOklab(a), kkOklab(b), t)), 0.); }
vec3 kkPalet(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b * cos(KK_TAU * (c * t + d)); }
// Akkor renk: t 0..1 → siyah, koyu kırmızı, turuncu, sarı, akça. Lineer HDR (1'i aşar)
vec3 kkKor(float t){ t = max(t, 0.); return vec3(1.9, .42, .06) * pow(t, 1.6) * 2.2 + vec3(1.4, .95, .35) * pow(t, 5.) * 3. + vec3(.5, .8, 1.) * pow(t, 11.) * 3.; }
vec3 kkDoygun(vec3 c, float s){ return max(mix(vec3(kkParlak(c)), c, s), 0.); }
#endif
`;

  // ---------------------------------------------------------------- ışık
  G.isik = G.gurultu + G.renk + /* glsl */ `
#ifndef KKG_ISIK
#define KKG_ISIK
float kkSchlick(float u){ float m = clamp(1. - u, 0., 1.), k = m * m; return k * k * m; }
vec3 kkFresnel(float u, vec3 f0){ return f0 + (1. - f0) * kkSchlick(u); }
// GGX speküler (D*G*F*NoL). puruz: algısal pürüz 0..1
vec3 kkGGX(vec3 n, vec3 v, vec3 l, float puruz, vec3 f0){
  float a = max(puruz * puruz, .002), a2 = a * a; vec3 h = normalize(v + l);
  float nl = max(dot(n, l), 0.), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  float d = nh * nh * (a2 - 1.) + 1., D = a2 / (KK_PI * d * d);
  float G = .5 / max(nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2), 1e-4);
  return D * G * kkFresnel(vh, f0) * nl;
}
// Yönlü (anizotropik) GGX: dövülmüş/taranmış metal, ipek. t: teğet yönü, px/py: iki yöndeki pürüz
vec3 kkGGXYonlu(vec3 n, vec3 t, vec3 v, vec3 l, float px, float py, vec3 f0){
  vec3 b = normalize(cross(n, t)); t = cross(b, n); vec3 h = normalize(v + l);
  float ax = max(px * px, .002), ay = max(py * py, .002), nl = max(dot(n, l), 0.), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.);
  float X = dot(t, h) / ax, Y = dot(b, h) / ay, d = X * X + Y * Y + nh * nh, D = 1. / (KK_PI * ax * ay * d * d);
  float gv = nl * length(vec3(ax * dot(t, v), ay * dot(b, v), nv)), gl = nv * length(vec3(ax * dot(t, l), ay * dot(b, l), nl));
  return D * .5 / max(gv + gl, 1e-4) * kkFresnel(max(dot(v, h), 0.), f0) * nl;
}
// Sarılmış lambert (kemik, kâğıt, deri): w 0..1
float kkSarili(float nl, float w){ return max((nl + w) / ((1. + w) * (1. + w)), 0.); }
// Kumaş parlaması (Charlie yaklaşığı)
float kkKumas(float nh, float puruz){ float i = 1. / max(puruz, .05), s2 = max(1. - nh * nh, 0.); return (2. + i) * pow(s2, i * .5) / KK_TAU; }
// İnce film girişimi: kalinlik nm (200..900), u: cos bakış
vec3 kkInceFilm(float u, float kalinlik){
  float ct = sqrt(1. - (1. - u * u) / (1.45 * 1.45)); vec3 faz = 4. * KK_PI * 1.45 * kalinlik * ct / vec3(640., 545., 455.);
  return .5 + .5 * cos(faz + KK_PI);
}
// Yükseklik alanından teğet uzayı normali. h: komşu yükseklik farkları (sağ-sol, üst-alt)
vec3 kkNormal(vec2 h, float guc){ return normalize(vec3(-h * guc, 1.)); }
// Sahte ortam: üç yumuşak kutulu stüdyo. Metalin yansıtacak bir şeyi olsun diye
vec3 kkStudyo(vec3 r, float puruz){
  float k = mix(.02, .6, puruz); vec3 c = mix(vec3(.015, .014, .016), vec3(.09, .085, .08), kkEs(r.y, -.3, 1.));
  c += vec3(1.5, 1.32, 1.1) * 2.2 * kkEs(dot(r, normalize(vec3(-.7, .55, .45))), .86 - k, .93 + k * .1);
  c += vec3(.55, .7, .95) * .8 * kkEs(dot(r, normalize(vec3(.95, .15, .1))), .9 - k, .97);
  c += vec3(1.) * .9 * kkEs(r.y, .82 - k, .95) ;
  return c;
}
#endif
`;

  // ---------------------------------------------------------------- su ve sıvı yüzey
  G.su = G.isik + /* glsl */ `
#ifndef KKG_SU
#define KKG_SU
// Trokoit dalga toplamı: xy = eğim (dh/dx, dh/dy), z = yükseklik. yon: rüzgâr açısı
vec3 kkDalga(vec2 p, float z, float yon, int adet){
  vec3 t = vec3(0.); float a = 1., f = 1., top = 0.;
  for (int i = 0; i < 12; i++) { if (i >= adet) break;
    float ac = yon + (kkHash11(float(i) * 7.13) - .5) * 2.2; vec2 d = vec2(cos(ac), sin(ac));
    float faz = dot(p, d) * f + z * sqrt(9.8 * f) * .35 + float(i) * 1.7, s = exp(sin(faz) - 1.), ds = s * cos(faz);
    t += a * vec3(d * ds * f, s); top += a; p += d * ds * a * .15; a *= .78; f *= 1.23;
  }
  return t / top;
}
// Kostik ışık ağı 0..~2
float kkKostik(vec2 p, float z){
  float t = 0.; mat2 m = mat2(-.8, .6, -.6, -.8);
  for (int i = 0; i < 3; i++) { p = m * p * 1.27; t += 1. / (1. + 14. * kkVoronoiF(p + .35 * vec2(sin(z + p.y), cos(z * .8 + p.x)))); }
  return pow(t * .62, 3.) * 3.;
}
// Damla halkası: merkezden r uzaklıkta, t sn önce düşmüş damlanın yüksekliği
float kkHalkalar(float r, float t, float hiz, float dalga){ float o = r - t * hiz; return sin(o * KK_TAU / dalga) * exp(-o * o / (dalga * dalga * 2.)) * exp(-t * 1.3) / (1. + 3. * r); }
#endif
`;
  // kkKostik'in kullandığı yalın F1 (voronoi parçasına bağlanmasın)
  G.su = G.su.replace('#define KKG_SU\n', `#define KKG_SU
float kkVoronoiF(vec2 p){ vec2 n = floor(p), f = fract(p); float d = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + kkHash22(n + g) - f; d = min(d, dot(r, r)); } return sqrt(d); }
`);

  // ---------------------------------------------------------------- doku yardımcıları
  G.doku = G.gurultu + /* glsl */ `
#ifndef KKG_DOKU
#define KKG_DOKU
// Üç düzlemli örnekleme: UV'siz yontular için. n: yüzey normali (aynı uzayda)
vec4 kkUcDuzlem(sampler2D d, vec3 p, vec3 n, float keskin){
  vec3 w = pow(abs(n), vec3(keskin)); w /= w.x + w.y + w.z;
  return texture(d, p.zy) * w.x + texture(d, p.xz) * w.y + texture(d, p.xy) * w.z;
}
// Tekrarı kırarak döşeme (dönmüş iki kopya, gürültü maskesiyle)
vec4 kkDose(sampler2D d, vec2 uv){
  float m = smoothstep(.35, .65, kkDeger(uv * .73 + 11.));
  return mix(texture(d, uv), texture(d, kkDon(2.1) * uv * .93 + .37), m);
}
// Yükseklik dokusundan eğim (merkez fark)
vec2 kkEgim(sampler2D d, vec2 uv, vec2 px){
  return vec2(texture(d, uv + vec2(px.x, 0.)).r - texture(d, uv - vec2(px.x, 0.)).r, texture(d, uv + vec2(0., px.y)).r - texture(d, uv - vec2(0., px.y)).r);
}
#endif
`;

  G.hepsi = G.voronoi + G.sdf + G.su + G.doku;
  // Seçerek al: KK.glsl.al('sdf','renk')
  G.al = (...adlar) => adlar.map((a) => { if (typeof G[a] !== 'string') throw new Error('KK.glsl parçası yok: ' + a); return G[a]; }).join('\n');
  KK.glsl = G;
})();
