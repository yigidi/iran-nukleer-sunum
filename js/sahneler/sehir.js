/* ŞEHİR: önce bir kentin pencereleri; sonra 100 pencerelik tek cephe (2'si nükleer); sonra 22 eşit kule (bugün 1). */
SB.sahne({ id: 'sehir', darOlcek: 2.75, gecis: SB.gecis.sismograf, adlar: [['a', 'Şehir', 1.1, 0, .1, { boy: .42 }]],
  bas: { kent: 0, cep: 0, iki: 0, kule: 0, hedef: 0 },
  durumlar: [{ kent: [1, 3.4, 'ikili', .3] }, { kent: [0, 1.4], cep: [1, 2, 'usta', .7], iki: [1, 1.4, 'usta', 3] }, { cep: [0, 1.2], kule: [1, 1.6, 'usta', .8], hedef: [1, 4.4, 'ikili', 2] }],
  frag: `void main(){ vec2 p = P(); vec3 zem = kkHex(0x0b1426), c = zem, sari = kkHex(0xffc53d), mavi = kkHex(0x4a6a9e);
    vec2 cs = vec2(.0125, .0165), i = floor(p / cs), f = fract(p / cs) - .5, o = (i + .5) * cs; float h = kkHash12(i + 9.), pen = DO(KUTU(f * cs, cs * vec2(.3, .34)));
    float ic = smoothstep(-.002, .003, sd_a(o)), yan = smoothstep(0., .05, u_kent * 1.1 - h); float kul = .28 * kkDeger(vec2(floor(i.x / 7.), 3.)) - .36; float gok = step(o.y, kul);
    c = mix(c, zem * 1.75, .55 * pen * u_kent * step(h * .5, .5)); c += pen * yan * smoothstep(.12, .34, uv.y) * mix(sari * (.12 + .3 * gok) * step(.91, kkHash12(i + 40.)), sari * (.75 + .35 * h), ic);
    if (u_cep > 0.) { float g = .066; vec2 b = p / g + 5., k = floor(b), ff = (fract(b) - .5) * g; float dis = KUTU(p, vec2(.365)); c = mix(c, zem * 2.1, u_cep * DO(dis));
      if (dis > .03) { float hh = kkHash12(k + 3.), nuk = max(step(length(k - vec2(6., 7.)), .1), step(length(k - vec2(7., 7.)), .1)), w = DO(KUTU(ff, vec2(.021, .025))) * smoothstep(0., .2, u_cep * 1.2 - hh);
        vec3 r = mix(mavi * (.5 + .3 * hh) * mix(1., .62, u_iki), mix(mavi * .6, sari * 1.35, u_iki), nuk); c = mix(c, r, w); c += sari * .0; }
      c += sari * .10 * u_iki * u_cep * exp(-dot(p - vec2(.132, .165), p - vec2(.132, .165)) * 60.); }
    if (u_kule > 0.) { float g = .054, X = p.x / g + 11., k = floor(X); if (k >= 0. && k < 22.) { float fx = (fract(X) - .5) * g, boy = smoothstep(0., .1, (k < .5 ? u_kule : u_hedef * 1.1 - k / 22.)); float yk = -.24 + .36 * boy; float d = min(.0195 - abs(fx), min(p.y + .24, yk - p.y));
        if (boy > .001) { if (k < .5) c = mix(c, sari * 1.1, DO(d) * u_kule); else { c = mix(c, zem * 2., DO(d) * u_kule); c = mix(c, mavi * 1.5, CZ(d - .0015, .0013) * step(-.002, d) * u_kule); } } } }
    cikti = vec4(c, 1.); }`,
  etiketler: [{ yazi: 'Bugün', x: -.567, y: -.285, gor: (d) => d.kule * 2 - 1 }, { yazi: '2041 hedefi: 20 GWe', x: .594, y: -.285, hizala: 'sag', gor: (d) => d.hedef * 4 - 3 }],
  son: { bloom: .3, esik: .75 },
  adim(i, c, s) { if (s.anlik) return; if (i === 0) SB.tik(c, 24, 3, { bas: .3, guc: .2 }); if (i === 1) { c.ses.cal('muhur', { guc: .35, gecikme: .8 }); c.ses.cal('yildiz', { guc: .6, gecikme: 3.1 }); } if (i === 2) SB.tik(c, 22, 4, { bas: 2, guc: .4 }); } });
