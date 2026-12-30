/* KEMİKTEN KÂĞIDA · özel kazıma alfabesi (KK.harf)
   Her harf birkaç KESİK'ten oluşur; kesik = merkez çizgisi + yarı kalınlık. Font dosyası yok.

   KULLANIM (boyut = büyük harf yüksekliği; diz/cevre/uc'ta Y yukarı, kanvas ve svg'de Y aşağı; x=0 ilk harfin sol kenarı)
     diz(yazi, {boyut, aralik, titreme, tohum})  → {genislik, ust, alt, sol, sag, darbeler, harfler}
         darbe: {noktalar, kalinlik, harf, sira, uzunluk, bas, son}; bas/son darbenin 0..1 ilerlemedeki yeri
     yol / svg / ciz(ctx, …)                     → + {x, y, hizala: 'sol'|'orta'|'sag', ilerleme}
     cevre(darbe, acik)                          → [[x,y]…] kapalı çevre (THREE.Shape ile kabartma için)
     uc(diz(…), ilerleme)                        → {x, y, aci, basili, darbe} bıçağın o anki yeri (kıvılcım, talaş, ses)
     sdf(yazi, {boyutPx ya da enPx, tasma, menzil, titreme, kayan}) → {veri, canvas, w, h, menzil, kutu, sol, taban, duzen}
         R (R-0.5)*2*menzil = kenara uzaklık (piksel, içi +) · G darbe sırası boyunca konum · B V kesik derinliği
         kutu: dokunun harf biriminde kapladığı alan; kayan:true → Float32Array (yakın plan ışık için pürüzsüz)
     glsl: harfDerin(doku, ilerleme, uc), harfOrtu(doku, ilerleme, uc, kenar); uc = ucOrani(sdf.duzen). Uç hareket ederken de sivridir

   ÖLÇÜ   büyük harf 1000 · küçük harf (x) 660 · çıkan uzantı 1088 · inen uzantı -330 · taban 0
   VERİ   en: harfin görünen genişliği (x=0 sol kenar, x=en sağ kenar)
          ara: [sol, sağ] boşluk; ilerleme = sol + en + sağ
          d: kesikler, yazılış sırasıyla. Kesik dizgesi:
             'x,y L x,y'            düz kesik
             'x,y C x,y x,y x,y'    eğri kesik (kübik; L ve C art arda gelebilir)
             'O cx,cy rx,ry a0 a1'  elips yayı, derece (0 = sağ, saat yönü tersine artar)
          Ayar: ['dizge', {k, a, b, kes, gom, halka, yat, dis, us}]
             k     kalınlık çarpanı
             a, b  giriş ve çıkış sivriliğinin boyu
             kes   [[0,.36],[.24,1]] aynı çizgi birden çok kesikle açılır (uzunluğun oranı; ters aralık = ters yönde).
                   Bindirme en az ~130 birim olmalı: ek yerinde kesiklerin biri dış, öteki iç kenarı taşır, kırık görünmez
             gom   'b' başı, 's' sonu, 'bs' ikisi başka kesiğin içine gömülü (kısa uç, dışarı taşmaz)
             halka 1: kapalı biçim, bütün uçlar ek yeridir
             yat   ucun bıçak açısına yatma oranı, 0 = simetrik uç, -1 = ters yan; [baş, son] olabilir
             dis   0: kıvrık ucun dış kenara yaslanmasını kapatır; [baş, son] olabilir
             us    gömülü ya da simetrik ucun dolma eğrisi (3 = gövdeden dallanan kemer gibi yumuşak)
   BIÇAK  her açık uç aynı bıçak açısıyla (BICAK) eğik biter: dik gövdede üst uç sağa, alt uç sola yatar.
          Kıvrık uçlarda (C, S, a, r) bıçak dış kenarı izler, dilim içeriden alınır.
          Kalınlık yöne bağlıdır (GOLGE): yataylar ve sola inenler ince, dikler ve sağa inenler dolgun */
(function () {
  // Bütün modül tek işlevdir: aynı metin işçiye de verilir (js/isci.js), mesafe alanları orada hesaplanır
  function HARF(KK) {
  'use strict';

  var KAP = 1000;          // büyük harf yüksekliği (birim)
  var YARI = 43;           // yarı kalınlık: tam kalınlık büyük harfin %8,6'sı
  var GIRIS = 100;         // bıçağın girişi: kısa sivrilme
  var CIKIS = 125;         // bıçağın çıkışı: daha uzun sivrilme
  var BICAK = 32, YATIK = 1;  // bıçak açısı (derece) ve uçların o açıya yatma oranı
  var EKYERI = 110, GOMULU = 26;
  var GOLGE = 24, INCE = 0.8; // en ince yön (derece) ve oradaki kalınlık oranı: klasik Roma gölgesi

  /* ---------- işaretler (temel harfe eklenir; x: eksen, y: taban) ---------- */
  var EK = {
    nokta:  [['-34,56 L 34,-56', { k: 1.26, a: 65, b: 65, yat: 0 }]],
    ikiz:   [['-138,50 L -78,-50', { k: 1.16, a: 58, b: 58, yat: 0 }], ['78,50 L 138,-50', { k: 1.16, a: 58, b: 58, yat: 0 }]],
    kisa:   [['-156,66 C -108,-60 108,-60 156,66', { k: 0.86, a: 200, b: 200, yat: 0, us: 1.9 }]],
    sapka:  [['-21,106 L 142,-52', { k: 0.8, a: 58, b: 100 }], ['21,106 L -142,-52', { k: 0.84, a: 58, b: 100, yat: [-1, 1] }]],
    cengel: [['O -58,-98 112,124 80 -94', { k: 0.84, gom: 'b', a: 40, b: 150 }]]
  };

  /* ---------- harfler ---------- */
  var H = {
    ' ': { en: 300, ara: [0, 0], d: [] },

    A: { en: 780, ara: [16, 16], d: [['359,1050 L 34,-10', { a: 160 }], '360,1022 L 746,-10', ['132,318 L 622,318', { gom: 'bs' }]] },
    B: { en: 575, ara: [104, 58], d: [['43,1002 L 43,1', { gom: 's', b: 12 }],
        ['58,962 C 140,962 220,966 282,957 C 404,938 478,860 478,750 C 478,614 356,524 43,524', { gom: 'bs', kes: [[0, 0.36], [0.24, 1]] }],
        ['43,524 L 160,524 C 396,528 532,430 532,282 C 532,130 420,40 240,38 L 28,38', { gom: 'bs', kes: [[0, 0.76], [0.66, 1]] }]] },
    C: { en: 800, ara: [62, 40], d: [['O 478,500 435,474 43 318', { kes: [[0.17, 1], [0.27, 0]] }]] },
    D: { en: 830, ara: [104, 62], d: [['43,1002 L 43,1', { gom: 's', b: 12 }],
        ['58,962 C 150,962 240,965 330,958 C 610,938 787,750 787,500 C 787,250 610,62 330,42 C 240,35 150,38 28,38', { gom: 'bs', kes: [[0, 0.28], [0.2, 0.82], [0.72, 1]] }]] },
    E: { en: 510, ara: [104, 46], d: [['43,1002 L 43,1', { gom: 's', b: 12 }], ['58,961 L 496,961', { gom: 'b' }], ['43,518 L 440,518', { gom: 'b' }], ['28,38 L 514,38', { gom: 'b' }]] },
    F: { en: 480, ara: [104, 30], d: ['43,1002 L 43,-8', ['58,961 L 486,961', { gom: 'b' }], ['43,496 L 424,496', { gom: 'b' }]] },
    G: { en: 850, ara: [62, 90], d: [['O 478,500 435,474 43 321', { gom: 's', b: 10, kes: [[0.17, 1], [0.27, 0]] }], ['806,466 L 806,170', { a: 56, b: 8, gom: 's' }], '556,427 L 849,427'] },
    H: { en: 740, ara: [104, 104], d: ['43,1008 L 43,-8', '697,1008 L 697,-8', ['43,512 L 697,512', { gom: 'bs' }]] },
    I: { en: 86, ara: [104, 104], d: ['43,1008 L 43,-8'] },
    J: { en: 330, ara: [30, 100], d: ['287,1008 L 287,290 C 287,90 180,0 4,20'] },
    K: { en: 660, ara: [104, 14], d: ['43,1008 L 43,-8', ['600,1004 L 26,430', { gom: 's' }], ['200,634 L 634,-10', { gom: 'b' }]] },
    L: { en: 490, ara: [104, 28], d: [['43,1008 L 43,1', { gom: 's', b: 12 }], ['28,38 L 496,38', { gom: 'b' }]] },
    M: { en: 940, ara: [66, 66], d: [['110,1036 L 32,-8', { a: 130 }], ['112,1022 L 474,-16', { yat: [1, 0], b: 110 }], ['804,1034 L 474,-16', { a: 150, yat: [1, 0], b: 110 }], '802,1022 L 906,-8'] },
    N: { en: 770, ara: [104, 104], d: ['43,1008 L 43,-8', ['50,982 L 727,-16', { yat: [1, 0], b: 110 }], ['727,1008 L 727,-16', { yat: [1, 0], b: 110 }]] },
    O: { en: 956, ara: [62, 62], d: [['O 478,500 435,474 98 494', { halka: 1, kes: [[0, 0.55], [1, 0.44]] }]] },
    P: { en: 530, ara: [104, 34], d: ['43,1002 L 43,-8', ['58,962 C 140,962 220,966 290,957 C 414,936 486,848 486,722 C 486,562 360,458 43,458', { gom: 'bs', kes: [[0, 0.34], [0.22, 1]] }]] },
    Q: { en: 956, ara: [62, 62], d: [['O 478,500 435,474 98 494', { halka: 1, kes: [[0, 0.55], [1, 0.44]] }], ['520,60 C 630,-60 810,-150 1010,-164', { gom: 'b', a: 90, b: 260 }]] },
    R: { en: 620, ara: [104, 16], d: ['43,1002 L 43,-8', ['58,962 C 140,962 220,966 290,957 C 414,936 486,858 486,740 C 486,594 360,498 43,498', { gom: 'bs', kes: [[0, 0.35], [0.23, 1]] }], ['226,534 L 600,-10', { gom: 'b' }]] },
    S: { en: 540, ara: [64, 60], d: [['478,876 C 420,948 346,976 268,974 C 146,971 66,884 66,756 C 66,604 172,560 276,508 C 394,450 494,392 494,256 C 494,112 396,28 262,26 C 164,24 72,60 14,136', { kes: [[0.21, 0], [0.12, 0.88], [0.79, 1]] }]] },
    T: { en: 720, ara: [24, 24], d: ['4,961 L 716,961', ['360,961 L 360,-8', { gom: 'b' }]] },
    U: { en: 730, ara: [98, 98], d: [['43,1008 L 43,390 C 43,150 170,26 365,26 C 560,26 687,150 687,390 L 687,1008', { kes: [[0, 0.6], [1, 0.53]] }]] },
    V: { en: 770, ara: [18, 18], d: [['12,1008 L 386,-18', { yat: [1, 0], b: 110 }], ['758,1008 L 386,-18', { yat: [1, 0], b: 110 }]] },
    W: { en: 1140, ara: [18, 18], d: [['12,1008 L 322,-18', { yat: [1, 0], b: 110 }], ['560,1043 L 322,-18', { a: 150, yat: [1, 0], b: 110 }], ['560,1022 L 818,-18', { yat: [1, 0], b: 110 }], ['1128,1008 L 818,-18', { yat: [1, 0], b: 110 }]] },
    X: { en: 710, ara: [18, 18], d: ['30,1008 L 664,-8', '664,1008 L 40,-8'] },
    Y: { en: 700, ara: [14, 14], d: [['10,1008 L 354,440', { gom: 's' }], ['690,1008 L 346,440', { gom: 's' }], ['350,480 L 350,-8', { gom: 'b' }]] },
    Z: { en: 660, ara: [46, 46], d: ['34,961 L 650,961', ['606,1015 L 54,-15', { k: 1.08, a: 60, b: 60 }], '10,39 L 662,39'] },

    a: { en: 460, ara: [62, 92], d: [['44,528 C 92,612 160,640 228,640 C 348,640 419,562 419,420 L 419,-8', { kes: [[0, 0.36], [0.22, 1]] }],
        ['419,400 C 250,400 42,372 42,188 C 42,82 120,24 208,24 C 306,24 384,86 422,186', { gom: 'bs', b: 270, us: 3 }]] },
    b: { en: 530, ara: [94, 56], d: ['41,1088 L 41,10', ['58,450 C 86,568 166,640 266,640 C 400,640 489,510 489,330 C 489,148 396,24 250,24 C 160,24 90,58 45,130', { gom: 'bs', a: 290, b: 270, us: 3, kes: [[0, 0.3], [0.18, 1]] }]] },
    c: { en: 455, ara: [56, 26], d: [['O 276,330 235,306 43 318', { kes: [[0.16, 1], [0.31, 0]] }]] },
    d: { en: 530, ara: [56, 94], d: [['474,484 C 440,584 370,640 280,640 C 134,640 41,510 41,330 C 41,148 134,24 268,24 C 366,24 444,96 476,214', { gom: 'bs', a: 290, b: 270, us: 3, kes: [[0, 0.3], [0.18, 1]] }], '489,1088 L 489,-8'] },
    e: { en: 510, ara: [56, 44], d: [['41,346 L 468,346', { gom: 'bs', b: 14 }], ['O 262,330 221,306 -6 318', { a: 66, dis: [0, 1], kes: [[0, 0.43], [0.29, 1]] }]] },
    f: { en: 330, ara: [28, 0], d: ['352,1046 C 232,1110 134,1040 134,868 L 134,-8', '0,622 L 312,622'] },
    g: { en: 520, ara: [56, 92], d: [['464,484 C 430,584 362,640 274,640 C 132,640 41,512 41,336 C 41,158 132,40 262,40 C 358,40 434,108 466,222', { gom: 'bs', a: 290, b: 270, us: 3, kes: [[0, 0.3], [0.18, 1]] }],
        ['479,668 L 479,-60 C 479,-214 388,-292 262,-292 C 166,-292 92,-262 40,-206', { kes: [[0, 0.88], [0.77, 1]] }]] },
    h: { en: 500, ara: [94, 90], d: ['41,1088 L 41,-8', ['58,420 C 86,560 166,640 264,640 C 386,640 459,556 459,410 L 459,-8', { gom: 'b', a: 330, us: 3, kes: [[0, 0.36], [0.22, 1]] }]] },
    'ı': { en: 82, ara: [94, 94], d: ['41,670 L 41,-8'] },
    j: { en: 200, ara: [0, 94], d: ['159,670 L 159,-60 C 159,-220 90,-300 -40,-290'] },
    k: { en: 484, ara: [94, 10], d: ['41,1088 L 41,-8', ['430,668 L 26,274', { gom: 's' }], ['150,420 L 464,-10', { gom: 'b' }]] },
    l: { en: 82, ara: [94, 94], d: ['41,1088 L 41,-8'] },
    m: { en: 830, ara: [94, 90], d: ['41,670 L 41,-8', ['58,420 C 82,560 152,640 240,640 C 350,640 415,556 415,410 L 415,-8', { gom: 'b', a: 330, us: 3, kes: [[0, 0.36], [0.22, 1]] }],
        ['432,420 C 456,560 526,640 614,640 C 724,640 789,556 789,410 L 789,-8', { gom: 'b', a: 330, us: 3, kes: [[0, 0.36], [0.22, 1]] }]] },
    n: { en: 500, ara: [94, 90], d: ['41,670 L 41,-8', ['58,420 C 86,560 166,640 264,640 C 386,640 459,556 459,410 L 459,-8', { gom: 'b', a: 330, us: 3, kes: [[0, 0.36], [0.22, 1]] }]] },
    o: { en: 550, ara: [56, 56], d: [['O 275,330 234,306 98 494', { halka: 1, kes: [[0, 0.55], [1, 0.44]] }]] },
    p: { en: 530, ara: [94, 56], d: ['41,670 L 41,-330', ['58,450 C 86,568 166,640 266,640 C 400,640 489,510 489,330 C 489,148 396,24 250,24 C 160,24 90,58 45,130', { gom: 'bs', a: 290, b: 270, us: 3, kes: [[0, 0.3], [0.18, 1]] }]] },
    q: { en: 530, ara: [56, 94], d: [['474,484 C 440,584 370,640 280,640 C 134,640 41,510 41,330 C 41,148 134,24 268,24 C 366,24 444,96 476,214', { gom: 'bs', a: 290, b: 270, us: 3, kes: [[0, 0.3], [0.18, 1]] }], '489,670 L 489,-330'] },
    r: { en: 340, ara: [94, 6], d: ['41,670 L 41,-8', ['58,410 C 94,570 186,666 338,604', { gom: 'b', a: 330, us: 3 }]] },
    s: { en: 390, ara: [54, 48], d: [['350,562 C 308,620 254,640 202,638 C 112,636 52,576 52,492 C 52,392 130,364 200,336 C 280,304 348,268 348,176 C 348,82 276,24 180,24 C 104,24 48,46 8,102', { kes: [[0.25, 0], [0.13, 0.9], [0.78, 1]] }]] },
    t: { en: 330, ara: [28, 26], d: ['134,880 L 134,210 C 134,50 220,-10 340,58', '0,622 L 318,622'] },
    u: { en: 500, ara: [90, 94], d: [['41,670 L 41,250 C 41,104 114,24 234,24 C 334,24 414,104 442,242', { gom: 's', b: 290, us: 3, kes: [[0, 0.8], [0.66, 1]] }], '459,670 L 459,-8'] },
    v: { en: 500, ara: [14, 14], d: [['12,670 L 250,-18', { yat: [1, 0], b: 100 }], ['488,670 L 250,-18', { yat: [1, 0], b: 100 }]] },
    w: { en: 760, ara: [14, 14], d: [['12,670 L 214,-18', { yat: [1, 0], b: 100 }], ['370,705 L 214,-18', { a: 140, yat: [1, 0], b: 100 }], ['370,684 L 546,-18', { yat: [1, 0], b: 100 }], ['748,670 L 546,-18', { yat: [1, 0], b: 100 }]] },
    x: { en: 480, ara: [14, 14], d: ['24,670 L 446,-8', '446,670 L 32,-8'] },
    y: { en: 500, ara: [14, 14], d: [['12,670 L 256,0', { gom: 's' }], '488,670 L 128,-324'] },
    z: { en: 450, ara: [42, 40], d: ['24,622 L 446,622', ['402,675 L 48,-15', { k: 1.08, a: 60, b: 60 }], '4,38 L 452,38'] },

    '0': { en: 640, ara: [58, 58], d: [['O 320,500 278,474 98 494', { halka: 1, kes: [[0, 0.55], [1, 0.44]] }]] },
    '1': { en: 260, ara: [50, 100], d: [['6,800 C 80,846 150,900 210,976', { gom: 's' }], '217,1008 L 217,-8'] },
    '2': { en: 560, ara: [52, 46], d: [['26,790 C 60,910 150,974 258,974 C 396,974 484,880 484,734 C 484,520 310,310 43,-22', { b: 60, dis: [1, 0], kes: [[0, 0.26], [0.13, 1]] }], '4,38 L 566,38'] },
    '3': { en: 530, ara: [48, 58], d: [['30,850 C 86,934 160,974 244,974 C 372,974 448,886 448,756 C 448,620 340,528 150,528', { kes: [[0, 0.3], [0.15, 1]] }],
        ['230,527 L 300,526 C 412,516 490,440 490,280 C 490,118 380,26 230,26 C 134,26 60,60 6,126', { gom: 'b', kes: [[0, 0.82], [0.68, 1]] }]] },
    '4': { en: 640, ara: [30, 40], d: [['477,1029 L 49,247', { a: 150, b: 60 }], '4,300 L 644,300', '472,1008 L 472,-8'] },
    '5': { en: 520, ara: [66, 56], d: [['114,1004 L 74,536', { b: 60 }], ['128,961 L 476,961', { gom: 'b' }], ['80,556 C 126,600 186,612 240,612 C 390,612 480,500 480,320 C 480,130 370,26 214,26 C 130,26 56,58 4,122', { gom: 'b', a: 120, kes: [[0, 0.86], [0.73, 1]] }]] },
    '6': { en: 570, ara: [58, 56], d: [['478,992 C 240,900 42,660 42,350 C 42,140 150,26 290,26 C 430,26 528,140 528,310 C 528,480 430,588 300,588 C 190,588 100,520 56,420', { gom: 's', b: 110, kes: [[0, 0.54], [0.45, 1]] }]] },
    '7': { en: 540, ara: [36, 24], d: ['14,961 L 536,961', ['489,1008 L 150,-10', { a: 60 }]] },
    '8': { en: 560, ara: [56, 56], d: [['O 280,752 196,222 92 508', { halka: 1, kes: [[0, 0.57], [1, 0.42]] }], ['O 280,278 237,252 92 508', { halka: 1, kes: [[0, 0.57], [1, 0.42]] }]] },
    '9': { en: 570, ara: [56, 58], d: [['92,8 C 330,100 528,340 528,650 C 528,860 420,974 280,974 C 140,974 42,860 42,690 C 42,520 140,412 270,412 C 380,412 470,480 514,580', { gom: 's', b: 110, kes: [[0, 0.54], [0.45, 1]] }]] },

    '.': { en: 120, ara: [70, 70], d: [['26,102 L 94,-10', { k: 1.26, a: 65, b: 65, yat: 0 }]] },
    ',': { en: 120, ara: [64, 66], d: [['66,112 C 96,30 70,-76 -2,-156', { k: 1.26, a: 56, b: 210, yat: [0, 1] }]] },
    "'": { en: 100, ara: [56, 40], d: [['66,1056 C 90,970 66,880 6,800', { k: 1.2, a: 56, b: 190, yat: [0, 1] }]] },
    '-': { en: 330, ara: [60, 60], d: ['4,346 L 326,346'] },
    '?': { en: 440, ara: [44, 40], d: [['14,846 C 56,930 130,974 212,974 C 326,974 398,896 398,782 C 398,610 210,560 206,296', { kes: [[0, 0.32], [0.18, 1]] }], ['172,102 L 240,-10', { k: 1.26, a: 65, b: 65, yat: 0 }]] }
  };

  /* bileşik harfler: temel + işaret(ler) [ad, x, y] */
  var B = {
    'Ç': ['C', ['cengel', 500, 0]], 'Ğ': ['G', ['kisa', 486, 1160]], 'İ': ['I', ['nokta', 43, 1176]],
    'Ö': ['O', ['ikiz', 478, 1172]], 'Ş': ['S', ['cengel', 276, 0]], 'Ü': ['U', ['ikiz', 365, 1172]],
    'Â': ['A', ['sapka', 368, 1158]], 'Î': ['I', ['sapka', 43, 1158]], 'Û': ['U', ['sapka', 365, 1158]],
    'ç': ['c', ['cengel', 290, 0]], 'ğ': ['g', ['kisa', 274, 836]], 'i': ['ı', ['nokta', 41, 862]],
    'ö': ['o', ['ikiz', 275, 862]], 'ş': ['s', ['cengel', 204, 0]], 'ü': ['u', ['ikiz', 250, 862]],
    'â': ['a', ['sapka', 242, 844]], 'î': ['ı', ['sapka', 41, 844]], 'û': ['u', ['sapka', 250, 844]]
  };
  var ES = { '’': "'", '‘': "'", '–': '-', '—': '-', '\u00a0': ' ' };

  /* harf arası (kern): 'sol harfler': { 'sağ harfler': birim }; işaretli harfler temelini izler */
  var KERN = {
    'K': { 'eoacdgqsCOGQ': -14, 'uvwy': -24 },
    'R': { 'eoacdgqs': -14, 'uvwy': -10, 'TVWY': -30 },
    'A': { 'TVWY': -96, 'vwy': -56, 'COGQU': -30, 't': -26, 'n': 0 },
    'Y': { 'eoacdgqs': -110, 'umnpr': -84, 'A': -96, 'vwyxz': -60, '.,-': -120, 'i': -20 },
    'T': { 'eoacdgqs': -110, 'umnprvwyxz': -90, 'A': -90, '.,-': -120 },
    'V': { 'eoacdgqs': -72, 'umnpr': -46, 'A': -96, '.,-': -110 },
    'W': { 'eoacdgqs': -52, 'umnpr': -34, 'A': -84, '.,-': -90 },
    'P': { 'A': -90, 'eoacdgqs': -24, '.,': -130 },
    'F': { 'A': -80, 'eoacdgqs': -30, '.,': -120 },
    'L': { 'TVWY': -110, 'vwy': -50, "'": -80 },
    'C': { 'ı': -4 },
    'k': { 'eoacdgqs': -14, 't': 12 },
    'r': { 'eoacdgqs': -22, '.,-': -70 },
    'v': { 'eoacdgqs': -22, '.,': -70 }, 'w': { 'eoacdgqs': -18, '.,': -60 }, 'y': { 'eoacdgqs': -22, '.,': -70 },
    'eobp': { 'vwyx': -14 },
    't': { 'eoacdgqs': 6 },
    'f': { 'eoacdgqs': -20 }
  };

  /* ================== motor ================== */
  var kernSozluk = null;
  function temel(ch) { ch = ES[ch] || ch; return B[ch] ? B[ch][0] : ch; }
  function kern(a, b) {
    if (!kernSozluk) {
      kernSozluk = {};
      Object.keys(KERN).forEach(function (sol) {
        Object.keys(KERN[sol]).forEach(function (sag) {
          for (var i = 0; i < sol.length; i++) for (var j = 0; j < sag.length; j++) kernSozluk[sol[i] + sag[j]] = KERN[sol][sag];
        });
      });
    }
    var ta = temel(a), tb = temel(b);
    var v = kernSozluk[(ES[a] || a) + (ES[b] || b)];
    if (v === undefined) v = kernSozluk[ta + (b === 'i' ? 'i' : tb)];
    return v || 0;
  }

  function rasgele(t) { // mulberry32
    t = (t | 0) + 0x9E3779B9 | 0;
    return function () { t = t + 0x6D2B79F5 | 0; var r = Math.imul(t ^ t >>> 15, 1 | t); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
  }

  var US = 1.15; // 1 = dümdüz dilim, büyüdükçe tombul uç
  // uç sivriliği: noktadan başlar, hızla dolar, gövdeye kırılmadan bağlanır
  function sivri(x, us) { if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.pow(1 - x, us || US); }

  // kesik dizgesi → sık nokta dizisi
  function ayristir(m) {
    var p = [], t = m.replace(/,/g, ' ').trim().split(/\s+/), i = 0, x, y, n, u, v;
    if (t[0] === 'O') {
      var cx = +t[1], cy = +t[2], rx = +t[3], ry = +t[4], a0 = +t[5], a1 = +t[6];
      n = Math.max(16, Math.ceil(Math.abs(a1 - a0) / 2));
      for (i = 0; i <= n; i++) {
        var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
        p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
      }
      return p;
    }
    x = +t[0]; y = +t[1]; p.push([x, y]); i = 2;
    while (i < t.length) {
      var kom = t[i++];
      if (kom === 'L') {
        var lx = +t[i++], ly = +t[i++]; n = Math.max(2, Math.ceil(Math.hypot(lx - x, ly - y) / 6));
        for (v = 1; v <= n; v++) p.push([x + (lx - x) * v / n, y + (ly - y) * v / n]);
        x = lx; y = ly;
      } else {
        var c = [+t[i], +t[i + 1], +t[i + 2], +t[i + 3], +t[i + 4], +t[i + 5]]; i += 6;
        for (v = 1; v <= 80; v++) {
          u = v / 80; var w = 1 - u;
          p.push([w * w * w * x + 3 * w * w * u * c[0] + 3 * w * u * u * c[2] + u * u * u * c[4], w * w * w * y + 3 * w * w * u * c[1] + 3 * w * u * u * c[3] + u * u * u * c[5]]);
        }
        x = c[4]; y = c[5];
      }
    }
    return p;
  }

  // eşit aralıklı örnekleme; döner: {n, x, y, L}
  var ADIM = 9;
  function ornekle(p) {
    var i, S = [0]; for (i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    var L = S[S.length - 1], n = Math.max(8, Math.round(L / ADIM)), X = new Float64Array(n + 1), Y = new Float64Array(n + 1), j = 0;
    for (i = 0; i <= n; i++) {
      var s = L * i / n; while (j < S.length - 2 && S[j + 1] < s) j++;
      var f = (s - S[j]) / ((S[j + 1] - S[j]) || 1);
      X[i] = p[j][0] + (p[j + 1][0] - p[j][0]) * f; Y[i] = p[j][1] + (p[j + 1][1] - p[j][1]) * f;
    }
    return { n: n, x: X, y: Y, L: L };
  }

  // hazır harf: kesikleri örneklenmiş, birim ölçüde
  var hazir = {};
  function harfAl(ch) {
    ch = ES[ch] || ch;
    if (hazir[ch]) return hazir[ch];
    var b = B[ch], h = H[b ? b[0] : ch];
    if (!h) { if (typeof console !== 'undefined') console.warn('KK.harf: tanımsız harf', ch); return hazir[ch] = { en: 300, ara: [40, 40], d: [] }; }
    var d = []; h.d.forEach(function (k) { d.push.apply(d, kesik(k, 0, 0)); });
    if (b) for (var i = 1; i < b.length; i++) EK[b[i][0]].forEach(function (k) { d.push.apply(d, kesik(k, b[i][1], b[i][2])); });
    return hazir[ch] = { en: h.en, ara: h.ara, d: d };
  }
  function kesik(k, dx, dy) {
    var o = typeof k === 'string' ? {} : k[1] || {}, m = typeof k === 'string' ? k : k[0];
    var ham = ayristir(m).map(function (p) { return [p[0] + dx, p[1] + dy]; });
    return (o.kes || [[0, 1]]).map(function (ar, i) { return kesikKur(parca(ham, ar[0], ar[1]), o, ar, i); });
  }
  // çizginin [u0,u1] aralığı; u0 > u1 ise ters yönde
  function parca(p, u0, u1) {
    if (u0 === 0 && u1 === 1) return p;
    var ters = u0 > u1, a = Math.min(u0, u1), b = Math.max(u0, u1), S = [0], i, r = [];
    for (i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    a *= S[S.length - 1]; b *= S[S.length - 1];
    function ara(s) { for (var j = 0; j < p.length - 2 && S[j + 1] < s; j++); var f = (s - S[j]) / ((S[j + 1] - S[j]) || 1); return [p[j][0] + (p[j + 1][0] - p[j][0]) * f, p[j][1] + (p[j + 1][1] - p[j][1]) * f]; }
    r.push(ara(a)); for (i = 0; i < p.length; i++) if (S[i] > a + 0.5 && S[i] < b - 0.5) r.push(p[i]); r.push(ara(b));
    return ters ? r.reverse() : r;
  }
  function kesikKur(p, o, ar, sira) {
    var q = ornekle(p), i, n = q.n, D = Math.PI / 180;
    // uç türü: 'ek' (aynı çizginin öteki kesiğine biner), 'gomulu', 'acik'
    function tur(u) { return o.halka || (u > 0 && u < 1) ? 'ek' : (o.gom || '').indexOf(u === 0 ? 'b' : 's') >= 0 ? 'gomulu' : 'acik'; }
    function boy(u, vars) { var t = tur(u), v = u === 0 ? o.a : o.b; return t === 'ek' ? EKYERI : v || (t === 'gomulu' ? GOMULU : vars); }
    var a = boy(ar[0], GIRIS), b = boy(ar[1], CIKIS), t = a + b;
    if (t > q.L * 0.96) { a *= q.L * 0.96 / t; b *= q.L * 0.96 / t; }
    q.k = (o.k || 1) * YARI; q.a = a; q.b = b; q.w = new Float64Array(n + 1);
    var bx = Math.cos(BICAK * D), by = Math.sin(BICAK * D);
    // ucun yatacağı yan: yerel normalin (sola dik) çarpanı. uc: 0 baş, n son
    function yan(uc, u) {
      var h = Math.min(n >> 1, 6), ic = uc ? n - h : h, tx = q.x[uc] - q.x[ic], ty = q.y[uc] - q.y[ic], l = Math.hypot(tx, ty) || 1, e = tur(u); tx /= l; ty /= l;
      var yon = uc ? 1 : -1; // normal ilerleme yönüne göre; başta dışa bakan yön terstir
      if (e === 'gomulu') return 0;
      // eğriliğin dış yanı ve ucun son ~100 birimde ne kadar döndüğü
      var m2 = Math.min(n >> 1, 11), z1 = uc ? n - m2 : m2, z2 = uc ? n - 2 * m2 : 2 * m2;
      var ux = q.x[z1] - q.x[z2], uy = q.y[z1] - q.y[z2], vx = q.x[uc] - q.x[z1], vy = q.y[uc] - q.y[z1], donus = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      var dis = (donus > 0 ? -1 : 1) * yon;
      if (e === 'ek') return dis * (sira % 2 ? -1 : 1); // tek sıralı kesik dış kenara, çift sıralı iç kenara yaslanır
      var di = o.dis === undefined ? 1 : o.dis.length ? o.dis[uc ? 1 : 0] : o.dis;
      if (di && o.yat === undefined && Math.abs(donus) > 0.2) return dis;
      // bıçağa dik gelen uçlarda (A, K, X ayağı) uç dışa açılır: eşik bu yüzden eksi
      var d = bx * tx + by * ty, m = (d < -0.25 ? -1 : 1) * (-ty * bx + tx * by), y = o.yat === undefined ? YATIK : o.yat; if (y.length) y = y[uc ? 1 : 0];
      return (m < 0 ? -1 : 1) * y * Math.min(1, Math.abs(m) * 4) * yon;
    }
    var A = yan(0, ar[0]), Z = yan(n, ar[1]), W = [], NX = [], NY = [], ga = tur(ar[0]) === 'gomulu' ? o.us || 2 : o.yat === 0 && o.us || US, gz = tur(ar[1]) === 'gomulu' ? o.us || 2 : o.yat === 0 && o.us || US;
    var ina = tur(ar[0]) === 'acik' ? 0.07 : 0, inz = tur(ar[1]) === 'acik' ? 0.07 : 0; // gövde açık uçlara doğru belli belirsiz incelir
    for (i = 0; i <= n; i++) {
      var i0 = Math.max(0, i - 2), i1 = Math.min(n, i + 2), dx = q.x[i1] - q.x[i0], dy = q.y[i1] - q.y[i0], dl = Math.hypot(dx, dy) || 1;
      NX.push(-dy / dl); NY.push(dx / dl);
      W.push(q.k * (INCE + (1 - INCE) * Math.pow(Math.abs(Math.sin(Math.atan2(dy, dx) - GOLGE * D)), 0.8)));
    }
    for (i = 0; i <= n; i++) {
      var s = q.L * i / n, u = 2 * s / q.L - 1, ea = sivri(s / a, ga), eb = sivri((q.L - s) / b, gz), w = W[i] * (1 - (u < 0 ? ina : inz) * u * u), f = w * (A * (1 - ea) + Z * (1 - eb));
      q.w[i] = w * ea * eb; q.x[i] += NX[i] * f; q.y[i] += NY[i] * f;
    }
    q.nx = NX; q.ny = NY; q.dik = new Float64Array(n + 1);
    for (i = 0; i <= n; i++) { // yatık uçta merkez çizgisi eğilir: gerçek (dik) kalınlık biraz azalır
      var j0 = Math.max(0, i - 1), j1 = Math.min(n, i + 1), ex = q.x[j1] - q.x[j0], ey = q.y[j1] - q.y[j0];
      q.dik[i] = q.w[i] * Math.abs(-ey * NX[i] + ex * NY[i]) / (Math.hypot(ex, ey) || 1);
    }
    return q;
  }

  var onbellek = new Map();
  function diz(yazi, sec) {
    sec = sec || {}; yazi = String(yazi).normalize('NFC');
    var boyut = sec.boyut || 1, aralik = sec.aralik || 0, tit = sec.titreme || 0, tohum = sec.tohum === undefined ? 1 : sec.tohum;
    var anahtar = [yazi, boyut, aralik, tit, tohum, sec.kern === false].join('|'), eski = onbellek.get(anahtar);
    if (eski) return eski;
    var o = boyut / KAP, x = 0, onceki = null, darbeler = [], harfler = [], ust = -1e9, alt = 1e9, sol = 1e9, sag = -1e9, top = 0, sira = 0;
    Array.from(yazi).forEach(function (ch, hi) {
      var h = harfAl(ch);
      if (onceki === null) x = 0; else x += h.ara[0] + (sec.kern === false ? 0 : kern(onceki, ch)) + aralik * KAP;
      harfler.push({ karakter: ch, x: x * o, genislik: h.en * o });
      h.d.forEach(function (q) {
        var r = tit ? rasgele(tohum * 7919 + sira * 104729 + hi) : null, nk = new Array(q.n + 1), kl = new Array(q.n + 1), kn = new Array(q.n + 1), i;
        var tx = 0, ty = 0, dn = 0, f1, f2, f3, bel, kf;
        if (tit) {
          tx = (r() - 0.5) * 16 * tit; ty = (r() - 0.5) * 14 * tit; dn = (r() - 0.5) * 0.03 * tit;
          bel = (r() - 0.5) * 0.022 * tit * q.L; f1 = r() * 6.28; f2 = r() * 6.28; f3 = r() * 6.28; kf = 1 + (r() - 0.5) * 0.16 * tit;
        }
        var mx = (q.x[0] + q.x[q.n]) / 2, my = (q.y[0] + q.y[q.n]) / 2;
        for (i = 0; i <= q.n; i++) {
          var s = q.L * i / q.n, px = q.x[i], py = q.y[i], w = q.w[i], co = 1, vx = q.nx[i], vy = q.ny[i];
          if (tit) {
            var i0 = Math.max(0, i - 1), i1 = Math.min(q.n, i + 1), nx = -(q.y[i1] - q.y[i0]), ny = q.x[i1] - q.x[i0], nl = Math.hypot(nx, ny) || 1;
            var yan = bel * Math.sin(Math.PI * i / q.n) + tit * (2.4 * Math.sin(s / 71 + f1) + 0.8 * Math.sin(s / 29 + f2));
            px += nx / nl * yan; py += ny / nl * yan;
            var rx = px - mx, ry = py - my; px = mx + rx - ry * dn + tx; py = my + ry + rx * dn + ty;
            co = kf * (1 + tit * (0.05 * Math.sin(s / 47 + f3) + 0.015 * Math.sin(s / 19 + f1))); w *= co; vx = q.nx[i] - q.ny[i] * dn; vy = q.ny[i] + q.nx[i] * dn;
          }
          nk[i] = [(px + x) * o, py * o]; kl[i] = q.dik[i] * co * o; kn[i] = [vx * w * o, vy * w * o];
          if (nk[i][1] + kl[i] > ust) ust = nk[i][1] + kl[i]; if (nk[i][1] - kl[i] < alt) alt = nk[i][1] - kl[i];
          if (nk[i][0] - kl[i] < sol) sol = nk[i][0] - kl[i]; if (nk[i][0] + kl[i] > sag) sag = nk[i][0] + kl[i];
        }
        darbeler.push({ noktalar: nk, kalinlik: kl, kenar: kn, harf: hi, karakter: ch, sira: sira++, uzunluk: q.L * o, ucBoyu: CIKIS * o, bas: top, son: 0 });
        top += q.L * o; darbeler[darbeler.length - 1].son = top;
        top += 0.07 * boyut; // bıçak kalkar, bir sonraki yere iner
      });
      x += h.en; onceki = ch;
      harfler[hi].sagBosluk = h.ara[1] * o; x += h.ara[1];
    });
    // ilk ve son harfin yan boşluğu sayılmaz: ortalama gözle görülen yazıya göre yapılır
    var g = harfler.length ? harfler[harfler.length - 1].x + harfler[harfler.length - 1].genislik : 0;
    top = Math.max(top - 0.07 * boyut, 1e-6);
    darbeler.forEach(function (d) { d.bas /= top; d.son /= top; });
    if (!darbeler.length) { ust = boyut; alt = 0; sol = 0; sag = g; }
    var c = { genislik: g, ust: ust, alt: alt, sol: sol, sag: sag, boyut: boyut, toplam: top, darbeler: darbeler, harfler: harfler };
    if (onbellek.size > 80) onbellek.delete(onbellek.keys().next().value);
    onbellek.set(anahtar, c);
    return c;
  }

  // açıklık (0..1) → bıçağın çizgi üstündeki yeri; ucun arkasındaki sivrilik de kapanana dek sürer
  function bicak(d, acik) { return acik * (d.uzunluk + d.ucBoyu * 0.9); }

  // darbenin dış çevresi [[x,y]...] (Y yukarı). acik 0→1: bıçağın geldiği yer; uç hep sivridir. Dönüş yönü sabittir.
  function cevre(d, acik) {
    var n = d.noktalar.length - 1, tam = acik === undefined || acik >= 1, kes = tam ? d.uzunluk : bicak(d, acik), ad = d.uzunluk / n, i, sa = [], so = [];
    if (kes <= ad * 0.5) return [];
    var son = Math.min(n, Math.ceil(kes / ad));
    for (i = 0; i <= son; i++) {
      var s = i * ad, p = d.noktalar[i], v = d.kenar[i], c = 1;
      if (!tam && s > kes) { var f = (kes - (i - 1) * ad) / ad, o = d.noktalar[i - 1]; p = [o[0] + (p[0] - o[0]) * f, o[1] + (p[1] - o[1]) * f]; c = 0; }
      else if (!tam) c = sivri((kes - s) / d.ucBoyu);
      so.push([p[0] + v[0] * c, p[1] + v[1] * c]); sa.push([p[0] - v[0] * c, p[1] - v[1] * c]);
    }
    return so.concat(sa.reverse());
  }

  // ilerleme (0..1) → o darbenin açıklığı
  function aciklik(D, d, ilerleme) {
    if (ilerleme >= 1) return 1;
    return Math.max(0, Math.min(1, (ilerleme - d.bas) / (d.son - d.bas)));
  }

  function yolaYaz(yol, D, ilerleme, x, y) {
    D.darbeler.forEach(function (d) {
      var ac = aciklik(D, d, ilerleme); if (ac <= 0) return;
      var c = cevre(d, ac); if (!c.length) return;
      yol.moveTo(x + c[0][0], y - c[0][1]);
      for (var i = 1; i < c.length; i++) yol.lineTo(x + c[i][0], y - c[i][1]);
      yol.closePath();
    });
  }
  function kaydir(D, hizala) { return hizala === 'orta' ? -D.genislik / 2 : hizala === 'sag' ? -D.genislik : 0; }

  function yol(yazi, sec) {
    sec = sec || {}; var D = diz(yazi, sec), p = new Path2D();
    yolaYaz(p, D, sec.ilerleme === undefined ? 1 : sec.ilerleme, (sec.x || 0) + kaydir(D, sec.hizala), sec.y || 0);
    return p;
  }
  function svg(yazi, sec) {
    sec = sec || {}; var D = diz(yazi, sec), b = (sec.boyut || 1) >= 50 ? 1 : (sec.boyut || 1) >= 5 ? 2 : 4, s = [];
    yolaYaz({ moveTo: function (x, y) { s.push('M' + (+x.toFixed(b)) + ' ' + (+y.toFixed(b))); }, lineTo: function (x, y) { s.push('L' + (+x.toFixed(b)) + ' ' + (+y.toFixed(b))); }, closePath: function () { s.push('Z'); } },
      D, sec.ilerleme === undefined ? 1 : sec.ilerleme, (sec.x || 0) + kaydir(D, sec.hizala), sec.y || 0);
    return s.join('');
  }
  function ciz(ctx, yazi, sec) {
    sec = sec || {}; var D = diz(yazi, sec), p = new Path2D(), x = (sec.x || 0) + kaydir(D, sec.hizala);
    yolaYaz(p, D, sec.ilerleme === undefined ? 1 : sec.ilerleme, x, sec.y || 0);
    ctx.fill(p, 'nonzero');
    return D;
  }
  // bıçağın ucu: {x, y, aci, basili, darbe} (Y yukarı) — kıvılcım, talaş, ses için
  function uc(D, ilerleme) {
    for (var i = 0; i < D.darbeler.length; i++) {
      var d = D.darbeler[i]; if (ilerleme > d.son && i < D.darbeler.length - 1) continue;
      var u = Math.min(1, bicak(d, aciklik(D, d, ilerleme)) / d.uzunluk), n = d.noktalar.length - 1, j = Math.min(n - 1, Math.floor(u * n)), f = u * n - j, a = d.noktalar[j], b = d.noktalar[j + 1];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, aci: Math.atan2(b[1] - a[1], b[0] - a[0]), basili: ilerleme >= d.bas && ilerleme <= d.son, darbe: i };
    }
    return null;
  }

  /* ---------- mesafe alanı ----------
     R: 0.5 = kenar, içi büyük; (R-0.5)*2*menzil = piksel   G: darbe sırası boyunca konum   B: V kesik derinliği (0 kenar, 1 en derin) */
  function sdf(yazi, sec) {
    sec = sec || {};
    var D1 = diz(yazi, { boyut: 1, aralik: sec.aralik, titreme: sec.titreme, tohum: sec.tohum });
    var bpx = sec.boyutPx || 256, tas = sec.tasma === undefined ? Math.round(bpx * 0.14) : sec.tasma;
    if (sec.enPx) { bpx = sec.tasma === undefined ? sec.enPx / (D1.sag - D1.sol + 0.28) : (sec.enPx - 2 * tas) / (D1.sag - D1.sol); if (sec.tasma === undefined) tas = bpx * 0.14; }
    var menzil = sec.menzil || Math.max(4, tas), w = Math.max(1, Math.ceil((D1.sag - D1.sol) * bpx + 2 * tas)), h = Math.max(1, Math.ceil((D1.ust - D1.alt) * bpx + 2 * tas));
    var ox = tas - D1.sol * bpx, oy = tas + D1.ust * bpx, N = w * h, enk = YARI / KAP * bpx;
    var kutu = { x0: -ox / bpx, x1: (w - ox) / bpx, y0: (oy - h) / bpx, y1: oy / bpx }; // harf biriminde (büyük harf = 1) dokunun kapladığı alan
    if (sec.yalnizOlcu) return { w: w, h: h, veri: null, menzil: menzil, tasma: tas, boyutPx: bpx, sol: ox, taban: oy, duzen: D1, kutu: kutu };
    var DER = new Float32Array(N).fill(-1e9), GG = new Float32Array(N).fill(2), dm = new Float32Array(N), sm = new Float32Array(N), damga = new Int32Array(N);
    var pay = 1.6, i, x, y;
    D1.darbeler.forEach(function (d, di) {
      var no = di + 1, n = d.noktalar.length - 1, kmax = Math.max.apply(null, d.kalinlik) * bpx, X0 = w, X1 = 0, Y0 = h, Y1 = 0;
      for (var j = 0; j < n; j++) {
        var ax = ox + d.noktalar[j][0] * bpx, ay = oy - d.noktalar[j][1] * bpx, bx = ox + d.noktalar[j + 1][0] * bpx, by = oy - d.noktalar[j + 1][1] * bpx;
        var r = Math.max(d.kalinlik[j], d.kalinlik[j + 1]) * bpx + pay, ux = bx - ax, uy = by - ay, uu = ux * ux + uy * uy || 1;
        var x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + r));
        if (x0 < X0) X0 = x0; if (x1 > X1) X1 = x1; if (y0 < Y0) Y0 = y0; if (y1 > Y1) Y1 = y1;
        for (y = y0; y <= y1; y++) {
          var qy = y + 0.5 - ay, k = y * w + x0;
          for (x = x0; x <= x1; x++, k++) {
            var qx = x + 0.5 - ax, t = (qx * ux + qy * uy) / uu; t = t < 0 ? 0 : t > 1 ? 1 : t;
            var ex = qx - ux * t, ey = qy - uy * t, dd = ex * ex + ey * ey;
            if (damga[k] !== no || dd < dm[k]) { damga[k] = no; dm[k] = dd; sm[k] = j + t; }
          }
        }
      }
      var gb = d.bas, gl = (d.son - d.bas) / n;
      for (y = Y0; y <= Y1; y++) for (x = X0, i = y * w + X0; x <= X1; x++, i++) if (damga[i] === no) {
        var jj = sm[i] | 0; if (jj >= n) jj = n - 1; var ff = sm[i] - jj;
        var hw = (d.kalinlik[jj] + (d.kalinlik[jj + 1] - d.kalinlik[jj]) * ff) * bpx, de = hw - Math.sqrt(dm[i]), g = gb + gl * sm[i];
        // kesişmede en derin kesik kalır, zaman ise pikseli ilk açan darbenindir
        if (de > 0) { if (DER[i] <= 0 || g < GG[i]) GG[i] = g; } else if (DER[i] <= 0 && de > DER[i]) GG[i] = g;
        if (de > DER[i]) DER[i] = de;
      }
    });
    var UZ = uzaklik(DER, GG, w, h, menzil);
    var kayan = !!sec.kayan, V = kayan ? new Float32Array(N * 4) : new Uint8ClampedArray(N * 4), carp = kayan ? 1 : 255, ilk = sec.ilerlemeKanali !== false;
    for (i = 0; i < N; i++) {
      var r1 = 0.5 + 0.5 * UZ[i] / menzil, b1 = DER[i] > 0 ? DER[i] / enk : 0;
      V[i * 4] = (r1 < 0 ? 0 : r1 > 1 ? 1 : r1) * carp; V[i * 4 + 1] = ilk ? Math.min(1, GG[i]) * carp : 0; V[i * 4 + 2] = Math.min(1, b1) * carp; V[i * 4 + 3] = carp;
    }
    var c = { w: w, h: h, veri: kayan ? V : new Uint8Array(V.buffer), menzil: menzil, tasma: tas, boyutPx: bpx, sol: ox, taban: oy, duzen: D1, kutu: kutu };
    var kanvas = null;
    Object.defineProperty(c, 'canvas', { get: function () {
      if (!kanvas && !kayan) { kanvas = document.createElement('canvas'); kanvas.width = w; kanvas.height = h; kanvas.getContext('2d').putImageData(new ImageData(V, w, h), 0, 0); }
      return kanvas;
    } });
    return c;
  }
  // kenar çevresi kesin değerlerden dışa doğru: en yakın tohum pikseli (iki geçişli parabol zarfı)
  function uzaklik(DER, GG, w, h, menzil) {
    var N = w * h, U = new Float32Array(N), T = new Int32Array(N), F = new Float32Array(N), SON = 1e12, i, x, y;
    var n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), ty = new Int32Array(n);
    // düşey: her sütunda en yakın tohum satırı
    for (x = 0; x < w; x++) {
      var son = -1;
      for (y = 0, i = x; y < h; y++, i += w) { if (DER[i] > -1.5) son = y; T[i] = son; }
      son = -1;
      for (y = h - 1, i = x + (h - 1) * w; y >= 0; y--, i -= w) { if (DER[i] > -1.5) son = y; if (son >= 0 && (T[i] < 0 || son - y < y - T[i])) T[i] = son; }
    }
    for (y = 0; y < h; y++) {
      var s0 = y * w, k = -1;
      for (x = 0; x < w; x++) {
        ty[x] = T[s0 + x]; if (ty[x] < 0) continue;
        g[x] = (ty[x] - y) * (ty[x] - y);
        if (k < 0) { k = 0; v[0] = x; z[0] = -SON; z[1] = SON; continue; }
        var s = 0;
        while (k >= 0) { var q = v[k]; s = ((g[x] + x * x) - (g[q] + q * q)) / (2 * x - 2 * q); if (s > z[k]) break; k--; }
        k++; if (k === 0) s = -SON; v[k] = x; z[k] = s; z[k + 1] = SON;
      }
      if (k < 0) { for (x = 0; x < w; x++) U[s0 + x] = -SON; continue; }
      var m = 0;
      for (x = 0; x < w; x++) {
        while (z[m + 1] < x) m++;
        i = s0 + x;
        if (DER[i] > -1.5) { U[i] = DER[i]; continue; }
        var qx = v[m], t = ty[qx] * w + qx, uz = Math.sqrt((x - qx) * (x - qx) + g[qx]);
        U[i] = Math.min(0, DER[t]) - uz; F[i] = GG[t] + 10;
      }
    }
    for (i = 0; i < N; i++) if (F[i] > 5) GG[i] = F[i] - 10; // dışarıda konum en yakın kesikten taşınır: doku süzerken kenar kirlenmez
    return U;
  }

  /* shader yardımcıları: t = sdf dokusunun örneği, p = ilerleme 0..1, uc = sivri ucun boyu (toplam yola oran, KK.harf.ucOrani) */
  var GLSL = [
    'float harfDerin(vec4 t, float p, float uc){ float x = clamp((p*(1.0+uc) - t.g)/uc, 0.0, 1.0); return max(0.0, t.b - pow(1.0 - x, 1.15)); }',
    'float harfOrtu(vec4 t, float p, float uc, float kenar){ float x = clamp((p*(1.0+uc) - t.g)/uc, 0.0, 1.0); return smoothstep(0.5-kenar, 0.5+kenar, t.r)*(p >= 1.0 ? 1.0 : smoothstep(0.0, 0.08, t.b - pow(1.0 - x, 1.15) + 0.04)); }'
  ].join('\n');

  KK.harf = {
    diz: diz, yol: yol, svg: svg, ciz: ciz, sdf: sdf, cevre: cevre, uc: uc,
    ucOrani: function (D) { return CIKIS / KAP * D.boyut / D.toplam; },
    glsl: GLSL, veri: { H: H, B: B, EK: EK, KERN: KERN },
    olcu: { buyuk: KAP, x: 660, cikan: 1088, inen: -330, kalinlik: 2 * YARI },
    yenile: function () { hazir = {}; onbellek.clear(); kernSozluk = null; }
  };
  }

  var KK = window.KK = window.KK || {}, YAP = KK.isci && KK.isci.YAP; HARF(KK);
  if (KK.isci) {
    KK.isci.tanimla('harfKur', HARF);
    // three dokusu düzeninde (alt satır önce) alan: {yazi, sec} → {V}
    KK.isci.tanimla('harfSdf', function (g) {
      var o = YAP.harfSdf; if (!o.h) { var K = {}; YAP.harfKur(K); o.h = K.harf; }
      var s = o.h.sdf(g.yazi, g.sec), v = s.veri, sat = s.w * 4, c = new v.constructor(v.length);
      for (var y = 0; y < s.h; y++) c.set(v.subarray(y * sat, (y + 1) * sat), (s.h - 1 - y) * sat);
      return { V: v instanceof Float32Array ? YAP.yarim(c) : c };
    });
  }
})();
