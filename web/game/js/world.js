/* Игровой мир на Phaser 3: карты, движение, столкновения, камера, тени, свет, частицы, маршруты NPC, взаимодействие. */
(function () {
  const D = window.DATA, A = window.ART;

  /* объект: [текстура, x, y(низ), { solid:[ш,в], flat, anim:мс, flip, find, act }] */
  const MAPS = {
    lab: {
      w: 640, h: 420, ring: [320, 196], title: 'lab', spawn: [320, 340],
      objects: [
        ['portal_off', 320, 206, { solid: [62, 14], act: 'portal', swap: 1, r: 46 }],
        ['wallmap', 150, 52, {}], ['wallmap', 478, 52, {}],
        ['shelf', 50, 108, { solid: [50, 18] }], ['shelf', 106, 108, { solid: [50, 18] }],
        ['server', 200, 108, { solid: [26, 14], anim: 420 }], ['server', 230, 108, { solid: [26, 14], anim: 560 }],
        ['server', 424, 108, { solid: [26, 14], anim: 480 }], ['desk', 480, 112, { solid: [52, 16], anim: 500 }],
        ['door', 574, 64, { act: 'door', to: 'hall', r: 50 }],
        ['desk', 70, 226, { solid: [52, 16], anim: 620 }], ['desk', 70, 300, { solid: [52, 16], anim: 450 }],
        ['desk', 566, 232, { solid: [52, 16], anim: 540 }], ['caseg', 560, 320, { solid: [24, 12] }], ['caseg', 520, 320, { solid: [24, 12] }],
        ['plant', 28, 398, { solid: [14, 8] }], ['plant', 612, 398, { solid: [14, 8] }], ['plant', 28, 150, { solid: [14, 8] }], ['plant', 612, 150, { solid: [14, 8] }]
      ],
      npcs: [
        ['professor', [[400, 290], [450, 290], [430, 340]]], ['engineer', [[232, 190], [232, 250], [250, 220]]], ['archivist', [[60, 140], [140, 140], [150, 170]]]
      ],
      walkers: [[{ skin: '#c98c60', hair: '#1f1512', top: '#eef1ee', trim: '#d9903a', pants: '#2c3a44', boots: '#1d262d', coat: true }, [[500, 140], [600, 180], [480, 200]], ['Не отвлекаю, у меня расчёт горит!', 'Кешір, есебім күйіп тұр!']]]
    },
    hall: {
      w: 480, h: 340, hall: true, ring: [240, 206], title: 'hall', spawn: [70, 110],
      objects: [
        ['door_open', 60, 64, { act: 'door', to: 'lab', r: 50 }], ['wallmap', 240, 52, {}],
        ['holo', 240, 216, { solid: [56, 16], anim: 160, act: 'pult', r: 52 }],
        ['server', 130, 104, { solid: [26, 14], anim: 420 }], ['server', 350, 104, { solid: [26, 14], anim: 510 }], ['desk', 420, 110, { solid: [52, 16], anim: 610 }],
        ['caseg', 60, 300, { solid: [24, 12] }], ['caseg', 420, 300, { solid: [24, 12] }], ['plant', 30, 200, { solid: [14, 8] }], ['plant', 450, 200, { solid: [14, 8] }]
      ], npcs: [], walkers: []
    },
    steppe: {
      w: 1600, h: 1120, title: 'steppe', spawn: [180, 610], top: 196,
      river: [[1010, 150], [1040, 330], [1120, 520], [1090, 700], [1150, 880], [1120, 1140]], bridge: { x: 1105, y: 610 },
      paths: [[[170, 590], [430, 610], [640, 620], [880, 612], [1105, 610], [1300, 610]], [[640, 620], [700, 460], [770, 370]], [[420, 600], [310, 390]], [[560, 640], [520, 900]], [[1300, 610], [1360, 430]], [[1300, 610], [1360, 800]], [[1300, 610], [1460, 600]]],
      yards: [[590, 620, 130], [770, 340, 105], [1370, 850, 120], [170, 590, 60], [420, 720, 70]],
      objects: [
        ['portal_off', 170, 590, { solid: [62, 14], act: 'portal', swap: 1, r: 46 }],
        /* поселение */
        ['yurt', 480, 560, { solid: [74, 26] }], ['yurt', 620, 530, { solid: [74, 26] }], ['yurt', 740, 700, { solid: [74, 26] }], ['yurt', 590, 800, { solid: [74, 26] }],
        ['fire', 590, 660, { solid: [24, 10], anim: 130 }], ['wagon', 330, 700, { solid: [60, 14] }], ['wagon', 330, 780, { solid: [60, 14] }],
        ['stall', 420, 740, { flat: 1 }], ['forge', 850, 560, { solid: [36, 18], anim: 220 }], ['anvil', 818, 568, { solid: [16, 8] }],
        /* лагерь */
        ['banner', 700, 300, { solid: [6, 6], anim: 420 }], ['banner', 850, 300, { solid: [6, 6], anim: 500 }], ['rack', 775, 290, { solid: [34, 10] }], ['target', 890, 400, { solid: [18, 8] }], ['target', 890, 350, { solid: [18, 8] }], ['yurt', 630, 340, { solid: [74, 26] }],
        /* кони и стадо */
        ['horse0', 900, 480, { solid: [26, 8], anim: 1400 }], ['horse1', 950, 440, { solid: [26, 8], anim: 1900, flip: 1 }], ['horse0', 640, 1030, { solid: [26, 8], anim: 1700, flip: 1 }], ['horse1', 700, 980, { solid: [26, 8], anim: 1500 }],
        ['sheep', 430, 940, { anim: 900 }], ['sheep', 480, 1000, { anim: 1300, flip: 1 }], ['sheep', 540, 960, { anim: 1100 }], ['sheep', 400, 1040, { anim: 1500 }], ['sheep', 560, 1060, { anim: 1200, flip: 1 }], ['sheep', 470, 1070, { anim: 1000 }],
        ['fence', 866, 510, { solid: [36, 6] }], ['fence', 902, 510, { solid: [36, 6] }], ['fence', 938, 510, { solid: [36, 6] }],
        /* памятники */
        ['petro', 300, 350, { solid: [70, 20], find: 'p_tamgaly', r: 54 }], ['rock', 240, 345, { solid: [20, 8] }], ['rock', 362, 352, { solid: [20, 8] }],
        ['kurgan', 1330, 360, { solid: [164, 44], find: 'p_besshatyr', r: 104 }], ['mound', 1500, 330, { solid: [90, 24] }], ['mound', 1190, 330, { solid: [90, 24] }],
        ['menhir', 1230, 396, { solid: [8, 6] }], ['menhir', 1262, 416, { solid: [8, 6] }], ['menhir', 1400, 416, { solid: [8, 6] }], ['menhir', 1432, 396, { solid: [8, 6] }],
        ['mound', 1510, 590, { solid: [90, 24], find: 'p_berel', r: 66 }], ['spruce', 1440, 560, { solid: [8, 6] }], ['spruce', 1570, 620, { solid: [8, 6] }], ['spruce', 1545, 520, { solid: [8, 6] }],
        ['pit', 1380, 870, { flat: 1, solid: [116, 62], find: 'p_issyk', r: 88 }], ['wagon', 1500, 930, { solid: [60, 14] }],
      ],
      scatter: 150,
      npcs: [
        ['warrior', [[700, 400], [840, 400], [840, 440], [700, 440]]], ['commander', [[745, 355], [825, 355]]], ['elder', [[560, 690], [640, 690]]], ['craftsman', [[800, 600], [870, 596]]],
        ['archaeologist', [[1290, 840], [1290, 910], [1400, 900]]], ['trader', [[380, 755], [460, 755]]], ['shepherd', [[430, 900], [600, 920], [600, 1000], [510, 1020]]], ['keeper', [[540, 590], [660, 580], [690, 660]]]
      ],
      walkers: [
        [{ skin: '#d9a27a', hair: '#3a2318', top: '#3c7f7a', trim: '#f0d9a0', pants: '#4f3a29', boots: '#33231a', hairstyle: 'braids', fem: true, item: 'bag' }, [[500, 620], [420, 640], [360, 620], [480, 680]], ['Несу воду к костру. Старейшина сегодня в духе, спроси его о Томирис!', 'Отқа су апара жатырмын. Ақсақалдың бүгін көңілі көтеріңкі, Томирис туралы сұра!']],
        [{ skin: '#c98c60', hair: '#2b1a12', top: '#8a6238', trim: '#d9a441', pants: '#5a3a22', boots: '#3d241a', hat: 'pointed', hatc: '#6b4a30', beard: 'mustache' }, [[960, 560], [1060, 610], [1180, 610], [1060, 620]], ['За мостом древние курганы. Там ходит странная женщина с кисточкой.', 'Көпірдің арғы жағында көне қорғандар бар. Онда қолында қылқаламы бар бөтен әйел жүр.']],
        [{ skin: '#cf9468', hair: '#1f1512', top: '#b5533c', trim: '#e6d7b0', pants: '#6d5237', boots: '#4a3424', hat: 'cap', hatc: '#3c7f7a' }, [[350, 440], [420, 520], [380, 580], [300, 450]], ['На скалах выше по тропе выбиты олени. Они старше моего деда!', 'Соқпақтың жоғарғы жағындағы жартастарда бұғылар қашалған. Олар менің атамнан да көне!']]
      ]
    }
  };

  /* у главы своя карта эпохи (см. ch2.js); id карты остаётся 'steppe' */
  if (D.ERA_MAP) MAPS.steppe = D.ERA_MAP;

  /* ---------- движение: что проще всего подстроить ---------- */
  const WALK = 108, RUN = 168, RIDE = 205;     // скорость шага, бега и коня, пикселей мира в секунду
  const JOY_RUN = .92;                         // джойстик, отклонённый до края, — бег
  const SUN = { out: { dx: .62, dy: .34, k: .42 }, in: { dx: .16, dy: .2, k: .34 } };  // направление и сила теней
  /* направление по сектору 45°: [строка листа, зеркально]; сектор 0 — вправо, дальше по часовой */
  const SECTOR = [[2, false], [3, false], [0, false], [3, true], [2, true], [4, true], [1, false], [4, false]];

  const input = { keys: {}, jx: 0, jy: 0, locked: true };
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input')) return;
    input.keys[e.code] = true;
    if (!input.locked && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (!input.locked && e.code === 'KeyE') { e.preventDefault(); W.interact(); }
    if (!input.locked && e.code === 'KeyR') { e.preventDefault(); W.ride(); }
    if (!input.locked && e.code === 'KeyJ') { e.preventDefault(); window.UI.archive(); }
  });
  window.addEventListener('keyup', e => {
    if (/^Shift/.test(e.code)) input.keys.ShiftLeft = input.keys.ShiftRight = false;   // Windows не сообщает об отпускании первого из двух Shift
    else input.keys[e.code] = false;
  });
  window.addEventListener('blur', () => { input.keys = {}; });

  const rnd = (a = 1) => Math.random() * a, clamp = Phaser.Math.Clamp, ease = (ms, tau) => 1 - Math.exp(-ms / tau);
  let scene = null, game = null, readyCb = null, moving = false;

  /* ---------- текстуры ---------- */
  const SWAY = { tree: 1.7, spruce: 1.7, bush: 1.1 }, BENDS = [-2.4, -1.3, -.65, 0, .65, 1.3, 2.4];
  function addTex(sc, key, cv) { if (!sc.textures.exists(key)) sc.textures.addCanvas(key, cv); }
  function makeTextures(sc) {
    if (sc.textures.exists('glow')) return;
    const multi = (key, frames) => frames.forEach((c, i) => addTex(sc, key + '#' + i, c));
    const one = (key, c) => addTex(sc, key + '#0', c);
    const O = A.O;
    ['yurt', 'wagon', 'anvil', 'stall', 'rack', 'target', 'fence', 'tree', 'spruce', 'bush', 'rock', 'petro', 'kurgan', 'mound', 'menhir', 'pit', 'shelf', 'wallmap', 'plant', 'caseg', 'mark', 'spark'].forEach(k => one(k, O[k]()));
    ['fire', 'forge', 'banner', 'sheep', 'capsule', 'relic', 'desk', 'server', 'holo', 'mount'].forEach(k => multi(k, O[k]()));
    multi('horse0', O.horse('#8a5230')); multi('horse1', O.horse('#4b3a33'));
    multi('portal_off', O.portal(false)); multi('portal_on', O.portal(true));
    one('door', O.door(false)); one('door_open', O.door(true));
    A.EXTRA.forEach(k => { const v = O[k](); if (Array.isArray(v)) multi(k, v); else one(k, v); }); /* постройки глав, см. ch2-art.js */
    [0, 1, 2, 3].forEach(f => { for (const flip of [0, 1]) addTex(sc, 'sh_mount#' + f + flip, A.shadowOf(sc.textures.get('mount#' + f).getSourceImage(), 37, !!flip, SUN.out)); });
    /* деревья на ветру: верхушка отклоняется, ствол стоит */
    for (const [key, amp] of Object.entries(SWAY)) {
      const src = sc.textures.get(key + '#0').getSourceImage();
      for (let q = -4; q <= 4; q++) {
        const c = A.mk(src.width + 4, src.height), g = c.getContext('2d');
        for (let y = 0; y < src.height; y++) g.drawImage(src, 0, y, src.width, 1, 2 + Math.round(q / 4 * amp * Math.pow(1 - y / src.height, 1.2)), y, src.width, 1);
        addTex(sc, key + '~' + q, c);
      }
    }
    /* пучки травы: 4 цвета × 3 высоты × 7 наклонов */
    const tc = A.mk(11 * BENDS.length, 8 * 12), tg = tc.getContext('2d');
    ['#5c7338', '#a9b863', '#7d783c', '#dccd80'].forEach((col, ci) => {
      tg.fillStyle = col;
      for (let hi = 0; hi < 3; hi++) BENDS.forEach((bend, bi) => {
        const h = 3 + hi;
        for (let b = -1; b <= 1; b++) for (let j = 0; j < h - Math.abs(b); j++) tg.fillRect(bi * 11 + 5 + b + Math.round(b * j * .5 + bend * j / h), (ci * 3 + hi) * 8 + 7 - j, 1, 1);
      });
    });
    const tt = sc.textures.addCanvas('tufts', tc);
    for (let r = 0; r < 12; r++) for (let b = 0; b < BENDS.length; b++) tt.add(r * 10 + b, 0, b * 11, r * 8, 11, 8);
    /* облака: бесшовный шум 256 × 256 */
    const n = noiseTile(), cc = A.mk(256, 256), cg = cc.getContext('2d'), im = cg.createImageData(256, 256);
    for (let i = 0; i < n.length; i++) { im.data[i * 4] = 20; im.data[i * 4 + 1] = 24; im.data[i * 4 + 2] = 48; im.data[i * 4 + 3] = clamp((n[i] - .5) * 6, 0, 1) * 46; }
    cg.putImageData(im, 0, 0); sc.textures.addCanvas('clouds', cc).setFilter(Phaser.Textures.FilterMode.LINEAR);
    /* мягкое пятно света */
    const gc = A.mk(128, 128), gg = gc.getContext('2d'), gi = gg.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const d = ((x - 63.5) / 64) ** 2 + ((y - 63.5) / 64) ** 2, i = (y * 128 + x) * 4;
      gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = 255; gi.data[i + 3] = d < 1 ? (1 - d) * (1 - d) * 255 : 0;
    }
    gg.putImageData(gi, 0, 0); sc.textures.addCanvas('glow', gc).setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  let tileCache = null;
  function noiseTile() {
    if (tileCache) return tileCache;
    const t = tileCache = new Float32Array(65536), sm = v => v * v * (3 - 2 * v);
    for (const [cells, k] of [[5, .55], [11, .3], [23, .15]]) {
      const at = (i, j) => A.hash(i % cells + cells * 100, j % cells);
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const fx = x * cells / 256, fy = y * cells / 256, i = Math.floor(fx), j = Math.floor(fy), u = sm(fx - i), v = sm(fy - j);
        t[y * 256 + x] += k * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
      }
    }
    return t;
  }
  function charTex(sc, key, look, sun, runs) {
    const k = 'ch_' + key, tag = 'sh_' + key + (sun === SUN.out ? '_out' : '_in');
    if (!sc.textures.exists(k)) {
      const cv = A.charSheet(look, runs), t = sc.textures.addCanvas(k, cv), n = cv.width / A.FW;
      for (let r = 0; r < 5; r++) for (let f = 0; f < n; f++) t.add(r * A.ROW + f, 0, f * A.FW, r * A.FH, A.FW, A.FH);
    }
    if (!sc.textures.exists(tag)) {
      const s = A.shadowSheet(sc.textures.get(k).getSourceImage(), sun), t = sc.textures.addCanvas(tag, s.canvas);
      for (let r = 0; r < 10; r++) for (let f = 0; f < s.n; f++) t.add(r * A.ROW + f, 0, f * s.w, r * s.h, s.w, s.h);
    }
    return [k, tag];
  }
  /* где на нарисованной земле вода и трава */
  const RX = 940, RW = 290;                    // полоса карты, в которой течёт река
  const setOf = (...l) => new Set(l.map(h => parseInt(h.slice(1), 16)));
  const WATER = setOf('#2c6c80', '#3b8496', '#57a3ad'), DRY = setOf('#8c8446', '#a39a52', '#b8ab5c', '#cbbb6c', '#a38d55', '#b9a262', '#cbb371', '#dac384'), GREEN = setOf('#6d8040', '#84954a', '#9aa855');
  function survey(M) {
    if (M.tufts) return;
    const d = A.pixels(M.ground).data, col = (x, y) => { const i = (y * M.w + x) * 4; return d[i] << 16 | d[i + 1] << 8 | d[i + 2]; };
    M.water = new Uint8Array(RW * M.h);
    for (let y = 0; y < M.h; y++) for (let x = 0; x < RW; x++) if (WATER.has(col(RX + x, y))) M.water[y * RW + x] = 1;
    M.tufts = [];
    for (let i = 0; i < 6500; i++) {
      const x = 12 + Math.floor(A.hash(i, 501) * (M.w - 24)), y = M.top + 8 + Math.floor(A.hash(i, 733) * (M.h - M.top - 14)), c = col(x, y), green = GREEN.has(c), k = A.hash(i, 97);
      if (green || DRY.has(c)) M.tufts.push([x, y, ((green ? 0 : 2) + (k < .5 ? 0 : 1)) * 3 + Math.min(2, Math.floor(k * 3))]);
    }
  }

  class World extends Phaser.Scene {
    constructor() { super('world'); }
    init(d) { this.mapId = d.map; this.at = d.at; }
    create() {
      scene = this;
      const M = this.M = MAPS[this.mapId]; this.out = !!M.river; this.sun = this.out ? SUN.out : SUN.in;
      makeTextures(this);
      const gk = 'ground_' + this.mapId;
      if (!this.textures.exists(gk)) { const c = M.river ? A.steppe(M) : A.room(M); this.textures.addCanvas(gk, c); M.ground = c; }
      this.add.image(0, 0, gk).setOrigin(0).setDepth(-1000);
      this.boxes = []; this.spots = []; this.props = []; this.actors = []; this.puffs = []; this.lamps = []; this.mates = {}; this.follow = null;
      this.clock = 0; this.portalT = -1; this.bounds = { x0: M.river ? 10 : 16, y0: M.top || 66, x1: M.w - (M.river ? 10 : 16), y1: M.h - 18 };

      for (const o of M.objects) this.put(o);
      if (M.scatter) this.scatter(M);
      if (M.river) for (let y = M.top - 10; y < M.h; y += 12) {
        if (Math.abs(y + 6 - M.bridge.y) < 16) continue;
        let x0 = 1e9, x1 = -1; for (let x = 950; x < 1220; x += 4) if (A.segDist(x, y + 6, M.river) < 23) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
        if (x1 > 0) this.block((x0 + x1) / 2, y + 6, x1 - x0, 12);
      }
      this.bakeShadows(gk);
      if (this.out) this.nature(M);
      this.lighting(M);
      /* герой */
      const [sx, sy] = this.free(...(this.at || M.spawn));
      this.goldN = window.GOLD.n();
      this.hero = this.actor(this.wear('hero', A.HERO), sx, sy); this.hero.runs = true;
      /* жители */
      for (const [id, route] of M.npcs) this.npc(charTex(this, id, D.NPCS[id].look, this.sun), route, { act: 'npc', id });
      (M.walkers || []).forEach(([look, route, bark], i) => this.npc(charTex(this, this.mapId + '_w' + i, look, this.sun), route, { act: 'bark', bark }));
      /* дым и пыль; искры светятся сами */
      this.dust = this.add.graphics().setDepth(4100); this.glints = this.add.graphics().setDepth(4200);

      const cam = this.cameras.main; cam.setBackgroundColor('#16272e'); cam.fadeIn(450, 16, 28, 34); cam.setRoundPixels(false);
      this.fit(); this.scale.on('resize', this.fit, this);
      this.events.once('shutdown', () => { this.scale.off('resize', this.fit, this); });
      this.refresh(); this.saveT = 0; this.look(0);
      for (const a of this.actors) this.show(a);
      window.UI.entered(this.mapId);
      if (readyCb) { const f = readyCb; readyCb = null; f(); }
    }
    fit() {
      const M = this.M, w = this.scale.width, h = this.scale.height;
      this.zoom = Math.max(clamp(Math.round(Math.min(w, h) / 250), 2, 4), Math.ceil(Math.max(w / M.w, h / M.h)));
      this.cameras.main.setZoom(this.zoom); this.eye = null;   // камера сразу встаёт на героя
    }
    /* Камера плавно догоняет героя и чуть смотрит вперёд. Сдвиг кратен пикселю экрана, поэтому картинка не дрожит. */
    look(dt) {
      const M = this.M, cam = this.cameras.main, h = this.hero, z = cam.zoom, hw = cam.width / z / 2, hh = cam.height / z / 2;
      const lim = (v, half, size) => size > half * 2 ? clamp(v, half, size - half) : size / 2;
      const portal = this.portalT >= 0, tx = lim(portal ? h.sp.x : h.x + h.vx * .22, hw, M.w), ty = lim(portal ? h.sp.y - 30 : h.y - 14 + h.vy * .16, hh, M.h);
      if (!this.eye) this.eye = { x: tx, y: ty };
      const k = ease(dt, portal ? 260 : 130); this.eye.x += (tx - this.eye.x) * k; this.eye.y += (ty - this.eye.y) * k;
      const L = Math.round((lim(this.eye.x, hw, M.w) - hw) * z) / z, T = Math.round((lim(this.eye.y, hh, M.h) - hh) * z) / z;
      this.view = { x: L, y: T, r: L + hw * 2, b: T + hh * 2 };
      /* Phaser округляет центр камеры: при нечётном размере окна возвращаем потерянные полпикселя */
      const ox = cam.width / 2, oy = cam.height / 2;
      cam.setScroll(L + hw - ox + (Math.floor(ox + .5) - ox) / z, T + hh - oy + (Math.floor(oy + .5) - oy) / z);
    }
    sees(x, y, m) { const v = this.view; return x > v.x - m && x < v.r + m && y > v.y - m && y < v.b + m; }

    /* ---------- предметы ---------- */
    block(x, y, w, h) { this.boxes.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); }
    put([key, x, y, o]) {
      const sway = key in SWAY, im = this.add.image(0, y, sway ? key + '~0' : key + '#0').setOrigin(.5, 1).setDepth(o.flat ? -500 : y);
      im.x = Math.floor(x - im.width / 2) + im.width / 2;
      if (o.flip) im.setFlipX(true);
      if (o.solid) this.block(x, y - o.solid[1] / 2 - (o.flat ? 11 : 2), o.solid[0], o.solid[1]);
      const n = Array.from({ length: 6 }, (_, i) => i).filter(i => this.textures.exists(key + '#' + i)).length;
      const rec = { im, key, n, o, x, y, sway, q: 0, every: o.anim || (o.find ? 420 : 140), t: rnd(500), f: 0, moves: n > 1 && (o.anim || o.swap || /relic|capsule/.test(key)) };
      rec.tall = !o.flat && im.height >= 40 && !o.swap && o.act !== 'door' && key !== 'wallmap';
      this.props.push(rec);
      if (o.act || o.find) {
        const spot = Object.assign({ x, y: y - (o.flat ? 34 : 6), r: o.r || 34, rec, h: im.height }, o, { act: o.act || 'find' });
        if (o.find) spot.mark = this.marker(x, y - im.height + (o.r ? 2 : -2));
        this.spots.push(spot);
      }
    }
    marker(x, y) { const m = this.add.image(x, y, 'mark#0').setOrigin(.5, 1).setDepth(5000); this.tweens.add({ targets: m, y: y - 4, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return m; }
    scatter(M) {
      let n = 0;
      for (let i = 0; n < M.scatter && i < 2000; i++) {
        const x = 20 + A.hash(i, 7) * (M.w - 40), y = M.top + 14 + A.hash(i, 31) * (M.h - M.top - 30);
        if (M.paths.some(p => A.segDist(x, y, p) < 34) || A.segDist(x, y, M.river) < 44) continue;
        if (M.yards.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r + 26)) continue;
        if (M.objects.some(o => Math.abs(o[1] - x) < (o[3].solid ? o[3].solid[0] / 2 : 20) + 34 && Math.abs(o[2] - 14 - y) < 62)) continue;
        if (M.npcs.concat(M.walkers.map(w => [0, w[1]])).some(q => A.segDist(x, y, q[1].concat([q[1][0]])) < 26)) continue;
        const k = A.hash(i, 77), key = y < 260 ? (k < .7 ? 'spruce' : 'rock') : k < .28 ? 'tree' : k < .8 ? 'bush' : 'rock';
        this.put([key, Math.round(x), Math.round(y), key === 'bush' ? {} : { solid: key === 'rock' ? [20, 8] : [8, 6] }]); n++;
      }
    }
    /* тени всех неподвижных предметов — одна картинка под ними */
    bakeShadows(gk) {
      const M = this.M, key = gk + '_shade';
      if (!this.textures.exists(key)) {
        const m = A.shadowMask(M.w, M.h), seen = {};
        const load = k => {
          const im = A.pixels(this.textures.get(k + '#0').getSourceImage()); let foot = im.height - 1;
          const empty = y => { for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 60) return false; return true; };
          while (foot > 0 && empty(foot)) foot--;
          return { im, foot };
        };
        for (const p of this.props) {
          if (p.o.flat || p.o.act === 'door' || p.key === 'wallmap') continue;
          const s = seen[p.key] || (seen[p.key] = load(p.key)), w = s.im.width, x = Math.floor(p.x - w / 2), y = p.y - s.im.height + s.foot;
          m.cast(s.im, 0, 0, w, s.foot + 1, x, y, !!p.o.flip, this.sun);
          if (p.o.solid) m.contact(x + w / 2, y - 1, p.o.solid[0] * .56, Math.max(2, p.o.solid[1] * .3), .85);
        }
        this.textures.addCanvas(key, m.bake(this.sun.k));
      }
      this.add.image(0, 0, key).setOrigin(0).setDepth(-450);
    }

    /* ---------- река, трава, облака ---------- */
    nature(M) {
      survey(M);
      if (!this.textures.exists('river')) this.textures.createCanvas('river', RW, M.h);
      this.river = this.textures.get('river'); this.riverT = 1e9;
      this.add.image(RX, 0, 'river').setOrigin(0).setDepth(-900);
      const S = 160, cells = new Map();
      for (const [x, y, kind] of M.tufts) {
        const cx = Math.floor(x / S), cy = Math.floor(y / S), id = cx + ',' + cy; let c = cells.get(id);
        if (!c) { c = { x: (cx + .5) * S, y: (cy + .5) * S, blit: this.add.blitter(0, 0, 'tufts').setDepth(-600), list: [] }; cells.set(id, c); }
        c.list.push({ x, y, kind, b: 3, bob: c.blit.create(x - 5, y - 7, kind * 10 + 3) });
      }
      this.grass = [...cells.values()]; this.grassT = 0;
      this.clouds = this.add.tileSprite(0, 186, M.w, M.h - 186, 'clouds').setOrigin(0).setDepth(3900).setTileScale(4, 3);
    }
    flow(dt) {
      const M = this.M, v = this.view, t = this.clock / 1000;
      this.clouds.setTilePosition(-t * 2.6, -t * .9);
      if ((this.riverT += dt) > 66 && v.r > RX && v.x < RX + RW) {
        this.riverT = 0;
        const y0 = Math.max(0, Math.floor(v.y) - 2), y1 = Math.min(M.h, Math.ceil(v.b) + 2), n = noiseTile(), g = this.river.getContext(), im = g.createImageData(RW, y1 - y0), px = new Uint32Array(im.data.buffer);
        for (let y = y0; y < y1; y++) {
          const wob = Math.sin(y * .11 + t) * 5, a = (Math.floor(y * 4.6 - t * 42) & 255) * 256, b = (Math.floor(y * 3.1 - t * 64) & 255) * 256;
          for (let x = 0; x < RW; x++) if (M.water[y * RW + x]) {
            const gx = x + RX, k = n[a + (Math.floor(gx * 1.6 + wob) & 255)] * .6 + n[b + (Math.floor(gx * 2.3 + 90) & 255)] * .4;
            if (k > .64) px[(y - y0) * RW + x] = 0xffe0dba9; else if (k > .58) px[(y - y0) * RW + x] = 0xffbfb46c; else if (k < .33) px[(y - y0) * RW + x] = 0xff786428;  // AABBGGRR
          }
        }
        g.putImageData(im, 0, y0); this.river.refresh();
      }
      /* трава колышется от ветра и отклоняется от идущих */
      if ((this.grassT += dt) < 40) return; this.grassT = 0;
      const near = this.actors.filter(a => this.sees(a.x, a.y, 20));
      for (const c of this.grass) {
        const on = this.sees(c.x, c.y, 92); c.blit.setVisible(on); if (!on) continue;
        const who = near.filter(a => Math.abs(a.x - c.x) < 95 && Math.abs(a.y - c.y) < 95);
        for (const q of c.list) {
          let b = 3 + Math.round(Math.sin(t * 1.7 + q.x * .035 + q.y * .02) * 2);
          for (const a of who) { const hx = q.x - a.x; if (Math.abs(hx) < 11 && Math.abs(q.y - a.y) < 7) { b = hx < 0 ? 0 : 6; break; } }
          if (b !== q.b) { q.b = b; q.bob.setFrame(q.kind * 10 + b); }
        }
      }
    }

    /* ---------- свет ---------- */
    lighting(M) {
      const tint = this.out ? 0xfff7e8 : M.hall ? 0xb8ccdf : 0xd6deea;
      this.add.rectangle(0, 0, M.w, M.h, tint).setOrigin(0).setDepth(3950).setBlendMode(Phaser.BlendModes.MULTIPLY);
      /* f(t, лампа) → [прибавка яркости, прибавка радиуса] */
      const lamp = (x, y, r, col, p, f) => {
        const im = this.add.image(x, y, 'glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setDepth(4000).setAlpha(p).setScale(r / 64, r / 64 * .75);
        if (f) this.lamps.push({ im, r, p, f, x, y });
      };
      if (!this.out && !M.hall) { lamp(M.w * .25, 190, 230, 0xfff2d6, .14); lamp(M.w * .75, 190, 230, 0xfff2d6, .14); lamp(320, 330, 220, 0xfff2d6, .11); }
      const flick = (t, l) => Math.sin(t * 11 + l.x) * .06 + Math.sin(t * 17.3 + l.y) * .05;
      for (const { key: k, x, y, o } of this.props) {
        if (k === 'fire') lamp(x, y - 10, 92, 0xffa552, .25, (t, l) => [flick(t, l) * .6, flick(t, l) * 60]);
        else if (k === 'forge') lamp(x, y - 4, 64, 0xff9a4a, .3, (t, l) => [flick(t, l) * .6, flick(t, l) * 40]);
        else if (k === 'holo') lamp(x, y - 14, 125, 0x8fe6dc, .24, t => [Math.sin(t * 2) * .04, 0]);
        else if (k === 'desk') lamp(x, y - 20, 44, 0x62e6d2, .14);
        else if (k === 'server') lamp(x, y - 14, 34, 0x62e6d2, .11);
        else if (k === 'caseg') lamp(x, y - 22, 34, 0xffd98a, .17);
        else if (o.swap) lamp(x, y - 40, 135, 0x5ff0dc, 0, t => [this.portalOn() ? .24 + Math.sin(t * 3) * .05 + Math.max(0, this.portalT) / 2000 : 0, 0]);
        else if (o.find && (k === 'relic' || k === 'capsule')) lamp(x, y - 10, 34, k === 'relic' ? 0xffd166 : 0x62e6d2, 0, t => [G.s.finds[o.find] ? 0 : .26, Math.sin(t * 3 + x) * 4]);
        else if (o.act === 'door') lamp(x, y, 60, 0x62e6d2, 0, () => [o.to === 'lab' || G.after('exam') ? .24 : 0, 0]);
      }
    }

    /* ---------- частицы ---------- */
    puff(kind, x, y, vx, vy, life, col) { if (this.puffs.length < 260 && this.sees(x, y, 60)) this.puffs.push({ kind, x, y, vx, vy, t: 0, life, col }); }
    smoke(dt) {
      for (const { key: k, x, y, o } of this.props) {
        if (k === 'fire') {
          if (rnd() < dt / 90) this.puff('smoke', x + rnd(6) - 3, y - 26, 3 + rnd(5), -15 - rnd(8), 1500 + rnd(900), 0x8f8a84);
          if (rnd() < dt / 130) this.puff('spark', x + rnd(8) - 4, y - 18, rnd(16) - 8, -26 - rnd(24), 500 + rnd(500), 0xffc966);
        } else if (k === 'forge') {
          if (rnd() < dt / 140) this.puff('smoke', x + rnd(6) - 3, y - 45, 3 + rnd(5), -13 - rnd(6), 1600 + rnd(800), 0x77716b);
          if (rnd() < dt / 260) this.puff('spark', x + rnd(10) - 5, y - 12, rnd(26) - 13, -18 - rnd(18), 380 + rnd(300), 0xffd98a);
        } else if (k === 'yurt') {
          if (rnd() < dt / 420) this.puff('smoke', x + rnd(4) - 2, y - 61, 3 + rnd(4), -9 - rnd(5), 2000 + rnd(900), 0xa39d95);
        } else if (o.swap && this.portalOn()) {
          if (rnd() < dt / 120) this.puff('mote', x + rnd(56) - 28, y - 20 - rnd(60), rnd(8) - 4, -12 - rnd(10), 700 + rnd(500), 0x8ff5e4);
          if (this.portalT >= 0 && rnd() < dt / 30) { const a = rnd(6.28), r = 40 + rnd(26); this.puff('mote', x + Math.cos(a) * r, y - 52 + Math.sin(a) * r, -Math.cos(a) * r * 1.6, -Math.sin(a) * r * 1.6, 560, 0xc8fff5); }
        }
      }
      const d = this.dust.clear(), s = this.glints.clear(), slow = Math.pow(.95, dt / 16.7), dot = (g, x, y, w, h, col, a) => { g.fillStyle(col, a); g.fillRect(x, y, w, h); };
      this.puffs = this.puffs.filter(p => (p.t += dt) < p.life);
      for (const p of this.puffs) {
        p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; const k = p.t / p.life, x = Math.floor(p.x), y = Math.floor(p.y);
        if (p.kind === 'dust') { p.vx *= slow; p.vy *= slow; const r = 1 + Math.floor(k * 2); dot(d, x, y, r, r, p.col, .6 * (1 - k)); }
        else if (p.kind === 'smoke') { const r = 2 + Math.floor(k * 5), m = r >> 1; dot(d, x - m, y - m, r, r, p.col, .34 * (1 - k) * Math.min(1, k * 6)); dot(d, x - m + 1, y - m - 1, Math.max(1, r - 2), r + 2, p.col, .2 * (1 - k)); }
        else if (p.kind === 'spark') dot(s, x, y, 1, 1, p.col, 1 - k);
        else { const r = k < .5 ? 2 : 1; dot(s, x, y, r, r, p.col, .9 * (1 - k)); }
      }
    }

    /* ---------- персонажи ---------- */
    actor([tex, shade], x, y) {
      const sh = this.add.image(x, y, shade, 0).setOrigin(0).setDepth(-400), sp = this.add.sprite(x, y, tex, 0).setOrigin(.5, A.FOOT / A.FH);
      const a = { sp, sh, shade, x, y, vx: 0, vy: 0, sec: 2, phase: 0, idle: rnd(1600), blink: 500 + rnd(3500) }; this.actors.push(a); return a;
    }
    npc(tex, route, spot) {
      const a = this.actor(tex, route[0][0], route[0][1]);
      Object.assign(a, { route, n: this.actors.filter(x => x.route).length, i: 1, wait: 600 + rnd(1500), speed: 26 + rnd(8) });
      const s = Object.assign({ x: a.x, y: a.y, r: 34, npc: a, h: 38 }, spot);
      if (s.id) a.mark = this.add.image(0, 0, 'mark#0').setOrigin(.5, 1).setDepth(5000);
      a.spot = s; this.spots.push(s);
    }
    /* напарники по комнате: появился, переместился, ушёл */
    showMates(list) {
      for (const m of list) {
        if (m.map !== this.mapId) continue;
        let a = this.mates[m.name];
        if (!a) {
          const n = [...m.name].reduce((x, c) => (x * 31 + c.codePointAt(0)) % 997, 7) % 4, look = Object.assign({}, A.HERO, { top: ['#b5533c', '#7a4fa3', '#d98f2b', '#4f8a3c'][n] });
          a = this.mates[m.name] = this.actor(this.wear('mate' + n, look), m.x, m.y); a.key = 'mate' + n; a.look = look; a.runs = true;
          a.label = this.add.text(m.x, m.y, m.name, { fontFamily: 'Golos, sans-serif', fontSize: '8px', fontStyle: 'bold', color: '#ffffff', stroke: '#16272e', strokeThickness: 2 }).setResolution(6).setOrigin(.5, 1).setDepth(5001);
        }
        a.to = [m.x, m.y]; this.mount(a, !!m.ride);
      }
      for (const name of Object.keys(this.mates)) if (!list.some(m => m.name === name && m.map === this.mapId)) {
        const a = this.mates[name]; [a.sp, a.sh, a.label, a.horse].forEach(x => x && x.destroy()); this.actors.splice(this.actors.indexOf(a), 1); delete this.mates[name];
      }
    }
    /* место приходит несколько раз в секунду, между ответами плавно догоняем */
    chase(a, x, y, dt, jump) {
      const dx = x - a.x, dy = y - a.y, l = Math.hypot(dx, dy);
      if (l > jump) { a.x = x; a.y = y; a.vx = a.vy = 0; return; }            // прошёл через дверь или портал
      const v = l > 1.5 ? Math.min(l * 5, 330) : 0, e = ease(dt, 70); a.vx += (v ? dx / l * v - a.vx : -a.vx) * e; a.vy += (v ? dy / l * v - a.vy : -a.vy) * e;
      if (!v && Math.hypot(a.vx, a.vy) < 5) a.vx = a.vy = 0;
      a.x += a.vx * dt / 1000; a.y += a.vy * dt / 1000;
    }
    moveMates(dt) {
      for (const a of Object.values(this.mates)) { this.chase(a, a.to[0], a.to[1], dt, 220); this.animate(a, dt); this.show(a); a.label.setPosition(a.sp.x, a.sp.y - (a.horse ? 49 : 36)); }
    }
    /* одежда героя и напарника зависит от того, сколько собрано золота */
    wear(key, base) { return charTex(this, key + '@' + this.goldN, window.GOLD.look(base, this.goldN), this.sun, true); }
    dress() {
      const n = window.GOLD.n(); if (n === this.goldN || !this.hero) return;
      const more = n > this.goldN; this.goldN = n;
      const put = (a, [tex, shade]) => { const f = a.sp.frame.name, s = a.sh.frame.name; a.sp.setTexture(tex, f); a.shade = shade; if (!a.horse) a.sh.setTexture(shade, s); };
      put(this.hero, this.wear('hero', A.HERO)); for (const a of Object.values(this.mates)) put(a, this.wear(a.key, a.look));
      if (more) { [this.hero, ...Object.values(this.mates)].forEach(a => this.sparks(a)); window.SND.gold(); }
    }
    sparks(a) {
      for (let i = 0; i < 18; i++) {
        const t = i / 18 * 6.28, s = this.add.image(a.sp.x, a.sp.y - 16, 'spark#0').setTint(i % 3 ? 0xffd75e : 0xffffff).setDepth(5002);
        this.tweens.add({ targets: s, x: s.x + Math.cos(t) * (22 + i % 4 * 8), y: s.y + Math.sin(t) * (18 + i % 4 * 7), alpha: 0, angle: 180, duration: 700 + i % 5 * 90, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
      }
      const f = this.add.text(a.sp.x, a.sp.y - 44, '+' + window.GOLD.PART, { fontFamily: 'Golos, sans-serif', fontSize: '10px', fontStyle: 'bold', color: '#ffd75e', stroke: '#16272e', strokeThickness: 3 }).setResolution(6).setOrigin(.5, 1).setDepth(5003);
      this.tweens.add({ targets: f, y: f.y - 22, alpha: 0, delay: 350, duration: 1000, onComplete: () => f.destroy() });
    }
    /* сесть на коня или слезть: всадник выше на 13 точек, а место столкновения то же */
    mount(a, on) {
      if (!!a.horse === on) return;
      if (on) { a.horse = this.add.image(a.x, a.y, 'mount#0').setOrigin(.5, 37 / 40); a.gallop = a.trail = 0; a.left = SECTOR[a.sec][1]; } else { a.horse.destroy(); a.horse = null; }
      a.sp.setOrigin(.5, (A.FOOT + (on ? 13 : 0)) / A.FH); this.show(a);
    }
    /* всадник: конь виден сбоку, в какую бы сторону ни скакал */
    trot(a, dt) {
      const v = Math.hypot(a.vx, a.vy); if (Math.abs(a.vx) > 8) a.left = a.vx < 0;
      a.gallop = v > 6 ? a.gallop + dt * Math.max(.45, v / RIDE) : 0; a.phase = 0;
      if (v > 60 && (a.trail += dt) > 70) { a.trail = 0; for (let i = 0; i < 3; i++) this.puff('dust', a.x + (a.left ? 14 : -14) + rnd(6) - 3, a.y - rnd(3), -a.vx * .1 + rnd(10) - 5, -5 - rnd(9), 380 + rnd(260), 0xe6d3a0); }
    }
    showRider(a) {
      const f = Math.floor(a.gallop / 85) % 4; a.sp.setFrame(2 * A.ROW).setFlipX(a.left);
      a.horse.setTexture('mount#' + f).setPosition(a.sp.x, a.sp.y).setFlipX(a.left).setDepth(a.sp.depth - .1);
      a.sh.setTexture('sh_mount#' + f + (a.left ? 1 : 0)).setPosition(a.sp.x - 28, a.sp.y - 5);
    }
    /* поворот на один из 8 секторов; у границы сектора держим прежний, чтобы персонаж не мигал */
    face(a, vx, vy) {
      const s = Math.atan2(vy, vx) / (Math.PI / 4); let d = s - a.sec; d -= Math.round(d / 8) * 8;
      if (Math.abs(d) > .64) a.sec = (Math.round(s) + 8) % 8;
    }
    animate(a, dt) {
      if (a.horse) { this.trot(a, dt); return false; }
      const sp = Math.hypot(a.vx, a.vy), was = Math.floor(a.phase);
      if (sp > 6) {
        this.face(a, a.vx, a.vy); if (a.phase === 0) a.phase = 1;                          // сразу начинаем с шага
        a.phase += sp * dt / 1000 / (24 + sp * .3) * A.STRIDE; if (a.phase >= A.STRIDE) a.phase -= A.STRIDE - .001;  // чем быстрее, тем шире шаг
        a.idle = 0;
      } else { a.phase = 0; a.idle += dt; }
      a.run = !!a.runs && sp > (a.run ? 122 : 134);
      if ((a.blink -= dt) < -130) a.blink = 2400 + rnd(3200);
      const now = Math.floor(a.phase); return now !== was && (now === 2 || now === 6);      // нога коснулась земли
    }
    show(a) {
      const z = this.zoom, [row, flip] = SECTOR[a.sec], f = a.phase > 0 ? (a.run ? A.RUN0 : A.WALK0) + Math.floor(a.phase) % A.STRIDE : a.blink < 0 ? 1 : a.idle % 1700 > 1000 ? 2 : 0;
      if (!a.horse) a.sp.setFrame(row * A.ROW + f).setFlipX(flip);
      if (this.portalT < 0 || a !== this.hero) a.sp.setPosition(Math.round(a.x * z) / z, Math.round(a.y * z) / z).setDepth(a.y);
      if (a.horse) return this.showRider(a);
      if (a.sh.texture.key.startsWith('sh_mount')) a.sh.setTexture(a.shade);
      a.sh.setFrame((row + (flip ? 5 : 0)) * A.ROW + f).setPosition(a.sp.x - 15, a.sp.y - 5).setAlpha(a.sp.alpha);
    }
    wood(a) { const b = this.M.bridge; return !this.out || (Math.abs(a.x - b.x) < 44 && Math.abs(a.y - b.y) < 15); }
    blocked(x, y) {
      const b = this.bounds; if (x - 6 < b.x0 || x + 6 > b.x1 || y - 6 < b.y0 || y + 1 > b.y1) return true;
      for (const q of this.boxes) if (x - 6 < q[2] && x + 6 > q[0] && y - 6 < q[3] && y + 1 > q[1]) return true;
      return false;
    }
    /* ближайшее свободное место: сохранённая точка могла оказаться у самой стены */
    free(x, y) {
      for (let r = 0; r < 80; r++) for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!this.blocked(px, py)) return [px, py]; }
      return this.M.spawn;
    }
    moveHero(dt) {
      const h = this.hero, k = input.keys; let tx = 0, ty = 0;
      if (!input.locked) {
        tx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + input.jx; ty = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + input.jy;
        const l = Math.hypot(tx, ty); if (l > 1) { tx /= l; ty /= l; }                      // по диагонали скорость та же
        const v = k.ShiftLeft || k.ShiftRight || Math.hypot(input.jx, input.jy) > JOY_RUN ? RUN : WALK; if (h.horse) { tx *= RIDE / v; ty *= RIDE / v; } tx *= v; ty *= v;
      }
      const go = tx || ty, e = ease(dt, (go ? 85 : 55) * (h.horse ? 1.7 : 1)); h.vx += (tx - h.vx) * e; h.vy += (ty - h.vy) * e;   // разгон чуть медленнее торможения
      if (!go && Math.hypot(h.vx, h.vy) < 5) h.vx = h.vy = 0;
      const dx = h.vx * dt / 1000, dy = h.vy * dt / 1000, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 1.5));
      for (let i = 0; i < n; i++) {
        if (!this.blocked(h.x + dx / n, h.y)) h.x += dx / n; else h.vx = 0;
        if (!this.blocked(h.x, h.y + dy / n)) h.y += dy / n; else h.vy = 0;
      }
      if (this.animate(h, dt)) {
        const hard = this.wood(h); window.SND.step(hard);
        if (!hard) for (let i = 0; i < (h.run ? 6 : 2); i++) this.puff('dust', h.x - h.vx * .03 + rnd(6) - 3, h.y - rnd(2), -h.vx * .12 + rnd(10) - 5, -h.vy * .08 - 4 - rnd(8), 320 + rnd(260), 0xd9c08c);
      }
    }
    moveNpc(a, dt) {
      const who = [this.hero, ...Object.values(this.mates)].find(p => Math.hypot(a.x - p.x, a.y - p.y) < 32), near = a.near = !!who, to = this.follow && this.follow[a.n]; let wx = 0, wy = 0;
      const lead = to && Math.hypot(to[0] - a.x, to[1] - a.y) > 1.5;
      if (to) { a.i = to[2] % a.route.length; this.chase(a, to[0], to[1], dt, 150); if (near && !lead) { this.face(a, who.x - a.x, who.y - a.y); a.vx = a.vy = 0; } }   // жителей ведёт телефон напарника, повторяем за ним
      else if (near) { this.face(a, who.x - a.x, who.y - a.y); a.vx = a.vy = 0; }
      else {
        if (a.wait > 0) a.wait -= dt;
        else {
          const [tx, ty] = a.route[a.i], dx = tx - a.x, dy = ty - a.y, l = Math.hypot(dx, dy);
          if (l < 1) { a.i = (a.i + 1) % a.route.length; a.wait = 500 + rnd(1800); } else { const v = Math.min(a.speed, 8 + l * 2.5); wx = dx / l * v; wy = dy / l * v; }  // перед остановкой замедляется
        }
        const e = ease(dt, 110); a.vx += (wx - a.vx) * e; a.vy += (wy - a.vy) * e; a.x += a.vx * dt / 1000; a.y += a.vy * dt / 1000;
      }
      this.animate(a, dt); a.spot.x = a.x; a.spot.y = a.y;
    }
    /* восклицательные знаки: у кого остались важные вопросы и что ещё не осмотрено */
    refresh() {
      const s = G.s; if (!s) return;
      this.dress(); window.GOLD.check();
      for (const p of this.spots) {
        if (p.find) p.mark.setVisible(!s.finds[p.find]);
        if (p.id) { const n = D.NPCS[p.id]; let todo = n.topics.some(t => t.key && !s.seen[p.id + '.' + t.id]); if (p.id === 'professor' && s.stage === 'back') todo = true; p.npc.mark.setVisible(todo); }
        if (p.act === 'portal') p.rec.key = this.portalOn() ? 'portal_on' : 'portal_off';
        if (p.act === 'door' && p.to === 'hall') p.rec.im.setTexture(G.after('exam') ? 'door_open#0' : 'door#0');
      }
    }
    portalOn() { return this.mapId === 'steppe' ? G.expeditionDone() : !!G.s.seen['professor.mission']; }
    update(time, dt) {
      if (!G.s) return;
      dt = Math.min(dt, 50); this.clock += dt; const h = this.hero, t = this.clock / 1000;
      if (this.portalT < 0) this.moveHero(dt); else { this.portalT += dt; h.vx = h.vy = 0; h.sec = 6; this.animate(h, dt); }
      this.moveMates(dt);
      for (const a of this.actors) {
        if (a.to) continue;                                                              // напарник уже сдвинут
        if (a.route) this.moveNpc(a, dt);
        this.show(a);
        if (a.mark) a.mark.setAlpha(a.near ? 0 : 1).setPosition(a.sp.x, a.sp.y - 37 + Math.sin(t * 3.85) * 2);
      }
      this.look(dt);
      for (const r of this.props) {
        if (r.moves && (r.t += dt) > r.every) { r.t = 0; r.f = (r.f + 1) % r.n; r.im.setTexture(r.key + '#' + r.f); }
        if (r.sway && this.sees(r.x, r.y - 20, 40)) { const q = Math.round((Math.sin(t * 1.3 + r.x * .02) * .7 + Math.sin(t * 3.1 + r.x * .05) * .3) * 4); if (q !== r.q) { r.q = q; r.im.setTexture(r.key + '~' + q); } }
        if (r.tall) {                                                                    // высокий предмет становится прозрачным, если герой за ним
          const hides = Math.abs(h.x - r.x) < r.im.width / 2 - 1 && h.y < r.y && h.y > r.y - r.im.height + 10, to = hides ? .45 : 1;
          if (r.im.alpha !== to) { const v = r.im.alpha + (to - r.im.alpha) * ease(dt, 110); r.im.setAlpha(Math.abs(v - to) < .01 ? to : v); }
        }
      }
      if (this.out) this.flow(dt);
      for (const l of this.lamps) { const [p, r] = l.f(t, l); l.im.setAlpha(clamp(l.p + p, 0, 1)).setScale((l.r + r) / 64, (l.r + r) / 64 * .75); }
      this.smoke(dt);

      /* ближайшее, с чем можно взаимодействовать */
      let best = null, bd = 34;
      if (!input.locked) for (const p of this.spots) { const d = Math.hypot(p.x - h.x, p.y - h.y) - (p.r - 34); if (d < bd) { bd = d; best = p; } }
      this.near = best;
      const z = this.cameras.main.zoom, v = this.view;
      if (best) { const top = best.npc ? best.y - 46 : Math.max(best.rec.im.y - best.h - 6, v.y + 30); window.UI.prompt(best, (best.x - v.x) * z, (top - v.y) * z); } else window.UI.prompt(null);
      window.UI.minimap(this);
      if ((this.saveT += dt) > 1500 && !moving) { this.saveT = 0; G.s.loc = this.mapId; G.s.pos = [Math.round(h.x), Math.round(h.y)]; G.save(); }
    }
  }

  const W = {
    input, MAPS,
    get scene() { return scene; },
    boot() {
      game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#16272e', pixelArt: true, scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, audio: { noAudio: true }, banner: false, input: { keyboard: false }, scene: [] });
      game.scene.add('world', World, false);
      /* телефон повернули или окно растянули: подгоняем размер игры */
      const box = document.getElementById('game'); new ResizeObserver(() => { if (game.isBooted) game.scale.resize(box.clientWidth, box.clientHeight); }).observe(box);
      return game;
    },
    go(map, at, cb) { readyCb = cb || null; if (G.s) { G.s.loc = map; G.s.pos = at || null; G.save(); } input.keys = {}; if (game.scene.isActive('world') || game.scene.isPaused('world')) scene.scene.restart({ map, at }); else game.scene.start('world', { map, at }); },
    /* позвать коня или отпустить его; только в степи */
    ride() {
      if (!scene || scene.mapId !== 'steppe' || input.locked) return;
      scene.mount(scene.hero, !scene.hero.horse); window.SND.horse(); document.getElementById('ride').classList.toggle('on', !!scene.hero.horse);
      if (!G.pref.rode) { G.pref.rode = 1; G.savePref(); }
    },
    /* где стоит герой; null, если открыто меню */
    where() { const on = scene && scene.hero && game.scene.isActive('world') && document.body.classList.contains('inmenu') === false; return on ? { map: scene.mapId, x: Math.round(scene.hero.x), y: Math.round(scene.hero.y), ride: !!scene.hero.horse, npcs: scene.follow ? null : scene.actors.filter(a => a.route).map(a => [Math.round(a.x), Math.round(a.y), a.i]) } : null; },
    /* ответ сервера: где напарники и где жители */
    live(r, map) { if (!scene || !scene.mates || !game.scene.isActive('world')) return; scene.showMates(r.mates); if (!map || map === scene.mapId) scene.follow = r.lead ? null : r.npcs || scene.follow; },
    /* после перехода комнаты на новый этап: где теперь должен стоять герой */
    place() { if (G.s) { G.s.loc = G.s.stage === 'era' ? 'steppe' : 'lab'; G.s.pos = null; } },
    /* напарник открыл портал или начал заново: переносимся вместе с ним */
    travel(note) {
      if (moving) return;
      if (!scene || !game.scene.isActive('world')) { setTimeout(() => W.travel(note), 300); return; }
      W.place(); if (G.s.loc === scene.mapId && G.s.stage !== 'lab') return;
      window.UI.clear(); moving = true; W.lock(true); scene.mount(scene.hero, false); window.UI.toast(note, 3200); window.SND.portal();
      const go = () => W.go(G.s.stage === 'era' ? 'steppe' : 'lab', null, () => { moving = false; W.lock(false); });
      if (G.s.stage === 'lab') go(); else setTimeout(() => window.UI.tunnel(G.s.stage === 'era', go), 700);
    },
    stop() { if (scene && game.scene.isActive('world')) game.scene.stop('world'); },
    lock(v) { input.locked = v; if (v) { input.keys = {}; input.jx = input.jy = 0; window.UI.prompt(null); } },
    refresh() { if (scene && scene.spots && game.scene.isActive('world')) scene.refresh(); },
    interact() {
      const p = scene && scene.near; if (!p || input.locked) return;
      if (p.act === 'npc') window.UI.dialog(p.id);
      else if (p.act === 'bark') window.UI.toast(p.bark);
      else if (p.act === 'find') window.UI.find(p.find);
      else if (p.act === 'pult') window.QUIZ.open();
      else if (p.act === 'door') {
        if (p.to === 'hall' && !G.after('exam')) return window.UI.toast(D.UI.doorlocked);
        W.go(p.to, p.to === 'lab' ? [574, 92] : [60, 92]);
      } else if (p.act === 'portal') W.portal();
    },
    portal() {
      const era = scene.mapId === 'steppe';
      if (!scene.portalOn()) {
        if (!era) return window.UI.toast(D.UI.needmission);
        const left = ['keys', 'place'].map((k, i) => [k, i]).filter(([k]) => G.count(k)[0] < G.count(k)[1]).map(([k, i]) => { const q = G.quests()[i + 2]; return q.t + ' ' + q.n; });
        return window.UI.toast([0, 1].map(l => D.UI.portalwait[l] + ' ' + left.join('; ')), 6500);
      }
      /* этап сохраняем сразу, чтобы напарник отправился вместе с нами */
      moving = true; W.lock(true); window.SND.portal(); G.stage(era ? 'back' : 'era');
      scene.mount(scene.hero, false);
      const h = scene.hero, p = scene.spots.find(q => q.act === 'portal'), cam = scene.cameras.main;
      scene.portalT = 0;
      scene.tweens.add({ targets: h.sp, x: p.rec.im.x, y: p.rec.im.y - 18, scale: .55, alpha: 0, duration: 1000, ease: 'Sine.easeIn', onUpdate: () => h.sp.setDepth(p.rec.im.y + 5) });
      cam.zoomTo(cam.zoom * 1.8, 1100, 'Sine.easeIn'); cam.flash(1100, 140, 245, 228); cam.shake(900, .004);
      setTimeout(() => window.UI.tunnel(!era, () => W.go(era ? 'lab' : 'steppe', null, () => { moving = false; W.lock(false); })), 1050);
    }
  };
  window.W = W;
})();
