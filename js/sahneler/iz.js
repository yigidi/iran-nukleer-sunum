/* İZ: tek kalem, 1957'den 2026'ya. Genlik temsilîdir: krizin yoğunluğunu sahneler, ölçüm değildir. */
(() => { const X = (y) => 1.9 + (y - 1957) * .055;
SB.sahne({ id: 'iz', gecis: SB.gecis.santrifuj, adlar: [['a', 'İz', .7, 0, .0, { boy: .42 }]],
  bas: { yaz: 0, yil: 1950, tit: 0 },
  durumlar: [{ yaz: [1, 2.8, 'ikili', .8] }, { x: [X(1966), 3.4, 'agir'], y: [.02, 3.4, 'agir'], yil: [1971, 4, 'ikili', 1.6] }, { x: [X(1999), 4.4, 'agir'], yil: [2010, 5.6, 'ikili', .3] }, { x: [X(2008), 3, 'agir'], yil: [2017.6, 3.6, 'ikili', .3] }, { x: [X(2015), 3, 'agir'], yil: [2026.9, 4.6, 'ikili', .3] }],
  etiketler: [1960, 1970, 1980, 1990, 2000, 2010, 2020].map((y) => ({ yazi: String(y), x: X(y), y: -.29, gor: (d) => (d.yil - 1952) / 4 })),
  frag: `float GG(float a, float b, float w){ a = (a - b) / w; return exp(-a * a); }
    float YIL(float x){ return (x - 1.9) / .055 + 1957.; }
    float GEN(float y){ return .004 + .02 * GG(y, 1979.2, 1.) + .07 * GG(y, 2002.9, .9) + .11 * GG(y, 2006.6, 1.5) + .08 * GG(y, 2009.8, .7) + .09 * smoothstep(2018.2, 2021., y) * smoothstep(2025.2, 2022., y) + .1 * smoothstep(2021., 2024.8, y) + .13 * GG(y, 2025.5, .35) + .13 * GG(y, 2026.3, .35); }
    float F(float x){ return 1.75 * GEN(YIL(x)) * (kkSimplex(vec2(x * 24., 1.)) * .9 + kkSimplex(vec2(x * 61., 7.)) * .6); }
    void main(){ vec2 p = P(); vec3 c = kkHex(0xe6ece4), izg = kkHex(0x9db8a9), mur = kkHex(0xb8241c);
      vec2 g = abs(fract(p / .055 + vec2(-1.9 / .055 + .5, .5)) - .5) * .055, G2 = abs(fract((p - vec2(1.9 + .165, 0.)) / .55 + .5) - .5) * .55; c = mix(c, izg, .28 * max(CZ(g.x, .0006), CZ(g.y, .0006))); c = mix(c, izg, .8 * max(CZ(G2.x, .0011), CZ(G2.y, .0011)));
      float so = sr_a(p), od = DO(sd_a(p)) * smoothstep(0., .015, u_yaz * 1.03 - so); c = mix(c, mur * (.86 + .14 * kkDeger(p * 60.)), od);
      float uc = 1.9 + (u_yil - 1957.) * .055, bas0 = 1.9 - 7. * .055; if (p.x > bas0 - .02 && p.x < uc + .02) { float d = 1e3, ad = pik * 1.5, x0 = p.x - 3. * ad; vec2 a = vec2(x0, F(x0)); for (int i = 1; i <= 6; i++) { float x = x0 + float(i) * ad; vec2 b = vec2(x, F(min(x, uc))); vec2 pa = p - a, ba = b - a; d = min(d, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.))); a = b; }
        c = mix(c, mur, CZ(d, .0027) * step(p.x, uc) * step(bas0, p.x)); }
      vec2 n = p - vec2(uc, F(uc)); float kol = CZ(n.y - n.x * .1, .004) * step(0., n.x) * step(.0, u_yil - 1951.), bas = DO(.011 - length(n)) * step(0., u_yil - 1951.); c = mix(c, kkHex(0x16211d), max(kol, bas));
      cikti = vec4(c, 1.); }`,
  adim(i, c, s) { if (s.anlik) return; c.ses.cal('kazi', { guc: .5, gecikme: .8 }); if (i === 2) SB.tik(c, 34, 5, { bas: .5, guc: .4, us: .8 }); if (i === 4) { SB.tik(c, 40, 4.4, { bas: .4, guc: .5, us: .7 }); c.ses.cal('gok', { guc: .4, gecikme: 4 }); } } }); })();
