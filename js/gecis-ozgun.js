/* Bu sunuma özgü dokuz geçiş. Hazır geçişlerin hiçbiri kullanılmaz; her biri çıkan ya da giren sahnenin konusundan doğar.
   A çıkan, B giren sahne; p 0→1. p=0 tam A, p=1 tam B. */
SB.gecis = (() => {
  const O = `
    vec3 Ax(vec2 u){ return texture(tA, clamp(u, 0., 1.)).rgb; } vec3 Bx(vec2 u){ return texture(tB, clamp(u, 0., 1.)).rgb; }
    vec2 Q(vec2 u){ return (u - .5) * vec2(uOran, 1.); } vec2 G(vec2 q){ return q / vec2(uOran, 1.) + .5; }
    float ES(float a, float b, float x){ return smoothstep(a, b, x); }\n`;
  const y = (sure, glsl) => ({ sure, glsl: O + glsl });
  return {
    // 1 · Sayım: her vuruş yeni sahneden bir nokta açar; vuruş sıklığı üstel artar
    sayim: y(2.6, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); vec3 c = Ax(uv);
      for (int k = 0; k < 3; k++) { float s = k == 0 ? .034 : k == 1 ? .052 : .078; vec2 g = q / s + float(k) * 7.3, i = floor(g); vec3 h = kkHash32(i + float(k) * 31.);
        float an = .04 + .74 * pow(h.z, .38), yas = p - an; if (yas < 0.) continue;
        float r = .57 * ES(0., .16, yas), d = length(fract(g) - .5 - (h.xy - .5) * .3 * (1. - ES(0., .2, yas))); float m = ES(r, r - .05, d);
        c = mix(c, Bx(uv), m); c += vec3(.85, .95, .3) * exp(-yas * 34.) * ES(.34, .05, d) * 1.4; }
      return vec4(mix(c, Bx(uv), ES(.8, 1., p)), 1.); }`),
    // 2 · Santrifüj: görüntü hızlanarak döner, ağır olan (eski sahne) dış cidara çekilir, yenisi eksende birikir
    santrifuj: y(2.6, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float r = length(q), a = atan(q.y, q.x), w = sin(p * 3.14159), D = ES(0., 1., p);
      float hiz = w * w * 5.; vec3 A = vec3(0.), B = vec3(0.);
      for (int i = 0; i < 9; i++) { float f = (float(i) - 4.) / 9. * w * w * .55; float aa = a + (D * D) * 9. * (1. + r * .5) + f; vec2 qa = vec2(cos(aa), sin(aa)) * r * (1. - .55 * D * D);
        float ab = a - (1. - D) * (1. - D) * 9. * (1.2 - r * .3) + f; A += Ax(G(qa)); B += Bx(G(vec2(cos(ab), sin(ab)) * r)); }
      A /= 9.; B /= 9.; float cidar = mix(-.12, 1.25, ES(.18, .92, p)) + .012 * sin(a * 9. + p * 40.) * w; float m = ES(cidar + .012, cidar - .012, r);
      vec3 c = mix(A, B, m); c *= 1. - .5 * w * exp(-pow((r - cidar) / .02, 2.)); return vec4(c, 1.); }`),
    // 3 · Sismograf: yazıcı uç kâğıdı boydan boya geçer; sınır, titreyen izin kendisidir
    sismograf: y(2.4, `float iz(float yy, float z){ return (kkSimplex(vec2(yy * 9., z)) * .5 + kkSimplex(vec2(yy * 31., z + 3.)) * .35 + kkSimplex(vec2(yy * 80., z + 9.)) * .15); }
      vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float L = uOran * .5, w = sin(p * 3.14159), x0 = mix(-L - .02, L + .02, p * p * (3. - 2. * p)); float g = .2 * w;
      float s = x0 + g * iz(q.y, 2.), e = q.x - s; vec3 c = mix(Bx(uv), Ax(uv + vec2(.012 * exp(-abs(e) * 14.) * w, 0.)), step(0., e));
      for (int k = 1; k < 5; k++) { float f = float(k), s2 = x0 - f * .055 * w + g * (1. - f * .16) * iz(q.y, 2. + f * .7); c = mix(c, vec3(.48, .02, .01), ES(.0022, .0008, abs(q.x - s2)) * (.55 - f * .1) * w); }
      c = mix(c, vec3(.5, .02, .01), ES(.0055, .003, abs(e)) * ES(0., .06, w)); return vec4(c, 1.); }`),
    // 4 · Kesinti: şehir mahalle mahalle kararır, yeni sahne ada ada enerji alır
    kesinti: y(2.4, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv), s = vec2(.125, .167), i = floor(q / s), f = fract(q / s); float mah = kkHash12(floor(i / vec2(3., 2.)) + 5.), h = kkHash12(i);
      float sira = mah * .7 + h * .3; float son = .42 * sira, gel = .5 + .36 * (1. - sira);
      float a = 1. - ES(son, son + .03, p); a *= 1. - .6 * step(.5, fract(p * 60. + h)) * ES(son - .05, son, p) * step(.001, p); float b = ES(gel, gel + .025, p); b *= 1. - .5 * step(.5, fract(p * 55. + h)) * (1. - ES(gel + .02, gel + .08, p));
      vec3 c = Ax(uv) * a + Bx(uv) * b; float ay = ES(.0, .03, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))); c *= mix(1., ay, ES(0., .1, p) * ES(1., .9, p)); 
      c += vec3(1., .62, .15) * exp(-pow((p - son) / .012, 2.)) * .5 * step(.004, p); return vec4(c, 1.); }`),
    // 5 · Eşyükselti: ekran bir araziye dönüşür, yeni sahne kot kot yükselir
    esyukselti: y(2.8, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float h = .5 + .5 * kkFbm(q * 1.5 + 4., 4); h = clamp(h * .8 + .2 * (1. - length(q)), 0., 1.);
      float N = 14., kat = floor(h * N) / N, su = mix(-.12, 1.12, p), e = su - (1. - kat); float w = ES(0., .15, p) * ES(1., .85, p);
      float l = abs(fract(h * N + .5) - .5) / max(fwidth(h * N), 1e-4); vec2 eg = vec2(dFdx(h), dFdy(h)) * uBoyut.y * .012;
      vec3 c = mix(Ax(uv + eg * w), Bx(uv - eg * (1. - ES(0., .12, e))), ES(0., .02, e)); c *= 1. - .45 * w * exp(-abs(e) * 16.); 
      c = mix(c, vec3(.95, .82, .6), (1. - ES(.6, 1.6, l)) * w * (.18 + .8 * exp(-abs(e) * 12.))); return vec4(c, 1.); }`),
    // 6 · Göçük: basınç halkası geçer, eski sahne sütun sütun çöker, toz oturunca yenisi görünür
    gocuk: y(3.0, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float r = length(q), R = p * 3.4; float hal = exp(-pow((r - R) / .06, 2.)); vec2 u = uv - normalize(q + 1e-5) * hal * .035 / vec2(uOran, 1.);
      float x = floor(q.x * 150.), h = kkHash11(x + 300.), t0 = .2 + abs(q.x) * .16 + h * .16 + .1 * kkDeger(vec2(x * .06, 2.)), dus = max(p - t0, 0.) / .34; float kay = dus * dus * 1.25;
      float ust = 1. - kay, ic = step(u.y, ust); vec3 A = Ax(vec2(u.x, u.y + kay)) * (1. - .5 * ES(0., .5, dus)); vec3 B = Bx(uv);
      float toz = (1. - ES(.62, 1., p)) * ES(.2, .5, p); float n = kkFbmUcuz(q * 3. + vec2(0., -p * 1.5), 4); B = mix(B, vec3(.12, .1, .08) + .16 * n, toz * (.45 + .75 * n));
      vec3 c = mix(B, A, ic); c += vec3(1., .5, .18) * hal * .3 * (1. - p); return vec4(mix(c, Bx(uv), ES(.95, 1., p)), 1.); }`),
    // 7 · Sansür: siyah bantlar satır satır metni örter, sonra çekilir ve altından başka bir belge çıkar
    sansur: y(2.6, `vec4 gecis(vec2 uv, float p){ float N = 13., s = floor(uv.y * N), h = kkHash11(s + 11.), h2 = kkHash11(s + 47.), f = fract(uv.y * N); float yon = mod(s, 2.) < .5 ? uv.x : 1. - uv.x;
      float k = ES(.0 + .26 * h, .26 + .26 * h, p) * 1.02, ac = ES(.52 + .22 * h2, .76 + .22 * h2, p) * 1.02; float ort = step(yon, k), gec = step(yon, ac);
      vec3 c = mix(Ax(uv), Bx(uv), gec); float bant = ort * (1. - gec); vec3 kara = vec3(.006) + .012 * kkDeger(vec2(uv.x * 260., s)); kara += .02 * ES(.0, .08, f) * ES(.16, .08, f); return vec4(mix(c, kara, bant), 1.); }`),
    // 8 · Kopuş: masa ortasından ayrılır; iki yarı birbirinden uzaklaşırken aradan yenisi görünür
    kopus: y(2.6, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float yir = .05 * kkSimplex(vec2(q.y * 3., 4.)) + .018 * kkSimplex(vec2(q.y * 13., 8.)) + .006 * kkSimplex(vec2(q.y * 45., 2.)), ac = pow(ES(.12, 1., p), 1.7) * (uOran * .5 + .16), cat = ES(0., .2, p);
      float us = 1. - 2. * abs(uv.y - .5), an = ES(us * 0., us + .02, cat * 1.05); float yan = sign(q.x - yir); vec2 qa = q; float don = yan * ac * .13; 
      vec2 ql = kkDon(-.12 * ac) * (q + vec2(ac, 0.)), qr = kkDon(.12 * ac) * (q - vec2(ac, 0.)); float yl = .05 * kkSimplex(vec2(ql.y * 3., 4.)) + .018 * kkSimplex(vec2(ql.y * 13., 8.)) + .006 * kkSimplex(vec2(ql.y * 45., 2.)), yr = .05 * kkSimplex(vec2(qr.y * 3., 4.)) + .018 * kkSimplex(vec2(qr.y * 13., 8.)) + .006 * kkSimplex(vec2(qr.y * 45., 2.));
      float L = yl - ql.x, R = qr.x - yr; vec3 B = Bx(G(q * (1. + .06 * (1. - p)))); float gol = exp(-max(-L, 0.) * 9.) + exp(-max(-R, 0.) * 9.); B *= 1. - .4 * min(gol, 1.) * (1. - ES(.7, 1., p));
      vec3 c = B; if (L > 0.) c = Ax(G(ql)); if (R > 0.) c = Ax(G(qr)); float k = min(abs(L), abs(R)); c = mix(c, vec3(.95, .9, .82), ES(.006, .002, k) * cat * ES(1., .9, p) * step(.0, max(L, R))); return vec4(mix(c, Bx(uv), ES(.96, 1., p)), 1.); }`),
    // 9 · Yarı ömür: her atımda kalan hücrelerin yarısı bozunur: 1/2, 1/4, 1/8…
    yariomur: y(3.2, `vec4 gecis(vec2 uv, float p){ vec2 q = Q(uv); float s = .03; vec2 g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 i = floor(g); float h = kkHash12(i + 3.), n = min(floor(-log2(max(h, 1e-4))), 7.);
      float sira = 1. - h; float yarim = floor(-log2(max(1. - sira * .9999, 1e-4))); yarim = min(yarim, 7.); float t0 = .05 + yarim * .115 + .035 * kkHash12(i + 91.), yas = (p - t0) / .09;
      float m = ES(0., 1., yas); float d = length(fract(g) - .5); vec3 c = mix(Ax(uv), Bx(uv), ES(.0, .08, m * .82 - d + .0)); if (yas <= 0.) c = Ax(uv); if (yas >= 1.) c = Bx(uv);
      c += vec3(.8, .95, .3) * step(0., yas) * exp(-yas * 5.) * ES(.4, .1, d) * .9 * ES(1., .9, p); return vec4(c, 1.); }`)
  };
})();
