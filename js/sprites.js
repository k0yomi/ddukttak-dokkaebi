'use strict';
// ===== 스프라이트(이미지) 교체 시스템 =====
// assets/ 에 PNG를 넣으면 자동 사용, 없으면 코드 플레이스홀더로 폴백.
// ★ 애니메이션: 같은 이름 뒤에 숫자만 붙여 여러 장 넣으면 순서대로 자동 반복! (시트 안 만들어도 됨)
//    예) walker.png  → 정지 1장
//        walker1.png, walker2.png, walker3.png → 걷는 애니
//    주인공은 동작별로: duri_idle / duri_run / duri_jump / duri_fall / duri_attack / duri_hurt / duri_dash
//        각각 'duri_run.png'(정지) 또는 'duri_run1.png','duri_run2.png'(애니)
const ASSET_V = Date.now(); // 캐시 무효화 (F5마다 새 이미지)

// 캐릭터별 화면 높이(px) — 이미지가 이 높이로 발 기준 가운데에 그려짐
const SPRITE_DH = { byeori: 100, racoon: 80, walker: 52, hopper: 48, wisp: 52, charger: 58, mask: 92, mask_p2: 96, jang: 160, jang_charge: 160 };
// 주인공 동작별 애니 속도(fps) — attack_up/down은 위/아래 공격 별도 슬롯
const DURI_STATES = { idle: 12, run: 10, jump: 10, fall: 6, attack: 7, attack_up: 8, attack_down: 8, hurt: 10  , dash: 7 };

// 이미지 1장 로드 (없으면 무시)
function loadImg(path, cb) { const im = new Image(); im.onload = () => cb(im); im.onerror = () => {}; im.src = path + '?v=' + ASSET_V; }

// 이미지셋: base.png(정지) + base1.png,base2.png...(애니 프레임) 자동 로드/반복
const ImgSet = {
  sets: {},
  reg(base) {
    if (this.sets[base]) return;
    const s = this.sets[base] = { single: null, frames: {} };
    loadImg('assets/' + base + '.png', im => { s.single = im; });
    for (let i = 1; i <= 16; i++) loadImg('assets/' + base + i + '.png', im => { s.frames[i] = im; });
  },
  has(base) { const s = this.sets[base]; return !!(s && (s.single || Object.keys(s.frames).length)); },
  cur(base, t, fps = 6) {
    const s = this.sets[base]; if (!s) return null;
    const nums = Object.keys(s.frames).map(Number).sort((a, b) => a - b);
    if (nums.length) return s.frames[nums[Math.floor(t * fps) % nums.length]];
    return s.single;
  },
};

// 조준선(마우스 커서) 이미지: assets/cursor.png
const CURSOR_IMG = { img: new Image(), ready: false };
CURSOR_IMG.img.onload = () => { CURSOR_IMG.ready = true; };
CURSOR_IMG.img.src = 'assets/cursor.png?v=' + ASSET_V;

const SpriteBank = {
  load() {
    for (const base of Object.keys(SPRITE_DH)) ImgSet.reg(base);     // 잡몹/NPC/보스
    for (const st of Object.keys(DURI_STATES)) ImgSet.reg('duri_' + st); // 주인공 동작별
  },
};

// 그림 한 장을 발 기준 가운데, 높이 dh로 그림 (flip 지원)
function drawWholeImg(ctx, img, e, dh, flip) {
  const h = dh, w = h * (img.width / img.height || 1);
  const cx = e.x + e.w / 2, bot = e.y + e.h;
  const x = Math.round(cx - w / 2), y = Math.round(bot - h);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (flip) { ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); }
  else ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

// ===== 플레이스홀더 페인터 =====
// e: {x,y,w,h}, t: 시간, flip: 왼쪽 보기
const PH = {
  _body(ctx, x, y, w, h, color, r = 6) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  },
  // 정지(idle) 전용 — 파란 도깨비, 가시방망이를 치켜든 가만히 서 있는 포즈
  duriIdle(ctx, e, t, flip) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    const bob = Math.sin(t * 2.6) * 1;
    // ---- 코드 픽셀아트 (이미지가 없을 때만 호출됨) ----
    const dir = flip ? -1 : 1;
    const SKIN = '#3aa3e6', SKIN_D = '#2b81c2', OUT = '#13314e', HAIR = '#1b1c30';
    const SHORT = '#f0a23c', SHORT_D = '#a4571a';
    const WOOD = '#9c6e42', WOOD_D = '#6f4a28', STUD = '#d8b878';
    const FLAME = '#ff7a3a', FLAME_Y = '#ffd24d';
    ctx.save();
    ctx.translate(0, bob);

    // 다리 + 발
    ctx.fillStyle = SKIN_D;
    ctx.fillRect(cx - 6, bot - 8, 5, 8);
    ctx.fillRect(cx + 1, bot - 8, 5, 8);
    ctx.fillStyle = OUT;
    ctx.fillRect(cx - 8, bot - 3, 7, 3);
    ctx.fillRect(cx + 1, bot - 3, 7, 3);

    // 몸통
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.roundRect(cx - 10, bot - 24, 20, 18, 7); ctx.fill();
    ctx.fillStyle = SKIN_D;
    ctx.beginPath(); ctx.roundRect(cx + 2, bot - 22, 7, 13, 5); ctx.fill();

    // 내린 팔 (방망이 반대쪽)
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.roundRect(cx - dir * 11 - 2, bot - 21, 5, 12, 2); ctx.fill();

    // 호피무늬 반바지
    ctx.fillStyle = SHORT;
    ctx.beginPath(); ctx.roundRect(cx - 10, bot - 13, 20, 8, 3); ctx.fill();
    ctx.fillStyle = SHORT_D;
    ctx.fillRect(cx - 7, bot - 13, 2, 8);
    ctx.fillRect(cx - 1, bot - 13, 2, 8);
    ctx.fillRect(cx + 5, bot - 13, 2, 8);

    // 머리
    const hy = bot - 31;
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.arc(cx, hy, 10.5, 0, 7); ctx.fill();

    // 더벅머리 + 뿔 2개
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.moveTo(cx - 10, hy - 2);
    ctx.quadraticCurveTo(cx - 10, hy - 13, cx - 4, hy - 9);
    ctx.quadraticCurveTo(cx, hy - 15, cx + 4, hy - 9);
    ctx.quadraticCurveTo(cx + 10, hy - 13, cx + 10, hy - 2);
    ctx.quadraticCurveTo(cx, hy - 7, cx - 10, hy - 2);
    ctx.fill();

    // 사나운 눈썹
    ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 7, hy - 1); ctx.lineTo(cx - 2, hy + 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 7, hy - 1); ctx.lineTo(cx + 2, hy + 1); ctx.stroke();
    // 눈 (흰자 + 동공)
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 7, hy + 1, 5, 5);
    ctx.fillRect(cx + 2, hy + 1, 5, 5);
    ctx.fillStyle = OUT;
    ctx.fillRect(cx - 5, hy + 2, 3, 4);
    ctx.fillRect(cx + 3, hy + 2, 3, 4);
    // 입 + 송곳니
    ctx.fillStyle = OUT;
    ctx.fillRect(cx - 3, hy + 7, 6, 2);
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 2, hy + 8, 1.5, 2);
    ctx.fillRect(cx + 1, hy + 8, 1.5, 2);

    // 치켜든 팔 + 방망이 (얼굴 옆 위쪽, dir 방향)
    ctx.save();
    ctx.translate(cx + dir * 9, bot - 22);
    ctx.rotate(dir * -0.5);
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.roundRect(-2, -11, 5, 13, 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx + dir * 11, bot - 30);
    ctx.rotate(dir * 0.45);
    ctx.fillStyle = WOOD_D; ctx.fillRect(-2, -4, 4, 18);     // 손잡이
    ctx.fillStyle = WOOD;
    ctx.beginPath(); ctx.roundRect(-5, -20, 10, 17, 4); ctx.fill(); // 방망이 머리
    ctx.fillStyle = STUD;
    ctx.fillRect(-3, -16, 2, 2); ctx.fillRect(1, -13, 2, 2); ctx.fillRect(-2, -9, 2, 2);
    // 끝 불꽃
    ctx.fillStyle = FLAME;
    ctx.beginPath(); ctx.moveTo(-4, -20); ctx.quadraticCurveTo(0, -31, 4, -20); ctx.quadraticCurveTo(0, -24, -4, -20); ctx.fill();
    ctx.fillStyle = FLAME_Y;
    ctx.beginPath(); ctx.moveTo(-2, -20); ctx.quadraticCurveTo(0, -27, 2, -20); ctx.fill();
    ctx.restore();

    ctx.restore();
  },
  duri(ctx, e, t, anim, flip) {
    if (anim === 'idle') return PH.duriIdle(ctx, e, t, flip);
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    const bob = anim === 'run' ? Math.sin(t * 18) * 2 : Math.sin(t * 3) * 1;
    const sq = anim === 'run' ? 1 : 1;
    const bw = 24, bh = 22 + bob * 0.3;
    // 몸통 (청록 도깨비)
    this._body(ctx, cx - bw / 2, bot - bh, bw, bh, anim === 'hurt' ? '#ff8a8a' : '#3ec6a8', 8);
    // 뿔
    ctx.fillStyle = '#ffd866';
    ctx.beginPath();
    ctx.moveTo(cx - 2, bot - bh - 7 + bob); ctx.lineTo(cx + 2, bot - bh - 7 + bob); ctx.lineTo(cx, bot - bh + 1);
    ctx.fill();
    // 눈
    const ex = flip ? -4 : 4;
    ctx.fillStyle = '#142';
    ctx.fillRect(cx + ex - 4, bot - bh + 7, 3, anim === 'hurt' ? 1 : 5);
    ctx.fillRect(cx + ex + 2, bot - bh + 7, 3, anim === 'hurt' ? 1 : 5);
    // 허리띠
    ctx.fillStyle = '#e0563f';
    ctx.fillRect(cx - bw / 2, bot - 7, bw, 4);
    // 방망이
    const dir = flip ? -1 : 1;
    ctx.save();
    if (anim === 'attack' && e.atkAng != null) {
      // 조준 각도로 휘두름 (기본 위 방향 → atkAng)
      ctx.translate(cx, bot - bh + 10);
      ctx.rotate(e.atkAng + Math.PI / 2);
    } else {
      ctx.translate(cx + dir * 8, bot - bh + 12);
      ctx.rotate(dir * 0.7);
    }
    ctx.fillStyle = '#9a6b3f';
    ctx.fillRect(-3, -20, 7, 22);
    ctx.fillStyle = '#7a5430';
    ctx.fillRect(-4, -22, 9, 8);
    ctx.fillStyle = '#ffd866';
    ctx.fillRect(-1, -19, 2, 2); ctx.fillRect(1, -14, 2, 2);
    ctx.restore();
  },
  byeori(ctx, e, t) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    this._body(ctx, cx - 14, bot - 40, 28, 40, '#d8576b', 9);
    ctx.fillStyle = '#ffd866';
    ctx.beginPath(); ctx.moveTo(cx - 7, bot - 46); ctx.lineTo(cx - 3, bot - 46); ctx.lineTo(cx - 5, bot - 38); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 3, bot - 46); ctx.lineTo(cx + 7, bot - 46); ctx.lineTo(cx + 5, bot - 38); ctx.fill();
    ctx.fillStyle = '#301'; // 팔짱 + 눈
    ctx.fillRect(cx - 6, bot - 32, 4, 4); ctx.fillRect(cx + 2, bot - 32, 4, 4);
    ctx.fillStyle = '#a93a50';
    ctx.fillRect(cx - 12, bot - 22, 24, 6);
  },
  racoon(ctx, e, t) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    this._body(ctx, cx - 12, bot - 24, 24, 24, '#8d7b66', 8);
    ctx.fillStyle = '#5d4d3b';
    ctx.fillRect(cx - 10, bot - 20, 7, 6); ctx.fillRect(cx + 3, bot - 20, 7, 6);
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 8, bot - 19, 3, 3); ctx.fillRect(cx + 5, bot - 19, 3, 3);
    ctx.fillStyle = '#5d4d3b';
    ctx.beginPath(); ctx.arc(cx, bot - 11, 3, 0, 7); ctx.fill();
  },
  pot(ctx, e) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    ctx.fillStyle = '#a9714b';
    ctx.beginPath();
    ctx.ellipse(cx, bot - 12, 13, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a3a';
    ctx.fillRect(cx - 8, bot - 26, 16, 5);
    ctx.fillStyle = '#c08a5e';
    ctx.fillRect(cx - 10, bot - 14, 20, 3);
  },
  walker(ctx, e, t, anim, flip) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    PH.pot(ctx, { x: e.x, y: e.y - 4, w: e.w, h: e.h });
    // 다리
    ctx.fillStyle = '#5d3a22';
    const s = Math.sin(t * 14) * 3;
    ctx.fillRect(cx - 8 + s, bot - 4, 4, 4);
    ctx.fillRect(cx + 4 - s, bot - 4, 4, 4);
    // 성난 눈
    ctx.fillStyle = '#ffd866';
    ctx.fillRect(cx + (flip ? -7 : 1), bot - 20, 4, 3);
    ctx.fillRect(cx + (flip ? -1 : 7), bot - 20, 4, 3);
  },
  hopper(ctx, e, t) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    // 제기: 엽전 베이스 + 깃털
    ctx.fillStyle = '#d9b23f';
    ctx.beginPath(); ctx.arc(cx, bot - 8, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.fillRect(cx - 3, bot - 11, 6, 6);
    const cs = ['#e0563f', '#3ec6a8', '#5a8de0'];
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = cs[i + 1];
      ctx.save();
      ctx.translate(cx, bot - 14);
      ctx.rotate(i * 0.5 + Math.sin(t * 8) * 0.1);
      ctx.fillRect(-2, -14, 4, 14);
      ctx.restore();
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 5, bot - 10, 3, 3); ctx.fillRect(cx + 2, bot - 10, 3, 3);
  },
  wisp(ctx, e, t) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const fl = Math.sin(t * 9) * 3;
    ctx.fillStyle = 'rgba(120,180,255,.25)';
    ctx.beginPath(); ctx.arc(cx, cy, 16 + fl, 0, 7); ctx.fill();
    ctx.fillStyle = '#9ec7ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14 - fl);
    ctx.quadraticCurveTo(cx + 10, cy, cx, cy + 10);
    ctx.quadraticCurveTo(cx - 10, cy, cx, cy - 14 - fl);
    ctx.fill();
    ctx.fillStyle = '#1a3a66';
    ctx.fillRect(cx - 4, cy - 2, 3, 4); ctx.fillRect(cx + 1, cy - 2, 3, 4);
  },
  charger(ctx, e, t, anim, flip) {
    const bot = e.y + e.h, x = e.x;
    // 목마
    ctx.fillStyle = e.telegraph ? '#e0a23f' : '#b08350';
    ctx.fillRect(x + 4, bot - 22, e.w - 8, 12);
    ctx.fillStyle = '#8a6238';
    const hx = flip ? x + 2 : x + e.w - 14;
    ctx.fillRect(hx, bot - 32, 12, 14);
    ctx.fillStyle = '#fff';
    ctx.fillRect(hx + (flip ? 2 : 6), bot - 29, 3, 3);
    ctx.fillStyle = '#6a4a28';
    const s = (anim === 'run') ? Math.sin(t * 20) * 3 : 0;
    ctx.fillRect(x + 7 + s, bot - 10, 5, 10);
    ctx.fillRect(x + e.w - 12 - s, bot - 10, 5, 10);
  },
  mask(ctx, e, t) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const bob = Math.sin(t * 3) * 4;
    ctx.save();
    ctx.translate(cx, cy + bob);
    // 왕탈 얼굴
    ctx.fillStyle = '#f2e3c2';
    ctx.beginPath(); ctx.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8576b';
    ctx.beginPath(); ctx.arc(-e.w / 4, e.h / 8, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(e.w / 4, e.h / 8, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.beginPath(); ctx.arc(-e.w / 5, -e.h / 8, 5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(e.w / 5, -e.h / 8, 5, 0, 7); ctx.fill();
    ctx.fillRect(-10, e.h / 4, 20, 4); // 입
    ctx.strokeStyle = '#1a1026'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-e.w / 3, -e.h / 4); ctx.lineTo(-e.w / 8, -e.h / 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(e.w / 3, -e.h / 4); ctx.lineTo(e.w / 8, -e.h / 5); ctx.stroke();
    ctx.restore();
  },
  jang(ctx, e, t) {
    const x = e.x, bot = e.y + e.h, w = e.w;
    // 장승 기둥
    ctx.fillStyle = e.phase2 ? '#7a4434' : '#8a6248';
    ctx.fillRect(x + 6, bot - e.h, w - 12, e.h);
    ctx.fillStyle = '#6a4a32';
    ctx.fillRect(x, bot - e.h, w, 18); // 갓
    // 얼굴
    ctx.fillStyle = e.phase2 ? '#ff5a4a' : '#ffd866';
    ctx.fillRect(x + 12, bot - e.h + 30, 10, 8);
    ctx.fillRect(x + w - 22, bot - e.h + 30, 10, 8);
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(x + 14, bot - e.h + 52, w - 28, 8);  // 코
    ctx.fillRect(x + 10, bot - e.h + 74, w - 20, 10); // 이빨
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 12 + i * 10, bot - e.h + 75, 6, 8);
  },
  coin(ctx, e, t) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const w = Math.abs(Math.sin(t * 6)) * 4 + 4;
    ctx.fillStyle = '#ffd866';
    ctx.beginPath(); ctx.ellipse(cx, cy, w, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  },
  radish(ctx, e) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    ctx.fillStyle = '#eef3f0';
    ctx.beginPath(); ctx.ellipse(cx, bot - 7, 7, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5ab86a';
    ctx.fillRect(cx - 4, bot - 19, 3, 6); ctx.fillRect(cx + 1, bot - 20, 3, 7);
  },
  chicken(ctx, e) {
    const cx = e.x + e.w / 2, bot = e.y + e.h;
    ctx.fillStyle = '#d99a4e';
    ctx.beginPath(); ctx.ellipse(cx, bot - 8, 10, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2e3c2';
    ctx.fillRect(cx - 12, bot - 10, 4, 3); ctx.fillRect(cx + 8, bot - 10, 4, 3);
  },
  orb(ctx, e, t) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    ctx.fillStyle = 'rgba(255,220,140,.3)';
    ctx.beginPath(); ctx.arc(cx, cy, 12 + Math.sin(t * 4) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffeaa8';
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 2, 0, 7); ctx.fill();
  },
  door(ctx, e, t, anim) {
    const open = anim === 'open';
    ctx.fillStyle = '#6a4a32';
    ctx.fillRect(e.x - 4, e.y - 4, e.w + 8, 6);
    ctx.fillStyle = open ? '#3a2c4a' : '#241a30';
    ctx.fillRect(e.x, e.y, e.w, e.h);
    if (open) {
      ctx.fillStyle = `rgba(255,220,140,${0.5 + Math.sin(t * 4) * 0.2})`;
      ctx.fillRect(e.x + 5, e.y + 6, e.w - 10, e.h - 6);
    } else {
      ctx.fillStyle = '#171022';
      ctx.fillRect(e.x + 5, e.y + 6, e.w - 10, e.h - 6);
      ctx.fillStyle = '#5a4a6a';
      ctx.fillRect(e.x + e.w / 2 - 2, e.y + 6, 4, e.h - 6);
    }
  },
};

// 통합 드로우: 이미지(낱장/애니) 있으면 그걸로, 없으면 코드 플레이스홀더
function drawSprite(ctx, name, anim, t, e, flip) {
  if (name === 'duri') {
    let st = anim || 'idle';
    if (st === 'attack') {
      // 위/아래/옆 전용 슬롯 → 없으면 기본 공격 → 둘 다 없으면 코드 스윙(방향 반영). idle로 떨어지지 않게!
      const sub = e.atkDir === 'up' ? 'attack_up' : e.atkDir === 'down' ? 'attack_down' : 'attack';
      const aimg = ImgSet.cur('duri_' + sub, t, DURI_STATES[sub] || 8) || ImgSet.cur('duri_attack', t, DURI_STATES.attack);
      if (aimg) { drawWholeImg(ctx, aimg, e, 44, flip); return; }
      PH.duri(ctx, e, t, anim, flip);
      return;
    }
    let img = ImgSet.cur('duri_' + st, t, DURI_STATES[st] || 8);
    if (!img) img = ImgSet.cur('duri_idle', t, DURI_STATES.idle); // 그 동작 그림이 없으면 idle 그림으로
    if (img) { drawWholeImg(ctx, img, e, 44, flip); return; }
    PH.duri(ctx, e, t, anim, flip); // 주인공 그림이 전혀 없으면 코드아트
    return;
  }
  const img = ImgSet.cur(name, t, 5);
  if (img) { drawWholeImg(ctx, img, e, SPRITE_DH[name] || e.h, flip); return; }
  const ph = PH[name] || PH[name.split('_')[0]]; // mask_p2→PH.mask, jang_charge→PH.jang 폴백
  if (ph) ph(ctx, e, t, anim, flip);
  else { ctx.fillStyle = '#f0f'; ctx.fillRect(e.x, e.y, e.w, e.h); }
}

// 대화 초상화 플레이스홀더
const FACES = {
  duri:   (ctx, x, y, s) => { PH._body(ctx, x + s * .2, y + s * .25, s * .6, s * .65, '#3ec6a8', 10); ctx.fillStyle = '#ffd866'; ctx.beginPath(); ctx.moveTo(x + s * .44, y + s * .08); ctx.lineTo(x + s * .56, y + s * .08); ctx.lineTo(x + s * .5, y + s * .3); ctx.fill(); ctx.fillStyle = '#142'; ctx.fillRect(x + s * .33, y + s * .45, s * .08, s * .13); ctx.fillRect(x + s * .57, y + s * .45, s * .08, s * .13); },
  byeori: (ctx, x, y, s) => { PH._body(ctx, x + s * .2, y + s * .2, s * .6, s * .7, '#d8576b', 10); ctx.fillStyle = '#ffd866'; ctx.beginPath(); ctx.moveTo(x + s * .3, y + s * .05); ctx.lineTo(x + s * .42, y + s * .05); ctx.lineTo(x + s * .36, y + s * .25); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + s * .58, y + s * .05); ctx.lineTo(x + s * .7, y + s * .05); ctx.lineTo(x + s * .64, y + s * .25); ctx.fill(); ctx.fillStyle = '#301'; ctx.fillRect(x + s * .33, y + s * .42, s * .1, s * .08); ctx.fillRect(x + s * .57, y + s * .42, s * .1, s * .08); },
  racoon: (ctx, x, y, s) => { PH._body(ctx, x + s * .18, y + s * .25, s * .64, s * .6, '#8d7b66', 12); ctx.fillStyle = '#5d4d3b'; ctx.fillRect(x + s * .25, y + s * .4, s * .2, s * .15); ctx.fillRect(x + s * .55, y + s * .4, s * .2, s * .15); ctx.fillStyle = '#fff'; ctx.fillRect(x + s * .3, y + s * .43, s * .08, s * .08); ctx.fillRect(x + s * .6, y + s * .43, s * .08, s * .08); },
  mask:   (ctx, x, y, s) => { ctx.fillStyle = '#f2e3c2'; ctx.beginPath(); ctx.ellipse(x + s / 2, y + s / 2, s * .38, s * .45, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d8576b'; ctx.beginPath(); ctx.arc(x + s * .32, y + s * .6, s * .09, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + s * .68, y + s * .6, s * .09, 0, 7); ctx.fill(); ctx.fillStyle = '#1a1026'; ctx.beginPath(); ctx.arc(x + s * .36, y + s * .4, s * .06, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + s * .64, y + s * .4, s * .06, 0, 7); ctx.fill(); },
  jang:   (ctx, x, y, s) => { ctx.fillStyle = '#8a6248'; ctx.fillRect(x + s * .25, y + s * .1, s * .5, s * .85); ctx.fillStyle = '#6a4a32'; ctx.fillRect(x + s * .15, y + s * .05, s * .7, s * .15); ctx.fillStyle = '#ffd866'; ctx.fillRect(x + s * .33, y + s * .35, s * .12, s * .1); ctx.fillRect(x + s * .55, y + s * .35, s * .12, s * .1); ctx.fillStyle = '#3a2418'; ctx.fillRect(x + s * .35, y + s * .6, s * .3, s * .12); },
};
