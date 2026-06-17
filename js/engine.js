'use strict';
// ===== 기본 상수 =====
const TILE = 32, VIEW_W = 960, VIEW_H = 540, STEP = 1 / 60;

const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
// 결정적 해시 (배경 장식용)
const hash2 = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177 | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

// ===== 입력 =====
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyZ: 'jump',
  KeyJ: 'attack', KeyC: 'attack',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash',
  Enter: 'confirm', Escape: 'esc', KeyM: 'mute', KeyP: 'pause', KeyR: 'reset',
};
const Input = {
  held: {}, pressed: {},
  init() {
    addEventListener('keydown', e => {
      const a = KEYMAP[e.code];
      if (!a) return;
      if (['jump', 'left', 'right', 'up', 'down'].includes(a)) e.preventDefault();
      if (!this.held[a]) this.pressed[a] = true;
      this.held[a] = true;
      SFX.ensure();
    });
    addEventListener('keyup', e => {
      const a = KEYMAP[e.code];
      if (a) this.held[a] = false;
    });
    addEventListener('blur', () => { this.held = {}; });
  },
  p(a) { return !!this.pressed[a]; },
  h(a) { return !!this.held[a]; },
  clear() { this.pressed = {}; },
};

// ===== 마우스 (조준·공격) =====
const Mouse = {
  x: VIEW_W / 2, y: VIEW_H / 2, down: false, pressed: false,
  init(canvas) {
    const map = e => {
      const r = canvas.getBoundingClientRect();
      this.x = clamp((e.clientX - r.left) / r.width * VIEW_W, 0, VIEW_W);
      this.y = clamp((e.clientY - r.top) / r.height * VIEW_H, 0, VIEW_H);
    };
    canvas.addEventListener('mousemove', map);
    canvas.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); map(e);
      if (!this.down) this.pressed = true;
      this.down = true; SFX.ensure();
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.down = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('blur', () => { this.down = false; });
    // 터치(부스 태블릿)도 동일하게 — 누른 지점이 조준 + 공격
    const tmap = t => { const r = canvas.getBoundingClientRect(); this.x = clamp((t.clientX - r.left) / r.width * VIEW_W, 0, VIEW_W); this.y = clamp((t.clientY - r.top) / r.height * VIEW_H, 0, VIEW_H); };
    canvas.addEventListener('touchstart', e => { tmap(e.touches[0]); if (!this.down) this.pressed = true; this.down = true; SFX.ensure(); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', e => { tmap(e.touches[0]); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchend', e => { this.down = false; e.preventDefault(); }, { passive: false });
  },
  clear() { this.pressed = false; },
};

// ===== 카메라 (포커스 추적 + 줌 + 마우스 가장자리 패닝) =====
// BASE_ZOOM: 평상시 줌 배율. 클수록 화면 확대(맵 좁게 보임). 1=원본(맵 넓게).
const BASE_ZOOM = 1.0;
const Cam = {
  baseZoom: BASE_ZOOM,
  fx: 0, fy: 0, panX: 0, panY: 0, shake: 0, zoom: BASE_ZOOM,
  // 줌을 고려해 포커스(화면 중심 월드좌표)를 레벨 경계 안으로 클램프
  _clampFocus(fx, fy, lvl) {
    const vw = VIEW_W / this.zoom, vh = VIEW_H / this.zoom;
    const wpx = lvl.w * TILE, hpx = lvl.h * TILE;
    fx = wpx <= vw ? wpx / 2 : clamp(fx, vw / 2, wpx - vw / 2);
    fy = hpx <= vh ? hpx / 2 : clamp(fy, vh / 2, hpx - vh / 2);
    return [fx, fy];
  },
  snapTo(px, py, lvl) {
    this.zoom = this.baseZoom; this.panX = this.panY = 0;
    const [fx, fy] = this._clampFocus(px, py - 30, lvl);
    this.fx = fx; this.fy = fy;
  },
  update(dt, target, lvl) {
    this.zoom += (this.baseZoom - this.zoom) * Math.min(1, 8 * dt);
    // 마우스가 화면 가장자리(중앙 50% 밖)로 가면 그쪽으로 살짝 패닝 (화면상 ~72px 유지)
    const dz = 0.25, PAN = 72 / this.zoom;
    const mdx = (Mouse.x - VIEW_W / 2) / (VIEW_W / 2);
    const mdy = (Mouse.y - VIEW_H / 2) / (VIEW_H / 2);
    const tpx = (Math.abs(mdx) > dz ? (mdx - Math.sign(mdx) * dz) / (1 - dz) : 0) * PAN;
    const tpy = (Math.abs(mdy) > dz ? (mdy - Math.sign(mdy) * dz) / (1 - dz) : 0) * PAN * 0.55;
    const pk = Math.min(1, 4 * dt);
    this.panX += (tpx - this.panX) * pk;
    this.panY += (tpy - this.panY) * pk;
    let tfx = target.x + target.w / 2 + target.face * 36 + this.panX;
    let tfy = target.y + target.h / 2 - 40 + this.panY;
    const [cfx, cfy] = this._clampFocus(tfx, tfy, lvl);
    const k = 1 - Math.pow(0.001, dt); // 부드러운 추적
    this.fx += (cfx - this.fx) * k;
    this.fy += (cfy - this.fy) * k;
    this.shake = Math.max(0, this.shake - dt * 14);
  },
  // 보스전: 플레이어와 보스를 둘 다 화면에 담도록 (멀면 줌아웃, 가까우면 baseZoom)
  frameTwo(dt, p, q, lvl) {
    const ax = p.x + p.w / 2, ay = p.y + p.h / 2, bx = q.x + q.w / 2, by = q.y + q.h / 2;
    const spanX = Math.abs(ax - bx) + 360; // 좌우 여백 180px씩
    const spanY = Math.abs(ay - by) + 300;
    let z = Math.min(VIEW_W / spanX, VIEW_H / spanY);
    z = clamp(z, 1.0, this.baseZoom);
    this.zoom += (z - this.zoom) * Math.min(1, 4 * dt);
    this.panX += (0 - this.panX) * Math.min(1, 4 * dt);
    this.panY += (0 - this.panY) * Math.min(1, 4 * dt);
    const cx = ax * 0.55 + bx * 0.45, cy = ay * 0.55 + by * 0.45; // 플레이어 쪽 약간 가중
    const [fx, fy] = this._clampFocus(cx, cy, lvl);
    const k = Math.min(1, 5 * dt);
    this.fx += (fx - this.fx) * k;
    this.fy += (fy - this.fy) * k;
    this.shake = Math.max(0, this.shake - dt * 14);
  },
  shakeX() { return this.shake > 0 ? rand(-1, 1) * this.shake * 4 : 0; },
  shakeY() { return this.shake > 0 ? rand(-1, 1) * this.shake * 4 : 0; },
  // 월드 좌표 → 화면(캔버스) 좌표
  worldToScreen(wx, wy) { return { x: VIEW_W / 2 + (wx - this.fx) * this.zoom, y: VIEW_H / 2 + (wy - this.fy) * this.zoom }; },
};

// ===== 연출 (파티클·텍스트·히트스톱) =====
const FX = {
  parts: [], texts: [], hitstop: 0, flash: 0,
  burst(x, y, color, n = 8, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(40, opt.speed || 160);
      this.parts.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opt.up || 40),
        life: rand(0.25, opt.life || 0.5), t: 0, color, r: rand(2, opt.r || 4),
        grav: opt.grav == null ? 500 : opt.grav,
      });
    }
  },
  text(x, y, str, color = '#ffd866', big = false) {
    this.texts.push({ x, y, str, color, t: 0, life: 0.9, big });
  },
  stop(s) { this.hitstop = Math.max(this.hitstop, s); },
  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 3);
    for (const p of this.parts) { p.t += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter(p => p.t < p.life);
    for (const t of this.texts) { t.t += dt; t.y -= 30 * dt; }
    this.texts = this.texts.filter(t => t.t < t.life);
  },
  draw(ctx) {
    for (const p of this.parts) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      ctx.globalAlpha = 1 - Math.pow(t.t / t.life, 2);
      ctx.font = (t.big ? 'bold 22px' : 'bold 14px') + ' Stardust, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#1a1026'; ctx.lineWidth = 3;
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  },
};

// ===== 효과음 (WebAudio 합성) =====
const SFX = {
  ac: null, muted: false,
  ensure() {
    if (!this.ac) {
      try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    }
    if (this.ac.state === 'suspended') this.ac.resume();
  },
  beep(f0, f1, dur, type = 'square', vol = 0.12) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.1, freq = 1200) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime, n = Math.floor(this.ac.sampleRate * dur);
    const buf = this.ac.createBuffer(1, n, this.ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(); s.buffer = buf;
    const f = this.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ac.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.ac.destination);
    s.start(t);
  },
  play(name) {
    switch (name) {
      case 'jump': this.beep(300, 600, 0.12, 'square', 0.08); break;
      case 'dash': this.noise(0.14, 0.12, 2200); break;
      case 'swing': this.noise(0.08, 0.09, 1600); break;
      case 'hit': this.beep(220, 90, 0.1, 'square', 0.14); this.noise(0.06, 0.1, 900); break;
      case 'pogo': this.beep(350, 750, 0.14, 'square', 0.11); break;
      case 'hurt': this.beep(180, 60, 0.25, 'sawtooth', 0.14); break;
      case 'coin': this.beep(900, 1400, 0.09, 'square', 0.07); break;
      case 'heal': this.beep(500, 1000, 0.2, 'sine', 0.12); break;
      case 'tukk': this.beep(700, 500, 0.06, 'square', 0.14); setTimeout(() => this.beep(500, 350, 0.08, 'square', 0.14), 70); break;
      case 'break': this.noise(0.18, 0.14, 600); break;
      case 'talk': this.beep(600, 620, 0.03, 'square', 0.03); break;
      case 'roar': this.beep(120, 60, 0.5, 'sawtooth', 0.16); this.noise(0.4, 0.1, 300); break;
      case 'boom': this.beep(100, 40, 0.3, 'sine', 0.2); this.noise(0.25, 0.16, 400); break;
      case 'orb': this.beep(700, 1500, 0.4, 'sine', 0.12); break;
      case 'door': this.beep(400, 250, 0.2, 'triangle', 0.1); break;
    }
  },
};

// ===== 타일 물리 =====
// 타일: 0 빈칸, 1 솔리드, 2 단방향, 3 가시
function tileAt(lvl, tx, ty) {
  if (tx < 0 || tx >= lvl.w) return 1;     // 좌우 밖 = 벽
  if (ty < 0 || ty >= lvl.h) return 0;     // 상하 밖 = 열림
  return lvl.tiles[ty * lvl.w + tx];
}
const solidAt = (lvl, tx, ty) => { const t = tileAt(lvl, tx, ty); return t === 1 || t === 4; }; // 4=닫힌 게이트

// AABB 엔티티를 타일맵과 충돌시키며 이동
function moveEntity(e, lvl, dt, opts = {}) {
  e.hitWall = false; e.headHit = false;
  const wasBottom = e.y + e.h;
  // X축
  e.x += e.vx * dt;
  if (e.vx > 0) {
    const tx = Math.floor((e.x + e.w) / TILE);
    for (let ty = Math.floor(e.y / TILE); ty <= Math.floor((e.y + e.h - 0.01) / TILE); ty++) {
      if (solidAt(lvl, tx, ty)) { e.x = tx * TILE - e.w - 0.01; e.vx = 0; e.hitWall = true; break; }
    }
  } else if (e.vx < 0) {
    const tx = Math.floor(e.x / TILE);
    for (let ty = Math.floor(e.y / TILE); ty <= Math.floor((e.y + e.h - 0.01) / TILE); ty++) {
      if (solidAt(lvl, tx, ty)) { e.x = (tx + 1) * TILE + 0.01; e.vx = 0; e.hitWall = true; break; }
    }
  }
  // Y축
  e.y += e.vy * dt;
  e.onGround = false;
  if (e.vy >= 0) {
    const ty = Math.floor((e.y + e.h) / TILE);
    for (let tx = Math.floor(e.x / TILE); tx <= Math.floor((e.x + e.w - 0.01) / TILE); tx++) {
      const t = tileAt(lvl, tx, ty);
      const oneWayOk = t === 2 && opts.oneWay !== false && wasBottom <= ty * TILE + 6 && !e.dropThrough;
      if (t === 1 || t === 4 || oneWayOk) { e.y = ty * TILE - e.h; e.vy = 0; e.onGround = true; break; }
    }
  } else {
    const ty = Math.floor(e.y / TILE);
    for (let tx = Math.floor(e.x / TILE); tx <= Math.floor((e.x + e.w - 0.01) / TILE); tx++) {
      if (solidAt(lvl, tx, ty)) { e.y = (ty + 1) * TILE + 0.01; e.vy = 0; e.headHit = true; break; }
    }
  }
}

// 사각형이 특정 타일과 겹치는지
function rectTouchesTile(lvl, r, type) {
  const x0 = Math.floor(r.x / TILE), x1 = Math.floor((r.x + r.w - 0.01) / TILE);
  const y0 = Math.floor(r.y / TILE), y1 = Math.floor((r.y + r.h - 0.01) / TILE);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++)
      if (tileAt(lvl, tx, ty) === type) return true;
  return false;
}
