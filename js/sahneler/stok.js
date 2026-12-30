/* STOK: 21 × 21 = 441 kare, her kare 1 kg. Son adımda kamera çekilir: 113 × 80 = 9.040 kare, UF6 stokunun tamamı. */
SB.sahne({ id: 'stok', darOlcek: 3.0, gecis: SB.gecis.kesinti, adlar: [['a', 'Kilogram', 1.3, 0, .06, { boy: .34 }]],
  bas: { ad: 0, kap: 0, kg: 0, tum: 0 },
  durumlar: [{ ad: [1, 2.6, 'usta', .3] }, { ad: [0, 1.2], kap: [1, 1, 'usta', .5], kg: [182, 2.8, 'cikis', 1.2] }, { kg: [409, 4.2, 'ikili', .4] }, { kg: [441, 1.8, 'ikili', .5] }, { gen: [4.4, 5, 'agir', .2], x: [1.3, 5, 'agir', .2], y: [-1.0, 5, 'agir', .2], tum: [1, 4.5, 'ikili', 1] }],
  frag: `void main(){ vec2 p = P(); vec3 zem = kkHex(0xb93a1e), krem = kkHex(0xffe9c4), sar = kkHex(0xffd84a), c = zem;
    if (u_ad > 0.) { float cs = .0118; vec2 i = floor(p / cs), o = (i + .5) * cs; float h = kkHash12(i), m = step(0., sd_a(o)) * smoothstep(0., .15, u_ad * 1.15 - h * .5 - (o.x + .7) * .35); c = mix(c, krem, m * DO(KUTU(p - o, vec2(cs * .4 * smoothstep(0., .5, u_ad))))); }
    float s = .034; vec2 b = p / s + 10.5, k = floor(b), f = (fract(b) - .5) * s; bool blok = all(greaterThanEqual(k, vec2(0.))) && k.x < 21. && k.y < 21.;
    if (blok) { float n = k.y * 21. + k.x, dol = clamp(u_kg - n, 0., 1.), z = .5 * (1. - dol) * step(.001, dol); float d = DO(KUTU(f - vec2(0., z * .03), vec2(.0142))); c = mix(c, zem * .62, DO(KUTU(f, vec2(.0142))) * u_kap); c = mix(c, sar, d * step(.001, dol) * u_kap); }
    else if (u_tum > 0. && k.x >= 0. && k.x < 113. && k.y > -60. && k.y < 21.) { float r = length((k - 10.) / vec2(103., 70.)); float a = smoothstep(0., .12, u_tum * 1.5 - r); if (k.y > -60. && k.y >= -59.) c = mix(c, kkHex(0x7c2410), DO(KUTU(f, vec2(.0128))) * a); }
    cikti = vec4(c, 1.); }`,
  adim(i, c, s) { if (s.anlik) return; if (i === 0) c.ses.cal('muhur', { guc: .6, gecikme: .4 }); if (i === 1) SB.tik(c, 30, 2.6, { bas: 1.2, ad: 'kazi', guc: .4 }); if (i === 2) SB.tik(c, 44, 3.8, { bas: .4, guc: .4 }); if (i === 3) { SB.tik(c, 12, 1.6, { bas: .5, guc: .5 }); c.ses.cal('muhur', { guc: .8, gecikme: 2.2 }); } if (i === 4) c.ses.cal('ordu', { guc: .5, gecikme: .8 }); } });
