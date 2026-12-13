/* Игровой мир на Phaser 3: карты, движение, столкновения, маршруты NPC, взаимодействие. */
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
  window.addEventListener('keyup', e => { input.keys[e.code] = false; });
  window.addEventListener('blur', () => { input.keys = {}; });

  const DIRROW = { down: 0, up: 1, side: 2 };
  let scene = null, game = null, readyCb = null, moving = false;

  function addTex(sc, key, cv) { if (!sc.textures.exists(key)) sc.textures.addCanvas(key, cv); }
  function makeTextures(sc) {
    const multi = (key, frames) => frames.forEach((c, i) => addTex(sc, key + '#' + i, c));
    const one = (key, c) => addTex(sc, key + '#0', c);
    const O = A.O;
    ['shadow', 'yurt', 'wagon', 'anvil', 'stall', 'rack', 'target', 'fence', 'tree', 'spruce', 'bush', 'rock', 'petro', 'kurgan', 'mound', 'menhir', 'pit', 'shelf', 'wallmap', 'plant', 'caseg', 'mark', 'spark'].forEach(k => one(k, O[k]()));
    ['fire', 'forge', 'banner', 'sheep', 'capsule', 'relic', 'desk', 'server', 'holo', 'mount'].forEach(k => multi(k, O[k]()));
    multi('horse0', O.horse('#8a5230')); multi('horse1', O.horse('#4b3a33'));
    multi('portal_off', O.portal(false)); multi('portal_on', O.portal(true));
    one('door', O.door(false)); one('door_open', O.door(true));
    A.EXTRA.forEach(k => { const v = O[k](); if (Array.isArray(v)) multi(k, v); else one(k, v); }); /* постройки глав, см. ch2-art.js */
  }
  function charTex(sc, key, look) {
    const k = 'ch_' + key;
    if (!sc.textures.exists(k)) { const t = sc.textures.addCanvas(k, A.charSheet(look)); for (let r = 0; r < 3; r++) for (let f = 0; f < 4; f++) t.add(r * 4 + f, 0, f * A.FW, r * A.FH, A.FW, A.FH); }
    return k;
  }

  class World extends Phaser.Scene {
    constructor() { super('world'); }
    init(d) { this.mapId = d.map; this.at = d.at; }
    create() {
      scene = this;
      const M = this.M = MAPS[this.mapId];
      makeTextures(this);
      const gk = 'ground_' + this.mapId;
      if (!this.textures.exists(gk)) { const c = M.river ? A.steppe(M) : A.room(M); this.textures.addCanvas(gk, c); M.ground = c; }
      this.add.image(0, 0, gk).setOrigin(0).setDepth(-1000);
      this.solids = this.physics.add.staticGroup();
      this.spots = []; this.anims2 = []; this.actors = []; this.mates = {}; this.follow = null;
      this.physics.world.setBounds(M.river ? 10 : 16, M.top || 66, M.w - (M.river ? 20 : 32), M.h - (M.top || 66) - 18);

      for (const o of M.objects) this.put(o);
      if (M.scatter) this.scatter(M);
      if (M.river) for (let y = M.top - 10; y < M.h; y += 12) {
        if (Math.abs(y + 6 - M.bridge.y) < 16) continue;
        let x0 = 1e9, x1 = -1; for (let x = 950; x < 1220; x += 4) if (A.segDist(x, y + 6, M.river) < 23) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
        if (x1 > 0) this.block((x0 + x1) / 2, y + 6, x1 - x0, 12);
      }
      /* герой */
      const [sx, sy] = this.at || M.spawn;
      this.goldN = window.GOLD.n();
      this.hero = this.actor(this.wear('hero', A.HERO), sx, sy);
      const h = this.hero.sp; this.physics.add.existing(h); h.body.setSize(12, 7).setOffset(6, 28).setCollideWorldBounds(true);
      this.physics.add.collider(h, this.solids);
      /* жители */
      for (const [id, route] of M.npcs) this.npc(charTex(this, id, D.NPCS[id].look), route, { act: 'npc', id });
      (M.walkers || []).forEach(([look, route, bark], i) => this.npc(charTex(this, this.mapId + '_w' + i, look), route, { act: 'bark', bark }));

      const cam = this.cameras.main;
      cam.setBounds(0, 0, M.w, M.h); cam.startFollow(h, true, .14, .14); cam.setBackgroundColor('#16272e'); cam.fadeIn(450, 16, 28, 34);
      this.fit(); this.scale.on('resize', this.fit, this);
      this.events.once('shutdown', () => { this.scale.off('resize', this.fit, this); });
      this.refresh(); this.saveT = 0;
      window.UI.entered(this.mapId);
      if (readyCb) { const f = readyCb; readyCb = null; f(); }
    }
    fit() {
      const M = this.M, w = this.scale.width, h = this.scale.height;
      const z = Math.max(Phaser.Math.Clamp(Math.round(Math.min(w, h) / 250), 2, 4), Math.ceil(Math.max(w / M.w, h / M.h) * 2) / 2);
      this.cameras.main.setZoom(z); this.cameras.main.setRoundPixels(true);
    }
    block(x, y, w, h) { const z = this.add.zone(x, y, w, h); this.physics.add.existing(z, true); this.solids.add(z); }
    put([key, x, y, o]) {
      const im = this.add.image(x, y, key + '#0').setOrigin(.5, 1).setDepth(o.flat ? -500 : y);
      if (o.flip) im.setFlipX(true);
      if (o.solid) this.block(x, y - o.solid[1] / 2 - (o.flat ? 11 : 2), o.solid[0], o.solid[1]);
      const n = Array.from({ length: 6 }, (_, i) => i).filter(i => this.textures.exists(key + '#' + i)).length;
      const rec = { im, key, n, every: o.anim || (o.find ? 420 : 140), t: Math.random() * 500, f: 0 };
      if (n > 1 && (o.anim || o.swap || /relic|capsule/.test(key))) this.anims2.push(rec);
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
    actor(tex, x, y) {
      const sh = this.add.image(x, y, 'shadow#0').setDepth(-400);
      const sp = this.add.sprite(x, y, tex, 0).setOrigin(.5, 34 / 36);
      const a = { sp, sh, dir: 'down', flip: false, t: 0 }; this.actors.push(a); return a;
    }
    npc(tex, route, spot) {
      const a = this.actor(tex, route[0][0], route[0][1]);
      Object.assign(a, { route, n: this.actors.filter(x => x.route).length, i: 1, wait: 600 + Math.random() * 1500, speed: 26 + Math.random() * 8 });
      const s = Object.assign({ x: 0, y: 0, r: 34, npc: a, h: 38 }, spot);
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
          a = this.mates[m.name] = this.actor(this.wear('mate' + n, look), m.x, m.y); a.key = 'mate' + n; a.look = look;
          a.label = this.add.text(m.x, m.y, m.name, { fontFamily: 'Golos, sans-serif', fontSize: '8px', fontStyle: 'bold', color: '#ffffff', stroke: '#16272e', strokeThickness: 2 }).setResolution(6).setOrigin(.5, 1).setDepth(5001);
        }
        a.to = [m.x, m.y]; this.mount(a, !!m.ride);
      }
      for (const name of Object.keys(this.mates)) if (!list.some(m => m.name === name && m.map === this.mapId)) {
        const a = this.mates[name]; [a.sp, a.sh, a.label, a.horse].forEach(x => x && x.destroy()); this.actors.splice(this.actors.indexOf(a), 1); delete this.mates[name];
      }
    }
    moveMates(dt) {
      for (const a of Object.values(this.mates)) {
        let dx = a.to[0] - a.sp.x, dy = a.to[1] - a.sp.y; const l = Math.hypot(dx, dy);
        if (l > 220) { a.sp.setPosition(a.to[0], a.to[1]); dx = dy = 0; } // прошёл через дверь или портал
        else if (l > 1) { const st = Math.min(l, Math.max(108, l * 2.5) * dt / 1000); a.sp.x += dx / l * st; a.sp.y += dy / l * st; } else dx = dy = 0;
        this.pose(a, dx, dy, dt); a.label.setPosition(a.sp.x, a.sp.y - (a.horse ? 49 : 36));
      }
    }
    /* одежда героя и напарника зависит от того, сколько собрано золота */
    wear(key, base) { return charTex(this, key + '@' + this.goldN, window.GOLD.look(base, this.goldN)); }
    dress() {
      const n = window.GOLD.n(); if (n === this.goldN || !this.hero) return;
      const more = n > this.goldN; this.goldN = n;
      this.hero.sp.setTexture(this.wear('hero', A.HERO), this.hero.sp.frame.name);
      for (const a of Object.values(this.mates)) a.sp.setTexture(this.wear(a.key, a.look), a.sp.frame.name);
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
      if (on) { a.horse = this.add.image(a.sp.x, a.sp.y, 'mount#0').setOrigin(.5, 37 / 40); a.gallop = 0; } else { a.horse.destroy(); a.horse = null; }
      const up = on ? 13 : 0; a.sp.setOrigin(.5, (34 + up) / 36); if (a.sp.body) a.sp.body.setOffset(6, 28 + up);
      if (on) a.dir = 'side';
    }
    trot(a, dx, dy, dt) {
      const moving = Math.abs(dx) + Math.abs(dy) > .01; if (Math.abs(dx) > .05) a.flip = dx < 0;
      a.dir = 'side'; a.sp.setFrame(8).setFlipX(a.flip).setDepth(a.sp.y); a.sh.setPosition(a.sp.x, a.sp.y);
      if (moving) a.gallop += dt; const f = moving ? Math.floor(a.gallop / 85) % 4 : 0;
      a.horse.setTexture('mount#' + f).setPosition(a.sp.x, a.sp.y).setFlipX(a.flip).setDepth(a.sp.y - .1);
      if (moving && (a.dust = (a.dust || 0) + dt) > 90) {
        a.dust = 0; const p = this.add.rectangle(a.sp.x - (a.flip ? -16 : 16), a.sp.y - 1, 4, 4, 0xe6d3a0, .75).setDepth(a.sp.y - 1);
        this.tweens.add({ targets: p, y: p.y - 8, alpha: 0, scale: 2.2, duration: 480, onComplete: () => p.destroy() });
      }
      return moving;
    }
    pose(a, dx, dy, dt) {
      if (a.horse) return this.trot(a, dx, dy, dt);
      const moving = Math.abs(dx) + Math.abs(dy) > .01;
      if (moving) { if (Math.abs(dx) > Math.abs(dy) * 1.05) { a.dir = 'side'; a.flip = dx < 0; } else { a.dir = dy < 0 ? 'up' : 'down'; } a.t += dt; } else a.t = 0;
      a.sp.setFrame(DIRROW[a.dir] * 4 + (moving ? 1 + Math.floor(a.t / 130) % 4 & 3 : 0)); a.sp.setFlipX(a.dir === 'side' && a.flip);
      a.sp.setDepth(a.sp.y); a.sh.setPosition(a.sp.x, a.sp.y);
      return moving;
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
      dt = Math.min(dt, 50);
      const h = this.hero, k = input.keys, body = h.sp.body; let vx = 0, vy = 0;
      if (!input.locked) {
        vx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + input.jx; vy = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + input.jy;
        const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; }
      }
      const v0 = h.horse ? 205 : 108; body.setVelocity(vx * v0, vy * v0); this.pose(h, vx, vy, dt);

      for (const a of this.actors) if (a.route) {
        /* житель останавливается, когда рядом любой из игроков */
        const who = [h, ...Object.values(this.mates)].find(p => Math.hypot(a.sp.x - p.sp.x, a.sp.y - p.sp.y) < 32), near = !!who; let dx = 0, dy = 0;
        const to = this.follow && this.follow[a.n];
        if (to) { // жителей ведёт телефон напарника, повторяем за ним
          dx = to[0] - a.sp.x; dy = to[1] - a.sp.y; a.i = to[2] % a.route.length; const l = Math.hypot(dx, dy);
          if (l > 150) { a.sp.setPosition(to[0], to[1]); dx = dy = 0; } else if (l > 1) { const st = Math.min(l, Math.max(a.speed, l * 2.5) * dt / 1000); dx /= l; dy /= l; a.sp.x += dx * st; a.sp.y += dy * st; } else dx = dy = 0;
        }
        if (near && !dx && !dy) { const ex = who.sp.x - a.sp.x, ey = who.sp.y - a.sp.y; a.dir = Math.abs(ex) > Math.abs(ey) ? 'side' : ey < 0 ? 'up' : 'down'; a.flip = ex < 0; }
        else if (to) { /* уже сдвинули */ }
        else if (a.wait > 0) a.wait -= dt;
        else {
          const [tx, ty] = a.route[a.i]; dx = tx - a.sp.x; dy = ty - a.sp.y; const l = Math.hypot(dx, dy), st = a.speed * dt / 1000;
          if (l <= st) { a.sp.setPosition(tx, ty); a.i = (a.i + 1) % a.route.length; a.wait = 500 + Math.random() * 1800; dx = dy = 0; } else { dx /= l; dy /= l; a.sp.x += dx * st; a.sp.y += dy * st; }
        }
        this.pose(a, dx, dy, dt); a.spot.x = a.sp.x; a.spot.y = a.sp.y;
        if (a.mark) a.mark.setAlpha(near ? 0 : 1).setPosition(a.sp.x, a.sp.y - 37 + Math.sin(time / 260) * 2);
      }
      this.moveMates(dt);
      for (const r of this.anims2) if ((r.t += dt) > r.every) { r.t = 0; r.f = (r.f + 1) % r.n; r.im.setTexture(r.key + '#' + r.f); }

      /* ближайшее, с чем можно взаимодействовать */
      let best = null, bd = 1e9;
      if (!input.locked) for (const p of this.spots) { const d = Math.hypot(p.x - h.sp.x, p.y - h.sp.y) - (p.r - 34); if (d < 34 && d < bd) { bd = d; best = p; } }
      this.near = best;
      const cam = this.cameras.main, v = cam.worldView;
      if (best) { const top = best.npc ? best.y - 46 : Math.max(best.rec.im.y - best.h - 6, v.y + 30); window.UI.prompt(best, (best.x - v.x) * cam.zoom, (top - v.y) * cam.zoom); } else window.UI.prompt(null);
      window.UI.minimap(this);
      if ((this.saveT += dt) > 1500 && !moving) { this.saveT = 0; G.s.loc = this.mapId; G.s.pos = [Math.round(h.sp.x), Math.round(h.sp.y)]; G.save(); }
    }
  }

  const W = {
    input, MAPS,
    get scene() { return scene; },
    boot() {
      game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#16272e', pixelArt: true, roundPixels: true, scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, physics: { default: 'arcade' }, audio: { noAudio: true }, banner: false, input: { keyboard: false }, scene: [] });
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
    where() { const on = scene && scene.hero && game.scene.isActive('world') && document.body.classList.contains('inmenu') === false; return on ? { map: scene.mapId, x: Math.round(scene.hero.sp.x), y: Math.round(scene.hero.sp.y), ride: !!scene.hero.horse, npcs: scene.follow ? null : scene.actors.filter(a => a.route).map(a => [Math.round(a.sp.x), Math.round(a.sp.y), a.i]) } : null; },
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
      h.sp.body.enable = false; h.dir = 'up';
      scene.tweens.add({ targets: h.sp, x: p.rec.im.x, y: p.rec.im.y - 18, scale: .55, alpha: 0, duration: 1000, ease: 'Sine.easeIn', onUpdate: () => h.sp.setDepth(p.rec.im.y + 5) });
      cam.zoomTo(cam.zoom * 1.8, 1100, 'Sine.easeIn'); cam.flash(1100, 140, 245, 228); cam.shake(900, .004);
      setTimeout(() => window.UI.tunnel(!era, () => W.go(era ? 'lab' : 'steppe', null, () => { moving = false; W.lock(false); })), 1050);
    }
  };
  window.W = W;
})();
