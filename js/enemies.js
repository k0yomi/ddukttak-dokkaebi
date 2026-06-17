'use strict';
// ===== 적 · 소품 · 픽업 =====
class Enemy {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.vx = 0; this.vy = 0;
    this.hp = 2; this.dead = false; this.hurtT = 0;
    this.t = rand(0, 9); this.face = -1;
    this.contactDmg = 1; this.loot = 2;
  }
  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  hitRect() { return this.rect(); } // 플레이어에게 닿는 접촉 판정(기본=몸 전체)
  hurt(dmg, dir, game) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurtT = 0.22;
    if (!this.massive) { this.vx = dir * 230; this.vy = Math.min(this.vy, -130); } // 확실한 넉백 + 살짝 띄움
    FX.burst(this.x + this.w / 2, this.y + this.h / 2, '#ffd866', 8, { speed: 200 });
    if (this.hp <= 0) this.die(game);
  }
  die(game) {
    this.dead = true;
    SFX.play('break');
    FX.burst(this.x + this.w / 2, this.y + this.h / 2, '#f2e3c2', 14, { speed: 220 });
    dropLoot(game, this.x + this.w / 2, this.y + this.h / 2, this.loot);
  }
  gravity(dt) {
    this.vy = Math.min(this.vy + 2000 * dt, 600);
  }
}

// 처치 보상: 엽전 + 가끔 무/통닭
function dropLoot(game, x, y, n) {
  for (let i = 0; i < n; i++) game.pickups.push(new Pickup(x, y, 'coin', true));
  const r = Math.random();
  if (r < 0.1) game.pickups.push(new Pickup(x, y, 'radish', true));
  else if (r < 0.13) game.pickups.push(new Pickup(x, y, 'chicken', true));
}

class Pickup {
  constructor(x, y, kind, pop = false) {
    this.kind = kind;
    this.w = kind === 'coin' ? 16 : 22; this.h = this.w;
    this.x = x - this.w / 2; this.y = y - this.h / 2;
    this.vx = pop ? rand(-130, 130) : 0;
    this.vy = pop ? rand(-280, -130) : 0;
    this.t = rand(0, 9); this.ttl = 12; this.dead = false;
    this.grounded = !pop;
  }
  update(dt, lvl, game) {
    this.t += dt; this.ttl -= dt;
    if (this.ttl <= 0) { this.dead = true; return; }
    const p = game.player;
    const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
    const dy = (p.y + p.h / 2) - (this.y + this.h / 2);
    const d2 = dx * dx + dy * dy;
    if (d2 < 90 * 90) { // 자석
      this.vx += Math.sign(dx) * 900 * dt;
      this.vy += Math.sign(dy) * 900 * dt;
      this.vx = clamp(this.vx, -350, 350); this.vy = clamp(this.vy, -350, 350);
      this.x += this.vx * dt; this.y += this.vy * dt;
    } else if (!this.grounded) {
      this.vy = Math.min(this.vy + 1400 * dt, 500);
      this.vx *= (1 - 2 * dt);
      moveEntity(this, lvl, dt);
      if (this.onGround) { this.vx = 0; this.vy = 0; }
    } else {
      this.y += Math.sin(this.t * 3) * 6 * dt; // 둥실
    }
    if (rectHit(this.rect(), p.rect())) this.collect(game);
  }
  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  collect(game) {
    this.dead = true;
    if (this.kind === 'coin') { game.coins++; SFX.play('coin'); FX.text(this.x, this.y, '+1', '#ffd866'); }
    if (this.kind === 'radish') {
      game.player.hp = Math.min(PT.MAX_HP, game.player.hp + 1);
      SFX.play('heal'); FX.text(this.x, this.y - 6, '무! 체력 +1', '#bfe8c5', true);
    }
    if (this.kind === 'chicken') {
      game.player.hp = PT.MAX_HP;
      SFX.play('heal'); FX.text(this.x, this.y - 6, '통닭!! 전체 회복!', '#ffc06a', true);
    }
  }
  draw(ctx) { drawSprite(ctx, this.kind, 'idle', this.t, this, false); }
}

// 항아리 (소품)
class Pot extends Enemy {
  constructor(x, y) { super(x, y + 6, 26, 26); this.hp = 1; this.contactDmg = 0; this.loot = irand(2, 3); }
  update() {}
  die(game) {
    this.dead = true;
    SFX.play('break');
    FX.burst(this.x + this.w / 2, this.y + this.h / 2, '#a9714b', 12, { speed: 200 });
    if (Math.random() < 0.5) FX.text(this.x + this.w / 2, this.y - 8, '뚝딱!', '#ffd866', true);
    dropLoot(game, this.x + this.w / 2, this.y, this.loot);
  }
  draw(ctx) { drawSprite(ctx, 'pot', 'idle', this.t, this, false); }
}

// 항아리 도깨비 (굴러다니며 플레이어 추격)
class Walker extends Enemy {
  constructor(x, y) { super(x, y + 2, 28, 30); this.hp = 2; this.dir = -1; this.roll = 0; }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt;
    if (this.hurtT > 0) { this.gravity(dt); moveEntity(this, lvl, dt); return; }
    const p = game.player;
    const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
    const near = Math.abs(dx) < 300 && Math.abs((p.y + p.h) - (this.y + this.h)) < 90;
    if (near) this.dir = Math.sign(dx) || this.dir; // 플레이어 쪽으로 굴러옴
    this.vx = this.dir * (near ? 150 : 72);          // 추격 시 빠르게 굴림
    this.gravity(dt);
    moveEntity(this, lvl, dt);
    if (this.hitWall) this.dir *= -1;
    if (this.onGround) {
      const aheadX = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
      const tx = Math.floor(aheadX / TILE), ty = Math.floor((this.y + this.h + 4) / TILE);
      const ahead = tileAt(lvl, tx, ty);
      if (ahead === 0 || ahead === 3) this.dir *= -1; // 낭떠러지·가시 앞에서 회전
      this.roll += this.vx * dt / 13;                 // 구르는 회전
    }
    this.face = this.dir;
  }
  draw(ctx) {
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(this.roll); ctx.translate(-cx, -cy);
    drawSprite(ctx, 'walker', 'idle', this.t, this, this.face < 0);
    ctx.restore();
  }
}

// 제기 (점프 추적)
class Hopper extends Enemy {
  constructor(x, y) { super(x, y + 4, 24, 28); this.hp = 2; this.timer = rand(0.2, 0.5); }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt;
    if (this.hurtT > 0) { this.gravity(dt); moveEntity(this, lvl, dt); return; } // 넉백 중 AI 정지
    this.gravity(dt);
    if (this.onGround) {
      this.vx *= (1 - 8 * dt);
      this.timer -= dt;
      const p = game.player;
      if (this.timer <= 0 && Math.abs(p.x - this.x) < 380 && this.hurtT <= 0) {
        this.timer = rand(0.4, 0.7);   // 더 짧은 텀으로 자주 뜀
        this.vy = -380;
        this.vx = Math.sign(p.x - this.x) * 175;
        this.face = Math.sign(p.x - this.x) || 1;
      }
    }
    moveEntity(this, lvl, dt);
  }
  draw(ctx) { drawSprite(ctx, 'hopper', 'idle', this.t, this, this.face < 0); }
}

// 등불혼 (부유 + 불씨 투척)
class Wisp extends Enemy {
  constructor(x, y) { super(x, y, 26, 30); this.hp = 2; this.ax = x; this.ay = y; this.shootT = rand(0.6, 1.6); this.contactDmg = 1; }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt;
    this.x = this.ax + Math.sin(this.t * 1.3) * 40;
    this.y = this.ay + Math.sin(this.t * 2.1) * 16;
    this.shootT -= dt;
    const p = game.player;
    const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
    const dy = (p.y + p.h / 2) - (this.y + this.h / 2);
    if (this.shootT <= 0 && dx * dx + dy * dy < 520 * 520) {
      this.shootT = 1.5;
      const vx = clamp(dx * 0.9, -240, 240);
      game.projs.push(new Ember(this.x + this.w / 2, this.y + this.h / 2, vx, -200, 700));
      SFX.play('swing');
    }
  }
  draw(ctx) { drawSprite(ctx, 'wisp', 'idle', this.t, this, false); }
}

// 목마 (돌진)
class Charger extends Enemy {
  constructor(x, y) { super(x, y + 2, 44, 32); this.hp = 3; this.state = 'idle'; this.st = 0; this.loot = 3; }
  update(dt, lvl, game) {
    this.t += dt; this.hurtT -= dt; this.st -= dt;
    const p = game.player;
    this.telegraph = this.state === 'tele';
    if (this.state === 'idle') {
      this.vx = 0;
      const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
      if (Math.abs(dx) < 340 && Math.abs((p.y + p.h) - (this.y + this.h)) < 56) {
        this.state = 'tele'; this.st = 0.45;
        this.face = Math.sign(dx) || 1;
      }
    } else if (this.state === 'tele') {
      this.vx = 0;
      this.x += rand(-1, 1); // 부르르
      if (this.st <= 0) { this.state = 'charge'; SFX.play('dash'); }
    } else if (this.state === 'charge') {
      this.vx = this.face * 330;
      if (this.hitWall) { this.state = 'stun'; this.st = 0.9; Cam.shake = Math.max(Cam.shake, 0.7); SFX.play('boom'); }
    } else if (this.state === 'stun') {
      this.vx = 0;
      if (this.st <= 0) this.state = 'idle';
    }
    this.gravity(dt);
    moveEntity(this, lvl, dt);
    if (this.state === 'charge' && this.onGround && Math.random() < 0.4)
      FX.burst(this.x + (this.face > 0 ? 0 : this.w), this.y + this.h, '#b08350', 1, { speed: 60, up: 50 });
  }
  draw(ctx) {
    drawSprite(ctx, 'charger', this.state === 'charge' ? 'run' : 'idle', this.t, this, this.face < 0);
    if (this.state === 'tele') { ctx.fillStyle = '#ffd866'; ctx.font = 'bold 16px Stardust, sans-serif'; ctx.fillText('!', this.x + this.w / 2 - 3, this.y - 8); }
  }
}

// 불씨 (적 투사체) — 방망이로 쳐낼 수 있음
class Ember {
  constructor(x, y, vx, vy, grav = 0, groundwave = false) {
    this.x = x - 7; this.y = y - 7; this.w = 14; this.h = groundwave ? 22 : 14;
    this.vx = vx; this.vy = vy; this.grav = grav;
    this.groundwave = groundwave;
    this.t = 0; this.dead = false;
  }
  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  update(dt, lvl, game) {
    this.t += dt;
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.groundwave) {
      // 바닥에 붙어 진행
      const ty = Math.floor((this.y + this.h + 4) / TILE);
      const tx = Math.floor((this.x + this.w / 2) / TILE);
      if (tileAt(lvl, tx, ty) !== 1) this.y += 120 * dt; else this.y = ty * TILE - this.h;
      if (solidAt(lvl, Math.floor((this.x + (this.vx > 0 ? this.w + 2 : -2)) / TILE), Math.floor((this.y + this.h / 2) / TILE))) this.pop();
    } else if (rectTouchesTile(lvl, this.rect(), 1)) this.pop();
    if (this.t > (this.danmaku ? 5 : 4)) this.dead = true;
    if (!this.danmaku) // 탄막은 수가 많아 잔파티클 생략(성능)
      FX.parts.push({ x: this.x + this.w / 2, y: this.y + this.h / 2, vx: 0, vy: -20, life: 0.2, t: 0, color: this.groundwave ? 'rgba(255,120,80,.5)' : 'rgba(158,199,255,.5)', r: 5, grav: 0 });
  }
  pop() {
    this.dead = true;
    FX.burst(this.x + 7, this.y + 7, this.danmaku ? '#ff9ad8' : (this.groundwave ? '#ff7a5a' : '#9ec7ff'), this.danmaku ? 4 : 6, { speed: 110 });
  }
  draw(ctx) {
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    if (this.danmaku) {
      ctx.fillStyle = 'rgba(255,140,220,.35)';
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff7ad8'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe0f4'; ctx.beginPath(); ctx.arc(cx - 1, cy - 1, 2, 0, 7); ctx.fill();
      return;
    }
    ctx.fillStyle = this.groundwave ? '#ff7a5a' : '#9ec7ff';
    ctx.beginPath();
    ctx.arc(cx, cy, this.groundwave ? 10 : 7, 0, 7);
    ctx.fill();
  }
}

// NPC (벼리·너구리)
class Npc {
  constructor(x, y, who) {
    this.who = who;
    this.w = 28; this.h = who === 'byeori' ? 44 : 26;
    this.x = x + 2; this.y = y + TILE - this.h;
    this.t = rand(0, 9);
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    // 벼리만 숨쉬듯 위아래로 살짝 흔들림
    const bob = this.who === 'byeori' ? Math.sin(this.t * 2) * 1 : 0;
    const oy = this.y; this.y += bob;
    drawSprite(ctx, this.who, 'idle', this.t, this, false);
    this.y = oy;
  }
}
