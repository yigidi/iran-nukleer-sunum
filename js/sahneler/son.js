/* SON: kapaktaki sayaca dönüş. Son bilinen sayı yazılır, sonra bozunup soru işaretine döner. */
SB.sahne({ id: 'son', gecis: SB.gecis.yariomur, adlar: [['a', '440,9', .98, 0, .1, { boy: .42 }], ['b', '?', .5, 0, .04, { boy: .42 }]],
  bas: { dol: 0, soru: 0, arka: 1 }, durumlar: [{ dol: [1, 3.6, 'giris', .3] }, { soru: [1, 4.4, 'dogrusal', .4] }, { dol: [0, 2.4], soru: [0, 2.4], arka: [.35, 2] }],
  frag: SB.SAYAC(`float ia = step(-.0008, sd_a(o)) * step(h.z, u_dol * 1.02) * step(u_dol * .001 + u_soru * 1.02, h.x + .0001), eb = u_soru * 1.02 - h.x, ib = step(-.0008, sd_b(o)) * step(0., eb) * step(.001, u_soru);
    float gor = max(ia, ib), yeni = ib * exp(-max(eb, 0.) * 40.) * step(u_soru, .999) + ia * exp(-abs(u_dol * 1.02 - h.z) * 45.) * step(u_dol, .999);`),
  son: { bloom: .35, esik: .8 },
  adim(i, c, s) { if (s.anlik) return; if (i === 0) SB.tik(c, 30, 3.6, { us: .6, guc: .26 }); if (i === 1) { SB.tik(c, 26, 4.4, { us: 1.7, guc: .24 }); c.ses.cal('sonme', { guc: .5, gecikme: 4 }); } } });
