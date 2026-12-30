/* KAPAK: karanlıkta parçacık sayacı. Her nokta bir vuruş; vuruşlar birikince başlık okunur. */
SB.SAYAC = (sekil) => `void main(){ vec2 p = P(); float cs = .0098; vec2 i = floor(p / cs); vec3 h = kkHash32(i + 71.); vec2 o = (i + .28 + .44 * h.xy) * cs;
  ${sekil}
  float z = uZaman * .45 + h.x * 9. + h.y * 5., vur = step(.9972, kkHash13(vec3(i, floor(z)))) * exp(-fract(z) * 6.);
  float r = cs * (.27 + .2 * h.y), d = DO(r - length(p - o)); float canli = .72 + .28 * sin(uZaman * (.6 + h.x) + h.y * 40.);
  vec3 c = kkHex(0x07110e), isik = kkHex(0xd8f04a);
  c += isik * d * (gor * .85 * canli + yeni * 2.5 + vur * 1.1 * (1. - gor) * u_arka); c += isik * .018 * u_arka * exp(-dot(p, p) * 2.2);
  cikti = vec4(c, 1.); }`;
SB.sahne({ id: 'kapak', adlar: [['a', "İran'ın", .62, 0, .2, { boy: .2 }], ['b', 'Nükleer Gücü', 1.24, 0, -.06, { boy: .24 }]], darOlcek: 2.75,
  bas: { dol: 0, arka: 0 }, durumlar: [{ arka: [1, 2] }, { dol: [1, 5.2, 'giris', .2] }],
  frag: SB.SAYAC('float s = max(sd_a(o), sd_b(o)), ic = step(-.0008, s), e = u_dol * 1.04 - h.z; float gor = ic * smoothstep(0., .02, e), yeni = ic * step(0., e) * exp(-max(e, 0.) * 45.) * step(u_dol, .999);'),
  son: { bloom: .35, esik: .8, hale: 0 },
  adim(i, c, s) { if (s.anlik) return; if (i === 0) SB.tik(c, 7, 9, { bas: 1, guc: .28 }); else { SB.tik(c, 46, 5, { us: .55, guc: .26 }); c.ses.cal('yildiz', { guc: .5, gecikme: 5 }); } } });
