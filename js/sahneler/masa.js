/* MASA: 34 oy (23 kabul, 8 çekimser, 3 ret) ve 2026 boyunca iki tarafın arası. Aralık çizgisi temsilîdir. */
(() => { const N = [8, 11, 15], R = [.2, .285, .37], K = [];
  N.forEach((n, s) => { for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / (n - 1)); K.push([Math.cos(a) * R[s], Math.sin(a) * R[s] - .17, a]); } }); K.sort((a, b) => b[2] - a[2] || a[0] - b[0]);
  const X = (ay) => -.62 + (ay - 1) / 11 * 1.24;
SB.sahne({ id: 'masa', darOlcek: 2.95, gecis: SB.gecis.sansur, adlar: [['a', 'Masa', 1.1, 0, .06, { boy: .46 }]],
  bas: { ad: 0, oy: 0, ayr: 0, hat: 0, ay: 1 },
  durumlar: [{ ad: [1, 2.6, 'usta', .4] }, { ad: [0, 1.4], oy: [34, 3, 'dogrusal', .7], ayr: [1, 1.6, 'usta', 4] }, { oy: [0, 1.2], ayr: [0, 1], hat: [1, 1, 'usta', .5], ay: [6.55, 5, 'ikili', .8] }, { ay: [7.6, 3, 'ikili', .4] }, { ay: [12, 4.5, 'ikili', .4] }],
  uni: (c) => ({ uOy: K.map((k, i) => new c.THREE.Vector3(k[0], k[1], i < 23 ? 0 : i < 31 ? 1 : 2)) }),
  frag: `uniform vec3 uOy[34]; float ARA(float m){ return .012 + .2 * smoothstep(5.9, 2.4, m) + .2 * smoothstep(6.6, 7.35, m) - .06 * smoothstep(9., 10., m) + .02 * smoothstep(10.5, 12., m) + .012 * kkSimplex(vec2(m * 3., 2.)) * smoothstep(0., .6, abs(m - 6.2)); }
    void main(){ vec2 p = P(); vec3 zem = kkHex(0x26143a), alt = kkHex(0xf2b84b), mav = kkHex(0x9ed0e6), c = zem; c *= 1. + .35 * exp(-dot(p, p) * 3.);
      if (u_ad > 0.) { float s = sd_a(p); float yar = smoothstep(-.004, .004, p.x), ac = 1. - u_ad; vec3 rk = mix(alt, mav, yar); c = mix(c, rk, DO(s) * smoothstep(0., .4, u_ad * 1.4 - abs(p.x) * .6) * u_ad); c = mix(c, zem, CZ(p.x, .0045) * u_ad); }
      if (u_oy > 0.) for (int i = 0; i < 34; i++) { vec3 o = uOy[i]; float g = clamp(u_oy - float(i), 0., 1.); if (g <= 0.) continue; float k = u_ayr, d = length(p - o.xy); vec3 r = o.z < .5 ? alt : o.z < 1.5 ? kkHex(0x8c78a4) : kkHex(0xe0523c); r = mix(kkHex(0xf3ebfa), r, k); c = mix(c, r, DO(.0245 * g - d)); }
      if (u_hat > 0.) { float m = (p.x + .62) / 1.24 * 11. + 1., uc = u_ay, g = ARA(clamp(m, 1., 12.)), eg = (ARA(clamp(m + .05, 1., 12.)) - g) / (.05 * 1.24 / 11.), kr = 1. / sqrt(1. + eg * eg); float ic = step(1., m) * step(m, uc); 
        c = mix(c, zem * 1.7, step(1., m) * step(m, 12.) * CZ(p.y + .3, .0009) * u_hat); float ay = abs(fract(m) - .5); c = mix(c, zem * 2.4, step(.99, m) * step(m, 12.01) * DO(.0009 - abs(abs(fract(m + .5) - .5)) * 1.24 / 11.) * DO(.008 - abs(p.y + .3)) * u_hat);
        c = mix(c, mix(alt, mav, .5) * .22, ic * DO(g - abs(p.y)) * u_hat * .5); c = mix(c, alt, CZ((p.y - g) * kr, .0036) * ic * u_hat); c = mix(c, mav, CZ((p.y + g) * kr, .0036) * ic * u_hat); float gu = ARA(uc); vec2 e = vec2(-.62 + (uc - 1.) / 11. * 1.24, gu); c = mix(c, alt, DO(.011 - length(p - e)) * u_hat); c = mix(c, mav, DO(.011 - length(p - e * vec2(1., -1.))) * u_hat); }
      cikti = vec4(c, 1.); }`,
  etiketler: [{ yazi: '23 kabul', x: -.2, y: -.245, gor: (d) => d.ayr * 2 - 1 }, { yazi: '8 çekimser', x: .12, y: -.245, gor: (d) => d.ayr * 2 - 1 }, { yazi: '3 ret', x: .33, y: -.245, gor: (d) => d.ayr * 2 - 1 },
    { yazi: 'ABD', x: -.6, y: .27, hizala: 'sol', renk: '#f2b84b', gor: (d) => d.hat }, { yazi: 'İran', x: -.6, y: -.255, hizala: 'sol', renk: '#9ed0e6', gor: (d) => d.hat },
    ...[['Ocak', 1], ['Haziran', 6], ['Aralık', 12]].map(([y, m]) => ({ yazi: y, x: X(m), y: -.345, gor: (d) => d.hat }))],
  adim(i, c, s) { if (s.anlik) return; if (i === 0) c.ses.cal('davul', { guc: .4, gecikme: .5 }); if (i === 1) SB.tik(c, 34, 3, { bas: .7, guc: .4 }); if (i === 2) c.ses.cal('lif', { guc: .5, gecikme: 4.6 }); if (i === 3) c.ses.cal('yutul', { guc: .5, gecikme: 1.2 }); if (i === 4) SB.tik(c, 12, 4, { bas: .5, guc: .25 }); } }); })();
