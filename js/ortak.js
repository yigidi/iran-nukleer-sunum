/* Bütün sahnelerin ortak iskeleti: tek tam ekran gölgelendirici, 2B dünya, durum alanları u_<ad> olarak gölgelendiriciye gider. */
window.SB = (() => {
  const BAS = /* glsl */`uniform vec3 uBak; float pik;
    vec2 P(){ pik = uBak.z / uBoyut.y; return (uv - .5 - uKaydir) * vec2(uOran, 1.) * uBak.z + uBak.xy; }
    float DO(float d){ return smoothstep(-pik, pik, d); }                       // içerisi artı uzaklık → örtü
    float CZ(float d, float k){ return DO(max(k, pik * .7) - abs(d)); }          // çizgi
    float KUTU(vec2 p, vec2 b){ vec2 q = abs(p) - b; return -(length(max(q, 0.)) + min(max(q.x, q.y), 0.)); }
  `;
  // Harf alanı: sd_k(p) dünya biriminde kenar uzaklığı (içi +), sr_k(p) yazılış sırası
  function ad(c, k, yazi, en, cx, cy, sec = {}) {
    const a = c.metinDoku({ yazi, boyut: 260, kayan: true, ...sec }), D = a.duzen, K = Math.min(en / (D.sag - D.sol), sec.boy || .36), x = cx - (D.sag + D.sol) / 2 * K, y = cy - .35 * K, B = a.kutu;
    return { uni: { ['tS' + k]: a.doku, ['uK' + k]: new c.THREE.Vector4(B.x0 * K + x, B.y0 * K + y, (B.x1 - B.x0) * K, (B.y1 - B.y0) * K) },
      glsl: `uniform sampler2D tS${k}; uniform vec4 uK${k};
        float sd_${k}(vec2 p){ vec2 h = (p - uK${k}.xy) / uK${k}.zw, q = clamp(h, .002, .998); return (textureLod(tS${k}, q, 0.).r - .5) * ${(2 * a.menzil / a.boyutPx * K).toFixed(6)} - length((h - q) * uK${k}.zw); }
        float sr_${k}(vec2 p){ return textureLod(tS${k}, clamp((p - uK${k}.xy) / uK${k}.zw, 0., 1.), 0.).g; }\n` };
  }
  function sahne(o) {
    KK.sahne({ id: o.id, gecis: o.gecis, renkler: o.renkler, async kur(c) {
      const { THREE } = c, L = (o.adlar || []).map((a) => ad(c, ...a)), bas = { x: 0, y: 0, gen: 1, ...o.bas }; await c.nefes();
      const uni = { uBak: new THREE.Vector3(0, 0, 1) }; let g = BAS;
      for (const k in bas) { uni['u_' + k] = 0; g += `uniform float u_${k};\n`; }
      for (const a of L) { Object.assign(uni, a.uni); g += a.glsl; }
      if (o.uni) Object.assign(uni, o.uni(c));
      const e = c.tamEkran(g + o.frag, uni), u = e.u, d = c.durumlar(bas, o.durumlar), etk = (o.etiketler || []).map((q) => ({ ...q, e: c.etiket(q.yazi, { sinif: 'kucuk', renk: q.renk || '', hizala: q.hizala || 'orta' }) }));
      return { ...e, son: { ton: 'yok', bloom: 0, hale: 0, sapma: 0, vinyet: 0, tane: .012, perde: 0, ...o.son },
        adim(i, s) { d.git(i, s); o.adim && o.adim(i, c, s); },
        guncelle({ t, imlec }) {
          const S = c.dar ? (o.darOlcek || 2.3) : 1, az = c.azHareket ? 0 : 1, G = d.gen * S;
          for (const k in bas) u['u_' + k].value = d[k];
          u.uBak.value.set(d.x + az * Math.sin(t * .13) * .006 * G, d.y + az * Math.cos(t * .1) * .005 * G, G);
          for (const q of etk) { const B = u.uBak.value; q.e.x = .5 + c.kaydir.x + (q.x - B.x) / (c.boyutlar.oran * B.z); q.e.y = .5 + c.kaydir.y + (q.y - B.y) / B.z; q.e.gor = (q.e.x < .02 || q.e.x > .98) ? 0 : Math.max(0, Math.min(1, q.gor(d))); }
          o.guncelle && o.guncelle({ c, d, u, t, imlec });
        } };
    } });
  }
  const tik = (c, n, sure, sec = {}) => { for (let k = 0; k < n; k++) c.sonra((sec.bas || 0) + sure * Math.pow(k / n, sec.us || 1), () => c.ses.cal(sec.ad || 'kazi', { kisa: true, guc: sec.guc || .3, pan: ((k * 37) % 11) / 11 - .5 })); };
  return { sahne, tik };
})();
