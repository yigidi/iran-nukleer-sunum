/* Sesli anlatım. Her adımın kaydı ses/<bölüm>-<adım>.mp3; adım değişince eski kayıt kısılır, geçiş bitince yenisi başlar.
   Metinler anlatim-metni.json'da. Tek dosyalık sürümde kayıtlar KK.anlatimVeri içinde gömülüdür. V: aç/kapat, A: kendiliğinden ilerlet. */
KK.anlatim = (() => {
  const BEKLE = 0.7, KUYRUK = 1.5; let acik = true, izinli = false, son = '', simdiki = null, bekleyen = null, M = null; const kayit = new Map(), ozgun = {};
  const yol = (id, a) => { const k = `${id}-${a + 1}`; return (KK.anlatimVeri && KK.anlatimVeri[k]) || `ses/${k}.mp3`; };
  const var_ = (id, a) => !!(KK.anlatimSure[id] && KK.anlatimSure[id][a]);
  function al(id, a) { const k = id + a; if (!kayit.has(k)) { const s = new Audio(); s.preload = 'auto'; s.src = yol(id, a); kayit.set(k, s); if (kayit.size > 8) { const e = kayit.keys().next().value; if (kayit.get(e) !== simdiki) kayit.delete(e); } } return kayit.get(k); }
  function kis(s) { if (!s) return; let v = s.volume; const z = setInterval(() => { v -= .12; if (v <= 0) { clearInterval(z); s.pause(); s.volume = 1; } else s.volume = v; }, 25); s.dataset.z = z; }
  const alcalt = (b) => { try { KK.ses.duzey(b ? .5 : 1); } catch (e) { /* ses yok */ } };
  function dur() { bekleyen = null; if (simdiki) { kis(simdiki); simdiki = null; } alcalt(false); }
  function cal(id, a) {
    if (!var_(id, a)) return; const s = al(id, a); clearInterval(+s.dataset.z); s.volume = 1; s.muted = M.sessiz; try { s.currentTime = 0; } catch (e) { /* daha yüklenmedi */ }
    simdiki = s; alcalt(true); s.onended = () => { if (simdiki === s) { simdiki = null; alcalt(false); } };
    const p = s.play(); if (p) p.catch(() => { if (simdiki === s) { simdiki = null; alcalt(false); } });
    const L = KK.metin[id].adimlar.length, i = KK.sira.indexOf(id); if (a + 1 < L) al(id, a + 1); else if (KK.sira[i + 1]) al(KK.sira[i + 1], 0); // sonraki kaydı önden yükle
  }
  // Kendiliğinden ilerlerken adım, anlatım bitmeden değişmesin
  function sureler() { for (const id of KK.sira) KK.metin[id].adimlar.forEach((m, a) => { const k = id + a; if (!(k in ozgun)) ozgun[k] = m.sure || 8; m.sure = acik && var_(id, a) ? Math.max(ozgun[k] * .7, KK.anlatimSure[id][a] + BEKLE + KUYRUK) : ozgun[k]; }); }
  function bak() {
    if (!M.basladi) return; const h = M.hedef, k = h.s + ':' + h.a; if (simdiki) simdiki.muted = M.sessiz;
    if (k !== son) { son = k; dur(); if (acik && izinli) bekleyen = { id: KK.sira[h.s], a: h.a, t: null }; }
    if (bekleyen) { if (M.gecis) bekleyen.t = null; else if (bekleyen.t === null) bekleyen.t = performance.now(); else if (performance.now() - bekleyen.t > BEKLE * 1000) { const b = bekleyen; bekleyen = null; cal(b.id, b.a); } }
  }
  function izin() { if (!izinli) { izinli = true; const p = document.getElementById('basla'); if (p) p.remove(); } }
  function degistir(v) { acik = v === undefined ? !acik : v; sureler(); if (acik) { izin(); son = ''; } else dur(); if (KK.motor.bildir) KK.motor.bildir(acik ? 'Anlatım açık' : 'Anlatım kapalı'); }
  function kart() {
    const p = document.createElement('div'); p.id = 'basla'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Sunumu başlat');
    for (const [ad, f] of [['Anlatımla başla', () => { izin(); son = ''; }], ['Kendiliğinden izle', () => { izin(); son = ''; M.oynatAyarla(true); }]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = ad; b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); p.append(b); }
    document.getElementById('sahnelik').append(p);
  }
  function kur() {
    M = KK.motor; if (M.denetim) return; sureler(); kart(); setInterval(bak, 60);
    addEventListener('keydown', (e) => { if (['Tab', 'Shift', 'f', 'F', 'h', 'H'].includes(e.key) || (e.target.closest && e.target.closest('#basla') && [' ', 'Enter'].includes(e.key))) return; izin(); }, true); addEventListener('pointerup', (e) => { if (!(e.target.closest && e.target.closest('#basla'))) izin(); }, true);
    document.addEventListener('visibilitychange', () => { if (simdiki) { if (document.hidden) simdiki.pause(); else simdiki.play().catch(() => {}); } });
  }
  return { kur, degistir, mesgul: () => !!(simdiki || bekleyen), durum: () => ({ acik, izinli, son, caliyor: !!simdiki && !simdiki.paused, src: simdiki && simdiki.src.slice(-14), zaman: simdiki && simdiki.currentTime }) };
})();
