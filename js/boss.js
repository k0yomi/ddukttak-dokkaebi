'use strict';
// ===== 보스 =====
function groundYBelow(lvl, x, fromY) {
  let ty = Math.floor(fromY / TILE);
  const tx = Math.floor(x / TILE);
  while (ty < lvl.h && tileAt(lvl, tx, ty) !== 1) ty++;
  return ty * TILE;
}

// --- 왕탈 (챕터 1 미니보스) ---
class MaskBoss extends Enemy {
  constructor(x, y) {
    super(x - 14, y, 56, 52);
    this.hp = this.maxhp = 22;
    this.massive = true;
    this.bossName = '왕탈';
    this.bossTitle = '들뜬 축제의 가면';
    this.active = false;
    this.homeY = y;
    this.state = 'hover'; this.st = 1.4; this.cycle = 0;
    this.loot = 8;
    this.phased = false; this.spin = 0; this.rageFire = 0; // 2페이즈 전환·탄막
  }
  get phase2() { return this.hp <= this.maxhp / 2; }
  hurt(dmg, dir, game) {
    if (this.state === 'rage') return; // 분노(탄막) 중에는 무적
    super.hurt(dmg, dir, game);
  }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt;
    const p = game.player;
    if (!this.active) { this.y = this.homeY + Math.sin(this.t * 1.5) * 6; return; }
    // HP 절반 → 2페이즈 돌입: 화면 흔들림 + 5초 탄막
    if (!this.phased && this.hp <= this.maxhp / 2) {
      this.phased = true; this.state = 'rage'; this.st = 5.0;
      this.rageFire = 0.5; this.spin = rand(0, Math.PI * 2);
      Cam.shake = Math.max(Cam.shake, 2.4); FX.stop(0.25); SFX.play('roar');
    }
    this.st -= dt;
    const speed = this.phase2 ? 1.45 : 1;
    switch (this.state) {
      case 'rage': {
        // 아레나 중앙 위로 떠서 부르르 떨며 탄막 발사 (동방풍 회전 링)
        const arenaCx = (lvl.w * TILE) / 2;
        this.x += (arenaCx - this.w / 2 - this.x) * Math.min(1, 3 * dt);
        this.y = (this.homeY - 6) + Math.sin(this.t * 8) * 4;
        Cam.shake = Math.max(Cam.shake, 0.5);
        this.spin += dt * 1.7;
        this.rageFire -= dt;
        if (this.rageFire <= 0) {
          this.rageFire = 0.18; // 촘촘하게
          const cx = this.x + this.w / 2, cy = this.y + this.h / 2, n = 9;
          for (let k = 0; k < n; k++) {
            const a = this.spin + k * (Math.PI * 2 / n);
            const b = new Ember(cx, cy, Math.cos(a) * 165, Math.sin(a) * 165, 0);
            b.danmaku = true; game.projs.push(b);
          }
          if (Math.floor(this.st * 6) % 3 === 0) { // 가끔 조준탄
            const pa = Math.atan2((p.y + p.h / 2) - cy, (p.x + p.w / 2) - cx);
            const b2 = new Ember(cx, cy, Math.cos(pa) * 220, Math.sin(pa) * 220, 0); b2.danmaku = true; game.projs.push(b2);
          }
          SFX.play('talk');
        }
        if (this.st <= 0) { this.state = 'hover'; this.st = 0.5; }
        break;
      }
      case 'hover': {
        const tx = p.x + p.w / 2 - this.w / 2;
        this.x += (tx - this.x) * Math.min(1, 2.4 * speed * dt);
        this.y = this.homeY + Math.sin(this.t * 2) * 10;
        if (this.st <= 0) {
          this.cycle++;
          if (this.cycle % 2 === 0) { // 부채꼴 불씨
            const n = this.phase2 ? 7 : 5;
            const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
            const base = Math.atan2((p.y + p.h / 2) - cy, (p.x + p.w / 2) - cx);
            for (let i = 0; i < n; i++) {
              const a = base + (i - (n - 1) / 2) * 0.3;
              game.projs.push(new Ember(cx, cy, Math.cos(a) * 230, Math.sin(a) * 230, 0));
            }
            SFX.play('swing');
            this.state = 'hover'; this.st = this.phase2 ? 1.1 : 1.6;
          } else {
            this.state = 'tele'; this.st = 0.5;
            this.lockX = p.x + p.w / 2;
          }
        }
        break;
      }
      case 'tele':
        this.x += (this.lockX - this.w / 2 - this.x) * Math.min(1, 8 * dt);
        this.x += rand(-1.5, 1.5);
        if (this.st <= 0) { this.state = 'slam'; this.vy = 0; }
        break;
      case 'slam':
        this.vy = Math.min(this.vy + 3000 * dt, 950);
        this.y += this.vy * dt;
        if (this.y + this.h >= groundYBelow(lvl, this.x + this.w / 2, this.y)) {
          this.y = groundYBelow(lvl, this.x + this.w / 2, this.y) - this.h;
          this.state = 'landed'; this.st = this.phase2 ? 0.7 : 0.95;
          Cam.shake = 1.4; SFX.play('boom');
          FX.burst(this.x + this.w / 2, this.y + this.h, '#f2e3c2', 16, { speed: 240 });
          const gy = this.y + this.h;
          game.projs.push(new Ember(this.x - 6, gy - 10, -240, 0, 0, true));
          game.projs.push(new Ember(this.x + this.w + 6, gy - 10, 240, 0, 0, true));
          if (this.phase2) { // 2페이즈: 내려찍을 때 양옆으로 구슬 3개씩 부채꼴
            const cx = this.x + this.w / 2, cy = gy - 16;
            for (let k = 0; k < 3; k++) {
              const vx = 235 - k * 25, vy = -30 - k * 70;
              const r = new Ember(cx, cy, vx, vy, 0); r.danmaku = true; game.projs.push(r);
              const l = new Ember(cx, cy, -vx, vy, 0); l.danmaku = true; game.projs.push(l);
            }
            SFX.play('orb');
          }
        }
        break;
      case 'landed':
        if (this.st <= 0) this.state = 'rise';
        break;
      case 'rise':
        this.y -= 280 * dt;
        if (this.y <= this.homeY) { this.y = this.homeY; this.state = 'hover'; this.st = this.phase2 ? 1.0 : 1.6; }
        break;
    }
  }
  die(game) {
    this.dead = true;
    SFX.play('roar');
    Cam.shake = 2; FX.stop(0.25);
    FX.burst(this.x + this.w / 2, this.y + this.h / 2, '#ffeaa8', 30, { speed: 320, life: 1 });
    dropLoot(game, this.x + this.w / 2, this.y + this.h / 2, this.loot);
    game.onMiniDead();
  }
  draw(ctx) {
    const name = this.phase2 ? 'mask_p2' : 'mask';        // 2페이즈부터 모습 변경(이미지 교체 가능)
    const rageTint = this.phase2 && !ImgSet.has('mask_p2'); // 전용 이미지 없으면 코드가면에 분노색
    let saved = false;
    if (this.hurtT > 0) { ctx.save(); ctx.filter = 'brightness(1.9)'; saved = true; }
    else if (rageTint) { ctx.save(); ctx.filter = 'hue-rotate(-35deg) saturate(1.8) brightness(1.05)'; saved = true; }
    drawSprite(ctx, name, 'idle', this.t, this, false);
    if (saved) ctx.restore();
    const lvl = window.GAME && GAME.level;
    if (this.state === 'tele' && lvl) { // 착지 지점 경고
      ctx.fillStyle = `rgba(255,90,74,${0.4 + Math.sin(this.t * 24) * 0.25})`;
      ctx.fillRect(this.x + this.w / 2 - 26, groundYBelow(lvl, this.x + this.w / 2, this.y) - 6, 52, 6);
    }
  }
}

// --- 장승 수문장 (챕터 2 보스) ---
class JangBoss extends Enemy {
  constructor(x, y) {
    super(x, y + TILE - 118, 60, 118);
    this.hp = this.maxhp = 55;
    this.massive = true;
    this.bossName = '장승 수문장';
    this.bossTitle = '잠들지 않는 문지기';
    this.active = false;
    this.state = 'idle'; this.st = 1.2;
    this.lastPat = ''; this.pending = [];
    this.face = -1;
    this.loot = 12;
  }
  get phase2() { return this.hp <= this.maxhp / 2; }
  // 접촉 판정은 지면 쪽 아래 절반만 — 낮은 발판(row13) 위에 서면 돌진을 피할 수 있게
  hitRect() {
    const sweepH = 52;
    return { x: this.x + 6, y: this.y + this.h - sweepH, w: this.w - 12, h: sweepH };
  }
  pick(game) {
    const pats = ['charge', 'slam', 'spit'].filter(p => p !== this.lastPat);
    const pat = pats[irand(0, pats.length - 1)];
    this.lastPat = pat;
    const p = game.player;
    this.face = Math.sign((p.x + p.w / 2) - (this.x + this.w / 2)) || -1;
    if (pat === 'charge') { this.state = 'tele'; this.st = 0.5; }
    if (pat === 'slam') {
      this.state = 'air';
      this.vy = -640;
      this.vx = clamp(((p.x + p.w / 2) - (this.x + this.w / 2)) * 1.4, -300, 300);
      SFX.play('jump');
    }
    if (pat === 'spit') {
      this.state = 'spit'; this.st = 1.2;
      SFX.play('roar');
      const cx = this.x + this.w / 2, cy = this.y + 30;
      for (let i = 0; i < 3; i++) {
        this.pending.push({
          t: 0.25 * i + 0.2, fn: () => {
            const px = game.player.x + game.player.w / 2;
            const vx = clamp((px - cx) * rand(0.7, 1.1), -300, 300);
            game.projs.push(new Ember(cx, cy, vx, -340, 760));
          }
        });
      }
      // 등불혼 소환 (최대 1, 2페이즈 2)
      const wisps = game.enemies.filter(e => e instanceof Wisp && !e.dead).length;
      if (wisps < (this.phase2 ? 2 : 1)) {
        this.pending.push({ t: 0.6, fn: () => { game.enemies.push(new Wisp(this.x + this.w / 2 - 13 + this.face * -90, this.y - 20)); SFX.play('orb'); } });
      }
    }
  }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt;
    if (!this.active) return;
    this.st -= dt;
    for (const pd of this.pending) { pd.t -= dt; if (pd.t <= 0 && !pd.done) { pd.done = true; pd.fn(); } }
    this.pending = this.pending.filter(pd => !pd.done);
    this.telegraph = this.state === 'tele';
    const spd = this.phase2 ? 390 : 310;
    switch (this.state) {
      case 'idle':
        this.vx = 0;
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (this.st <= 0) this.pick(game);
        break;
      case 'tele':
        this.vx = 0;
        this.x += rand(-1.5, 1.5);
        if (this.st <= 0) { this.state = 'charge'; SFX.play('dash'); }
        break;
      case 'charge':
        this.vx = this.face * spd;
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (Math.random() < 0.5) FX.burst(this.x + (this.face > 0 ? 0 : this.w), this.y + this.h, '#8a6248', 1, { speed: 70, up: 60 });
        if (this.hitWall) {
          this.state = 'stun'; this.st = 1.3;
          Cam.shake = 1.6; SFX.play('boom');
          FX.burst(this.x + (this.face > 0 ? this.w : 0), this.y + 30, '#c8a060', 14, { speed: 200 });
        }
        break;
      case 'stun':
        this.vx = 0;
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (this.st <= 0) { this.state = 'idle'; this.st = this.phase2 ? 0.6 : 1.0; }
        break;
      case 'air':
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (this.onGround && this.vy === 0) {
          this.state = 'recover'; this.st = 0.8;
          Cam.shake = 1.8; SFX.play('boom');
          const gy = this.y + this.h;
          FX.burst(this.x + this.w / 2, gy, '#c8a060', 20, { speed: 280 });
          game.projs.push(new Ember(this.x - 6, gy - 10, -260, 0, 0, true));
          game.projs.push(new Ember(this.x + this.w + 6, gy - 10, 260, 0, 0, true));
          if (this.phase2) {
            this.pending.push({ t: 0.35, fn: () => {
              game.projs.push(new Ember(this.x - 6, gy - 10, -260, 0, 0, true));
              game.projs.push(new Ember(this.x + this.w + 6, gy - 10, 260, 0, 0, true));
            } });
          }
        }
        break;
      case 'recover':
        this.vx = 0;
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (this.st <= 0) { this.state = 'idle'; this.st = this.phase2 ? 0.5 : 0.9; }
        break;
      case 'spit':
        this.vx = 0;
        this.gravity(dt); moveEntity(this, lvl, dt, { oneWay: false });
        if (this.st <= 0) { this.state = 'idle'; this.st = this.phase2 ? 0.6 : 1.1; }
        break;
    }
  }
  die(game) {
    this.dead = true;
    SFX.play('roar');
    Cam.shake = 2.4; FX.stop(0.35);
    FX.burst(this.x + this.w / 2, this.y + this.h / 2, '#ffeaa8', 40, { speed: 360, life: 1.2 });
    dropLoot(game, this.x + this.w / 2, this.y + this.h / 2, this.loot);
    game.onBossDead();
  }
  draw(ctx) {
    // 돌진 중엔 별도 스프라이트(jang_charge) — 이미지 교체 가능, 없으면 jang
    const charging = this.state === 'charge' || this.state === 'tele';
    const name = (charging && ImgSet.has('jang_charge')) ? 'jang_charge' : 'jang';
    if (this.hurtT > 0) { ctx.save(); ctx.filter = 'brightness(1.8)'; }
    drawSprite(ctx, name, 'idle', this.t, this, this.face < 0);
    if (this.hurtT > 0) ctx.restore();
    if (this.state === 'tele') {
      ctx.fillStyle = '#ffd866'; ctx.font = 'bold 22px Stardust, sans-serif';
      ctx.fillText('!', this.x + this.w / 2 - 4, this.y - 10);
    }
  }
}
