/* DAĞ: eşyükselti haritası. Konumlar enlem/boylamdan yaklaşık, arazi temsilîdir. Patlama değil, bilginin sönüşü gösterilir. */
(() => { const S = { natanz: [.2, .0], fordo: [.02, .3], isfahan: [.21, -.3], hondab: [-.4, .17] };
SB.sahne({ id: 'dag', darOlcek: 2.7, gecis: SB.gecis.esyukselti, adlar: [['a', 'Yeraltı', 1.15, 0, .08, { boy: .4, menzil: 130, tasma: 130, boyut: 220 }]],
  bas: { ad: 0, har: 0, nok: 0, v1: 0, v2: 0, kar: 0 },
  durumlar: [{ ad: [1, 3.6, 'usta', .3] }, { ad: [0, 2], x: [-.1, 3, 'agir'], har: [1, 3.2, 'usta', .4], nok: [1, 2, 'usta', 1.4] }, { v1: [1, 5, 'cikis', .6] }, { kar: [1, 5, 'ikili', .3] }, { v2: [1, 4.5, 'cikis', .6] }],
  uni: (c) => ({ uSt: Object.values(S).map((q) => new c.THREE.Vector2(...q)) }),
  frag: `uniform vec2 uSt[4]; void main(){ vec2 p = P(), p0 = p; vec3 zem = kkHex(0x0d0b09), c = zem, krem = kkHex(0xd9c39a), kor = kkHex(0xff7a3c); float sars = 0., yak = 0., kara = 0.;
      for (int i = 0; i < 4; i++) { vec2 q = p0 - uSt[i]; float r = length(q), v = i < 3 ? u_v1 : u_v2, g = clamp(v * 1.35 - float(i) * .12 * step(float(i), 2.5), 0., 1.), R = g * .62; float on = step(.001, g); p += normalize(q + 1e-5) * .022 * exp(-pow((r - R) / .035, 2.)) * (1. - g) * on; sars += exp(-pow((r - R) / .006, 2.)) * pow(1. - g, 1.6) * on; yak = max(yak, exp(-r * r * 60.) * smoothstep(0., .4, g)); if (i < 3) kara = max(kara, u_kar * smoothstep(.17, .06, length(q * vec2(.85, 1.15)))); }
      float H = .5 + .42 * kkFbm(p * 1.55 + 3., 5); for (int i = 0; i < 4; i++) { vec2 q = p - uSt[i]; H += .32 * exp(-dot(q, q) * 26.); } H += yak * .16 * kkSimplex(p0 * 34.);
      float sd = sd_a(p0), T = sd * 7.5 + .5 + .05 * kkSimplex(p0 * 3.); float N = 15., h1 = H * N, h2 = T * 9.; float l1 = abs(fract(h1) - .5) / max(fwidth(h1), 1e-4), l2 = abs(fract(h2) - .5) / max(fwidth(h2), 1e-4);
      float ana = step(4.5, mod(floor(h1), 5.) + .5); float a1 = (1. - smoothstep(.5, 1.4, l1)) * mix(.3, .62, ana), a2 = (1. - smoothstep(.5, 1.5, l2)) * .3 * smoothstep(-.17, -.02, sd);
      float acil = smoothstep(0., .25, u_har * 1.4 - length(p0 - vec2(.05, 0.)) * .9); a1 *= mix(1., uOran > 1. ? .1 + .9 * smoothstep(.33, .5, uv.x) : .1 + .9 * smoothstep(.36, .5, uv.y), u_har); a1 *= acil * u_har * (1. - yak * .75 * step(.5, kkDeger(p0 * 46.))); 
      c = mix(c, krem, a1); c += krem * .05 * H * u_har * acil; float yz = smoothstep(0., .3, u_ad * 1.5 - (p0.x + .7) * .6); c = mix(c, krem, max(a2 * u_ad * yz, DO(sd) * u_ad * yz * .95));
      c = mix(c, vec3(.0015), kara * u_har); c += kor * sars * 1.3;
      for (int i = 0; i < 4; i++) { vec2 q = p0 - uSt[i]; float r = length(q), g = smoothstep(.0, .3, i < 3 ? u_v1 : u_v2); float dol = DO(.0125 - r), hal = CZ(r - .0125, .0016), x = max(CZ(abs(q.x) - abs(q.y), .0016) * DO(.017 - r), 0.); float gor = u_nok; c = mix(c, mix(kkHex(0xffd84a), kor, g), gor * mix(dol, max(x, hal * .0), g)); }
      cikti = vec4(c, 1.); }`,
  etiketler: [['Natanz', 'natanz'], ['Fordo', 'fordo'], ['İsfahan', 'isfahan'], ['Hondab', 'hondab']].map(([y, k]) => ({ yazi: y, x: S[k][0] + .03, y: S[k][1], hizala: 'sol', gor: (d) => d.nok * 2 - 1 })),
  son: { bloom: .25, esik: .8 },
  adim(i, c, s) { if (s.anlik) return; if (i === 0) c.ses.cal('toprak', { guc: .5, gecikme: .3 }); if (i === 2 || i === 4) c.ses.cal('gok', { guc: .6, gecikme: .6 }); if (i === 3) { KK.ses.ortamDuzey && KK.ses.ortamDuzey(0, 1.5); } else if (KK.ses.ortamDuzey) KK.ses.ortamDuzey(1, 1); } }); })();
