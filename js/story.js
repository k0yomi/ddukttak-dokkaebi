'use strict';
// ===== 스토리 스크립트 =====
// 스텝: {say:[얼굴id, 이름, 대사]} {fx:'shake'|'tukk'|'orbs'} {flag:[키,값]}
//       {give:'dash'} {orb:1} {wait:초} {toast:'문구'}
const STORY = {
  intro: [
    { say: ['byeori', '벼리', '두리! 견습 첫날부터 지각이라니, 간도 크다?'] },
    { say: ['duri', '두리', '죄, 죄송해요 벼리 선배! 머리뿔에 까치가 둥지를 틀어서…'] },
    { say: ['byeori', '벼리', '변명 한번 신선하네. 창고 안쪽 항아리들 먼지나 털어 둬.'] },
    { say: ['byeori', '벼리', '이동은 ←→(A/D), 점프는 Space(Z)야. 방망이는 살살 다루고!'] },
  ],
  pots: [
    { say: ['byeori', '벼리', '항아리는 J나 C로 톡톡 치면 돼. 분명히 말했다? *살살*.'] },
  ],
  accident: [
    { say: ['duri', '두리', '우와… 이게 소문의 소원 구슬? 반짝반짝하다…'] },
    { say: ['duri', '두리', '에… 에취——!!'] },
    { fx: 'tukk' }, { fx: 'shake' }, { fx: 'orbs' }, { wait: 0.8 },
    { say: ['byeori', '벼리', '…방금 그 "뚝딱" 소리 뭐야. 구슬이 시장 곳곳으로 날아갔잖아!!'] },
    { say: ['duri', '두리', '제, 제가 다 주워올게요! 약속해요!'] },
    { say: ['byeori', '벼리', '해 뜨기 전까지야. 못 찾으면 견습 취소! 문 열어 줄 테니 뛰어!'] },
    { flag: ['exitOpen', true] },
  ],
  pogo: [
    { say: ['byeori', '벼리', '(멀리서) 가시 돋친 건 밟지 마—! 공중에서 ↓+공격으로 내려찍으면 통통 튈 수 있어—!'] },
  ],
  to_mini: [
    { say: ['racoon', '너구리 손님', '끄아악! 도, 도와주세요! 광장에서 제 가면이 혼자 떠다녀요!'] },
    { say: ['racoon', '너구리 손님', '구슬 같은 걸 꿀꺽 삼키더니 저 난리라고요!'] },
  ],
  mini: [
    { say: ['mask', '왕탈', '나는 위대한 왕탈! 이 잘생긴 얼굴이야말로 축제의 주인공!'] },
    { say: ['duri', '두리', '죄송한데 그 구슬, 반납 좀 할게요!'] },
  ],
  after_mini: [
    { say: ['mask', '왕탈', '…아이고. 내가 무슨 짓을. 머쓱하구먼.'] },
    { say: ['racoon', '너구리 손님', '가면은 역시 얼굴에 써야 제맛이죠! 감사합니다!'] },
    { orb: 1 }, { wait: 0.6 },
    { say: ['duri', '두리', '소원 구슬 하나 회수! (1/2) 다음은 지붕길이다!'] },
    { flag: ['miniDead', true] },
  ],
  dash: [
    { say: ['byeori', '벼리', '지붕길은 틈이 넓어. 빈손으론 못 건너. …이거 받아.'] },
    { give: 'dash' },
    { say: ['byeori', '벼리', '바람 부적이야. Shift나 X를 누르면 바람처럼 휙! 닳는 거 아니니까 막 써.'] },
    { say: ['duri', '두리', '선배가 웬일로 다정…'] },
    { say: ['byeori', '벼리', '잔말 말고 뛰어! 해 뜬다!'] },
  ],
  checkpoint: [
    { toast: '저장 — 여기서 다시 시작합니다' },
  ],
  boss: [
    { say: ['jang', '장승 수문장', '…누구냐. 이 밤, 시장의 잠을 깨우는 소란은.'] },
    { say: ['duri', '두리', '구슬 돌려주세요! 안 그러면… 어, 엄청 두들길 거예요!'] },
    { say: ['jang', '장승 수문장', '기개는 가상하다. 허나 문지기는 물러서지 않는다!'] },
  ],
  ending: [
    { say: ['jang', '장승 수문장', '…졌다. 좋은 방망이질이었다, 꼬마.'] },
    { orb: 1 }, { wait: 0.6 },
    { say: ['duri', '두리', '소원 구슬 둘 다 회수—!! (2/2)'] },
    { say: ['byeori', '벼리', '둘 다 찾아왔어? …제법인데, 견습.'] },
    { say: ['duri', '두리', '그럼 저 이제 정식 도깨비죠?!'] },
    { say: ['byeori', '벼리', '그건 다음 이야기에서. 일단 아침 장사 준비나 돕고!'] },
    { flag: ['bossDead', true] },
  ],
};

// ===== 컷씬 실행기 =====
const Story = {
  active: false, steps: null, idx: -1, waitT: 0,
  line: null, shown: 0, lineDone: false, onEnd: null,

  start(id, game, onEnd) {
    this.steps = STORY[id];
    if (!this.steps) { if (onEnd) onEnd(); return; }
    this.active = true; this.idx = -1; this.waitT = 0;
    this.line = null; this.onEnd = onEnd || null;
    this.game = game;
    this.next();
  },
  // 스텝의 부수효과 적용 (스킵 시에도 호출됨)
  applyFx(s, instant) {
    const g = this.game;
    if (s.flag) g.flags[s.flag[0]] = s.flag[1];
    if (s.give === 'dash') { g.player.canDash = true; if (!instant) FX.text(g.player.x + g.player.w / 2, g.player.y - 20, '바람 부적 획득!', '#8ab8ff', true); }
    if (s.orb) { g.orbs += s.orb; if (!instant) { SFX.play('orb'); FX.text(g.player.x + g.player.w / 2, g.player.y - 30, '소원 구슬 회수!', '#ffeaa8', true); FX.burst(g.player.x + g.player.w / 2, g.player.y, '#ffeaa8', 18, { speed: 220, grav: 100 }); } }
    if (!instant && s.fx === 'shake') Cam.shake = 1.6;
    if (!instant && s.fx === 'tukk') { SFX.play('tukk'); FX.text(g.player.x + g.player.w / 2, g.player.y - 36, '뚝딱!!', '#ffd866', true); }
    if (s.fx === 'orbs') g.flags.accident = true; // 스킵해도 받침대 구슬 제거
    if (!instant && s.fx === 'orbs') {
      SFX.play('orb');
      const p = g.level.pedestal;
      const px = p ? p[0] * TILE + 16 : g.player.x;
      const py = p ? p[1] * TILE : g.player.y;
      FX.burst(px, py, '#ffeaa8', 26, { speed: 320, up: 200, grav: -60, life: 1.2, r: 6 });
    }
    if (!instant && s.toast) FX.text(this.game.player.x + this.game.player.w / 2, this.game.player.y - 28, s.toast, '#bfe3ff', true);
  },
  next() {
    this.idx++;
    if (this.idx >= this.steps.length) return this.end();
    const s = this.steps[this.idx];
    this.applyFx(s, false);
    if (s.say) {
      this.line = { face: s.say[0], who: s.say[1], text: s.say[2] };
      this.shown = 0; this.lineDone = false;
    } else {
      this.line = null;
      this.waitT = s.wait || (s.fx ? 0.25 : 0);
      if (this.waitT <= 0) this.next();
    }
  },
  skipAll() {
    // 남은 스텝의 플래그/획득만 즉시 적용
    for (let i = this.idx; i < this.steps.length; i++) this.applyFx(this.steps[i], true);
    this.end();
  },
  end() {
    this.active = false; this.line = null;
    if (this.onEnd) { const f = this.onEnd; this.onEnd = null; f(); }
  },
  update(dt) {
    if (!this.active) return;
    if (Input.p('esc')) { this.skipAll(); return; }
    if (this.line) {
      if (!this.lineDone) {
        this.shown += dt * 36;
        if (Math.floor(this.shown) % 3 === 0) SFX.play('talk');
        if (this.shown >= this.line.text.length) { this.shown = this.line.text.length; this.lineDone = true; }
        if (Input.p('confirm') || Input.p('jump') || Input.p('attack')) { this.shown = this.line.text.length; this.lineDone = true; }
      } else if (Input.p('confirm') || Input.p('jump') || Input.p('attack')) {
        this.next();
      }
    } else if (this.waitT > 0) {
      this.waitT -= dt;
      if (this.waitT <= 0) this.next();
    }
  },
  draw(ctx) {
    if (!this.active || !this.line) return;
    const bw = 720, bh = 120, bx = (VIEW_W - bw) / 2, by = VIEW_H - bh - 24;
    ctx.fillStyle = 'rgba(14,10,26,.92)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill();
    ctx.strokeStyle = '#ffd866'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 8); ctx.stroke();
    // 초상화 — assets 이미지(있으면) 우선, 없으면 코드 그림
    const PX = bx + 14, PY = by + 14, PS = 92;
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(PX, PY, PS, PS);
    const faceBase = this.line.face === 'duri' ? 'duri_idle' : this.line.face;
    const fimg = (typeof ImgSet !== 'undefined') ? ImgSet.cur(faceBase, performance.now() / 1000, 4) : null;
    if (fimg) {
      const s = Math.min(PS / fimg.width, PS / fimg.height) * 0.94;
      const dw = fimg.width * s, dh = fimg.height * s;
      ctx.save();
      ctx.beginPath(); ctx.rect(PX, PY, PS, PS); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fimg, PX + (PS - dw) / 2, PY + (PS - dh) / 2, dw, dh);
      ctx.restore();
    } else if (FACES[this.line.face]) FACES[this.line.face](ctx, PX, PY, PS);
    // 이름 + 대사
    ctx.fillStyle = '#ffd866';
    ctx.font = 'bold 17px Stardust, sans-serif';
    ctx.fillText(this.line.who, bx + 124, by + 34);
    ctx.fillStyle = '#f2ecdf';
    ctx.font = '16px Stardust, sans-serif';
    const text = this.line.text.slice(0, Math.floor(this.shown));
    // 줄바꿈 (한 줄 ~34자)
    const maxW = bw - 150;
    let lineStr = '', yy = by + 62;
    for (const chs of text) {
      if (ctx.measureText(lineStr + chs).width > maxW) { ctx.fillText(lineStr, bx + 124, yy); lineStr = chs; yy += 24; }
      else lineStr += chs;
    }
    ctx.fillText(lineStr, bx + 124, yy);
    if (this.lineDone) {
      ctx.fillStyle = `rgba(255,216,102,${0.5 + Math.sin(performance.now() / 200) * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(bx + bw - 30, by + bh - 22); ctx.lineTo(bx + bw - 18, by + bh - 22); ctx.lineTo(bx + bw - 24, by + bh - 14);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(242,236,223,.45)';
    ctx.font = '12px Stardust, sans-serif';
    ctx.fillText('Z/Space 다음 · Esc 스킵', bx + bw - 170, by + 20);
  },
};
