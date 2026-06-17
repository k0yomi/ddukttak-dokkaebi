'use strict';
// ===== 레벨 정의 (ASCII LAYOUT) =====
// 타일: # 솔리드, = 단방향 발판, ^ 가시, . 빈칸
// 엔티티: P 시작, D 문, o 항아리, c 엽전, N 벼리, R 너구리
//         w 항아리도깨비, h 제기, l 등불혼, g 목마, M 왕탈, B 장승
//         1~9 스토리 트리거 (level.trig 에서 매핑)
// 점프 기준: 최대 높이 ≈ 3타일, 평지 점프 거리 ≈ 4타일, 대시 점프 ≈ 6~7타일

// ===== 레벨 빌더 (코드로 안전하게 조립) =====
// 타일: # 솔리드, = 단방향발판, ^ 가시, G 게이트, S 스위치 / 엔티티: P D o c N R w h l g 4 5 7 8
function mkGrid(w, h) { return { w, h, g: Array.from({ length: h }, () => Array(w).fill('.')) }; }
function gset(G, x, y, ch) { if (y >= 0 && y < G.h && x >= 0 && x < G.w) G.g[y][x] = ch; }
function grect(G, x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) gset(G, x, y, ch); }
function gclear(G, x0, y0, x1, y1) { grect(G, x0, y0, x1, y1, '.'); }
function ghl(G, x0, x1, y, ch) { grect(G, x0, y, x1, y, ch); }
function grows(G) { return G.g.map(r => r.join('')); }

// 챕터1 · 야시장 거리 (가로 146, 세로 19, 바닥 윗면 row17, 지상 엔티티 row16)
// 흐름: 출발 → 구멍점프 → 솟은 단 → 게이트(스위치 올라가 열기) → 상하 플랫폼 → 구멍 → 문
function buildCh1() {
  const W = 146, H = 19, F = 17, E = 16;
  const G = mkGrid(W, H);
  grect(G, 0, F, W - 1, H - 1, '#');                 // 바닥
  gclear(G, 25, F, 28, H - 1); ghl(G, 26, 27, 15, '='); // 구멍1 + 디딤
  gclear(G, 91, F, 94, H - 1); ghl(G, 92, 93, 14, '=');  // 구멍2
  gclear(G, 121, F, 124, H - 1); ghl(G, 121, 124, 14, '='); // 구멍3
  grect(G, 36, 15, 43, F - 1, '#');                  // 솟은 단1 (윗면 row15)
  grect(G, 100, 14, 107, F - 1, '#'); ghl(G, 98, 99, 15, '='); // 솟은 단2 (윗면 row14) + 디딤
  // 상단 플랫폼/코인 (옵션 루트)
  ghl(G, 47, 50, 14, '='); ghl(G, 52, 55, 12, '='); gset(G, 53, 11, 'c'); gset(G, 48, 13, 'c');
  ghl(G, 74, 77, 14, '='); gset(G, 75, 13, 'c'); ghl(G, 84, 87, 12, '='); gset(G, 85, 11, 'c');
  ghl(G, 110, 113, 12, '='); ghl(G, 115, 118, 10, '='); gset(G, 111, 11, 'c'); gset(G, 116, 9, 'c');
  gset(G, 12, E, 'c'); gset(G, 13, E, 'c'); gset(G, 18, E, 'c'); gset(G, 38, 14, 'c'); gset(G, 102, 13, 'c'); gset(G, 105, 13, 'c');
  // 게이트 (cols 62~66): 벽 윗부분 + 도어웨이 게이트
  grect(G, 62, 0, 66, 13, '#'); grect(G, 62, 14, 66, F - 1, 'G');
  ghl(G, 57, 60, 14, '='); ghl(G, 57, 60, 11, '='); gset(G, 58, 10, 'S'); // 스위치 가는 발판+스위치
  grect(G, 45, E, 49, E, '^'); // 바닥 가시 5칸 (서있던 자리)
  // 엔티티 (가시 위 몬스터는 발판에)
  gset(G, 2, E, 'P'); gset(G, 6, E, 'N'); gset(G, 22, E, '4');
  gset(G, 40, 14, 'w'); gset(G, 48, 13, 'h'); gset(G, 72, E, 'w'); gset(G, 80, E, 'h'); gset(G, 104, 11, 'l');
  gset(G, 132, E, 'R'); gset(G, 136, E, '5'); gset(G, 142, E, 'D');
  // 잡몹 대량 추가 (전부 적대적 추격)
  gset(G, 31, E, 'w'); gset(G, 34, E, 'h'); gset(G, 53, 11, 'w'); gset(G, 55, 12, 'l');
  gset(G, 68, E, 'g'); gset(G, 76, E, 'h'); gset(G, 84, E, 'w'); gset(G, 88, 12, 'l');
  gset(G, 96, E, 'h'); gset(G, 110, E, 'w'); gset(G, 112, 11, 'l'); gset(G, 116, E, 'h'); gset(G, 128, E, 'w');
  return grows(G);
}

// 챕터2 · 등불 지붕길 (가로 160, 세로 22, 바닥 윗면 row20) — 대시(트리거7) 일찍 해금, 큰 점프
function buildCh2() {
  const W = 160, H = 22, F = 20, E = 19;
  const G = mkGrid(W, H);
  grect(G, 0, F, W - 1, H - 1, '#');
  gclear(G, 16, F, 20, H - 1); ghl(G, 17, 19, F - 2, '=');   // 대시로 건너는 구멍(중간 디딤발판)
  grect(G, 24, F - 2, 33, H - 1, '#');                      // 솟은 지붕1
  ghl(G, 34, 35, F - 2, '=');
  grect(G, 37, F - 4, 46, H - 1, '#');                      // 솟은 지붕2 (더 높이)
  gclear(G, 50, F, 55, H - 1); ghl(G, 51, 54, F - 2, '=');   // 구멍
  ghl(G, 57, 61, F - 3, '='); grect(G, 58, E, 60, E, '^');   // 가시 위 통로
  // 게이트 (cols 72~76)
  grect(G, 72, 0, 76, F - 4, '#'); grect(G, 72, F - 3, 76, E, 'G');
  ghl(G, 64, 68, F - 3, '='); ghl(G, 66, 70, F - 6, '='); gset(G, 68, F - 7, 'S');
  grect(G, 82, F - 2, 90, H - 1, '#');                      // 지붕
  gclear(G, 97, F, 103, H - 1); // 헬퍼 발판 제거 + 구멍 넓힘 (대시로 건넘)
  gset(G, 107, F - 5, 'c');     // 오른쪽 발판 제거(코인만 남김)
  gclear(G, 120, F, 126, H - 1); ghl(G, 122, 124, F - 2, '='); // 대시 큰 구멍
  // 코인/엔티티
  gset(G, 14, E, 'c'); gset(G, 27, F - 3, 'c'); gset(G, 43, F - 5, 'c'); gset(G, 88, F - 3, 'c'); gset(G, 140, E, 'c');
  gset(G, 2, E, 'P'); gset(G, 6, E, 'N'); gset(G, 10, E, '7'); gset(G, 41, F - 5, '8');
  gset(G, 28, F - 3, 'w'); gset(G, 85, F - 3, 'w'); gset(G, 95, E, 'h'); gset(G, 114, E, 'g'); gset(G, 135, F - 5, 'l');
  gset(G, 152, E, 'D');
  // 잡몹 대량 추가
  gset(G, 30, F - 3, 'h'); gset(G, 43, F - 5, 'w'); gset(G, 57, F - 4, 'l');
  gset(G, 80, E, 'h'); gset(G, 88, F - 3, 'g'); gset(G, 93, E, 'w'); gset(G, 108, F - 5, 'l');
  gset(G, 110, E, 'h'); gset(G, 130, E, 'w'); gset(G, 138, E, 'h'); gset(G, 145, E, 'w');
  return grows(G);
}

const LEVELS = {
  prologue: {
    name: '프롤로그 · 보물창고',
    theme: { sky: ['#161024', '#241a36'], tile: '#7a5836', tileTop: '#a47e4c', accent: '#ffb35a', deco: 'storage', wood: true, platform: '#caa066', platformD: '#7c5530' },
    trig: { 1: 'intro', 2: 'pots', 3: 'accident' },
    doorFlag: 'exitOpen',
    pedestal: [38, 12],
    map: [
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '..............................................',
      '.............................c.c.c...........',
      '............................=======..........',
      '............................c.c.c.............',
      '...........................=======............',
      '.....................##..##...........##......',
      '..P.1.N...2.ooo...##.##..##..........3##..D...',
      '##############################################',
      '##############################################',
    ],
  },

  ch1: {
    name: '챕터 1 · 울창한 숲',
    theme: { sky: ['#1a1230', '#332050'], tile: '#7a5836', tileTop: '#a47e4c', accent: '#ff7a5a', deco: 'market', wood: true, platform: '#caa066', platformD: '#7c5530' },
    trig: { 4: 'pogo', 5: 'to_mini' },
    map: buildCh1(),
  },

  ch1b: {
    name: '광장 — 왕탈',
    theme: { sky: ['#1a1230', '#3a2050'], tile: '#7a5836', tileTop: '#a47e4c', accent: '#ffb35a', deco: 'market', wood: true, platform: '#caa066', platformD: '#7c5530' },
    trig: { 6: 'mini' },
    doorFlag: 'miniDead',
    arena: 'mask',
    map: [
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '...............M..............',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '.......====.........====......',
      '..............................',
      '..............................',
      '..P..6.....................D..',
      '##############################',
      '##############################',
    ],
  },

  ch2: {
    name: '챕터 2 · 등불 지붕길',
    theme: { sky: ['#0e1430', '#1e2a50'], tile: '#7a5836', tileTop: '#a47e4c', accent: '#8ab8ff', deco: 'roofs', wood: true, platform: '#caa066', platformD: '#7c5530' },
    trig: { 7: 'dash', 8: 'checkpoint' },
    map: buildCh2(),
  },

  ch2b: {
    name: '시장 대문 — 장승 수문장',
    theme: { sky: ['#0e1430', '#2a1a40'], tile: '#7a5836', tileTop: '#a47e4c', accent: '#ff5a4a', deco: 'gate', wood: true, platform: '#caa066', platformD: '#7c5530' },
    trig: { 9: 'boss' },
    arena: 'jang',
    map: [
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '..................................',
      '.......====...........====.......',
      '..................................',
      '..................................',
      '..P..9....................B......',
      '##################################',
      '##################################',
    ],
  },
};

const CHAPTER_ORDER = ['prologue', 'ch1', 'ch1b', 'ch2', 'ch2b'];

// ASCII → 타일 배열 + 스폰 목록
function parseLevel(id) {
  const def = LEVELS[id];
  const rows = def.map;
  const h = rows.length;
  const w = Math.max(...rows.map(r => r.length));
  const tiles = new Uint8Array(w * h);
  const spawns = [];
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = x < row.length ? row[x] : '.';
      const px = x * TILE, py = y * TILE;
      switch (ch) {
        case '#': tiles[y * w + x] = 1; break;
        case '=': tiles[y * w + x] = 2; break;
        case '^': tiles[y * w + x] = 3; break;
        case 'G': tiles[y * w + x] = 4; break; // 닫힌 게이트(스위치로 열림)
        case 'S': spawns.push({ t: 'switch', x: px, y: py }); break; // 게이트 스위치
        case 'P': spawns.push({ t: 'player', x: px, y: py }); break;
        case 'D': spawns.push({ t: 'door', x: px, y: py }); break;
        case 'o': spawns.push({ t: 'pot', x: px, y: py }); break;
        case 'c': spawns.push({ t: 'coin', x: px, y: py }); break;
        case 'N': spawns.push({ t: 'npc', who: 'byeori', x: px, y: py }); break;
        case 'R': spawns.push({ t: 'npc', who: 'racoon', x: px, y: py }); break;
        case 'w': spawns.push({ t: 'walker', x: px, y: py }); break;
        case 'h': spawns.push({ t: 'hopper', x: px, y: py }); break;
        case 'l': spawns.push({ t: 'wisp', x: px, y: py }); break;
        case 'g': spawns.push({ t: 'charger', x: px, y: py }); break;
        case 'M': spawns.push({ t: 'mask', x: px, y: py }); break;
        case 'B': spawns.push({ t: 'jang', x: px, y: py }); break;
        default:
          if (ch >= '1' && ch <= '9') spawns.push({ t: 'trigger', id: def.trig[ch], x: px, y: py });
      }
    }
  }
  // 게이트(타일 4) 셀을 연결요소로 묶어 게이트 단위로 (좌→우 순서)
  const seen = new Set(), gates = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== 4 || seen.has(i)) continue;
    const cells = [], stack = [i]; seen.add(i);
    while (stack.length) {
      const k = stack.pop(), kx = k % w, ky = (k - kx) / w;
      cells.push({ tx: kx, ty: ky });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = kx + dx, ny = ky + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nk = ny * w + nx;
        if (tiles[nk] === 4 && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
      }
    }
    const minx = Math.min(...cells.map(c => c.tx));
    gates.push({ cells, minx });
  }
  gates.sort((a, b) => a.minx - b.minx);
  return { id, name: def.name, theme: def.theme, doorFlag: def.doorFlag, arena: def.arena, pedestal: def.pedestal, w, h, tiles, spawns, gates };
}

// ===== 배경 이미지 (있으면 코드 배경 대신 사용) =====
// assets/bg_<레벨id>.png (예: bg_ch1.png, bg_ch2.png, bg_prologue.png) 또는 공용 assets/bg.png
const BG = {
  cache: {},
  _load(path) { const o = { img: new Image(), ok: false }; o.img.onload = () => { o.ok = true; }; o.img.src = path + '?v=' + (typeof ASSET_V !== 'undefined' ? ASSET_V : Date.now()); return o; },
  get(id) {
    if (!(id in this.cache)) this.cache[id] = this._load('assets/bg_' + id + '.png');
    if (this.cache[id].ok) return this.cache[id].img;
    if (!('__' in this.cache)) this.cache['__'] = this._load('assets/bg.png'); // 공용 폴백
    return this.cache['__'].ok ? this.cache['__'].img : null;
  },
};
// 배경 이미지를 화면에 꽉 차게(cover) 한 장만 그리고, 레벨 진행도에 따라 천천히 팬.
// → 가로 반복(타일)이 없어 이음새가 안 생김.
function drawBgImage(ctx, img, lvl, camx, camy) {
  const scale = Math.max(VIEW_W / img.width, VIEW_H / img.height); // 빈틈 없이 덮기
  const iw = img.width * scale, ih = img.height * scale;
  const maxCamX = Math.max(0, lvl.w * TILE - VIEW_W);
  const maxCamY = Math.max(0, lvl.h * TILE - VIEW_H);
  const tx = maxCamX > 0 ? clamp(camx / maxCamX, 0, 1) : 0;
  const ty = maxCamY > 0 ? clamp(camy / maxCamY, 0, 1) : 0;
  const ox = -tx * Math.max(0, iw - VIEW_W); // 레벨 시작=왼쪽, 끝=오른쪽으로 천천히 이동
  const oy = -ty * Math.max(0, ih - VIEW_H);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, Math.round(ox), Math.round(oy), Math.ceil(iw), Math.ceil(ih));
  ctx.restore();
}

// ===== 배경 렌더 (이미지 있으면 이미지, 없으면 테마별 절차 장식) =====
function drawBackground(ctx, lvl, camx, camy, time) {
  const bg = BG.get(lvl.id);
  if (bg) { drawBgImage(ctx, bg, lvl, camx, camy); return; }
  const th = lvl.theme;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // 별
  for (let i = 0; i < 40; i++) {
    const sx = (hash2(i, 7) * 1600 - camx * 0.15) % (VIEW_W + 40) - 20;
    const sy = hash2(i, 13) * VIEW_H * 0.7;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.5 + i));
    ctx.fillStyle = `rgba(255,240,210,${0.35 * tw})`;
    ctx.fillRect((sx + VIEW_W + 40) % (VIEW_W + 40) - 10, sy, 2, 2);
  }
  // 달
  ctx.fillStyle = '#f6e7b8';
  ctx.beginPath(); ctx.arc(VIEW_W - 130 - camx * 0.05, 90, 34, 0, 7); ctx.fill();
  ctx.fillStyle = th.sky[0];
  ctx.beginPath(); ctx.arc(VIEW_W - 118 - camx * 0.05, 82, 28, 0, 7); ctx.fill();
  // 원경 지붕 실루엣
  ctx.fillStyle = 'rgba(20,14,38,.8)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W + 40; x += 40) {
    const wx = x + camx * 0.3;
    const hgt = 150 + Math.sin(wx * 0.01) * 50 + hash2(Math.floor(wx / 120), 3) * 80;
    ctx.lineTo(x, VIEW_H - hgt + camy * 0.2);
    ctx.lineTo(x + 40, VIEW_H - hgt + camy * 0.2);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.fill();
  // 등불 줄 (시장/지붕 테마)
  if (th.deco === 'market' || th.deco === 'roofs' || th.deco === 'gate') {
    for (let i = 0; i < 7; i++) {
      const lx = ((i * 230 - camx * 0.5) % (VIEW_W + 200) + VIEW_W + 200) % (VIEW_W + 200) - 100;
      const ly = 60 + hash2(i, 21) * 90 + Math.sin(time * 1.2 + i) * 4 + camy * 0.3;
      ctx.fillStyle = ['#ff7a5a', '#ffd866', '#3ec6a8', '#8ab8ff'][i % 4];
      ctx.beginPath(); ctx.ellipse(lx, ly, 7, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,.12)';
      ctx.beginPath(); ctx.arc(lx, ly, 22, 0, 7); ctx.fill();
    }
  }
}

// 타일 렌더 (화면 범위만)
function drawTiles(ctx, lvl, camx, camy) {
  const th = lvl.theme;
  const x0 = Math.floor(camx / TILE), x1 = Math.floor((camx + VIEW_W) / TILE);
  const y0 = Math.floor(camy / TILE), y1 = Math.floor((camy + VIEW_H) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(lvl, tx, ty);
      if (!t) continue;
      const px = tx * TILE, py = ty * TILE;
      if (t === 1) {
        ctx.fillStyle = th.tile;
        ctx.fillRect(px, py, TILE, TILE);
        if (tileAt(lvl, tx, ty - 1) !== 1) { // 윗면 하이라이트
          ctx.fillStyle = th.tileTop;
          ctx.fillRect(px, py, TILE, 6);
        }
        if (th.wood) { // 나무 판자 바닥 (창고)
          ctx.fillStyle = 'rgba(0,0,0,.22)';
          ctx.fillRect(px, py + 11, TILE, 1); ctx.fillRect(px, py + 22, TILE, 1);
          ctx.fillStyle = 'rgba(255,232,196,.06)';
          ctx.fillRect(px, py + 12, TILE, 1); ctx.fillRect(px, py + 23, TILE, 1);
          ctx.fillStyle = 'rgba(0,0,0,.16)'; // 세로 이음새(엇갈림)
          ctx.fillRect(px + (ty % 2 ? 11 : 22), py, 1, 11);
          ctx.fillRect(px + (ty % 2 ? 24 : 8), py + 12, 1, 10);
          ctx.fillRect(px + (ty % 2 ? 15 : 27), py + 23, 1, 9);
        } else if (hash2(tx, ty) < 0.18) { // 질감 점
          ctx.fillStyle = 'rgba(0,0,0,.18)';
          ctx.fillRect(px + 8 + hash2(tx, ty + 99) * 14, py + 12 + hash2(tx + 5, ty) * 14, 5, 5);
        }
      } else if (t === 2) {
        // 나무 발판 — 어떤 배경에서도 또렷하게 (그림자/외곽 + 본체 + 윗면 하이라이트)
        const pw = th.platform || '#caa066', pwD = th.platformD || '#7c5530';
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(px - 1, py, TILE + 2, 15); // 외곽 그림자
        ctx.fillStyle = pwD; ctx.fillRect(px, py + 5, TILE, 8);                     // 나무 본체
        ctx.fillStyle = pw; ctx.fillRect(px, py, TILE, 6);                          // 윗면
        ctx.fillStyle = 'rgba(255,242,214,.6)'; ctx.fillRect(px, py, TILE, 2);      // 하이라이트
        ctx.fillStyle = 'rgba(0,0,0,.3)';                                           // 못/이음
        ctx.fillRect(px + 3, py + 8, 2, 3); ctx.fillRect(px + TILE - 5, py + 8, 2, 3);
        if ((tx + ty) % 3 === 0) ctx.fillRect(px + 15, py + 3, 1, 9);
      } else if (t === 3) {
        ctx.fillStyle = '#c8d0e0';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(px + i * 8, py + TILE);
          ctx.lineTo(px + i * 8 + 4, py + 10);
          ctx.lineTo(px + i * 8 + 8, py + TILE);
          ctx.fill();
        }
      } else if (t === 4) { // 닫힌 게이트 (도깨비 봉인 격자)
        ctx.fillStyle = 'rgba(40,26,52,.55)';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = th.accent || '#ff7a5a'; ctx.lineWidth = 3;
        ctx.globalAlpha = 0.8 + Math.sin(performance.now() * 0.004 + tx + ty) * 0.2;
        ctx.beginPath();
        ctx.moveTo(px + 6, py); ctx.lineTo(px + 6, py + TILE);
        ctx.moveTo(px + 16, py); ctx.lineTo(px + 16, py + TILE);
        ctx.moveTo(px + 26, py); ctx.lineTo(px + 26, py + TILE);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
}
