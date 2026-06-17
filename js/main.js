'use strict';
// ===== 게임 본체 =====
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const SAVE_KEY = 'dokkaebi_v1';

const Game = {
  state: 'title', time: 0,
  level: null, player: null,
  enemies: [], projs: [], pickups: [], props: [], npcs: [], triggers: [],
  switches: [], gates: [],
  door: null, bossRef: null,
  flags: {}, fired: new Set(), coins: 0, orbs: 0,
  chapter: 'prologue', respawn: null, spawnPos: { x: 64, y: 64 },
  menuIdx: 0, cardT: 0, deadT: 0, endT: 0, resetMsgT: 0, intro: null,

  // ---- 저장 ----
  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        chapter: this.chapter, flags: this.flags, fired: [...this.fired],
        coins: this.coins, orbs: this.orbs,
      }));
    } catch (e) {}
  },
  loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } },
  clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} },

  startNew() {
    this.flags = {}; this.fired = new Set(); this.coins = 0; this.orbs = 0; this.respawn = null;
    this.loadChapter('prologue');
  },
  continueGame() {
    const s = this.loadSave();
    if (!s || !CHAPTER_ORDER.includes(s.chapter)) return this.startNew();
    this.flags = s.flags || {}; this.fired = new Set(s.fired || []);
    this.coins = s.coins || 0; this.orbs = s.orbs || 0; this.respawn = null;
    this.loadChapter(s.chapter);
  },

  // ---- 레벨 로드 ----
  loadChapter(id, spawnAt) {
    this.chapter = id;
    this.level = parseLevel(id);
    this.enemies = []; this.projs = []; this.pickups = []; this.props = [];
    this.npcs = []; this.triggers = []; this.door = null; this.bossRef = null;
    this.switches = [];
    this.gates = (this.level.gates || []).map(g => ({ cells: g.cells, open: false }));
    for (const s of this.level.spawns) {
      switch (s.t) {
        case 'player':
          this.player = new Player(s.x + 5, s.y + TILE - 28);
          this.spawnPos = { x: this.player.x, y: this.player.y };
          break;
        case 'door':
          this.door = { x: s.x, y: s.y - TILE, w: TILE, h: TILE * 2, open: false };
          break;
        case 'switch': this.switches.push({ x: s.x, y: s.y, w: TILE, h: TILE, done: false }); break;
        case 'pot': this.props.push(new Pot(s.x + 3, s.y)); break;
        case 'coin': this.pickups.push(new Pickup(s.x + 16, s.y + 16, 'coin')); break;
        case 'npc': this.npcs.push(new Npc(s.x, s.y, s.who)); break;
        case 'walker': this.enemies.push(new Walker(s.x + 2, s.y)); break;
        case 'hopper': this.enemies.push(new Hopper(s.x + 4, s.y)); break;
        case 'wisp': this.enemies.push(new Wisp(s.x + 3, s.y)); break;
        case 'charger': this.enemies.push(new Charger(s.x - 6, s.y)); break;
        case 'mask':
          if (!this.flags.miniDead) { this.bossRef = new MaskBoss(s.x, s.y); this.enemies.push(this.bossRef); }
          break;
        case 'jang':
          if (!this.flags.bossDead) { this.bossRef = new JangBoss(s.x, s.y); this.enemies.push(this.bossRef); }
          break;
        case 'trigger':
          // 세로 전체 띠 트립와이어 — 그 x 지점에 도달하면(공중·발판 위 포함) 무조건 발동
          if (s.id) this.triggers.push({ x: s.x, y: 0, w: TILE, h: this.level.h * TILE, id: s.id, done: false });
          break;
      }
    }
    // 스위치 ↔ 게이트 좌→우 순서로 짝짓기 (왼쪽 스위치가 왼쪽 게이트를 엶)
    this.switches.sort((a, b) => a.x - b.x);
    this.switches.forEach((sw, i) => { sw.gateIdx = this.gates.length ? Math.min(i, this.gates.length - 1) : -1; });
    // 대시 보유 여부 (부적 컷씬을 봤거나 마지막 챕터부터 시작)
    this.player.canDash = this.fired.has('dash') || CHAPTER_ORDER.indexOf(id) >= 4;
    Cam.snapTo(this.player.x + this.player.w / 2, this.player.y, this.level);
    this.projs = []; FX.parts = []; FX.texts = [];
    if ((id === 'ch1' || id === 'ch2') && !spawnAt) { this.state = 'chapterCard'; this.cardT = 1.8; }
    else this.state = 'play';
    if (spawnAt) { this.player.x = spawnAt.x; this.player.y = spawnAt.y; }
    this.save();
  },

  nextChapter() {
    const i = CHAPTER_ORDER.indexOf(this.chapter);
    if (i < CHAPTER_ORDER.length - 1) { SFX.play('door'); this.loadChapter(CHAPTER_ORDER[i + 1]); }
  },

  // ---- 플레이어 피격 / 사망 / 부활 ----
  hurtPlayer(dmg, fromX) {
    const p = this.player;
    if (p.dead || p.invT > 0) return;
    p.hp -= dmg;
    SFX.play('hurt'); FX.stop(0.12); Cam.shake = Math.max(Cam.shake, 1.2); FX.flash = 1;
    p.knockback(fromX);
    FX.burst(p.x + p.w / 2, p.y + p.h / 2, '#ff8a8a', 10, { speed: 200 });
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; p.vy = -380;
      this.state = 'dead'; this.deadT = 1.5;
    }
  },
  respawnNow() {
    const r = this.respawn;
    if (r) this.loadChapter(r.chapter, { x: r.x, y: r.y });
    else this.loadChapter(this.chapter, this.spawnPos);
    this.state = 'play';
  },

  // ---- 보스 처치 콜백 ----
  onMiniDead() { Story.start('after_mini', this, () => this.save()); },
  onBossDead() {
    Story.start('ending', this, () => {
      this.state = 'ending'; this.endT = 0; this.clearSave();
    });
  },

  // ---- 보스 등장씬 (소울나이트풍: 줌인 + 이름 배너) ----
  startBossIntro(boss) {
    this.state = 'bossIntro';
    this.intro = { boss, t: 0, roared: false };
    SFX.play('door');
  },
  introTick(dt) {
    const I = this.intro, b = I && I.boss;
    if (!b || b.dead) { this.endBossIntro(); return; }
    I.t += dt; b.t += dt;
    const bx = b.x + b.w / 2, by = b.y + b.h / 2;
    // 클릭/점프/Esc로 스킵
    if (I.t < 2.0 && (Input.p('esc') || Input.p('jump') || Input.p('confirm') || Mouse.pressed)) I.t = 2.0;
    if (I.t < 2.0) {
      const k = Math.min(1, 4 * dt);
      Cam.zoom += ((Cam.baseZoom + 0.7) - Cam.zoom) * k;
      Cam.fx += (bx - Cam.fx) * k;
      Cam.fy += ((by - 14) - Cam.fy) * k;
      if (I.t > 0.45 && !I.roared) { I.roared = true; SFX.play('roar'); Cam.shake = Math.max(Cam.shake, 1.1); }
    } else {
      const p = this.player, k = Math.min(1, 6 * dt);
      Cam.zoom += (Cam.baseZoom - Cam.zoom) * k;
      Cam.fx += ((p.x + p.w / 2) - Cam.fx) * k;
      Cam.fy += ((p.y + p.h / 2 - 60) - Cam.fy) * k;
      if (I.t > 2.55) this.endBossIntro();
    }
    Cam.shake = Math.max(0, Cam.shake - dt * 14);
    FX.update(dt);
  },
  endBossIntro() {
    const b = this.intro && this.intro.boss;
    this.intro = null;
    Cam.snapTo(this.player.x + this.player.w / 2, this.player.y, this.level);
    if (b && !b.dead) { b.active = true; SFX.play('roar'); Cam.shake = Math.max(Cam.shake, 0.8); }
    this.state = 'play';
  },

  // ---- 틱 ----
  tick(dt) {
    this.time += dt;
    this.resetMsgT -= dt;
    if (Input.p('mute')) { SFX.muted = !SFX.muted; }
    switch (this.state) {
      case 'title': this.titleTick(); break;
      case 'chapterCard':
        this.cardT -= dt;
        if (this.cardT <= 0 || Input.p('confirm') || Input.p('jump')) this.state = 'play';
        break;
      case 'play': this.playTick(dt); break;
      case 'bossIntro': this.introTick(dt); break;
      case 'pause': this.pauseTick(); break;
      case 'dead':
        this.deadT -= dt;
        this.player.update(dt, this.level, this);
        FX.update(dt); Cam.update(dt, this.player, this.level);
        if (this.deadT <= 0) this.respawnNow();
        break;
      case 'ending':
        this.endT += dt;
        if (this.endT > 2 && (Input.p('confirm') || Input.p('jump') || Input.p('attack'))) {
          this.state = 'title'; this.menuIdx = 0;
        }
        break;
    }
  },

  playTick(dt) {
    const storyWas = Story.active;
    Story.update(dt);
    const frozen = Story.active || storyWas;
    if (!frozen && (Input.p('pause') || Input.p('esc'))) { this.state = 'pause'; this.menuIdx = 0; return; }
    if (FX.hitstop > 0) { FX.hitstop -= dt; FX.update(dt * 0.3); return; }

    const p = this.player, lvl = this.level;
    p.extLock = frozen;
    p.update(dt, lvl, this);

    if (!frozen) {
      for (const e of this.enemies) if (!e.dead) e.update(dt, lvl, this);
      for (const pr of this.projs) if (!pr.dead) pr.update(dt, lvl, this);
      for (const pk of this.pickups) if (!pk.dead) pk.update(dt, lvl, this);
    }
    for (const n of this.npcs) n.update(dt);

    if (!frozen && !p.dead) {
      this.checkTriggers(p);
      this.resolveAttacks(p);
      this.resolveContacts(p, dt);
      // 스위치에 닿아도 발동 (못 치고 헤매지 않게 안전망)
      for (const sw of this.switches) {
        if (!sw.done && rectHit({ x: sw.x, y: sw.y, w: sw.w, h: sw.h }, p.rect())) this.activateSwitch(sw);
      }
      // 문
      if (this.door) {
        this.door.open = !lvl.doorFlag || !!this.flags[lvl.doorFlag];
        if (this.door.open && rectHit(this.door, p.rect())) { this.nextChapter(); return; }
      }
      // 낙사 방지
      if (p.y > lvl.h * TILE + 60) {
        this.hurtPlayer(1, p.x);
        if (!p.dead) {
          const r = this.respawn && this.respawn.chapter === this.chapter ? this.respawn : this.spawnPos;
          p.x = r.x; p.y = r.y; p.vx = 0; p.vy = 0;
          p.invT = Math.max(p.invT, 1.2);
          Cam.snapTo(p.x, p.y, lvl);
        }
      }
    }
    // 정리
    this.enemies = this.enemies.filter(e => !e.dead || e === this.bossRef);
    this.projs = this.projs.filter(pr => !pr.dead);
    this.pickups = this.pickups.filter(pk => !pk.dead);
    this.props = this.props.filter(pp => !pp.dead);

    if (this.bossRef && this.bossRef.active && !this.bossRef.dead) Cam.frameTwo(dt, p, this.bossRef, lvl);
    else Cam.update(dt, p, lvl);
    FX.update(dt);
  },

  checkTriggers(p) {
    for (const tr of this.triggers) {
      if (tr.done || !rectHit(tr, p.rect())) continue;
      const isArena = tr.id === 'mini' || tr.id === 'boss';
      if (isArena) {
        tr.done = true;
        const deadFlag = tr.id === 'mini' ? 'miniDead' : 'bossDead';
        if (this.flags[deadFlag]) continue;
        const activate = () => {
          if (this.bossRef && !this.bossRef.dead) this.startBossIntro(this.bossRef);
        };
        if (!this.fired.has(tr.id)) { this.fired.add(tr.id); Story.start(tr.id, this, activate); }
        else activate();
      } else {
        tr.done = true;
        if (this.fired.has(tr.id)) continue;
        this.fired.add(tr.id);
        if (tr.id === 'checkpoint') this.respawn = { chapter: this.chapter, x: p.x, y: p.y };
        Story.start(tr.id, this);
      }
    }
  },

  resolveAttacks(p) {
    const ar = p.attackRect();
    if (!ar) return;
    let hit = false;
    const targets = [...this.enemies, ...this.props];
    for (const e of targets) {
      if (e.dead || e.active === false || e._sw === p.swing || !rectHit(ar, e.rect())) continue;
      e._sw = p.swing;
      const dir = Math.sign((e.x + e.w / 2) - (p.x + p.w / 2)) || p.face;
      e.hurt(1, dir, this);
      SFX.play('hit');
      FX.stop(0.05); Cam.shake = Math.max(Cam.shake, 0.45);
      hit = true;
      if (Math.random() < 0.12) { // 뚝딱! 보너스
        this.pickups.push(new Pickup(e.x + e.w / 2, e.y, 'coin', true));
        FX.text(e.x + e.w / 2, e.y - 14, '뚝딱!', '#ffd866', true);
        SFX.play('tukk');
      }
    }
    for (const pr of this.projs) { // 불씨 쳐내기 (탄막·지면파는 못 쳐냄)
      if (pr.dead || pr.groundwave || pr.danmaku || pr._sw === p.swing || !rectHit(ar, pr.rect())) continue;
      pr._sw = p.swing;
      pr.vx = p.face * 460; pr.vy = -60; pr.safe = 0.6;
      SFX.play('hit');
      hit = true;
    }
    for (const sw of this.switches) { // 스위치 치기 → 게이트 열림
      if (sw.done || sw._sw === p.swing || !rectHit(ar, { x: sw.x, y: sw.y, w: sw.w, h: sw.h })) continue;
      sw._sw = p.swing;
      this.activateSwitch(sw);
      hit = true;
    }
    if (hit && p.atkDir === 'down' && !p.onGround) p.pogo();
  },

  activateSwitch(sw) {
    if (sw.done) return;
    sw.done = true;
    SFX.play('door');
    FX.burst(sw.x + TILE / 2, sw.y + TILE / 2, '#ffd866', 14, { speed: 180 });
    FX.text(sw.x + TILE / 2, sw.y - 8, '철컹—!', '#ffd866', true);
    const g = this.gates[sw.gateIdx];
    if (g && !g.open) {
      g.open = true;
      const lvl = this.level;
      for (const c of g.cells) {
        lvl.tiles[c.ty * lvl.w + c.tx] = 0;
        FX.burst(c.tx * TILE + TILE / 2, c.ty * TILE + TILE / 2, lvl.theme.accent || '#ff7a5a', 7, { speed: 150 });
      }
      Cam.shake = Math.max(Cam.shake, 0.8);
      SFX.play('break');
    }
  },
  drawSwitch(ctx, sw) {
    const cx = sw.x + TILE / 2, by = sw.y + TILE, on = !sw.done, t = performance.now() * 0.005;
    ctx.fillStyle = '#6a4a32'; ctx.fillRect(cx - 3, by - 22, 6, 22); // 기둥
    if (on) { ctx.fillStyle = `rgba(255,216,102,${0.18 + Math.sin(t) * 0.12})`; ctx.beginPath(); ctx.arc(cx, by - 26, 16, 0, 7); ctx.fill(); }
    ctx.fillStyle = on ? '#ffd866' : '#7a7060'; // 종/구슬
    ctx.beginPath(); ctx.arc(cx, by - 26, 9, 0, 7); ctx.fill();
    ctx.fillStyle = on ? '#fff3c0' : '#5a5448';
    ctx.beginPath(); ctx.arc(cx - 2, by - 28, 3, 0, 7); ctx.fill();
    if (on) { ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.sin(t * 2) * 0.3})`; ctx.fillRect(cx - 1.5, by - 42, 3, 7); } // 반짝 안내
  },

  resolveContacts(p, dt) {
    for (const e of this.enemies) {
      if (e.dead || e.active === false || !e.contactDmg) continue;
      if (rectHit(e.hitRect(), p.rect())) this.hurtPlayer(e.contactDmg, e.x + e.w / 2);
    }
    for (const pr of this.projs) {
      if (pr.dead) continue;
      if (pr.safe > 0) { pr.safe -= dt; continue; }
      if (rectHit(pr.rect(), p.rect())) { this.hurtPlayer(1, pr.x + pr.w / 2); pr.pop(); }
    }
  },

  // ---- 메뉴 ----
  titleItems() {
    const items = [{ label: '처음부터', fn: () => this.startNew() }];
    if (this.loadSave()) items.push({ label: '이어하기', fn: () => this.continueGame() });
    items.push({ label: '데이터 초기화', fn: () => { this.clearSave(); this.resetMsgT = 1.5; SFX.play('break'); this.menuIdx = 0; } });
    return items;
  },
  titleTick() {
    const items = this.titleItems();
    if (Input.p('down')) { this.menuIdx = (this.menuIdx + 1) % items.length; SFX.play('talk'); }
    if (Input.p('up')) { this.menuIdx = (this.menuIdx + items.length - 1) % items.length; SFX.play('talk'); }
    this.menuIdx = clamp(this.menuIdx, 0, items.length - 1);
    if (Input.p('confirm') || Input.p('jump') || Input.p('attack')) { SFX.play('coin'); items[this.menuIdx].fn(); }
  },
  pauseItems() {
    return [
      { label: '계속하기', fn: () => { this.state = 'play'; } },
      { label: SFX.muted ? '소리 켜기' : '소리 끄기', fn: () => { SFX.muted = !SFX.muted; } },
      { label: '타이틀로', fn: () => { this.state = 'title'; this.menuIdx = 0; } },
    ];
  },
  pauseTick() {
    if (Input.p('esc') || Input.p('pause')) { this.state = 'play'; return; }
    const items = this.pauseItems();
    if (Input.p('down')) { this.menuIdx = (this.menuIdx + 1) % items.length; SFX.play('talk'); }
    if (Input.p('up')) { this.menuIdx = (this.menuIdx + items.length - 1) % items.length; SFX.play('talk'); }
    if (Input.p('confirm') || Input.p('jump') || Input.p('attack')) items[this.menuIdx].fn();
  },

  // ===== 렌더 =====
  render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.state === 'title' || this.state === 'ending') canvas.style.cursor = 'default';
    if (this.state === 'title') return this.drawTitle();
    if (this.state === 'ending') return this.drawEnding();
    if (!this.level) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); return; }

    const sx = Cam.shakeX(), sy = Cam.shakeY();
    const camx = Cam.fx - VIEW_W / 2, camy = Cam.fy - VIEW_H / 2;
    drawBackground(ctx, this.level, camx + sx, camy + sy, this.time);
    ctx.save();
    ctx.translate(VIEW_W / 2 + sx, VIEW_H / 2 + sy);
    ctx.scale(Cam.zoom, Cam.zoom);
    ctx.translate(-Cam.fx, -Cam.fy);
    drawTiles(ctx, this.level, camx, camy);
    // 받침대 위 소원 구슬 (사고 전)
    if (this.level.pedestal && !this.flags.accident) {
      const [tx, ty] = this.level.pedestal;
      PH.orb(ctx, { x: tx * TILE + 20, y: ty * TILE + 4, w: 24, h: 24 }, this.time);
    }
    if (this.door) PH.door(ctx, this.door, this.time, this.door.open ? 'open' : 'closed');
    for (const sw of this.switches) this.drawSwitch(ctx, sw);
    for (const pp of this.props) pp.draw(ctx);
    for (const n of this.npcs) n.draw(ctx);
    for (const pk of this.pickups) pk.draw(ctx);
    for (const e of this.enemies) if (!e.dead) e.draw(ctx);
    for (const pr of this.projs) pr.draw(ctx);
    this.player.draw(ctx);
    FX.draw(ctx);
    ctx.restore();

    if (this.state !== 'bossIntro') this.drawUI();
    Story.draw(ctx);

    // 피격 플래시
    if (FX.flash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${FX.flash * 0.18})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (this.state === 'chapterCard') this.drawCard();
    if (this.state === 'pause') this.drawPause();
    if (this.state === 'bossIntro') this.drawBossIntro();
    if (this.state === 'dead') {
      const a = clamp(1 - this.deadT / 1.5, 0, 1);
      ctx.fillStyle = `rgba(10,6,16,${a * 0.75})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = `rgba(255,138,138,${a})`;
      ctx.font = 'bold 30px Stardust, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('타계당했다…', VIEW_W / 2, VIEW_H / 2);
      ctx.textAlign = 'left';
    }

    // 조준선 제거 — 기본 커서로 조준
    canvas.style.cursor = 'default';
  },

  // 보스 이름 배너 (소울나이트풍)
  drawBossIntro() {
    const I = this.intro; if (!I) return;
    const vis = clamp(Math.min((I.t - 0.4) / 0.35, (2.05 - I.t) / 0.3), 0, 1);
    if (vis <= 0) return;
    const by = Math.round(VIEW_H * 0.6);
    ctx.save();
    ctx.globalAlpha = vis;
    ctx.fillStyle = 'rgba(10,7,18,.72)';
    ctx.fillRect(0, by, VIEW_W, 72);
    ctx.fillStyle = '#ff5a4a';
    ctx.fillRect(0, by, VIEW_W, 3);
    ctx.fillRect(0, by + 69, VIEW_W, 3);
    const slide = (1 - vis) * 44;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd866';
    ctx.font = 'bold 38px Stardust, sans-serif';
    ctx.fillText(I.boss.bossName, VIEW_W / 2 + slide, by + 42);
    if (I.boss.bossTitle) {
      ctx.fillStyle = '#f2ecdf';
      ctx.font = '15px Stardust, sans-serif';
      ctx.fillText('— ' + I.boss.bossTitle + ' —', VIEW_W / 2 - slide, by + 62);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  },

  // 십자선 커서 (게임 전용 포인터) — assets/cursor.png 있으면 그걸 사용
  drawCrosshair(x, y) {
    if (CURSOR_IMG.ready) {
      const img = CURSOR_IMG.img;
      const s = 40 / Math.max(img.width, img.height);
      const dw = img.width * s, dh = img.height * s;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
      ctx.restore();
      return;
    }
    const gap = 7, len = 13, th = 5, r = 2;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    const dash = (dx, dy, w, h) => {
      ctx.fillStyle = 'rgba(245,245,245,.55)';
      ctx.beginPath(); ctx.roundRect(dx - 1.5, dy - 1.5, w + 3, h + 3, r + 1); ctx.fill();
      ctx.fillStyle = '#4b4b4b';
      ctx.beginPath(); ctx.roundRect(dx, dy, w, h, r); ctx.fill();
    };
    dash(-th / 2, -gap - len, th, len); // 위
    dash(-th / 2, gap, th, len);        // 아래
    dash(-gap - len, -th / 2, len, th); // 왼
    dash(gap, -th / 2, len, th);        // 오른
    ctx.restore();
  },

  drawUI() {
    const p = this.player;
    // 체력
    ctx.font = '24px Stardust, sans-serif';
    for (let i = 0; i < PT.MAX_HP; i++) {
      ctx.fillStyle = i < p.hp ? '#ff6a7a' : 'rgba(255,255,255,.16)';
      ctx.fillText('♥', 16 + i * 26, 36);
    }
    // 엽전
    PH.coin(ctx, { x: 18, y: 48, w: 18, h: 18 }, 0);
    ctx.fillStyle = '#ffd866'; ctx.font = 'bold 16px Stardust, sans-serif';
    ctx.fillText('× ' + this.coins, 42, 63);
    // 소원 구슬
    for (let i = 0; i < 2; i++) {
      const x = VIEW_W - 34 - i * 30;
      if (i < this.orbs) PH.orb(ctx, { x: x - 10, y: 18, w: 22, h: 22 }, this.time);
      else {
        ctx.strokeStyle = 'rgba(255,234,168,.4)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, 29, 8, 0, 7); ctx.stroke();
      }
    }
    if (SFX.muted) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '13px Stardust, sans-serif'; ctx.fillText('MUTE (M)', VIEW_W - 92, 58); }
    // 대시 안내
    if (p.canDash) {
      ctx.fillStyle = 'rgba(138,184,255,' + (p.dashCd > 0 ? 0.25 : 0.85) + ')';
      ctx.font = 'bold 13px Stardust, sans-serif';
      ctx.fillText('바람부적', 16, 86);
    }
    // 보스 체력바
    const b = this.bossRef;
    if (b && b.active && !b.dead) {
      const bw = 420, bx = (VIEW_W - bw) / 2, by = VIEW_H - 38;
      ctx.fillStyle = 'rgba(14,10,26,.8)';
      ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
      ctx.fillStyle = '#3a2030';
      ctx.fillRect(bx, by, bw, 14);
      ctx.fillStyle = '#ff7a5a';
      ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxhp), 14);
      ctx.fillStyle = '#ffd866'; ctx.font = 'bold 14px Stardust, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.bossName, VIEW_W / 2, by - 10);
      ctx.textAlign = 'left';
    }
  },

  drawCard() {
    const a = this.cardT > 1.4 ? (1.8 - this.cardT) / 0.4 : Math.min(1, this.cardT / 0.5);
    ctx.fillStyle = `rgba(10,7,18,${0.85 * a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffd866'; ctx.textAlign = 'center';
    ctx.font = 'bold 36px Stardust, sans-serif';
    ctx.fillText(this.level.name, VIEW_W / 2, VIEW_H / 2);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  },

  drawPause() {
    ctx.fillStyle = 'rgba(10,7,18,.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd866'; ctx.font = 'bold 30px Stardust, sans-serif';
    ctx.fillText('일시정지', VIEW_W / 2, 180);
    const items = this.pauseItems();
    ctx.font = '20px Stardust, sans-serif';
    items.forEach((it, i) => {
      ctx.fillStyle = i === this.menuIdx ? '#ffd866' : 'rgba(242,236,223,.6)';
      ctx.fillText((i === this.menuIdx ? '▶ ' : '') + it.label, VIEW_W / 2, 240 + i * 38);
    });
    ctx.textAlign = 'left';
  },

  drawTitle() {
    const t = this.time;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#141026'); g.addColorStop(1, '#2a1a3e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // 떠다니는 등불
    for (let i = 0; i < 12; i++) {
      const lx = (hash2(i, 5) * VIEW_W + t * (8 + hash2(i, 9) * 14)) % (VIEW_W + 60) - 30;
      const ly = hash2(i, 3) * VIEW_H * 0.8 + Math.sin(t + i) * 10;
      ctx.fillStyle = ['#ff7a5a', '#ffd866', '#3ec6a8', '#8ab8ff'][i % 4];
      ctx.beginPath(); ctx.ellipse(lx, ly, 8, 11, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,.1)';
      ctx.beginPath(); ctx.arc(lx, ly, 26, 0, 7); ctx.fill();
    }
    ctx.textAlign = 'center';
    const by = Math.sin(t * 2) * 6;
    ctx.fillStyle = '#ffd866';
    ctx.font = 'bold 64px sans-serif'; // 제목(로고)은 기본 폰트 유지
    ctx.strokeStyle = '#1a1026'; ctx.lineWidth = 10;
    ctx.strokeText('뚝딱!', VIEW_W / 2, 168 + by);
    ctx.fillText('뚝딱!', VIEW_W / 2, 168 + by);
    ctx.fillStyle = '#f2ecdf';
    ctx.font = 'bold 34px sans-serif'; // 제목(로고)은 기본 폰트 유지
    ctx.strokeText('도깨비 견습생', VIEW_W / 2, 218 + by);
    ctx.fillText('도깨비 견습생', VIEW_W / 2, 218 + by);
    ctx.font = '14px Stardust, sans-serif';
    ctx.fillStyle = 'rgba(242,236,223,.55)';
    ctx.fillText('— 부산 인디 커넥트 데모 —', VIEW_W / 2, 248 + by);
    // 메뉴
    const items = this.titleItems();
    ctx.font = '22px Stardust, sans-serif';
    items.forEach((it, i) => {
      ctx.fillStyle = i === this.menuIdx ? '#ffd866' : 'rgba(242,236,223,.55)';
      ctx.fillText((i === this.menuIdx ? '▶ ' : '') + it.label, VIEW_W / 2, 330 + i * 40);
    });
    if (this.resetMsgT > 0) {
      ctx.fillStyle = '#ff8a8a'; ctx.font = '15px Stardust, sans-serif';
      ctx.fillText('저장 데이터를 비웠어요', VIEW_W / 2, 330 + items.length * 40);
    }
    ctx.fillStyle = 'rgba(242,236,223,.45)';
    ctx.font = '14px Stardust, sans-serif';
    ctx.fillText('이동 ←→/AD · 점프 Space/Z(공중 한 번 더!) · 공격 마우스 좌클릭(커서 조준) · 대시 Shift/X · 일시정지 Esc', VIEW_W / 2, VIEW_H - 28);
    ctx.textAlign = 'left';
  },

  drawEnding() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#6aa8cc'); g.addColorStop(0.6, '#f2cf9a'); g.addColorStop(1, '#f6b87a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // 아침 해
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.arc(VIEW_W / 2, VIEW_H - 80, 70 + Math.sin(this.time) * 3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(40,26,40,.85)';
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 40) {
      const hgt = 90 + hash2(Math.floor(x / 40), 11) * 70;
      ctx.lineTo(x, VIEW_H - hgt); ctx.lineTo(x + 40, VIEW_H - hgt);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2030';
    ctx.font = 'bold 34px Stardust, sans-serif';
    ctx.fillText('해가 떴다 — 구슬은 모두 제자리로!', VIEW_W / 2, 140);
    ctx.font = '19px Stardust, sans-serif';
    ctx.fillText(`모은 엽전 ${this.coins}닢 · 소원 구슬 ${this.orbs}/2`, VIEW_W / 2, 190);
    ctx.font = '16px Stardust, sans-serif';
    ctx.fillText('두리의 정식 도깨비 승급 심사는… 다음 이야기에서!', VIEW_W / 2, 230);
    ctx.font = 'bold 18px Stardust, sans-serif';
    ctx.fillText('플레이해 주셔서 감사합니다!', VIEW_W / 2, 290);
    if (this.endT > 2) {
      ctx.fillStyle = `rgba(58,32,48,${0.5 + Math.sin(this.time * 3) * 0.4})`;
      ctx.font = '15px Stardust, sans-serif';
      ctx.fillText('Z/Space — 타이틀로', VIEW_W / 2, 340);
    }
    ctx.textAlign = 'left';
  },
};

// ===== 메인 루프 (고정 타임스텝) =====
let _last = 0, _acc = 0;
function frame(tms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (tms - (_last || tms)) / 1000);
  _last = tms;
  _acc += dt;
  let n = 0;
  while (_acc >= STEP && n < 5) {
    Game.tick(STEP);
    Input.clear();
    Mouse.clear();
    _acc -= STEP; n++;
  }
  Game.render();
}

// 커스텀 폰트 로드 (캔버스가 확실히 쓰도록 FontFace API로) — 로드되면 다음 프레임부터 적용
try {
  const _ff = new FontFace('Stardust', "url(assets/pfstardust.ttf)");
  _ff.load().then(f => document.fonts.add(f)).catch(() => {});
} catch (e) {}

Input.init();
Mouse.init(canvas);
SpriteBank.load();
requestAnimationFrame(frame);

// 테스트/디버그용
window.GAME = Game;
Game.step = function (n) { for (let i = 0; i < n; i++) { Game.tick(STEP); Input.clear(); } };
