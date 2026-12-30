/* ORAN: 1000 atom. Koyu olanlar U-235; sayıları orana birebir eşittir (7, 37, 600, 900). */
SB.sahne({ id: 'oran', gecis: SB.gecis.sayim, adlar: [['a', 'Oran', 1.0, 0, .08, { boy: .5 }]],
  uni(c) { const N = 1000, r = c.rasgele('atom'), s = r.karistir([...Array(N).keys()]) || [], v = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { v[i * 4] = s[i] & 255; v[i * 4 + 1] = s[i] >> 8; v[i * 4 + 3] = 255; } const t = new c.THREE.DataTexture(v, 40, 25); t.needsUpdate = true; return { tSira: c.at(t) || t }; },
  bas: { ad: 0, izg: 0, or: 0, sar: 0 },
  durumlar: [{ ad: [1, 2.4, 'usta', .4] }, { ad: [0, 1.2], x: [-.05, 1.5], izg: [1, 1.8, 'usta', .5], or: [7, 1.6, 'cikis', 1.8] }, { or: [37, 2.2, 'ikili', .5] }, { or: [600, 5, 'ikili', .5], sar: [1, 5, 'ikili', .5] }, { or: [900, 3, 'ikili', .5], sar: [0, 3] }],
  frag: `uniform sampler2D tSira; void main(){ vec2 p = P(); vec3 zem = kkHex(0xedbd1f), koyu = kkHex(0x1a1404), c = zem;
    float cs = .0172; vec2 q = kkDon(.42) * p, i = floor(q / cs) + .5; vec2 o = kkDon(-.42) * (i * cs); float s = sd_a(o), m = smoothstep(-.012, .012, s);
    float r = cs * mix(.13, .56, m) * u_ad * smoothstep(0., .4, u_ad * 1.6 - length(o) * .6); c = mix(c, mix(kkHex(0xc4920a), koyu, m), DO(r - length(p - o)) * step(.001, r));
    if (u_izg > 0.) { float g = .0232; vec2 a = p + .0018 * u_sar * vec2(sin(uZaman * 31. + p.y * 50.), cos(uZaman * 27. + p.x * 50.)) * sin(3.14159 * u_sar), b = a / g + vec2(20., 12.5), k = floor(b);
      if (all(greaterThanEqual(k, vec2(0.))) && k.x < 40. && k.y < 25.) { vec4 t = texelFetch(tSira, ivec2(k), 0); float n = t.r * 255. + t.g * 65280., acik = smoothstep(0., .3, u_izg * 1.4 - (k.x + k.y) / 65.), u5 = smoothstep(0., mix(1., 14., step(40., u_or)), u_or - n);
        float rr = mix(.27, .45, u5) + .12 * sin(3.14159 * u5); float d = DO((rr * acik - length(fract(b) - .5)) * g); c = mix(c, mix(kkHex(0xc4920a), koyu, u5), d * step(.01, acik)); } }
    cikti = vec4(c, 1.); }`,
  adim(i, c, s) { if (s.anlik) return; if (i === 0) c.ses.cal('muhur', { guc: .5, gecikme: .5 }); if (i === 1) SB.tik(c, 7, 1.5, { bas: 1.8, guc: .5 }); if (i === 2) SB.tik(c, 18, 2, { bas: .5 }); if (i === 3) { c.ses.cal('ordu', { guc: .5, gecikme: .4 }); SB.tik(c, 40, 4.5, { bas: .6, us: .7 }); } if (i === 4) SB.tik(c, 24, 2.6, { bas: .6 }); } });
