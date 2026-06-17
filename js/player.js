'use strict';
// ===== 플레이어 (두리) — 조작감 튜닝 상수 =====
const PT = {
  RUN: 230, ACC: 2600, DEC: 3200, AIR_ACC: 1700,
  JUMP_V: 560, G_UP: 1500, G_DOWN: 2200, MAX_FALL: 620,
  COYOTE: 0.1, BUFFER: 0.12, CUT: 0.45,
  DASH_V: 560, DASH_T: 0.14, DASH_CD: 0.4,
  ATK_CD: 0.3, ATK_T: 0.15, ATK_W: 60, ATK_H: 40,
  POGO_V: 430, HURT_LOCK: 0.22, INV_T: 1.2,
  KB_X: 240, KB_Y: 280, MAX_HP: 5,
  VIS: 1.55, // 시각 배율: 히트박스(충돌)는 그대로, 그림만 크게 보이게
};

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 22; this.h = 28;
    this.vx = 0; this.vy = 0; this.face = 1;
    this.onGround = false; this.dead = false;
    this.hp = PT.MAX_HP;
    this.canDash = false;       // 챕터 2에서 해금
    this.coyote = 0; this.buf = 0; this.jumpCut = false;
    this.atkCd = 0; this.atkT = 0; this.atkDir = 'side'; this.atkHitDone = false;
    this.dashT = 0; this.dashCd = 0; this.dashDir = 1;
    this.hurtT = 0; this.invT = 0;
    this.t = 0; this.swing = 0; this.extLock = false;
    this.atkAng = 0;                          // 공격 조준 각도(마우스 방향)
    this.airJumps = 1; this.maxAirJumps = 1;  // 더블점프(공중 1회)
  }

  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

  // 조준 방향으로 휘두르는 근접 판정 (커서 쪽으로 살짝 뻗은 박스)
  attackRect() {
    if (this.atkT <= 0) return null;
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    const reach = 34;
    const ax = cx + Math.cos(this.atkAng) * reach;
    const ay = cy + Math.sin(this.atkAng) * reach;
    const w = PT.ATK_W, h = PT.ATK_W * 0.85;
    return { x: ax - w / 2, y: ay - h / 2, w, h };
  }

  pogo() {
    this.vy = -PT.POGO_V;
    this.dashCd = 0;            // 포고로 대시 리셋
    this.airJumps = this.maxAirJumps; // 포고로 더블점프도 리셋
    this.atkT = 0; this.atkCd = 0.12;
    SFX.play('pogo');
  }

  update(dt, lvl, game) {
    this.t += dt;
    if (this.dead) { this.vy = Math.min(this.vy + PT.G_DOWN * dt, PT.MAX_FALL); this.y += this.vy * dt; return; }

    this.coyote -= dt; this.buf -= dt;
    this.atkCd -= dt; this.atkT -= dt;
    this.dashCd -= dt; this.hurtT -= dt; this.invT -= dt;

    const locked = this.extLock || this.hurtT > 0;
    const dir = locked ? 0 : (Input.h('right') ? 1 : 0) - (Input.h('left') ? 1 : 0);
    if (dir) this.face = dir;

    // --- 대시 ---
    if (!locked && this.canDash && Input.p('dash') && this.dashCd <= 0 && this.dashT <= 0) {
      this.dashT = PT.DASH_T; this.dashCd = PT.DASH_CD;
      this.dashDir = dir || this.face;
      this.vy = 0;
      SFX.play('dash');
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.dashDir * PT.DASH_V;
      this.vy = 0;
      moveEntity(this, lvl, dt);
      FX.parts.push({ x: this.x + this.w / 2, y: this.y + this.h / 2, vx: 0, vy: 0, life: 0.25, t: 0, color: 'rgba(138,184,255,.7)', r: 10, grav: 0 });
      this.checkSpikes(lvl, game);
      return;
    }

    // --- 좌우 이동 ---
    const acc = this.onGround ? PT.ACC : PT.AIR_ACC;
    if (dir) {
      this.vx += dir * acc * dt;
      this.vx = clamp(this.vx, -PT.RUN, PT.RUN);
    } else if (this.hurtT <= 0) {
      const d = PT.DEC * dt;
      if (Math.abs(this.vx) <= d) this.vx = 0; else this.vx -= Math.sign(this.vx) * d;
    }

    // --- 아래키로 단방향 발판 내려오기 ---
    if (!locked && this.onGround && Input.h('down') && this.standingOnOneWay(lvl)) {
      this._dropT = 0.16;
    }
    // --- 점프 (버퍼 + 코요테 + 가변 + 더블점프) ---
    if (!locked && Input.p('jump')) this.buf = PT.BUFFER;
    if (this.buf > 0) {
      if (this.onGround || this.coyote > 0) {
        // 단방향 아래로 내려가기 (↓+점프)
        if (this.onGround && Input.h('down') && this.standingOnOneWay(lvl)) {
          this._dropT = 0.15;
        } else {
          this.vy = -PT.JUMP_V;
          SFX.play('jump');
          FX.burst(this.x + this.w / 2, this.y + this.h, '#cbb', 4, { speed: 60, up: 10, life: 0.3 });
        }
        this.buf = 0; this.coyote = 0; this.jumpCut = false;
      } else if (this.airJumps > 0) {
        // 공중 더블점프
        this.vy = -PT.JUMP_V * 0.92; this.airJumps--; this.buf = 0; this.jumpCut = false;
        SFX.play('jump');
        FX.burst(this.x + this.w / 2, this.y + this.h, '#9ec7ff', 10, { speed: 150, up: 0, life: 0.35, grav: 140, r: 3 });
      }
    }
    if (this._dropT > 0) { this._dropT -= dt; this.dropThrough = true; } else this.dropThrough = false;
    if (!locked && !Input.h('jump') && this.vy < 0 && !this.jumpCut) {
      this.vy *= PT.CUT; this.jumpCut = true;
    }

    // --- 중력 ---
    this.vy += (this.vy < 0 ? PT.G_UP : PT.G_DOWN) * dt;
    this.vy = Math.min(this.vy, PT.MAX_FALL);

    // --- 공격 (마우스 왼쪽 버튼, 커서 방향으로 조준) ---
    const wantAtk = Mouse.pressed || Input.p('attack');
    if (!locked && wantAtk && this.atkCd <= 0 && this.atkT <= 0) {
      this.atkCd = PT.ATK_CD; this.atkT = PT.ATK_T; this.swing++;
      const ps = Cam.worldToScreen(this.x + this.w / 2, this.y + this.h / 2);
      let ang;
      if (Mouse.down || Mouse.pressed) ang = Math.atan2(Mouse.y - ps.y, Mouse.x - ps.x);
      else ang = Input.h('up') ? -Math.PI / 2 : (Input.h('down') && !this.onGround ? Math.PI / 2 : (this.face >= 0 ? 0 : Math.PI));
      this.atkAng = ang;
      const PI = Math.PI;
      if (ang > PI * 0.30 && ang < PI * 0.70) this.atkDir = 'down';
      else if (ang < -PI * 0.30 && ang > -PI * 0.70) this.atkDir = 'up';
      else this.atkDir = 'side';
      if (Math.abs(Math.cos(ang)) > 0.2) this.face = Math.cos(ang) >= 0 ? 1 : -1;
      SFX.play('swing');
    }

    moveEntity(this, lvl, dt);
    if (this.onGround) { this.coyote = PT.COYOTE; this.airJumps = this.maxAirJumps; }

    this.checkSpikes(lvl, game);
  }

  standingOnOneWay(lvl) {
    const ty = Math.floor((this.y + this.h + 2) / TILE);
    for (let tx = Math.floor(this.x / TILE); tx <= Math.floor((this.x + this.w - 0.01) / TILE); tx++) {
      if (tileAt(lvl, tx, ty) === 1) return false;
    }
    for (let tx = Math.floor(this.x / TILE); tx <= Math.floor((this.x + this.w - 0.01) / TILE); tx++) {
      if (tileAt(lvl, tx, ty) === 2) return true;
    }
    return false;
  }

  checkSpikes(lvl, game) {
    // 아래공격 중이면 가시 포고 (공중일 때만)
    const ar = this.attackRect();
    if (ar && this.atkDir === 'down' && !this.onGround && rectTouchesTile(lvl, ar, 3)) {
      this.pogo();
      FX.burst(this.x + this.w / 2, this.y + this.h, '#c8d0e0', 6, { speed: 120 });
      return;
    }
    if (this.invT <= 0 && rectTouchesTile(lvl, this.rect(), 3)) {
      game.hurtPlayer(1, this.x + this.w / 2 + (this.face > 0 ? 40 : -40));
    }
  }

  knockback(fromX) {
    const d = (this.x + this.w / 2) < fromX ? -1 : 1;
    this.vx = d * PT.KB_X;
    this.vy = -PT.KB_Y;
    this.hurtT = PT.HURT_LOCK;
    this.invT = PT.INV_T;
    this.dashT = 0; this.atkT = 0;
  }

  anim() {
    if (this.dead || this.hurtT > 0) return 'hurt';
    if (this.dashT > 0) return 'dash';
    if (this.atkT > 0) return 'attack';
    if (!this.onGround) return this.vy < 0 ? 'jump' : 'fall';
    return Math.abs(this.vx) > 20 ? 'run' : 'idle';
  }

  draw(ctx) {
    if (this.invT > 0 && !this.dead && Math.floor(this.invT * 12) % 2 === 0) return; // 무적 깜빡임
    // 발 기준으로 시각만 확대 (히트박스는 그대로 → 충돌/공격 판정 안 바뀜)
    const S = PT.VIS, fx = this.x + this.w / 2, fy = this.y + this.h;
    ctx.save();
    ctx.translate(fx, fy); ctx.scale(S, S); ctx.translate(-fx, -fy);
    drawSprite(ctx, 'duri', this.anim(), this.t, this, this.face < 0);
    ctx.restore();
    // 공격 호 이펙트 (조준 방향) — 실제 사거리 기준(확대 안 함)
    const ar = this.attackRect();
    if (ar) {
      const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
      ctx.fillStyle = 'rgba(255,216,102,.38)';
      ctx.beginPath();
      ctx.arc(cx, cy, 54, this.atkAng - 0.85, this.atkAng + 0.85);
      ctx.lineTo(cx, cy);
      ctx.fill();
    }
  }
}
