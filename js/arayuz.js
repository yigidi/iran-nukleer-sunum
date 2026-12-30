// Arayüz: metin katmanı, çentik sırası, notlar, harita, yardım, sahne etiketleri.
(function () {
  'use strict';
  const KK = (window.KK = window.KK || {});
  const U = (KK.arayuz = {});
  const $ = (id) => document.getElementById(id), kok = document.documentElement;
  const CIN = /[\u2e80-\u9fff\uf900-\ufaff]+/g;
  const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) yaz(e, metin); return e; };
  // Çince parçaları kendi yazı yüzüyle ve lang ile işaretle
  function yaz(e, metin) { let son = 0; metin = String(metin); for (const m of metin.matchAll(CIN)) { if (m.index > son) e.append(metin.slice(son, m.index)); const s = document.createElement('span'); s.className = 'cin'; s.lang = 'zh-Hant'; s.textContent = m[0]; e.append(s); son = m.index + m[0].length; } if (son < metin.length) e.append(metin.slice(son)); }
  const M = () => KK.motor, bolumMetni = (id) => (KK.metin && KK.metin[id]) || { ad: id, adimlar: [] };
  const adimAl = (id, a) => (bolumMetni(id).adimlar || [])[a] || {};
  const azHareket = () => KK.adres.azHareket || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kapali = !KK.adres.arayuz;

  // ================================================================ metin
  // Ögeyi satırlara böl: her kelime ölçülür, sola dönen kelime yeni satır başlatır
  function satirla(e) {
    const kelimeler = [], yeni = [];
    for (const d of [...e.childNodes]) {
      if (d.nodeType === 3) { for (const p of d.textContent.split(/(\s+)/)) { if (!p) continue; if (/^\s+$/.test(p)) { yeni.push(document.createTextNode(' ')); continue; } const s = document.createElement('span'); s.textContent = p; yeni.push(s); kelimeler.push(s); } }
      else { yeni.push(d); kelimeler.push(d); }
    }
    e.replaceChildren(...yeni);
    const satirlar = []; let son = Infinity, sonAlt = -1;
    for (const k of kelimeler) { const r = k.getClientRects(), a = r[0]; if (!a) continue; const orta = (a.top + a.bottom) / 2; if (a.left <= son && orta > sonAlt) satirlar.push([]); satirlar[satirlar.length - 1].push(k); const z = r[r.length - 1]; son = z.left; sonAlt = z.bottom - (z.bottom - z.top) * 0.3; }
    const cikti = []; for (const s of satirlar) { const d = el('span', 'satir'), i = el('span', 'ic'); let n = s[0]; const bit = s[s.length - 1]; while (n) { const sonraki = n.nextSibling; i.append(n); if (n === bit) break; n = sonraki; } d.append(i); cikti.push(d); }
    const ara = []; cikti.forEach((d, i) => { if (i) ara.push(document.createTextNode(' ')); ara.push(d); }); e.replaceChildren(...ara); return cikti.map((d) => d.firstChild);
  }

  let blok = null; // {el, id, a, parca}
  function blokKur(id, a) {
    const m = adimAl(id, a), yer = KK.yer(id, a), r = KK.renk(id, a), b = el('section', `blok yer-${yer}${m.kolofon ? ' kolofon' : ''}`), sol = el('div', 'kol'), sag = el('div', 'kol'), parca = [];
    for (const k of ['zemin', 'yazi', 'yazi2', 'vurgu']) b.style.setProperty('--' + k, r[k]);
    const koy = (kol, etiket, sinif, metin, tur = 'satir') => { const e = el(etiket, sinif, metin); kol.append(e); parca.push([e, tur]); return e; };
    // Bölüm adı malzemede yazılıysa görünmez ama okunur başlık olarak kalır
    if (a === 0 || m.baslikMalzeme) { const h = el('h2', 'gizli-metin', m.baslikMalzeme || bolumMetni(id).ad || id); b.append(h); }
    if (m.rakam) koy(sol, 'p', 'rakam', m.rakam, 'rakam');
    if (m.baslik) koy(sol, 'h3', 'baslik', m.baslik);
    if (m.alinti) koy(sol, 'blockquote', 'alinti', '“' + m.alinti + '”');
    if (m.ozgun) { const o = koy(sol, 'p', 'ozgun', m.ozgun); o.lang = 'zh-Hant'; }
    if (m.kisi) { const k = el('p', 'kimlik'); const kb = el('b', '', m.kisi); k.append(kb); if (m.kaynak) k.append(', '), yaz(k, m.kaynak); sol.append(k); parca.push([k, 'satir']); }
    const yanli = yer === 'alt' || yer === 'ust', K = yanli && sol.childElementCount ? sag : sol;
    if (m.govde) koy(K, 'p', 'govde', m.govde);
    if (m.kaynaklar) { const u = el('ul', 'kaynaklar'); for (const s of m.kaynaklar) { const li = el('li', '', s); u.append(li); parca.push([li, 'yumusak']); } K.append(u); }
    if (m.kaynak && !m.kisi) koy(K, 'p', 'kaynak', m.kaynak);
    if (m.ipucu) koy(K, 'p', 'ipucu', m.ipucu, 'yumusak');
    for (const ad of ['evreler', 'seritler', 'olaylar']) if (m[ad]) { const u = el('ul', 'gizli-metin'); for (const x of m[ad]) u.append(el('li', '', [x.ad || x.devlet, x.tarih || x.muhatap || x.yil].filter(Boolean).join(', '))); b.append(u); }
    if (sol.childElementCount) b.append(sol); if (sag.childElementCount) b.append(sag); if (!(sol.childElementCount && sag.childElementCount)) b.classList.add('tek');
    $('metin').append(b);
    // Sığdır: bölgeye sığana dek ölçek düşür
    const mo = M(), H = mo.h, W = mo.w, tavan = mo.dar ? H * (m.kolofon ? 0.82 : 0.47) : yer === 'sol' || yer === 'sag' || yer === 'orta' ? H * 0.8 : H * (m.kolofon ? 0.8 : 0.4);
    let k = 1; for (let i = 0; i < 14; i++) { const t = b.scrollHeight <= tavan + 1 && [...b.querySelectorAll('.rakam')].every((x) => x.scrollWidth <= Math.min(W - 40, x.parentElement.clientWidth) + 1); if (t) break; k *= 0.95; b.style.setProperty('--k', k.toFixed(3)); }
    const canli = []; for (const [e, t] of parca) { if (t === 'satir') for (const s of satirla(e)) canli.push([s, 'satir']); else canli.push([e, t]); }
    return { el: b, id, a, parca: canli };
  }
  U.metin = function (id, a, { gecikme = 0, renk = gecikme } = {}) {
    renkVer(id, a, renk); if (kapali) return;
    const anahtar = id + a; if (blok && blok.anahtar === anahtar && blok.el.isConnected && !blok.gidiyor) return;
    U.metinSil(); const b = blokKur(id, a); b.anahtar = anahtar; blok = b; const az = azHareket(); let g = gecikme * 1000 + (gecikme ? 0 : 60);
    b.parca.forEach(([e, t], i) => {
      const o = { duration: 820, delay: g, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' };
      if (az) e.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, duration: 400, delay: gecikme * 1000, easing: 'ease-out' });
      else if (t === 'rakam') { e.animate([{ transform: 'scale(1.6)', opacity: 0, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'scale(.975)', opacity: 1, offset: 0.5, easing: 'ease-out' }, { transform: 'scale(1.012)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }], { ...o, duration: 520, easing: 'linear' }); g += 260; } // basılır
      else if (t === 'yumusak') { e.animate([{ opacity: 0, transform: 'translateY(.5em)' }, { opacity: 1, transform: 'none' }], o); g += 70; }
      else { e.animate([{ transform: 'translateY(140%)' }, { transform: 'none' }], o); const s = b.parca[i + 1]; g += s && s[0].closest('p,h3,blockquote,li') !== e.closest('p,h3,blockquote,li') ? 130 : 78; }
    });
  };
  U.metinSil = function () {
    for (const e of $('metin').querySelectorAll('.gidiyor')) e.remove(); if (!blok) return; const e = blok.el; blok.gidiyor = true; blok = null; e.classList.add('gidiyor'); e.setAttribute('aria-hidden', 'true');
    const an = e.animate([{ opacity: 1 }, { opacity: 0, translate: azHareket() ? '0' : '0 -.5em' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }); an.onfinish = () => e.remove(); setTimeout(() => e.remove(), 500);
  };
  let rz = 0;
  function renkVer(id, a, gecikme) { const r = KK.renk(id, a), uygula = () => { for (const k of ['zemin', 'yazi', 'yazi2', 'vurgu']) kok.style.setProperty('--' + k, r[k]); }; clearTimeout(rz); if (gecikme > 0.05) rz = setTimeout(uygula, gecikme * 600); else uygula(); }

  // ================================================================ çentik sırası
  // Bıçakla kenardan atılmış V kesikler; genişlik, eğim ve boy tohumlu düzensizlik taşır.
  const kesik = (r, x, g, h, H) => { const e = (r() - 0.5) * g * 0.9, w = g * (0.36 + r() * 0.16); return `M${(x - w).toFixed(2)} ${H + 1}Q${(x - w * 0.35 + e * 0.3).toFixed(2)} ${(H - h * 0.55).toFixed(2)} ${(x + e).toFixed(2)} ${(H - h).toFixed(2)}Q${(x + w * 0.55 + e * 0.5).toFixed(2)} ${(H - h * 0.45).toFixed(2)} ${(x + w).toFixed(2)} ${H + 1}Z`; };
  function kesikler(si, gen, boyu) { const n = KK.adimSayisi(KK.sira[si]), r = KK.rasgele(si * 7 + 3); let s = ''; for (let i = 0; i < n; i++) s += `<path data-a="${i}" class="${i ? '' : 'bas'}" d="${kesik(r, (i + 0.5) * gen, gen * 0.72, boyu * (0.86 + r() * 0.24), boyu)}"/>`; return { n, svg: `<svg viewBox="0 0 ${n * gen} ${boyu}" aria-hidden="true" preserveAspectRatio="xMidYMax meet">${s}</svg>` }; }
  let centikler = [];
  function centikKur() {
    const nav = $('centik'); nav.replaceChildren(); centikler = [];
    KK.sira.forEach((id, si) => {
      const { svg } = kesikler(si, 10, 40), b = el('button', 'ckt'); b.type = 'button'; b.innerHTML = svg; b.append(el('span', '', bolumMetni(id).ad || id)); b.setAttribute('aria-label', bolumMetni(id).ad || id);
      b.addEventListener('click', (e) => { const p = b.querySelectorAll('path'), r = b.getBoundingClientRect(), i = e.detail ? Math.min(p.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * p.length))) : 0; M().git(id, kok.classList.contains('dokunmatik') ? 0 : i); b.blur(); });
      nav.append(b); centikler.push([...b.querySelectorAll('path')]);
    });
  }
  function centikYaz(s, a) { centikler.forEach((c, si) => { c.forEach((p, i) => { p.classList.toggle('gecti', si < s || (si === s && i < a)); p.classList.toggle('simdi', si === s && i === a); p.style.transform = ''; }); const b = c[0].closest('button'); if (si === s) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }

  let konum = { s: 0, a: 0 };
  U.konum = function (s, a) { konum = { s, a }; centikYaz(s, a); notYaz(); if (acik === 'harita') haritaIsaretle(); };

  // ================================================================ notlar
  let basladi = 0; const sureYaz = (sn) => { const d = Math.floor(sn / 60); return `${d}:${String(Math.floor(sn % 60)).padStart(2, '0')}`; };
  const ozet = (id, a) => { const m = adimAl(id, a); return m.baslikMalzeme || (m.rakam ? m.rakam + ' ' : '') + (m.baslik || m.alinti || m.govde || ''); };
  function notYaz() {
    const n = $('notlar'); if (!n || n.hidden) return; const id = KK.sira[konum.s], sn = KK.adimSayisi(id), ns = konum.a + 1 < sn ? [id, konum.a + 1] : konum.s < NB - 1 ? [KK.sira[konum.s + 1], 0] : null;
    const o = n.querySelector('.okunan'); o.replaceChildren(); yaz(o, adimAl(id, konum.a).not || 'Bu adım için not yok.'); o.scrollTop = 0;
    n.querySelector('.nerede').textContent = `${bolumMetni(id).ad || id}, ${konum.a + 1}. adım (toplam ${sn})`; const s = n.querySelector('.sirada'); s.replaceChildren(el('b', '', 'Sırada'), document.createTextNode('')); if (ns) yaz(s, (ns[0] !== id ? (bolumMetni(ns[0]).ad || ns[0]) + ' bölümü. ' : '') + (ns[0] !== id && adimAl(...ns).baslikMalzeme ? adimAl(...ns).govde || '' : ozet(...ns))); else s.append('Sunum bitti.');
  }
  U.notlar = function (v) {
    const n = $('notlar'); const ac = v === undefined ? n.hidden : v; if (ac === !n.hidden) return; if (!n.firstChild) { const o = el('div', 'okunan'); o.tabIndex = 0; o.setAttribute('role', 'region'); o.setAttribute('aria-label', 'Not metni'); const y = el('div', 'yan'); y.append(el('p', 'sure', '0:00'), el('p', 'nerede'), el('p', 'sirada')); n.append(o, y); }
    n.hidden = !ac; notYaz(); if (!ac && n.contains(document.activeElement)) document.activeElement.blur();
  };

  // ================================================================ harita
  let acik = null, oncekiOdak = null; const seritler = [];
  // Şeridin zemini js/bolumler.js'ten: yuzey = doku adı (kemik pas bambu kil toprak kagit), desen = CSS background-image
  const BOLUM = Object.fromEntries(KK.bolumler.map((b) => [b.id, b])), NB = KK.bolumler.length;
  function haritaKur() {
    const h = $('harita'); if (h.firstChild) return; h.style.setProperty('--nb', NB);
    KK.sira.forEach((id, i) => {
      const r = KK.renkler[id], b = el('button', 'serit'), m = bolumMetni(id), k = el('span', 'kunye'); b.type = 'button'; b.style.setProperty('--n', i); b.style.setProperty('--z', r.zemin); b.style.setProperty('--y', r.yazi); b.style.setProperty('--y2', r.yazi2);
      const bl = BOLUM[id], v = bl.yuzey && KK.dokuVeri && KK.dokuVeri[bl.yuzey]; if (v && v.renk) { b.style.backgroundImage = `linear-gradient(color-mix(in srgb,${r.zemin} ${bl.ortu === undefined ? 20 : bl.ortu}%,transparent) 0 0),url("${v.renk}")`; b.style.backgroundSize = 'auto,auto 60vh'; } else if (bl.desen) { b.style.backgroundImage = bl.desen; b.style.backgroundSize = 'cover'; }
      k.append(el('strong', '', m.ad || id)); if (m.muhatap) k.append(el('em', '', m.muhatap)); b.append(k); b.insertAdjacentHTML('beforeend', kesikler(i, 10, 40).svg); b.tabIndex = -1;
      b.addEventListener('click', () => { U.harita(false); M().git(id, 0); }); h.append(b); seritler.push(b);
    });
  }
  const resimler = {};
  // Görülen bölümün şeridi kendi karesini taşır; görülmeyen boş yüzeydir
  U.resim = function (k, veri, w, h, odak) {
    const t = resimler[k.id] || (resimler[k.id] = document.createElement('canvas')); t.width = w; t.height = h; const g = t.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(veri.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0);
    t.style.objectPosition = `${Math.round(Math.min(1, Math.max(0, odak)) * 100)}% 50%`; if (seritler[k.si] && !t.isConnected) seritler[k.si].prepend(t);
  };
  function haritaIsaretle() { seritler.forEach((b, i) => { b.classList.toggle('burada', i === konum.s); b.setAttribute('aria-label', `${bolumMetni(KK.sira[i]).ad}${i === konum.s ? ', şu an burada' : ''}`); b.querySelectorAll('path').forEach((p, j) => p.classList.toggle('gecti', i < konum.s || (i === konum.s && j <= konum.a))); }); }
  function panelAc(ad) { oncekiOdak = document.activeElement; acik = ad; acilis = performance.now(); $('sahnelik').inert = true; $('notlar').inert = true; }
  function panelKapat() { acik = null; $('sahnelik').inert = false; $('notlar').inert = false; if (oncekiOdak && oncekiOdak !== document.body && oncekiOdak.focus) oncekiOdak.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
  U.harita = function (v) {
    const h = $('harita'), ac = v === undefined ? acik !== 'harita' : v; if (ac === (acik === 'harita')) return; if (acik === 'yardim') U.yardim(false);
    if (ac) { const m = M(), k = m.kayitlar[m.yer.s]; haritaKur(); for (const id in resimler) if (!resimler[id].isConnected) seritler[KK.sira.indexOf(id)].prepend(resimler[id]); m.resimIste = k; haritaIsaretle(); h.classList.remove('kapaniyor'); h.hidden = false; panelAc('harita'); odakla(konum.s); }
    else { h.classList.add('kapaniyor'); setTimeout(() => { if (acik !== 'harita') h.hidden = true; }, azHareket() ? 0 : 360); panelKapat(); }
  };
  let odak = 0; const odakla = (i) => { odak = Math.min(NB - 1, Math.max(0, i)); seritler.forEach((b, j) => { b.tabIndex = j === odak ? 0 : -1; }); seritler[odak].focus({ preventScroll: true }); };

  // ================================================================ yardım
  U.yardim = function (v) {
    const h = $('yardim'), ac = v === undefined ? acik !== 'yardim' : v; if (ac === (acik === 'yardim')) return; if (acik === 'harita') U.harita(false);
    if (!h.firstChild) { const u = el('ul'); for (const [t, ad, k] of [['→', 'İleri', 'ileri'], ['F', 'Tam ekran', 'tamEkran'], ['←', 'Geri', 'geri'], ['N', 'Konuşmacı notları', 'notlar'], ['↓', 'Sonraki bölüm', 'bolumIleri'], ['O', 'Bütün bölümler', 'harita'], ['↑', 'Bölüm başı, önceki bölüm', 'bolumGeri'], ['M', 'Sesi kapat, aç', 'ses'], ['Home', 'Başa dön', 'bas'], ['A', 'Kendiliğinden ilerlet', 'oynat'], ['End', 'Sona git', 'son'], ['V', 'Anlatımı aç, kapat', 'anlatim'], ['Esc', 'Kapat', 'kapat']]) { const li = el('li'), b = el('button', '', ad); b.type = 'button'; b.addEventListener('click', () => { U.yardim(false); if (k !== 'kapat') M().komut(k); }); li.append(el('kbd', '', t), b); u.append(li); } h.append(u); }
    h.hidden = !ac; if (ac) { panelAc('yardim'); h.querySelector('button').focus({ preventScroll: true }); } else panelKapat();
  };
  U.acikMi = () => !!acik;
  let acilis = 0; U.ortulu = () => acik === 'harita' && performance.now() - acilis > 1100;

  // true: girdi yutuldu; 'dogal': tarayıcı işlesin; false: motora geç
  U.tus = function (e) {
    const t = e.key, h = t.length === 1 ? t.toLocaleLowerCase('en') : t;
    if (acik) {
      if (t === 'Escape' || (acik === 'harita' && h === 'o') || (acik === 'yardim' && (h === 'h' || h === '?'))) { acik === 'harita' ? U.harita(false) : U.yardim(false); return true; }
      if (t === 'Enter' || t === ' ') return 'dogal';
      if (acik === 'harita') { const y = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[t]; if (y) { odakla(odak + y); return true; } if (t === 'Home') { odakla(0); return true; } if (t === 'End') { odakla(NB - 1); return true; } if (t === 'Tab') { odakla((odak + (e.shiftKey ? NB - 1 : 1)) % NB); return true; } }
      else { const L = [...$('yardim').querySelectorAll('button')], i = L.indexOf(document.activeElement), y = { ArrowDown: 2, ArrowRight: 1, ArrowUp: -2, ArrowLeft: -1, Tab: e.shiftKey ? -1 : 1 }[t]; if (y) { L[(i + y + L.length) % L.length].focus(); return true; } }
      return t.length === 1 && 'fmnoah?'.includes(h) ? (acik === 'yardim' ? U.yardim(false) : U.harita(false), false) : 'dogal';
    }
    if (t === 'Escape' && !$('notlar').hidden) { U.notlar(false); return true; }
    const n = e.target && e.target.closest && e.target.closest('.okunan'); if (n && n.scrollHeight > n.clientHeight + 2 && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(t)) return 'dogal';
    return false;
  };

  // ================================================================ bildirim, ilk ipucu, düğmeler
  let bz = 0; U.bildir = function (m) { if (kapali) return; const b = $('bildirim'); b.textContent = m; b.classList.add('var'); clearTimeout(bz); bz = setTimeout(() => b.classList.remove('var'), 2200); };
  function ilkIpucu() {
    let g = false; try { g = localStorage.getItem('sinematik-ipucu') === '1'; } catch (e) { /* sandbox */ } if (g || kapali || KK.motor.denetim) return; const p = $('ilkipucu');
    if (kok.classList.contains('dokunmatik')) p.textContent = 'İlerlemek için dokun ya da sola kaydır.'; else p.innerHTML = '<kbd>→</kbd> ilerler, <kbd>N</kbd> notlar, <kbd>O</kbd> bölümler, <kbd>H</kbd> bütün kısayollar';
    p.hidden = false; p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 1600, fill: 'backwards' });
  }
  U.kullanildi = function () { const p = $('ilkipucu'); if (p.hidden) return; try { localStorage.setItem('sinematik-ipucu', '1'); } catch (e) { /* sandbox */ } p.animate([{ opacity: 1 }, { opacity: 0 }], 250).onfinish = () => { p.hidden = true; }; };
  let oynuyor = false; U.oynatDurumu = (v) => { oynuyor = v; if (!v) centikYaz(konum.s, konum.a); };

  // ================================================================ kurulum göstergesi
  let yk = null;
  function yukleme(oran, id) {
    const y = $('yukleme'); if (oran === null) { if (!y.hidden) y.hidden = true; return; }
    if (y.hidden || yk !== id) { yk = id; const d = 'M0 6Q18 2 50 4.4T100 6Q82 9.6 50 7.6T0 6Z'; y.innerHTML = `<svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><path class="iz" d="${d}"/><path class="dolu" d="${d}"/></svg>`; y.append(el('span', '', (bolumMetni(id).ad || id) + ' hazırlanıyor')); y.hidden = false; }
    y.querySelector('.dolu').style.clipPath = `inset(0 ${(100 - oran * 100).toFixed(1)}% 0 0)`;
  }

  // ================================================================ her kare
  function etiketYaz(k, gor) {
    const kutu = $('etiketler'), m = M(), cam = k.ornek && k.ornek.kamera;
    for (const e of k.etiketler) {
      const o = e.gor * gor; if (!e.el) { if (o <= 0.002) continue; e.el = el('div', 'etk ' + e.sinif); kutu.append(e.el); }
      if (o <= 0.002) { if (e._o) { e._o = 0; e.el.style.opacity = 0; } continue; }
      if (e._m !== e.metin) { e._m = e.metin; e.el.replaceChildren(); yaz(e.el, e.metin); } if (e._r !== e.renk) { e._r = e.renk; e.el.style.color = e.renk; }
      let x = e.x, y = e.y, g = o; if (e.konum3 && cam) { const v = (U._v = U._v || new THREE.Vector3()).copy(e.konum3).project(cam); x = v.x * 0.5 + 0.5; y = v.y * 0.5 + 0.5; if (v.z > 1 || v.z < -1) g = 0; }
      e._o = g; e.el.style.opacity = g.toFixed(3); e.el.style.transform = `translate(${(x * m.w).toFixed(2)}px,${((1 - y) * m.h).toFixed(2)}px) translate(${{ sol: 0, orta: -50, sag: -100 }[e.hizala] || (e.hizala === 'orta' ? -50 : 0)}%,-50%) rotate(${e.don}rad) scale(${e.olcek})`;
    }
  }
  U.etiketleriSil = (k) => { for (const e of k.etiketler) if (e.el) { e.el.remove(); e.el = null; } };
  const olcumL = [];
  U.kare = function (dt, ham) {
    const m = M(), g = m.gecis; if (!basladi && m.basladi) { basladi = performance.now(); if (!m.denetim) ilkIpucu(); }
    if (!kapali) {
      const etkin = new Set(); if (g) { for (const [y, o] of g.A.k === g.B.k ? [[g.B, (g.p - 0.6) / 0.4]] : [[g.A, 1 - g.p * 4], [g.B, (g.p - 0.7) / 0.3]]) if (!y.duz) { etkin.add(y.k); etiketYaz(y.k, Math.min(1, Math.max(0, o))); } } else { const k = m.kayitlar[m.yer.s]; if (m.canliMi(k)) { etkin.add(k); etiketYaz(k, 1); } }
      for (const k of m.kayitlar) if (!etkin.has(k)) for (const e of k.etiketler) if (e._o) { e._o = 0; e.el.style.opacity = 0; }
    }
    const k = m.kayitlar[m.yer.s]; yukleme(m.gl && !m.denetim && (k.durum === 'kuruluyor' || k.durum === 'yok') ? Math.max(0.03, k.ilerleme) : null, k.id);
    if (oynuyor && centikler[konum.s]) { const p = centikler[konum.s][konum.a], s = adimAl(KK.sira[konum.s], konum.a).sure || 8; p.style.transform = `scale(1.35,${(0.55 + 1.2 * Math.min(1, k.ta / s)).toFixed(3)})`; }
    const n = $('notlar'); if (!n.hidden) { const s = sureYaz((performance.now() - basladi) / 1000), e = n.querySelector('.sure'); if (e.textContent !== s) e.textContent = s; }
    if (KK.adres.fps && ham) { olcumL.push(ham * 1000); if (olcumL.length > 60) olcumL.shift(); const o = $('olcum'); o.hidden = false; const i = m.r ? m.r.info.render : { calls: 0, triangles: 0 }; if (olcumL.length % 10 === 0) o.textContent = `${(olcumL.reduce((a, b) => a + b, 0) / olcumL.length).toFixed(1)} ms   GPU ${m.gpuMs ? m.gpuMs.toFixed(1) : '?'} ms   ${i.calls} çizim   ${(i.triangles / 1000).toFixed(0)}k üçgen   ${m.pw}×${m.ph}`; }
  };

  // ================================================================ boyut, açılış, dondurma
  U.boyut = function (w, h, dar) {
    kok.classList.toggle('dar', dar); const b = dar ? Math.min(w / 44, h / 72) : Math.min(w / 100, h / 56.25), n = KK.sira.reduce((t, id) => t + KK.adimSayisi(id), 0);
    kok.style.setProperty('--b', b.toFixed(3) + 'px'); kok.style.setProperty('--c', Math.min(Math.max(8, b * 0.56), (w - 36) / (n + (NB - 1) * 1.7)).toFixed(3) + 'px');
    if (blok && !KK.motor.donuk) { const { id, a } = blok; blok.el.remove(); blok = null; const y = blokKur(id, a); y.anahtar = id + a; blok = y; }
  };
  const ornek = 'ABÇĞİÖŞÜâçğıöşü0–';
  U.fontHazir = Promise.resolve();
  U.kur = function () {
    kok.classList.toggle('dokunmatik', matchMedia('(pointer: coarse)').matches); if (kapali) for (const i of ['metin', 'centik', 'dugmeler', 'etiketler', 'ilkipucu', 'bildirim']) $(i).style.display = 'none';
    try { U.fontHazir = Promise.race([Promise.all(['340 40px Newsreader', 'italic 340 40px Newsreader', '440 20px "Hanken Grotesk"'].map((f) => document.fonts.load(f, ornek))), new Promise((r) => setTimeout(r, 3000))]).then(() => { const m = M(); if (blok) U.boyut(m.w, m.h, m.dar); }); } catch (e) { /* yok say */ }
    centikKur(); const d = $('dugmeler'); for (const [ad, k] of [['Anlatım', 'anlatim'], ['Notlar', 'notlar'], ['Bölümler', 'harita'], ['Kısayollar', 'yardim']]) { const b = el('button', '', ad); b.type = 'button'; b.addEventListener('click', () => { M().komut(k); b.blur(); }); d.append(b); }
  };
  U.dondur = function (t) { for (const a of document.getAnimations()) { try { if (a instanceof CSSTransition) a.finish(); else { a.pause(); a.currentTime = t * 1000; } } catch (e) { /* yok say */ } } };
})();
