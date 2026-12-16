/* ============================================================
   ⚡ 포켓몬 한글 마스터  —  game.js
   ============================================================ */
(function () {
  'use strict';

  var D = document;
  function $(id) { return D.getElementById(id); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn, false); }
  function q(sel, root) { return (root || D).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function josa(word, withFin, noFin) {
    /* 규칙은 v2_data.js의 공통 함수 하나만 쓴다 (자모 'ㅁ' → '미음' → 'ㅁ'이라고) */
    if (window.PKV2 && PKV2.josa) return PKV2.josa(word, withFin, noFin);
    var t = String(word), c = t.charCodeAt(t.length - 1) - 0xAC00;
    var jong = (c >= 0 && c <= 11171) ? c % 28 : 0;
    return t + (jong ? withFin : noFin);
  }
  function shuffled(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) { var j = rnd(i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  function setDis(id, v) { var e = $(id); if (e) e.disabled = v; }
  function show(id) { var e = $(id); if (e) e.hidden = false; }
  function hide(id) { var e = $(id); if (e) e.hidden = true; }

  /* ---------------- storage ---------------- */
  var ST = {
    get: function (k, d) {
      try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };

  var G = {
    caught: [],
    dex: [],
    candy: 3,
    balls: { m: 10, s: 0, h: 0, x: 0 },
    badges: [],
    partner: 25,
    diff: 1,
    tlevel: 1,
    cards: [],
    injured: {},
    qmode: 'word'
  };

  function loadState() {
    var dex = ST.get('pk.dex', null);
    if (!dex) {
      G.dex = [25]; G.caught = [25]; G.partner = 25; G.candy = 3;
      G.balls = { m: 10, s: 0, h: 0, x: 0 }; G.badges = []; G.cards = []; G.injured = {};
      ST.set('pk.dex', G.dex); ST.set('pk.caught', G.caught);
      ST.set('pk.partner', G.partner); ST.set('pk.candy', G.candy);
      ST.set('pk.balls', G.balls); ST.set('pk.badges', G.badges);
      ST.set('pk.cards', G.cards);
      return;
    }
    G.dex = dex;
    G.caught = ST.get('pk.caught', [25]);
    G.candy = ST.get('pk.candy', 0);
    G.balls = ST.get('pk.balls', { m: 10, s: 0, h: 0, x: 0 });
    G.badges = ST.get('pk.badges', []);
    G.partner = ST.get('pk.partner', 25);
    G.diff = ST.get('pk.diff', 1);
    G.tlevel = ST.get('pk.tlevel', 1);
    G.cards = ST.get('pk.cards', []);
    if (!G.cards.length) G.cards = [];
    /* 옛 8등급(E~SSR) 카드 → AR/SR/SSR 로 한 번만 자동 변환 (pk.gradev 로 표시) */
    if (Number(ST.get('pk.gradev', 0)) !== 3) {
      for (var ci = 0; ci < G.cards.length; ci++) {
        var og = G.cards[ci].g;
        var OLD_IDX = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6, SSR: 7 };
        var ogk = typeof og === 'string' ? String(og).toUpperCase() : '';
        var on = ogk ? (OLD_IDX[ogk] != null ? OLD_IDX[ogk] : 0) : Number(og);
        if (!(on >= 0)) on = 0;
        G.cards[ci].g = on <= 3 ? 0 : (on <= 5 ? 1 : 2);
      }
      ST.set('pk.cards', G.cards);
      ST.set('pk.gradev', 3);
    }
    G.injured = ST.get('pk.injured', {}) || {};
    G.qmode = ST.get('pk.qmode', 'word') || 'word';
    if (G.qmode === 'alpha' || G.qmode === 'enword') G.qmode = 'word';
    if (!G.caught.length) { G.caught = [25]; }
    if (G.dex.indexOf(G.partner) < 0 && G.caught.indexOf(G.partner) < 0) { G.partner = G.caught[0]; }
  }
  function saveDex() { ST.set('pk.dex', G.dex); }
  function saveCaught() { ST.set('pk.caught', G.caught); }
  function saveCandy() { ST.set('pk.candy', G.candy); refreshHUD(); }
  function saveBalls() { ST.set('pk.balls', G.balls); refreshHUD(); }
  function saveBadges() { ST.set('pk.badges', G.badges); refreshHUD(); }

  /* ---------------- data ---------------- */
  var DATA = window.POKE_DATA || {};
  var WORDS = window.POKE_WORDS || { 1: [], 2: [], 3: [] };
  var GYMS = window.GYMS || [];
  var SGYMS = window.SPECIAL_GYMS || [];
  var WIMG = window.AIYA_WORD_IMGS || {};
  var ALLTTS = Object.assign({}, window.AIYA_TTS_DATA || {}, window.POKE_TTS || {}, window.EN_TTS || {}, window.PKV2_TTS || {});
  var POKE_IMG = window.POKE_IMG || {};
  var LEG_IMG = window.POKE_LEGEND_IMG || {};

  var LEGENDS = {
    901: { n: '잠옷 수민', t: ['psychic'], x: 0, r: 3, leg: 1, img: 'pajama' },
    902: { n: '아이언 수현', t: ['steel'], x: 0, r: 3, leg: 1, img: 'iron' },
    903: { n: '스파이더 수민', t: ['bug'], x: 0, r: 3, leg: 1, img: 'spider' }
  };
  var DEX_TOTAL = 151 + 3;   /* 1세대 151 + 히든 전설 3 */

  /* 수민·수현 스페셜 카드 3종 — 사람 히어로 전용 특성·기술·설명 (타입 기본값 대신 쓴다) */
  var HERO = {
    901: {
      name: '잠옷 수민', ab: '포근한 무술가',
      abDesc: '부드러운 잠옷 차림이지만 기합 소리는 누구보다 크다.',
      mv: '번개 슈퍼 발차기', mvDesc: '전설의 무술 발차기로 상대를 한 방에 쓰러뜨린다!',
      em: '🥋'
    },
    902: {
      name: '아이언 수현', ab: '아크 리액터',
      abDesc: '가슴의 에너지 코어가 빛나며 무적의 힘을 낸다.',
      mv: '하이퍼 리펄서 빔', mvDesc: '눈부신 에너지 광선으로 상대를 단숨에 날려 버린다!',
      em: '🤖'
    },
    903: {
      name: '스파이더 수민', ab: '거미줄 직감',
      abDesc: '위기가 다가오면 재빠르게 피하고 반격한다.',
      mv: '스파이더 웹 슛', mvDesc: '손목에서 강력한 거미줄을 쏘아 상대를 꽁꽁 묶는다!',
      em: '🕷'
    }
  };
  function heroOf(id) { return HERO[Number(id)] || null; }

  function mon(id) {
    id = Number(id);
    if (LEGENDS[id]) {
      if (id >= 901 && window.PKV2 && PKV2.core && PKV2.core.S().familyMode !== 'family') {
        return { n: '전설의 친구', t: LEGENDS[id].t, x: 0, r: 3, leg: 1, img: LEGENDS[id].img };
      }
      return LEGENDS[id];
    }
    return DATA[String(id)] || { n: '???', t: ['normal'], x: 0, r: 0 };
  }
  function monImg(id) {
    id = Number(id);
    if (LEGENDS[id]) return LEG_IMG[LEGENDS[id].img] || '';
    return POKE_IMG[String(id)] || '';
  }
  function monNo(id) {
    id = Number(id);
    if (id >= 900) return '★' + (id - 900);
    var s = String(id);
    while (s.length < 3) s = '0' + s;
    return 'No.' + s;
  }

  var TYPE = {
    normal: ['#A8A878', '몸통박치기'],
    fire: ['#EF7C33', '불꽃세례'],
    water: ['#5B8FE8', '물대포'],
    electric: ['#E9B600', '전기쇼크'],
    grass: ['#6AB446', '덩굴채찍'],
    ice: ['#63C3C8', '얼음뭉치'],
    fighting: ['#BC3B33', '태권킥'],
    poison: ['#9B4E9B', '독침'],
    ground: ['#C9A24A', '땅파기'],
    flying: ['#9783E0', '날개치기'],
    psychic: ['#EE5C86', '염동력'],
    bug: ['#93A31E', '벌레먹기'],
    rock: ['#A89130', '돌떨구기'],
    ghost: ['#6E5689', '섀도볼'],
    dragon: ['#6A38E0', '용의분노'],
    steel: ['#8B98A6', '강철날개']
  };
  var TYPE_KO = {
    normal: '노말', fire: '불꽃', water: '물', electric: '전기', grass: '풀', ice: '얼음',
    fighting: '격투', poison: '독', ground: '땅', flying: '비행', psychic: '에스퍼',
    bug: '벌레', rock: '바위', ghost: '고스트', dragon: '드래곤', steel: '강철'
  };
  function typeColor(t) { return (TYPE[t] || TYPE.normal)[0]; }
  function typeName(t) { return TYPE_KO[t] || '노말'; }
  function moveOf(t) { return (TYPE[t] || TYPE.normal)[1]; }

  /* ---------------- audio ---------------- */
  /* 모바일(아이패드 사파리·안드로이드 웹뷰)은 사용자 터치 밖에서 만든 새 Audio 재생을 막는다.
     그래서 오디오 요소 하나를 처음 터치 때 미리 열어 두고(unlock) 계속 그 요소로만 재생한다. */
  var AU = { el: null, seq: 0, unlocked: false, blocked: false };
  var AUDIO = { rate: 1, vol: 1 };
  var SILENT_WAV = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  function ttsSrc(key) { return ALLTTS[key] || null; }
  function audioEl() {
    if (!AU.el) {
      try { AU.el = new Audio(); AU.el.preload = 'auto'; AU.el.setAttribute('playsinline', ''); }
      catch (e) { AU.el = null; }
    }
    return AU.el;
  }
  /* 첫 터치 안에서 무음 재생 → 그 요소는 화면 터치와 상관없이 다시 재생할 수 있게 된다 */
  function unlockAudio() {
    if (AU.unlocked) return;
    var a = audioEl();
    if (!a) return;
    AU.unlocked = true;
    try {
      a.src = SILENT_WAV;
      var p = a.play();
      if (p && p.then) {
        p.then(function () { try { a.pause(); } catch (e) { } }).catch(function () { });
      }
    } catch (e) { }
  }
  function play(key, cb) {
    var s = ttsSrc(key);
    if (!s) { if (cb) setTimeout(cb, 10); return; }
    if (AUDIO.sfx === false && /^(mv:|combo_)/.test(String(key))) { if (cb) setTimeout(cb, 10); return; }
    var a = audioEl();
    if (!a) {
      try {
        var na = new Audio(s);
        try { na.volume = AUDIO.vol; na.defaultPlaybackRate = AUDIO.rate; na.playbackRate = AUDIO.rate; } catch (e) { }
        na.addEventListener('ended', function () { if (cb) cb(); });
        var np = na.play();
        if (np && np.catch) np.catch(function () { if (cb) setTimeout(cb, 10); });
      } catch (e) { if (cb) setTimeout(cb, 10); }
      return;
    }
    var my = ++AU.seq;
    try {
      try { a.pause(); } catch (e) { }
      a.onended = function () { if (my === AU.seq) { AU.blocked = false; if (cb) cb(); } };
      a.onerror = function () { if (my === AU.seq) { if (cb) setTimeout(cb, 10); } };
      a.onloadedmetadata = function () { if (my === AU.seq) { try { a.playbackRate = AUDIO.rate; } catch (e) { } } };
      a.src = s;
      try { a.volume = AUDIO.vol; a.defaultPlaybackRate = AUDIO.rate; a.playbackRate = AUDIO.rate; } catch (e) { }
      var p2 = a.play();
      if (p2 && p2.then) {
        p2.then(function () { if (my === AU.seq) { try { a.playbackRate = AUDIO.rate; } catch (e) { } } })
          .catch(function () { if (my === AU.seq) { AU.blocked = true; if (cb) setTimeout(cb, 10); } });
      } else { AU.blocked = false; }
    } catch (e) { if (cb) setTimeout(cb, 10); }
  }
  function say(keys) {
    var list = [].concat(keys), i = 0;
    function next() {
      if (i >= list.length) return;
      var k = list[i++];
      play(k, next);
    }
    next();
  }
  function stopAudio() { try { if (AU.el) { AU.el.pause(); AU.el.currentTime = 0; } } catch (e) { } }

  /* ---------------- hud ---------------- */
  function totalBalls() { return G.balls.m + G.balls.s + G.balls.h + G.balls.x; }
  function refreshHUD() {
    $('w-candy').textContent = String(G.candy);
    var bm = $('w-ball-m'), bs = $('w-ball-s'), bh = $('w-ball-h'), bx = $('w-ball-x');
    if (bm) bm.textContent = String(G.balls.m || 0);
    if (bs) bs.textContent = String(G.balls.s || 0);
    if (bh) bh.textContent = String(G.balls.h || 0);
    if (bx) bx.textContent = String(G.balls.x || 0);
    var b = 0;
    for (var i = 0; i < G.badges.length; i++) if (G.badges[i] < 8) b++;
    $('w-badges').textContent = b + '/8';
    $('w-dex').textContent = G.dex.length + '/' + DEX_TOTAL;
    var wc = $('w-cards');
    if (wc) wc.textContent = String(G.cards ? G.cards.length : 0);
    paintSummary();
  }
  var toastT = 0;
  function clearToast() {
    var t = $('toast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
    clearTimeout(toastT);
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }
  function addCandy(n) { G.candy = Math.max(0, G.candy + n); saveCandy(); }
  /* 타자 정답 — 화면 가운데 큼직한 사탕 +N 팝업 */
  var candyFxT = 0;
  function candyPop(n, extra) {
    var fx = $('candyfx');
    if (!fx) return;
    var num = $('cfx-num'), sub = $('cfx-sub');
    if (num) num.textContent = '+' + n;
    if (sub) sub.textContent = extra || '사탕';
    var box = fx.querySelector('.cfxbox');
    if (box) { box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; }
    fx.hidden = false;
    clearTimeout(candyFxT);
    candyFxT = setTimeout(function () { fx.hidden = true; }, 1080);
    tone(1040); setTimeout(function () { tone(1320); }, 110);
  }
  function addBall(kind, n) { G.balls[kind] = Math.max(0, (G.balls[kind] || 0) + n); saveBalls(); }

  /* ---------------- generic message ---------------- */
  var msgCb = null, msgCancelCb = null;
  function showMsg(title, body, cb, cancelLabel, okLabel, okGhost) {
    $('msg-title').textContent = title;
    $('msg-body').innerHTML = String(body).replace(/\n/g, '<br>');
    msgCb = cb || null; msgCancelCb = null;
    var okb = $('msg-ok'), cxb = $('msg-cancel');
    if (okb) { okb.textContent = okLabel || '확인'; okb.className = 'bigbtn' + (okGhost ? ' ghost' : ''); }
    if (cxb) {
      cxb.textContent = cancelLabel || '';
      cxb.hidden = !cancelLabel;
      cxb.className = 'bigbtn' + (okGhost ? '' : ' ghost');
    }
    show('ov-msg');
  }
  on($('msg-ok'), 'click', function () {
    hide('ov-msg');
    var cb = msgCb; msgCb = null;
    var cc = msgCancelCb; msgCancelCb = null;
    if (cb) setTimeout(cb, 60);
  });
  if ($('msg-cancel')) on($('msg-cancel'), 'click', function () {
    hide('ov-msg');
    msgCb = null;
    var cc = msgCancelCb; msgCancelCb = null;
    if (cc) setTimeout(cc, 60);
  });

  /* ============================================================
     학습 모드 — 한글 자모 · 한글 낱말 (영어 모드는 쓰지 않음)
     ============================================================ */
  var ENW_RAW = [['사과','apple'],['바나나','banana'],['포도','grape'],['딸기','strawberry'],['수박','watermelon'],['복숭아','peach'],['파인애플','pineapple'],['체리','cherry'],['오렌지','orange'],['우유','milk'],['빵','bread'],['케이크','cake'],['피자','pizza'],['햄버거','hamburger'],['초콜릿','chocolate'],['사탕','candy'],['당근','carrot'],['옥수수','corn'],['계란','egg'],['레몬','lemon'],['키위','kiwi'],['망고','mango'],['메론','melon'],['감자','potato'],['토마토','tomato'],['버섯','mushroom'],['치즈','cheese'],['주스','juice'],['쿠키','cookie'],['도넛','donut'],['젤리','jelly'],['푸딩','pudding'],['팝콘','popcorn'],['강아지','dog'],['고양이','cat'],['토끼','rabbit'],['사자','lion'],['호랑이','tiger'],['코끼리','elephant'],['기린','giraffe'],['원숭이','monkey'],['곰','bear'],['판다','panda'],['돼지','pig'],['소','cow'],['개구리','frog'],['병아리','chick'],['오리','duck'],['펭귄','penguin'],['고래','whale'],['문어','octopus'],['상어','shark'],['공룡','dinosaur'],['나비','butterfly'],['꿀벌','bee'],['거북이','turtle'],['여우','fox'],['늑대','wolf'],['사슴','deer'],['다람쥐','squirrel'],['하마','hippo'],['악어','crocodile'],['얼룩말','zebra'],['캥거루','kangaroo'],['코알라','koala'],['양','sheep'],['부엉이','owl'],['독수리','eagle'],['백조','swan'],['게','crab'],['새우','shrimp'],['오징어','squid'],['잠자리','dragonfly'],['무당벌레','ladybug'],['달팽이','snail'],['지렁이','worm'],['자동차','car'],['버스','bus'],['기차','train'],['비행기','airplane'],['로켓','rocket'],['소방차','fire truck'],['경찰차','police car'],['구급차','ambulance'],['자전거','bicycle'],['배','boat'],['헬리콥터','helicopter'],['트럭','truck'],['택시','taxi'],['지하철','subway'],['오토바이','motorcycle'],['트랙터','tractor'],['우주선','spaceship'],['요트','yacht'],['잠수함','submarine'],['열기구','hot air balloon'],['꽃','flower'],['해','sun'],['달','moon'],['별','star'],['구름','cloud'],['무지개','rainbow'],['나무','tree'],['눈사람','snowman'],['선물','present'],['풍선','balloon'],['왕관','crown'],['로봇','robot'],['우산','umbrella'],['모자','hat'],['신발','shoes'],['가방','bag'],['시계','clock'],['안경','glasses'],['인형','doll'],['블록','block'],['공','ball'],['연필','pencil']];
  var ENG = { letters: [], words: [] };
  (function () {
    var L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (var i = 0; i < L.length; i++) ENG.letters.push(L.charAt(i));
    for (var k = 0; k < ENW_RAW.length; k++) {
      var ko = ENW_RAW[k][0], en = ENW_RAW[k][1];
      if (WIMG[ko]) ENG.words.push({ ko: ko, en: en });
    }
  })();
  var JAMO_ALL = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
    'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ'];
  var PRACTICE = { on: false };

  /* 받침 유무에 따른 조사 — 'ㅁ'이라고 / 'ㅏ'라고 (공통 함수로 위임) */
  function josaOf(txt, withJong, withoutJong) {
    if (window.PKV2 && PKV2.josaPart) return PKV2.josaPart(txt, withJong, withoutJong);
    var last = String(txt || '').slice(-1);
    var withB = false;
    if (last >= '\u3131' && last <= '\u314e') withB = true;
    else if (last >= '\u314f' && last <= '\u3163') withB = false;
    else if (last >= '가' && last <= '힣') withB = ((last.charCodeAt(0) - 0xAC00) % 28) !== 0;
    return withB ? withJong : withoutJong;
  }

  function choiceFrom(correct, pool, n) {
    var out = [correct], cand = shuffled(pool.filter(function (x) { return x !== correct; }));
    for (var i = 0; i < cand.length && out.length < n; i++) out.push(cand[i]);
    return shuffled(out);
  }

  function newQuestion() {
    var mode = B.qmode || 'word', i;
    /* 합체 배틀: 조각을 모아 글자를 만드는 전용 문제 */
    if (window.PKV2 && PKV2._mergeNext && PKV2.merge && PKV2.merge._active) {
      try { return PKV2._mergeNext(); } catch (e) { }
    }
    if (window.PKV2 && PKV2.core) {
      var vs = PKV2.core.S();
      if (vs.learnOn !== false && (mode === 'word' || mode === 'jamo' || mode === 'cons' || mode === 'vow')) {
        /* 체육관은 낱말 놀이 세부 모드(wordPlay)를 물려받지 않고 여러 유형을 섞어 낸다 */
        var gymPlain = (B.mode === 'gym');
        var vq = (B.mode === 'adv' && PKV2.core.ADstate().on) ? PKV2.core.makeAdv() : PKV2.core.makeFree(mode, gymPlain);
        if (vq) return vq;
      }
    }
    if (mode === 'jamo') {
      var g = pick(JAMO_ALL);
      return { word: g, key: 'jam:' + g, img: '', choices: choiceFrom(g, JAMO_ALL, 4), kind: 'jamo' };
    }
    if (mode === 'alpha') {
      var ch = pick(ENG.letters);
      var lower = Math.random() < 0.5;
      var show = lower ? ch.toLowerCase() : ch;
      var opts = [];
      for (i = 0; i < ENG.letters.length; i++) opts.push(lower ? ENG.letters[i].toLowerCase() : ENG.letters[i]);
      return { word: show, key: 'en:l:' + ch, img: '', choices: choiceFrom(show, opts, 4), kind: 'alpha' };
    }
    if (mode === 'enword' && ENG.words.length) {
      var w = pick(ENG.words);
      var words = [];
      for (i = 0; i < ENG.words.length; i++) words.push(ENG.words[i].en);
      return { word: w.en, key: 'en:w:' + w.en, img: WIMG[w.ko] || '', choices: choiceFrom(w.en, words, 4), kind: 'enword' };
    }
    var level = B.practice ? 1 : B.diff;
    var pool = WORDS[String(level)] || WORDS['1'];
    var word = pick(pool);
    return { word: word, key: word, img: WIMG[word] || '', choices: makeChoices(word, level), kind: 'word' };
  }

  var IDX = { word: 0, jamo: 1, alpha: 2, enword: 3 };
  function paintModes() {
    qa('[data-mode]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === (G.qmode || 'word'));
    });
    qa('[data-lv]').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-lv')) === G.diff);
    });
    var p = $('btn-practice');
    if (p) p.classList.toggle('on', PRACTICE.on);
  }

  /* ============================================================
     BATTLE
     ============================================================ */
  var BOSS_TEXT = {
    0: '나는 바위의 웅이! 단단한 마음으로 도전해봐라!',
    1: '나는 물의 이슬이! 내 물대포를 피할 수 있을까?',
    2: '나는 전기의 마티스! 번쩍번쩍 전기쇼크다!',
    3: '나는 풀의 민화! 꽃과 함께 싸워볼까?',
    4: '나는 독의 독수! 스멀스멀 독을 조심해!',
    5: '나는 에스퍼의 초련! 마음을 읽을 수 있단다!',
    6: '나는 불의 강연! 뜨겁게 타올라라!',
    7: '나는 땅의 비주기! 이 마지막 관문을 넘어봐라!',
    8: '나는 춤추는 수현이! 춤추면서 도전해볼까?',
    9: '나는 펀치댄스 수현이! 펀치를 피해봐라!'
  };
  var B = {
    mode: 'wild', active: false, diff: 1, practice: false,
    foe: { id: 0, hp: 0, max: 0, r: 0 },
    hearts: 3, q: null, combo: 0, busy: false, correct: 0, throwing: false,
    gym: null, catch: null, pendingCard: null,
    t: { id: 0, start: 0 }
  };
  /* 도전 모드 제한 시간 — 5세가 너무 급하게 끝나지 않도록 25초 (PATCH 16 · 5차) */
  var SAFE = 25;
  /* 체육관은 관장전이라 조금 짧게, 그래도 20초는 넉넉히 준다 */
  var SAFE_GYM = 20;
  function timeLimit() {
    if (B.mode === 'gym') return SAFE_GYM;
    try {
      var st = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
      var sec = st ? Number(st.sec) : SAFE;
      if (sec >= 5 && sec <= 120) return sec;
    } catch (e) { }
    return SAFE;
  }

  function renderHearts() {
    var h = $('hearts');
    if (!h) return;
    var s = '';
    for (var i = 0; i < 3; i++) s += '<span class="' + (i < B.hearts ? 'on' : '') + '" aria-hidden="true">❤️</span>';
    h.innerHTML = s;
    /* 화면의 하트뿐 아니라 접근성 이름도 남은 수에 맞춘다 */
    h.setAttribute('role', 'img');
    h.setAttribute('aria-label', B.hearts > 0 ? ('남은 하트 ' + B.hearts + '개') : '남은 하트 없음');
  }

  function partnerTypes() {
    var p = allyMon();
    return p.t || ['normal'];
  }

  /* ---------- 메인 히어로: 파트너 포켓몬 반응 (2026-12-14) ---------- */
  var HERO_LINES = [
    '안녕! 오늘도 <br>한글 모험 떠나자!',
    '같이 글자를 모으면<br>더 신나!',
    '너랑 있으면<br>하루가 즐거워!',
    '한 글자씩<br>힘차게 가자!',
    '체육관 관장님들이<br>기다리고 있어!'
  ];
  var heroLine = 0;
  function heroTap() {
    unlockAudio();
    var el = $('hero-mon'), b = $('hero-bubble');
    if (el) {
      el.classList.remove('cheer'); void el.offsetWidth; el.classList.add('cheer');
      setTimeout(function () { el.classList.remove('cheer'); }, 700);
    }
    if (b) {
      heroLine = (heroLine + 1) % HERO_LINES.length;
      b.innerHTML = HERO_LINES[heroLine];
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }
    play('p' + G.partner);
  }

  function paintStart() {
    var p = mon(G.partner);
    if (!G.hero) {
      var pool = [];
      for (var hi = 1; hi <= 151; hi++) if (mon(hi).r < 2) pool.push(hi);
      G.hero = [pick(pool), G.partner, pick(pool)];
    }
    var h1 = $('h1'); if (h1) h1.src = monImg(G.hero[0]);
    var h2 = $('h2'); if (h2) h2.src = monImg(G.hero[1]);
    var h3 = $('h3'); if (h3) h3.src = monImg(G.hero[2]);
    var pimg = $('start-partner-img'); if (pimg) pimg.src = monImg(G.partner);
    var hn = $('hero-name'); if (hn) hn.textContent = p.n;
    var himg = $('hero-img');
    if (himg) {
      var hsrc = monImg(G.partner);
      if (himg.getAttribute('src') !== hsrc) himg.src = hsrc;
    }
    var pn = $('start-partner-name'); if (pn) pn.textContent = p.n;
    var tt = '';
    (p.t || []).forEach(function (t) {
      tt += '<span class="tchip" style="background:' + typeColor(t) + '">' + typeName(t) + '</span>';
    });
    var pt = $('start-partner-types'); if (pt) pt.innerHTML = tt;
    var injEl = $('start-partner-inj');
    if (injEl) {
      var left = G.injured[G.partner] || 0;
      injEl.hidden = left <= 0;
      injEl.textContent = left > 0 ? ('💤 ' + left + '번 더 놀면 회복해요') : '';
    }
    var b = 0;
    for (var i = 0; i < G.badges.length; i++) if (G.badges[i] < 8) b++;
    var pgb = $('play-gym-badge');
    if (pgb) pgb.textContent = b + '/8 배지';
    var foot = $('start-foot');
    if (foot) foot.innerHTML = '<span>잡은 친구 ' + G.caught.length + '마리</span><span>배지 ' + b + '/8</span><span>🍬 ' + G.candy + '</span>';
    /* 마을 배너 · 요약 */
    var vb = $('vb-sub');
    if (vb) {
      var hurt = 0;
      for (var k in G.injured) if (G.injured[k] > 0) hurt++;
      vb.textContent = '친구 ' + G.caught.length + '마리 · 배지 ' + b + '/8' + (hurt ? ' · 병원 ' + hurt : '');
    }
    paintSummary();
    paintModes();
  }

  /* 상단 요약(사탕·볼·도감·배지) */
  function paintSummary() {
    var c = $('sum-candy'); if (c) c.textContent = String(G.candy);
    var bl = $('sum-balls');
    if (bl) bl.textContent = String(totalBalls());
    var dx = $('sum-dex'); if (dx) dx.textContent = G.caught.length + '/151';
    var bd = $('sum-badges');
    if (bd) {
      var n = 0;
      for (var i = 0; i < G.badges.length; i++) if (G.badges[i] < 8) n++;
      bd.textContent = n + '/8';
    }
  }

  function paintAlly() {
    var p = allyMon();
    $('ally-img').src = allyImg();
    $('ally-name').textContent = p.n;
    var t = (p.t || ['normal'])[0];
    var mc = $('movechip');
    mc.textContent = moveOf(t);
    mc.style.background = typeColor(t);
    renderHearts();
    paintEvoGauge();
  }

  /* ---------- 2026-12-17: 파트너 승수 진화 (20판) ---------- */
  var EVO_NEED = 20;
  var EVO_AFTER = null;
  function pwinMap() {
    var st = ST.get('pk.pwins', {});
    return (st && typeof st === 'object') ? st : {};
  }
  function pwinsOf(id) { return Number(pwinMap()[Number(id)] || 0); }
  function paintEvoGauge() {
    var box = $('ally-evo');
    if (!box) return;
    var id = allyId();
    var d = mon(id);
    var show = !!(d && d.x);
    box.hidden = !show;
    if (!show) return;
    var w = Math.min(EVO_NEED, pwinsOf(id));
    var bar = $('ally-evobar'), tx = $('ally-evotxt');
    if (bar) bar.style.width = Math.round(w / EVO_NEED * 100) + '%';
    if (tx) tx.textContent = w + '/' + EVO_NEED;
  }
  function partnerWin() {
    var id = allyId();
    var d = mon(id);
    if (!d || !d.x) { paintEvoGauge(); return; }
    var st = pwinMap();
    var w = Number(st[id] || 0) + 1;
    st[id] = w;
    ST.set('pk.pwins', st);
    paintEvoGauge();
    if (w >= EVO_NEED) B.evoPending = id;
  }
  /* 승수 20을 채운 파트너의 진화 연출 → 랜덤 카드 까기 → 이어서 볼 던지기 */
  function runPartnerEvolve() {
    var id = Number(B.evoPending || allyId());
    B.evoPending = 0;
    var d = mon(id);
    if (!d || !d.x) { openCatch(); return; }
    var nx = d.x;
    $('evo-go').textContent = '좋아!';
    $('evo-go').hidden = true;
    $('evo-img').classList.remove('shiver');
    $('evo-img').src = monImg(id);
    $('evo-text').textContent = d.n + ', 진화한다!';
    show('ov-evolve');
    play('say:evolve');
    setTimeout(function () {
      var fl = $('evo-flash');
      if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    }, 700);
    setTimeout(function () {
      $('evo-img').src = monImg(nx);
      for (var i = 0; i < 14; i++) {
        var sp = D.createElement('span');
        sp.className = 'spark';
        sp.textContent = pick(['✨', '⭐', '💫', '🌟']);
        sp.style.left = '50%'; sp.style.top = '50%';
        sp.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px');
        sp.style.setProperty('--dy', (Math.random() * 240 - 120) + 'px');
        q('.evo', $('ov-evolve')).appendChild(sp);
        (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1100); })(sp);
      }
      $('evo-text').textContent = '축하해! ' + josa(mon(nx).n, '이', '가') + ' 되었어!';
      play('say:evolved');
    }, 1500);
    setTimeout(function () {
      var i2 = G.caught.indexOf(id);
      if (i2 >= 0) G.caught.splice(i2, 1, nx);
      if (G.dex.indexOf(nx) < 0) G.dex.push(nx);
      if (G.partner === id) { G.partner = nx; ST.set('pk.partner', nx); }
      var st = pwinMap(); st[id] = 0; st[nx] = 0; ST.set('pk.pwins', st);
      delete G.injured[id];
      saveInjured(); saveCaught(); saveDex();
      B.allyId = nx;
      paintAlly(); paintStart(); refreshHUD();
      if (!$('dexwrap').hidden) paintDex();
      $('evo-go').hidden = false;
      EVO_AFTER = function () {
        var rec = addCard(nx, 'h');
        openGacha(rec, 'evo');
      };
    }, 2100);
  }

  function spawnFoe(diff, practice) {
    var total = 0, weights = [], ids = [];
    for (var i = 1; i <= 151; i++) {
      var r = (DATA[String(i)] || { r: 0 }).r;
      var w;
      if (practice) {
        w = r === 0 ? 10 : (r === 1 ? 3 : (r === 2 ? 0.4 : 0));
      } else if (diff <= 1) {
        w = r === 0 ? 10 : (r === 1 ? 4.5 : (r === 2 ? 1 : 0));
      } else if (diff === 2) {
        w = r === 0 ? 5 : (r === 1 ? 6 : (r === 2 ? 3 : 0.18));
      } else {
        w = r === 0 ? 2 : (r === 1 ? 5 : (r === 2 ? 5 : 0.8));
      }
      if (w <= 0) continue;
      ids.push(i); weights.push(w); total += w;
    }
    var x = Math.random() * total, acc = 0;
    for (var k = 0; k < ids.length; k++) {
      acc += weights[k];
      if (x <= acc) return ids[k];
    }
    return ids[ids.length - 1];
  }

  /* 2026-12-17: 야생 조우 — 일반 9칸, 로켓단 5%는 18칸, 전설은 아주 가끔 */
  var ROCKET_MONS = [52, 95, 109];
  var ROCKET_NAMES = { 52: '나옹', 95: '롱스톤', 109: '또가스' };
  var LEGEND_IDS = [144, 145, 146, 150, 151];
  function rollEncounter() {
    var ev = '', id;
    if (Math.random() < 0.05) { ev = 'rocket'; id = pick(ROCKET_MONS); }
    else if (Math.random() < 0.015) { ev = 'legend'; id = pick(LEGEND_IDS); }
    else { id = spawnFoe(G.diff, B.practice); }
    var d = mon(id);
    var hp = ev === 'rocket' ? 18 : 9;
    return { id: id, hp: hp, ev: ev, r: d.r || 0 };
  }

  /* 싸울 친구가 없을 때 — 빼앗겼는지, 모두 부상인지 알려 준다 */
  function noFighter() {
    if (!G.caught.length && stolenList().length) {
      showMsg('친구를 빼앗겼어!', '로켓단이 친구를 데려갔어!\n마을의 로켓단 아지트에서 구해 와!', openLair, null, '아지트로');
      return;
    }
    showMsg('모두 지쳤어!', '친구들이 모두 부상이라 싸울 수 없어요.\n마을의 🏥 병원에서 💉 주사기로 치료해 주세요!', openHospital);
  }

  function startWild(diff, practice) {
    if (!ensurePartner()) { noFighter(); return; }
    /* 합체 배틀이 아닌 판은 합체 상태를 반드시 내린다 (이전 판의 합체 문제가 새지 않게) */
    if (window.PKV2 && PKV2.merge) PKV2.merge._active = false;
    B.ticked = false; B.injuredNow = null;
    B.mode = 'wild'; B.diff = diff; B.practice = !!practice;
    B.qmode = G.qmode || 'word';
    G.diff = diff; ST.set('pk.diff', diff);
    var enc = rollEncounter();
    var id = enc.id;
    var d = mon(id);
    B.enc = enc.ev;
    B.foe = { id: id, max: enc.hp, hp: enc.hp, r: d.r || 0 };
    B.hearts = 3; B.hpCost = {}; B.pendingNext = false; B.combo = 0; B.busy = false; B.correct = 0; B.throwing = false;
    B.winCounted = false; B.evoPending = 0;
    B.gym = null;
    B.catch = { phase: 'normal', fails: 0, downs: 0 };
    B.pendingCard = null;
    beginBattle();
    playModeIntro((B.qmode === 'jamo') ? { type: 'jamo' }
      : (B.qmode === 'cons') ? { type: 'cons' }
        : (B.qmode === 'vow') ? { type: 'vow' }
          : { type: 'word', wordPlay: (window.PKV2 && PKV2.core) ? PKV2.core.S().wordPlay : '' });
  }

  /* 게임에 들어갈 때 게임 방법을 한 번만 말해 준다 (야생 포켓몬 등장 멘트 대신) */
  function playModeIntro(spec) {
    try {
      if (!(window.PKV2 && PKV2.voice && PKV2.voice.introKeyFor)) return;
      var key = PKV2.voice.introKeyFor(spec || {});
      if (key) PKV2.voice.intro(key);
    } catch (e) { }
  }

  /* 배틀 중에만 상단 헤더에 작은 ← 나가기가 보인다 */
  function syncExitBtn() {
    var b = $('btn-exit');
    if (b) b.hidden = !B.active;
  }

  function beginBattle() {
    B.active = true;
    clearRevive();
    clearPlay();
    hideTrainer();
    hide('start'); show('bstage'); show('play');
    syncExitBtn();
    var d = mon(B.foe.id);
    $('foe-name').textContent = d.n;
    $('foe-lv').textContent = 'Lv.' + (5 + (d.r || 0) * 3);
    $('foe-img').src = monImg(B.foe.id);
    $('foe-img').style.opacity = '1';
    $('foe-img').style.transform = 'none';
    $('foe-img').className = '';
    $('foe-hp').style.width = '100%';
    var hpw = $('foe-hpwrap');
    if (hpw) {
      var cells = (B.foe.max === 18) ? 18 : 9;
      hpw.setAttribute('data-cells', String(cells));
      hpw.style.setProperty('--n', String(cells));
      hpw.classList.remove('low');
    }
    paintAlly();
    fxResize();
    encounterFx();
    B.q = null;
    setTimeout(function () { if (B.active) askQuestion(); }, 900);
  }

  /* ---------- 2026-12-17: 전설·로켓단 등장 연출 ---------- */
  var evBannerT = 0;
  function showBanner(text, kind) {
    var bn = $('ev-banner'), tx = $('ev-banner-txt');
    if (!bn || !tx) return;
    tx.textContent = text;
    bn.className = 'evbanner' + (kind ? ' ' + kind : '');
    bn.hidden = false;
    clearTimeout(evBannerT);
    evBannerT = setTimeout(function () { bn.hidden = true; }, 3200);
  }
  function hideBanner() {
    var bn = $('ev-banner');
    if (bn) bn.hidden = true;
    clearTimeout(evBannerT);
  }
  function sparkleFx(kind) {
    var box = $('ev-fx');
    if (!box) return;
    var chars = kind === 'rocket' ? ['💥', '⭐', '✨'] : ['✨', '⭐', '💫', '🌟'];
    var html = '';
    for (var i = 0; i < 14; i++) {
      html += '<i style="left:' + (6 + Math.random() * 86) + '%;top:' + (8 + Math.random() * 62) +
        '%;animation-delay:' + (Math.random() * 1.4).toFixed(2) + 's">' + pick(chars) + '</i>';
    }
    box.innerHTML = html;
    box.hidden = false;
  }
  function clearEncounter() {
    var box = $('ev-fx');
    if (box) { box.hidden = true; box.innerHTML = ''; }
    var st = $('bstage');
    if (st) st.classList.remove('rocketcast', 'legendcast');
    hideBanner();
    var rf = $('rocket-fig');
    if (rf) rf.removeAttribute('src');
  }
  function encounterFx() {
    var st = $('bstage');
    if (!st) return;
    clearEncounter();
    if (!B.enc) return;
    var rf = $('rocket-fig');
    if (B.enc === 'rocket') {
      st.classList.add('rocketcast');
      if (rf && window.R2_ROCKET_IMG) rf.src = window.R2_ROCKET_IMG;
      showBanner('로켓단이 나타났다!', 'rocket');
      sparkleFx('rocket');
      say(['r2.rocket', 'r2.rocket2']);
    } else if (B.enc === 'legend') {
      st.classList.add('legendcast');
      showBanner('전설의 포켓몬이 나타났다!', 'legend');
      sparkleFx('legend');
      say(['r2.legend']);
    }
  }

  /* 이전 배틀의 낱말카드·보기·힌트가 잠짝 보이지 않도록 문제 영역을 먼저 비운다 */
  function clearPlay() {
    stopTimer();
    var wi = $('wimg');
    if (wi) { wi.removeAttribute('src'); wi.style.display = 'none'; }
    var wc2 = $('wcard');
    if (wc2) wc2.classList.add('noimg');
    var qh = $('qhint');
    if (qh) {
      qh.hidden = false; qh.style.fontSize = ''; qh.classList.add('qready');
      qh.innerHTML = '<i class="qball"></i><span>문제 준비 중…</span>';
    }
    var box = $('choices');
    if (box) {
      box.className = 'choices readyone';
      /* 문제가 도착하기 전 잠시 — 물음표 대신 무엇을 기다리는지 알려 준다 */
      box.innerHTML = '<div class="choice ph ready">문제를 준비하고 있어요</div>';
    }
    $('timer').style.opacity = '1';
    $('timer').classList.remove('warn', 'danger', 'calm');
    setTimerFace(B.practice ? '∞' : '⏱', B.practice ? '무제한' : (B.mode === 'gym' ? '20초' : '25초'), B.practice ? 'prac' : 'wait');
    $('ring').style.opacity = '0';
    $('ring').style.strokeDashoffset = '0';
    setDis('btn-hint', true);
    setDis('btn-drop', true);
    /* 지난 전투의 콤보·데미지 숫자·이모티콘·깜빡임이 남지 않게 */
    var cb0 = $('combo');
    if (cb0) { cb0.classList.remove('go'); cb0.textContent = ''; }
    var dm0 = $('dmg');
    if (dm0) { dm0.classList.remove('go'); dm0.textContent = ''; }
    $('wcard').classList.remove('shake');
    var bs0 = $('bstage');
    if (bs0) {
      qa('.answerflash', bs0).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      qa('.emo', bs0).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      bs0.classList.remove('danceonly');
    }
    var tp0 = $('v2tip');
    if (tp0) { tp0.hidden = true; tp0.textContent = ''; }
    clearToast();
    if (window.PKV2 && PKV2.core) PKV2.core.clearPanels();
  }

  function makeChoices(word, level) {
    var pool = (WORDS[String(level)] || WORDS['1']).filter(function (w) { return w !== word; });
    var same = shuffled(pool.filter(function (w) { return w.length === word.length; }));
    var other = shuffled(pool.filter(function (w) { return w.length !== word.length; }));
    var n = word.length >= 4 ? 3 : 4;
    var out = [];
    var bag = same.concat(other);
    for (var i = 0; i < bag.length && out.length < n - 1; i++) {
      if (out.indexOf(bag[i]) < 0) out.push(bag[i]);
    }
    out.push(word);
    return shuffled(out);
  }

  /* 어떤 이유로든 문제를 만들지 못했을 때의 단순 낱말 문제 (안전망) */
  function simpleWordQuestion() {
    var pool = (WORDS[String(1)] || []).filter(function (w) { return WIMG[w]; });
    if (!pool.length) pool = (WORDS[String(1)] || ['가', '나', '다', '라']);
    var word = pool[Math.floor(Math.random() * pool.length)];
    var opts = makeChoices(word, 1);
    var ci = opts.indexOf(word);
    return {
      v2: true, type: 'A', stage: 1, kind: 'word', id: 'W:' + word, word: word,
      img: WIMG[word] || '', tts: null, choices: opts.map(function (w) { return { label: w }; }),
      cIdx: ci < 0 ? 0 : ci, prompt: '', special: '', data: {}, attempts: 0, hints: 0, dropped: 0,
      locked: false, wrongs: [], heart: 0, ms: Date.now(), qid: Date.now()
    };
  }

  function askQuestion(voiceNow) {
    if (!B.active) return;
    clearRevive();
    B.busy = false;
    var q = null;
    try { q = newQuestion(); } catch (e) { q = null; }
    if (!q) q = simpleWordQuestion();
    q.removed = -1; q.wronged = false; q.solved = false;
    B.q = q;
    clearWaiting();
    if (q.v2 && window.PKV2 && PKV2.core) {
      if (PKV2.core.sanitize) { try { PKV2.core.sanitize(q); } catch (e) { } }
      setDis('btn-hint', false);
      setDis('btn-drop', false);
      var wc0 = $('wcard');
      if (wc0) { wc0.classList.remove('shake'); }
      try {
        PKV2.core.render(q, voiceNow);
      } catch (e) {
        /* 렌더링 예외 → 단순 낱말 문제로 즉시 대체 */
        q = simpleWordQuestion();
        B.q = q;
        q.removed = -1; q.wronged = false; q.solved = false;
        PKV2.core.render(q, voiceNow);
      }
      if (q.choices && q.choices.length && !$('choices').children.length) {
        /* 보기가 하나도 그려지지 않았으면 한 번 더 안전하게 다시 그린다 */
        q = simpleWordQuestion();
        B.q = q;
        q.removed = -1; q.wronged = false; q.solved = false;
        PKV2.core.render(q, voiceNow);
      }
      if (window.PKV2.ui) PKV2.core.paintDots();
      return;
    }
    if (window.PKV2 && PKV2.core) PKV2.core.clearPanels();
    var img = $('wimg'), card = $('wcard');
    if (q.img) {
      img.src = q.img;
      img.style.display = '';
      card.classList.remove('noimg');
      $('qhint').hidden = true;
    } else {
      img.removeAttribute('src');
      img.style.display = 'none';
      card.classList.add('noimg');
      $('qhint').hidden = true;
    }
    var box = $('choices');
    box.innerHTML = '';
    box.className = 'choices' + (q.choices.length === 3 ? ' three' : '');
    for (var i = 0; i < q.choices.length; i++) {
      (function (idx) {
        var b = D.createElement('button');
        b.className = 'choice' + (q.kind === 'enword' ? ' en' : '') + (q.kind === 'alpha' ? ' al' : '') + (q.kind === 'jamo' ? ' ja' : '');
        b.textContent = q.choices[idx];
        b.addEventListener('click', function () { answer(idx); }, false);
        box.appendChild(b);
      })(i);
    }
    setDis('btn-hint', (q.kind !== 'word'));
    setDis('btn-drop', false);
    startTimer();
    /* 체력 회복 직후·다시 도전을 누른 순간에는 터치 안에서 바로 재생해야 모바일에 막히지 않는다 */
    if (voiceNow) play(q.key);
    else setTimeout(function () { if (B.active && B.q === q) play(q.key); }, 320);
  }

  function replayQuestion() {
    if (!B.active || !B.q) return;
    var s0 = $('spk');
    if (s0) { s0.classList.remove('tap'); void s0.offsetWidth; s0.classList.add('tap'); }
    if (B.q.v2 && window.PKV2) {
      var q0 = B.q;
      /* 문장 빈칸: 토막 음성이 아니라 문장 통째 음성을 다시 들려준다 */
      if (q0.special === 'sentence' && PKV2.voice && PKV2.voice.saySentence) {
        PKV2.voice.saySentence(q0);
        return;
      }
      if (q0.type === 'C' || q0.type === 'D' || q0.type === 'F' || q0.type === 'G') {
        /* 읽기·빈칸 문제는 정답 낭말을 그대로 들려준다 (그림은 보여 주지 않는다) */
        if (window.PKV2.core && q0.word) { PKV2.core.sayWord(q0.word); return; }
      }
      if (q0.tts) play(q0.tts);
      else if (q0.kind === 'jamo') play('v2.jamo.' + q0.word);
      else if (q0.kind === 'vowel') play('v2.vow.' + q0.word);
      else if (q0.word) PKV2.core.sayWord(q0.word);
      return;
    }
    play(B.q.key);
  }

  /* -------- timer -------- */
  function setWaiting(text) {
    var c = $('qhint');
    c.hidden = false;
    c.classList.remove('qready');
    c.textContent = text;
    c.style.fontSize = '22px';
    $('wimg').style.display = 'none';
    $('wimg').removeAttribute('src');
    $('choices').className = 'choices readyone';
    $('choices').innerHTML = '<div class="choice ph ready">문제를 준비하고 있어요</div>';
    $('timer').style.opacity = '.15';
    setDis('btn-hint', true);
    setDis('btn-drop', true);
  }
  function clearWaiting() {
    var qh0 = $('qhint');
    if (qh0) { qh0.hidden = true; qh0.style.fontSize = ''; qh0.classList.remove('qready'); qh0.textContent = ''; }
    $('qhint').style.fontSize = '';
    var wi = $('wimg');
    /* src 가 없는 빈 <img> 는 엑박으로 보이므로 절대 다시 보여 주지 않는다 */
    if (wi) wi.style.display = wi.getAttribute('src') ? '' : 'none';
    $('timer').style.opacity = '1';
  }

  /* 타이머 얼굴 — '-'(의미 없는 표시) 대신 ∞ 무제한 / ⏱ 25초(체육관 20초) / 숫자 초 / 멈춤 */
  function setTimerFace(num, cap, cls) {
    var n = $('timer-num'), c = $('timer-cap');
    if (n) n.textContent = num;
    if (c) { c.textContent = cap || ''; c.className = 'tcap' + (cls ? ' ' + cls : ''); }
  }
  function startTimer() {
    stopTimer();
    var tm = $('timer');
    tm.style.opacity = '1';
    tm.classList.remove('calm');
    /* 다른 탭을 보고 있는 동안에는 시간이 줄지 않는다 (몰래 하트를 잎지 않게) */
    if (B.paused && B.active) {
      tm.classList.add('calm');
      setTimerFace('⏸', '멈춤', 'pause');
      $('ring').style.opacity = '0';
      return;
    }
    if (B.practice) {
      tm.classList.add('calm');
      setTimerFace('∞', '무제한', 'prac');
      $('ring').style.strokeDashoffset = '0';
      $('ring').style.opacity = '0';
      return;
    }
    $('ring').style.opacity = '1';
    B.t.start = Date.now();
    B.t.left = timeLimit();
    B.t.id = setInterval(tickTimer, 100);
    tickTimer();
  }
  function stopTimer() {
    if (B.t.id) { clearInterval(B.t.id); B.t.id = 0; }
  }
  function tickTimer() {
    var lim = timeLimit();
    var left = lim - (Date.now() - B.t.start) / 1000;
    if (left < 0) left = 0;
    var num = Math.ceil(left);
    B.t.left = left;
    setTimerFace(String(num), '초', 'run');
    var ring = $('ring');
    ring.style.strokeDashoffset = String(119.4 * (1 - left / lim));
    var tm = $('timer');
    tm.classList.remove('warn', 'danger');
    if (left <= 3) tm.classList.add('danger');
    else if (left <= 6) tm.classList.add('warn');
    if (left <= 0) {
      stopTimer();
      if (B.active && !B.busy) { missed(); }
    }
  }
  /* 오답 후에는 타이머를 멈춰 조급하지 않게 한다 */
  function relaxTimer() {
    stopTimer();
    var tm = $('timer');
    tm.classList.remove('warn', 'danger');
    tm.classList.add('calm');
    if (B.practice) { setTimerFace('∞', '무제한', 'prac'); return; }
    tm.style.opacity = '.55';
    var left = (B.t && B.t.left != null) ? B.t.left : timeLimit();
    setTimerFace(String(Math.max(0, Math.ceil(left))), '멈춤', 'pause');
    $('ring').style.opacity = '0';
  }

  function missed() {
    if (!B.q || B.q.solved || B.busy) return;
    if (B.q.v2 && window.PKV2 && PKV2.core) { PKV2.core.timeout(B.q); return; }
    wrongAnswer(-1, '시간 초과!');
  }

  function answer(idx) {
    if (!B.active || B.busy || !B.q) return;
    if (B.q.v2 && window.PKV2 && PKV2.core) { PKV2.core.answer(B.q, idx); return; }
    var q = B.q, word = q.word;
    var btns = $('choices').children;
    if (btns[idx] && btns[idx].disabled) return;
    var elapsed = B.practice ? 6 : (Date.now() - B.t.start) / 1000;
    if (q.choices[idx] === word) {
      B.busy = true; stopTimer(); q.solved = true;
      for (var i = 0; i < btns.length; i++) {
        if (i === idx) btns[i].classList.add('ok');
        else if (!btns[i].disabled) btns[i].style.opacity = '.35';
      }
      correct(elapsed);
    } else {
      wrongAnswer(idx);
    }
  }

  function correct(elapsed) {
    var retry = !!(B.q && B.q.wronged);
    var dmg = retry ? 1 : (B.practice ? 1 : (elapsed <= 3 ? 3 : (elapsed <= 6 ? 2 : 1)));
    emo('ally', dmg >= 3 ? ['🤩', '😎', '🔥'] : ['😤', '🔥', '😎']);
    B.combo++;
    B.correct++;
    addCandy(1);
    if (B.correct % 3 === 0) { addBall('m', 1); toast('몬스터볼 +1'); }
    var t = (allyMon().t || ['normal'])[0];
    if (!ttsSrc('mv:' + t)) t = 'normal';
    attackTier(dmg >= 3 ? 'PERFECT' : (dmg === 2 ? 'GOOD' : 'ASSISTED'));
    if (B.combo >= 2) comboShow(B.combo);
    if (B.combo === 5) setTimeout(function () { play('combo_5'); }, 700);
    lungeAlly();
    fxCast(t);
    setTimeout(function () {
      hitFoe(dmg);
      if (B.foe.hp <= 0) winBattle();
      else setTimeout(askQuestion, 950);
    }, 560);
  }

  /* 오답: 같은 문제를 그대로 두고, 누른 보기만 잠근다. 틀릴 때마다(여러 번 눌러도, 시간 초과도) 하트 1개씩 */
  function wrongAnswer(idx, label) {
    var q = B.q;
    if (!q) return;
    var btns = $('choices').children;
    var word = q.word;
    q.wronged = true;
    B.combo = 0; comboHide();
    relaxTimer();

    if (idx >= 0 && btns[idx]) {
      btns[idx].classList.remove('ok');
      btns[idx].classList.add('no');
      btns[idx].disabled = true;
      btns[idx].setAttribute('aria-disabled', 'true');
    }

    if (!B.practice) { B.hearts--; renderHearts(); }
    emo('ally', ['😢', '😱', '💦']);
    emo('foe', ['😏', '😆']);
    var out = !B.practice && B.hearts <= 0;
    /* 맞히기 전에는 정답을 알려주지 않는다. 하트를 다 잃은 마지막에만 정답을 보여 준다 */
    if (out) {
      for (var j = 0; j < btns.length; j++) if (q.choices[j] === word) btns[j].classList.add('ok');
    }

    var fl = D.createElement('div');
    fl.className = 'answerflash retry';
    fl.textContent = label || '다시!';
    $('bstage').appendChild(fl);
    setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 1900);
    var wc = $('wcard');
    wc.classList.remove('shake');
    void wc.offsetWidth;
    wc.classList.add('shake');
    setTimeout(function () { wc.classList.remove('shake'); }, 650);

    if (out) {
      play('say:wrong');
      B.busy = true;
      setTimeout(function () { if (B.active) flee(); }, 900);
      return;
    }

    B.busy = false;
    play('say:wrong', function () {
      if (!B.active || B.q !== q || q.solved) return;
      play('say:answer', function () {
        if (B.active && B.q === q && !q.solved) play(q.key);
      });
    });
  }

  function comboShow(n) {
    var c = $('combo');
    c.textContent = n + ' COMBO!';
    c.classList.add('go');
  }
  function comboHide() { $('combo').classList.remove('go'); }

  function hitFoe(dmg) {
    B.foe.hp = Math.max(0, B.foe.hp - dmg);
    var pct = B.foe.hp / B.foe.max * 100;
    $('foe-hp').style.width = pct + '%';
    var hw = $('foe-hpwrap');
    if (hw) {
      var cc = (B.foe.max === 18) ? 18 : 9;
      if (hw.getAttribute('data-cells') !== String(cc)) {
        hw.setAttribute('data-cells', String(cc));
        hw.style.setProperty('--n', String(cc));
      }
    }
    $('foe-hpwrap').classList.toggle('low', pct <= 34);
    gymHpSay();
    var d = $('dmg');
    d.textContent = '-' + dmg;
    d.classList.remove('go');
    void d.offsetWidth;
    d.classList.add('go');
    var img = $('foe-img');
    img.classList.remove('hit');
    void img.offsetWidth;
    img.classList.add('hit');
    emo('foe', B.foe.hp <= 0 ? ['😵', '💦'] : ['😣', '💦', '😵']);
  }
  /* ---------- 체육관 관장 연출 ---------- */
  var GYMSPK = { on: false, stage: '' };
  function showTrainer(g) {
    var t = $('gym-trainer');
    if (!t) return;
    var id = g.id, img = null;
    if (id === 8 && window.AIYA_SUHYEON_FRAMES && AIYA_SUHYEON_FRAMES[0]) img = AIYA_SUHYEON_FRAMES[0];
    if (id === 9 && window.AIYA_SUHYEON2_FRAMES && AIYA_SUHYEON2_FRAMES[0]) img = AIYA_SUHYEON2_FRAMES[0];
    var art = img ? '<img src="' + img + '" alt="">'
      : (window.PKTRAINER_SVG ? window.PKTRAINER_SVG(id) : '');
    t.innerHTML = art + '<b class="tname">' + (g.lead || '') + '</b>';
    t.hidden = false;
    var st0 = $('bstage'); if (st0) st0.classList.add('gymcast');
    GYMSPK.on = true; GYMSPK.stage = '';
  }
  function hideTrainer() {
    var t = $('gym-trainer'), s = $('gym-say'), st = $('bstage');
    if (t) t.hidden = true;
    if (s) s.hidden = true;
    if (st) { st.classList.remove('gymcast'); st.classList.remove('danceonly'); }
    GYMSPK.on = false; GYMSPK.stage = '';
  }
  function trainerSay(kind) {
    if (!GYMSPK.on || !B.gym) return;
    var L = (window.PKTRAINER_LINES || {})[B.gym.id];
    if (!L || !L[kind]) return;
    if (GYMSPK.stage === kind) return;
    GYMSPK.stage = kind;
    var s = $('gym-say');
    if (s) {
      s.hidden = false;
      s.innerHTML = '<b>' + (B.gym.lead || '') + '</b> ' + L[kind];
      s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
    }
    /* 관장 대사 음성 (있으면 재생) */
    play('gyl.' + B.gym.id + '.' + kind);
  }
  function gymHpSay() {
    if (B.mode !== 'gym' || !GYMSPK.on) return;
    var pct = B.foe.max ? (B.foe.hp / B.foe.max * 100) : 0;
    if (B.foe.hp <= 0) trainerSay('win');
    else if (pct <= 30) trainerSay('w30');
    else if (pct <= 60) trainerSay('w60');
  }

  function lungeAlly() {
    var a = $('ally-img');
    a.classList.remove('lunge');
    void a.offsetWidth;
    a.classList.add('lunge');
  }

  /* ---------------- 감정 이모티콘 말풍선 ---------------- */
  function emo(who, list) {
    var stage = $('bstage'), img = who === 'ally' ? $('ally-img') : $('foe-img');
    if (!stage || !img || stage.hidden) return;
    var sr = stage.getBoundingClientRect(), r = img.getBoundingClientRect();
    if (!r.width || !sr.width) return;
    var el = D.createElement('div');
    el.className = 'emo ' + (who === 'ally' ? 'for-ally' : 'for-foe');
    el.textContent = pick([].concat(list));
    if (who === 'ally') {
      el.style.left = (r.left - sr.left + r.width * 0.62) + 'px';
      el.style.top = (r.top - sr.top + r.height * 0.04) + 'px';
    } else {
      el.style.left = (r.left - sr.left + 2) + 'px';
      el.style.top = (r.top - sr.top + r.height * 0.36) + 'px';
    }
    stage.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1150);
  }

  var dizzyEl = null;
  function dizzyOn() {
    dizzyOff();
    var stage = $('bstage'), img = $('foe-img');
    if (!stage || !img || stage.hidden) return;
    var sr = stage.getBoundingClientRect(), r = img.getBoundingClientRect();
    if (!r.width || !sr.width) return;
    var el = D.createElement('div');
    el.className = 'emo for-foe stay';
    el.textContent = pick(['😵‍💫', '💫']);
    el.style.left = (r.left - sr.left + 2) + 'px';
    el.style.top = (r.top - sr.top + r.height * 0.36) + 'px';
    stage.appendChild(el);
    dizzyEl = el;
  }
  function dizzyOff() {
    if (dizzyEl && dizzyEl.parentNode) dizzyEl.parentNode.removeChild(dizzyEl);
    dizzyEl = null;
  }
  function emoClear() {
    dizzyOff();
    qa('.emo', $('bstage')).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
  }

  /* 나가기 — 실수로 눌러도 판이 바로 끝나지 않게 한 번 물어본다 */
  function exitBattleAsk() {
    if (!B.active) return;
    stopTimer();
    showMsg('그만할까요?', '지금 나가도 괜찮아요. 모은 사탕과 포켓몬은 그대로예요.', function () {
      var wasGym = B.mode === 'gym';
      stopTimer(); stopFrames(); endBattle();
      if (wasGym) { switchTab('gym'); paintGyms(); }
    }, '계속 놀기', '나가기', true);
    msgCancelCb = function () { if (B.active) startTimer(); };
  }

  function flee() {
    B.active = false; syncExitBtn(); stopTimer(); stopFrames();
    /* 로켓단과 싸우다 하트를 다 잃으면 현재 파트너를 빼앗긴다 */
    if (B.enc === 'rocket') { fleeToRocket(); return; }
    injurePartner();
    if (B.mode === 'gym') {
      play('say:gymlose');
      setTimeout(function () {
        showMsg('아쉬워!', '하트를 모두 잃었어.\n다시 도전해보자!', function () {
          endBattle(); switchTab('gym'); paintGyms();
        });
      }, 400);
      return;
    }
    say('say:flee');
    var candy = Math.random() < 0.5;
    if (candy) addCandy(2); else addBall('m', 1);
    setTimeout(function () {
      showMsg('오늘은 여기까지!', '괜찮아, 다음에 또 만나자!\n' + (candy ? '🍬 사탕 2개' : '🔴 몬스터볼 1개') + '를 받았어.', endBattle);
    }, 500);
  }

  function winBattle() {
    B.active = false; syncExitBtn(); stopTimer();
    /* 파트너 진화 게이지 — 이긴 판마다 승수 +1 (20판이면 진화) */
    if (!B.winCounted) { B.winCounted = true; partnerWin(); }
    var img = $('foe-img');
    img.classList.remove('faint', 'hit');
    img.style.opacity = '1';
    img.style.transform = 'none';
    /* 체력 0이어도 몬스터는 화면에 남아 지친 모습으로 서 있다 (체육관은 기존처럼 쓰러짐) */
    if (B.mode !== 'gym') img.classList.add('weak');
    else img.classList.add('faint');
    if (B.mode !== 'gym') { dizzyOn(); }
    else { setTimeout(function () { emo('ally', ['🥳', '🥰', '😎']); }, 350); }
    /* 두 번째로 쓰러뜨리면 '라스트 찬스' 포획 단계 */
    if (B.mode !== 'gym') {
      if (!B.catch) B.catch = { phase: 'normal', fails: 0, downs: 0 };
      B.catch.downs++;
      B.catch.fails = 0;
      if (B.catch.downs >= 2) B.catch.phase = 'last';
    }
    play('say:hpzero');
    setTimeout(function () {
      if (B.mode === 'gym') gymWin();
      else if (B.evoPending) runPartnerEvolve();
      else openCatch();
    }, 1500);
  }

  /* -------- catch -------- */
  function updateBallCounts() {
    $('c-m').textContent = String(G.balls.m);
    $('c-s').textContent = String(G.balls.s);
    $('c-h').textContent = String(G.balls.h);
    $('c-x').textContent = String(G.balls.x);
    /* 시트의 '전체 볼'은 상단 스탯 바와 같은 합계 — 언제나 두 숫자가 같게 (PATCH 16) */
    var all = $('c-all');
    if (all) all.textContent = String(totalBalls());
    qa('.bball').forEach(function (b) {
      var k = b.getAttribute('data-ball');
      b.disabled = !G.balls[k];
    });
  }
  function openCatch() {
    updateBallCounts();
    var last = !!(B.catch && B.catch.phase === 'last');
    var panel = q('#ov-catch .panel');
    if (panel) panel.classList.toggle('last', last);
    $('catch-title').textContent = last ? '⚡ 라스트 찬스!' : '어떤 볼을 던질까?';
    $('catch-sub').textContent = last
      ? mon(B.foe.id).n + '에게 마지막 볼을 던져! 놓치면 도망가!'
      : mon(B.foe.id).n + '에게 볼을 던져보자!';
    var hint = $('catch-hint');
    if (hint) {
      hint.textContent = last ? '이번 한 번뿐이야!' : '두 번 연속 놓치면 몬스터가 기운을 차려!';
      hint.className = 'catchhint' + (last ? ' last' : '');
    }
    if (totalBalls() <= 0) {
      addCandy(2);
      showMsg('볼이 다 떨어졌어', '대신 🍬 사탕 2개를 받았어!\n체육관에 가면 볼을 더 받을 수 있어.', endBattle);
      return;
    }
    show('ov-catch');
  }

  function throwBall(kind) {
    if (B.throwing || !G.balls[kind]) return;
    B.throwing = true;
    G.balls[kind]--; saveBalls(); updateBallCounts();
    hide('ov-catch');
    play('say:ball_' + kind);
    var stage = $('bstage');
    var ball = D.createElement('div');
    ball.className = 'ballfly ' + kind;
    var sr = stage.getBoundingClientRect();
    var fr = $('foe-img').getBoundingClientRect();
    ball.style.left = (sr.width * 0.18) + 'px';
    ball.style.top = (sr.height * 0.82) + 'px';
    ball.style.opacity = '1';
    stage.appendChild(ball);
    var endX = fr.left - sr.left + fr.width * 0.5 - 15;
    var endY = fr.top - sr.top + fr.height * 0.45;
    var groundY = Math.min(sr.height - 54, fr.top - sr.top + fr.height * 0.94 - 15);
    requestAnimationFrame(function () {
      ball.style.transition = 'left .55s cubic-bezier(.2,.7,.4,1), top .55s cubic-bezier(.2,.7,.4,1), transform .55s linear';
      ball.style.left = endX + 'px';
      ball.style.top = endY + 'px';
      ball.style.transform = 'rotate(720deg)';
    });

    /* 1) 명중 → 몬스터가 볼 속으로 쏙 */
    setTimeout(function () {
      var p = ballCenter(ball);
      fxSpark(p.x, p.y, false);
      tone(700);
      var img = $('foe-img');
      img.classList.remove('weak', 'hit', 'popout');
      dizzyOff();
      img.style.transition = 'none';
      img.style.opacity = '1';
      img.style.transform = 'none';
      img.classList.add('absorb');
      ball.style.transform = 'scale(1.2)';
      setTimeout(function () { ball.style.transform = 'scale(1)'; }, 150);
    }, 560);

    /* 2) 볼이 몬스터 발밑으로 톡 떨어진다 */
    setTimeout(function () {
      ball.style.transform = '';
      ball.classList.remove('land');
      ball.style.transition = 'left .22s ease-in, top .3s cubic-bezier(.35,1.5,.6,1)';
      ball.style.left = (endX + 3) + 'px';
      ball.style.top = groundY + 'px';
      ball.classList.add('land');
    }, 900);

    /* 3) 흔들기 시작 */
    setTimeout(function () { resolveCatch(kind, ball); }, 1280);
  }

  function ballCenter(ball) {
    var sr = $('bstage').getBoundingClientRect(), r = ball.getBoundingClientRect();
    return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2 };
  }

  function showChip(text, cls) {
    var el = D.createElement('div');
    el.className = 'answerflash ' + (cls || '');
    el.textContent = text;
    $('bstage').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1300);
  }

  /* 공격 세기별 연출 — 1딜(톡) · 2딜(이단) · 3딜(초필살기). 기술 이름 낭독 대신 쓴다 */
  var ATK_TIER = {
    PERFECT: { dmg: 3, key: 'atk:3', chip: '🌟 초필살기!', cls: 'cap-ok' },
    GOOD: { dmg: 2, key: 'atk:2', chip: '💥 강한 공격', cls: 'cap-ok' },
    ASSISTED: { dmg: 1, key: 'atk:1', chip: '⚡ 기본 공격', cls: 'cap-ok' },
    LEARNING: { dmg: 1, key: 'atk:1', chip: '⚡ 기본 공격', cls: 'cap-ok' }
  };
  function attackTier(tier) {
    var t = ATK_TIER[tier] || ATK_TIER.ASSISTED;
    showChip(t.chip, t.cls);
    play(t.key);
    return t.dmg;
  }

  /* 볼이 1~3번 좌우로 흔들린다 */
  function wiggleBall(ball, n, done) {
    var i = 0;
    function step() {
      if (!ball.parentNode) { done(); return; }
      i++;
      ball.classList.remove('wig');
      void ball.offsetWidth;
      ball.classList.add('wig');
      tone(i % 2 ? 430 : 360);
      if (i >= n) {
        setTimeout(function () { ball.classList.remove('wig'); done(); }, 400);
        return;
      }
      setTimeout(step, 450);
    }
    step();
  }

  function resolveCatch(kind, ball) {
    var base = { m: 0.55, s: 0.75, h: 0.9, x: 1 }[kind] || 0.55;
    var mult = [1, 0.9, 0.62, 0.3][B.foe.r] || 1;
    var p = kind === 'x' ? 1 : Math.min(0.97, base * mult);
    var ok = Math.random() < p;
    var n = ok ? 3 : (Math.random() < 0.6 ? 2 : 1);
    if (ok) commitCatch(B.foe.id, kind);
    wiggleBall(ball, n, function () {
      if (ok) catchSuccess(ball);
      else catchEscape(kind, ball);
    });
  }

  function commitCatch(id, kind) {
    if (G.caught.indexOf(id) < 0) G.caught.push(id);
    if (G.dex.indexOf(id) < 0) G.dex.push(id);
    saveCaught(); saveDex();
    addCandy(3);
    B.pendingCard = addCard(id, kind || 'm');
    refreshHUD();
  }

  /* 포획 실패: 볼이 펑 터지고 몬스터가 다시 짠! 하고 나온다 */
  function catchEscape(kind, ball) {
    var img = $('foe-img');
    var p = ballCenter(ball);
    ball.classList.remove('wig');
    ball.classList.add('burst');
    fxSpark(p.x, p.y, false);
    tone(200);
    play('say:ballfail');
    showChip('펑!', 'cap-fail');
    setTimeout(function () {
      if (ball.parentNode) ball.parentNode.removeChild(ball);
      img.classList.remove('absorb');
      img.style.transition = 'none';
      img.style.opacity = '';
      img.style.transform = '';
      img.classList.remove('popout');
      void img.offsetWidth;
      img.classList.add('popout');
      fxSpark(p.x, p.y - 12, false);
    }, 190);
    setTimeout(function () {
      img.classList.remove('popout');
      img.classList.add('weak');
      dizzyOn();
      emo('foe', ['😜', '😤', '😝']);
    }, 780);
    B.throwing = false;
    if (!B.catch) B.catch = { phase: 'normal', fails: 0, downs: 0 };
    B.catch.fails++;
    var last = B.catch.phase === 'last';
    var revive = !last && B.catch.fails >= 2;
    if (last) { setTimeout(catchLose, 1250); return; }
    setTimeout(function () {
      if (revive) { catchRevive(); return; }
      if (totalBalls() > 0) openCatch();
      else {
        addCandy(2);
        showMsg('볼이 다 떨어졌어', '대신 🍬 사탕 2개를 받았어!\n체육관에서 볼을 더 모으자!', endBattle);
      }
    }, 1400);
  }

  /* 두 번 연속 놓치면 몬스터가 기운을 차리고 배틀에 다시 선다 */
  var REV = { timer: 0, el: null };
  function clearRevive() {
    if (REV.timer) { clearTimeout(REV.timer); REV.timer = 0; }
    if (REV.el && REV.el.parentNode) REV.el.parentNode.removeChild(REV.el);
    REV.el = null;
  }
  /* 마지막 기회 시작 — 버튼을 누른 터치 안에서 바로 첫 문제와 음성을 낸다 */
  function startLastChance(voiceNow) {
    if (!B.active || B.q) return;
    clearRevive();
    askQuestion(!!voiceNow);
  }

  function catchRevive() {
    hide('ov-catch');
    var img = $('foe-img');
    var hp = Math.max(1, Math.round(B.foe.max * 0.45));
    B.foe.hp = hp;
    var pct = hp / B.foe.max * 100;
    $('foe-hp').style.width = pct + '%';
    $('foe-hpwrap').classList.toggle('low', pct <= 34);
    img.classList.remove('weak', 'absorb', 'popout', 'faint');
    img.style.opacity = '1';
    img.style.transform = 'none';
    img.style.transition = 'none';
    void img.offsetWidth;
    img.classList.add('revive');
    dizzyOff();
    emo('foe', ['😤', '😡', '🔥']);
    B.catch.fails = 0;
    B.active = true; B.busy = false; B.q = null; B.throwing = false;
    clearPlay();
    var nm = mon(B.foe.id).n;
    var nmsub = josa(nm, '이', '가');
    setWaiting('마지막 기회야!');
    clearRevive();
    var fl = D.createElement('div');
    fl.className = 'answerflash revive lastchance';
    fl.innerHTML = '앗! ' + nmsub + ' 체력을 회복했어!<small>마지막 기회야!</small>' +
      '<button type="button" class="revivebtn" id="revive-btn">⚡ 다시 도전!</button>';
    $('bstage').appendChild(fl);
    REV.el = fl;
    var rb = fl.querySelector('#revive-btn');
    on(rb, 'click', function (e) {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      unlockAudio();
      startLastChance(true);
    });
    toneSeq([300, 220, 440, 280], 150);
    toast('앗! ' + nmsub + ' 체력을 회복했어! 마지막 기회야!');
    play('say:revive');
    /* 버튼을 누르지 않아도 멈춰 있지 않게 4.8초 뒤에는 자동으로 첫 문제를 낸다 */
    REV.timer = setTimeout(function () { REV.timer = 0; startLastChance(false); }, 4800);
  }

  /* 라스트 찬스에서도 놓치면 몬스터는 도망간다 */
  function catchLose() {
    B.active = false; stopTimer();
    clearRevive();
    hide('ov-catch');
    var img = $('foe-img');
    if (img) {
      img.classList.remove('weak', 'absorb', 'popout');
      img.style.opacity = '1';
      img.style.transform = 'none';
      img.style.transition = 'none';
      void img.offsetWidth;
      img.classList.add('fleeing');
    }
    dizzyOff();
    play('say:flee');
    showChip('오늘은 여기까지!', 'cap-fail');
    addCandy(3);
    setTimeout(function () {
      showMsg('오늘은 여기까지!', '몬스터가 마지막 볼을 톡톡 털어냈어.\n대신 🍬 사탕 3개를 받았어!', endBattle);
    }, 1000);
  }

  /* 포획 성공: 딸깍 잠기고 반짝반짝 */
  function catchSuccess(ball) {
    var id = B.foe.id;
    ball.classList.remove('wig');
    ball.classList.add('locked');
    var p = ballCenter(ball);
    fxSpark(p.x, p.y, true);
    tone(880);
    setTimeout(function () { tone(1240); }, 130);
    showChip('딸깍!', 'cap-ok');
    emo('ally', ['🥳', '🥰', '😎']);
    play('say:caught');
    setTimeout(function () {
      if (ball.parentNode) ball.parentNode.removeChild(ball);
      B.throwing = false;
      showCaught(id);
      refreshHUD();
    }, 1250);
  }

  function showCaught(id) {
    var d = mon(id);
    $('r-no').textContent = monNo(id);
    $('r-img').src = monImg(id);
    $('r-name').textContent = d.n;
    var tt = '';
    (d.t || []).forEach(function (t) {
      tt += '<span class="tchip" style="background:' + typeColor(t) + '">' + typeName(t) + '</span>';
    });
    if (d.leg || d.r >= 3) tt += '<span class="tchip" style="background:#c08b00">전설</span>';
    $('r-tags').innerHTML = tt;
    $('r-msg').textContent = '새로운 친구가 생겼어! 사탕 3개도 받았어 🍬';
    $('r-partner').hidden = (G.partner === id);
    $('r-go').textContent = '계속 모험하기';
    var rec = B.pendingCard, chip2 = $('r-grade');
    if (chip2) {
      if (rec) {
        /* 등급은 개봉(카드팩 열기) 전까지 숨긴다 */
        chip2.hidden = false;
        chip2.innerHTML = '<svg class="ico"><use href="#ico-card"/></svg> 카드 획득!';
        chip2.className = 'rgrade';
      } else {
        chip2.hidden = true;
      }
    }
    show('ov-caught');
    B.lastCaught = id;
    if (window.PKV2 && PKV2.mon) PKV2.mon.onCaught(id);
  }

  function endBattle() {
    if (!B.ticked) { B.ticked = true; tickInjuries(); B.injuredNow = null; }
    clearRevive();
    B.active = false; B.busy = false; B.q = null; B.throwing = false;
    B.pendingCard = null; B.catch = null; B.allyId = null; B.pendingNext = false;
    if (window.PKV2 && PKV2.merge) PKV2.merge._active = false;
    hideTrainer();
    if ($('gstage')) $('gstage').className = 'gstage';
    stopTimer(); stopFrames();
    hide('ov-catch'); hide('ov-caught');
    hide('play'); hide('bstage'); show('start');
    syncExitBtn();
    clearPlay();
    var fi = $('foe-img');
    fi.className = '';
    fi.style.opacity = '';
    fi.style.transform = '';
    fi.style.transition = '';
    qa('.ballfly', $('bstage')).forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    emoClear();
    clearWaiting();
    clearEncounter();
    B.enc = '';
    $('combo').classList.remove('go');
    paintStart();
    refreshHUD();
    if (window.PKV2 && PKV2.ui && PKV2.ui.paintMain) { try { PKV2.ui.paintMain(); } catch (e) { } }
    if (activeTab === 'gym') paintGyms();
    if (window.PKV2 && PKV2.core) PKV2.core.onBattleEnd();
  }

  /* ============================================================
     GYM
     ============================================================ */
  function badgesOf8() {
    var n = 0;
    for (var i = 0; i < G.badges.length; i++) if (G.badges[i] < 8) n++;
    return n;
  }
  function gymUnlocked(i) {
    if (G.badges.indexOf(i) >= 0) return false;
    if (i > 0 && G.badges.indexOf(i - 1) < 0) return false;
    return G.caught.length >= (i + 1) * 5;
  }
  function paintGyms() {
    var box = $('gyms');
    var html = '';
    var shareNow = !!(window.PKV2 && PKV2.core && PKV2.core.S().familyMode !== 'family');
    for (var i = 0; i < GYMS.length; i++) {
      var g = GYMS[i];
      var won = G.badges.indexOf(g.id) >= 0;
      var can = gymUnlocked(i);
      var need = (i + 1) * 5;
      var leadName = (shareNow && g.id >= 8) ? '춤의 관장' : g.lead;
      html += '<div class="gym' + (won ? ' won' : '') + '">' +
        '<img src="' + monImg(g.mon) + '" alt="">' +
        '<div class="gi"><div class="gn">' + leadName +
        ' <span class="tchip" style="background:' + typeColor(g.type) + '">' + typeName(g.type) + '</span></div>' +
        '<div class="gs">' + (won ? '<span class="badge">🏅</span> ' + g.badge + ' 획득!' :
          (can ? '도전할 수 있어!' : '포켓몬 ' + need + '마리를 잡으면 열려요 (' + G.caught.length + '/' + need + ')')) +
        '</div></div>' +
        '<button class="go' + (won ? ' done' : '') + '" data-gym="' + i + '"' + (can || won ? '' : ' disabled') + '>' +
        (won ? '다시!' : (can ? '도전!' : '🔒')) + '</button></div>';
    }
    for (var s = 0; s < SGYMS.length; s++) {
      var sg = SGYMS[s];
      var swon = G.badges.indexOf(sg.id) >= 0;
      var scan = !swon && G.caught.length >= sg.need;
      html += '<div class="gym spec' + (swon ? ' won' : '') + '">' +
        '<img src="' + (shareNow ? monImg(sg.mon) : (sg.frames === 'suhyeon2' ? (window.AIYA_SUHYEON2_FRAMES || [''])[0] : (window.AIYA_SUHYEON_FRAMES || [''])[0])) + '" alt="">' +
        '<div class="gi"><div class="gn">' + (shareNow ? '특별 관장' : sg.lead) + ' <span class="tchip" style="background:#b34f8f">특별</span></div>' +
        '<div class="gs">' + (swon ? '<span class="badge">🏅</span> ' + sg.badge + ' 획득!' :
          (scan ? '전설의 친구가 기다려요!' : '포켓몬 ' + sg.need + '마리 필요 (' + G.caught.length + '/' + sg.need + ')')) +
        '</div></div>' +
        '<button class="go' + (swon ? ' done' : '') + '" data-sgym="' + s + '"' + (scan || swon ? '' : ' disabled') + '>' +
        (swon ? '다시!' : (scan ? '도전!' : '🔒')) + '</button></div>';
    }
    box.innerHTML = html;
    qa('[data-gym]', box).forEach(function (b) {
      on(b, 'click', function () { startGym(GYMS[Number(b.getAttribute('data-gym'))]); });
    });
    qa('[data-sgym]', box).forEach(function (b) {
      on(b, 'click', function () { startGym(SGYMS[Number(b.getAttribute('data-sgym'))], true); });
    });
  }

  function startGym(g, special) {
    if (!ensurePartner()) {
      showMsg('모두 지쳤어!', '친구들이 모두 부상이라 싸울 수 없어요.\n마을의 🏥 병원에서 💉 치료해 주세요!', openHospital);
      return;
    }
    B.ticked = false; B.injuredNow = null;
    var alreadyWon = G.badges.indexOf(g.id) >= 0;
    if (!special && !alreadyWon && !gymUnlocked(g.id)) return;
    clearPlay();
    B.mode = 'gym'; B.gym = g; B.special = !!special;
    B.practice = false; B.diff = G.diff; B.qmode = 'word';
    /* 새 체육관은 낱말 주머니도 새로 — 지난 배틀 낱말이 바로 다시 나오지 않게 */
    if (window.PKV2 && PKV2.core && PKV2.core.resetFreeRecent) PKV2.core.resetFreeRecent();
    B.hearts = 3; B.hpCost = {}; B.pendingNext = false; B.combo = 0; B.correct = 0; B.busy = false; B.throwing = false; B.paused = false;
    var max = special ? (g.id === 8 ? 14 : 18) : (8 + g.id + 1);
    B.foe = { id: g.mon || 0, max: max, hp: max, r: special ? 3 : 2 };
    switchTab('battle');
    hide('start'); show('bstage'); show('play');
    B.active = true; syncExitBtn();
    /* 체력바는 관장의 포켓몬 것이므로 이름·레벨을 포켓몬 기준으로 (관장 이름은 일러스트 아래 명패에) */
    if (special) {
      $('foe-name').textContent = g.lead;
      $('foe-lv').textContent = '관장';
    } else {
      var fmon = mon(g.mon) || {};
      $('foe-name').textContent = fmon.n || g.lead;
      $('foe-lv').textContent = 'Lv.' + (12 + g.id * 2);
    }
    stopFrames();
    var stg0 = $('bstage');
    if (special) {
      /* 춤추는 수현이 — 배경을 지운 누끼 프레임이 그대로 관장 */
      $('foe-img').src = '';
      $('foe-img').className = 'dance';
      startFrames(g.frames);
      if (stg0) stg0.classList.add('danceonly');
    } else {
      if (stg0) stg0.classList.remove('danceonly');
      $('foe-img').src = monImg(g.mon);
      $('foe-img').className = '';
    }
    $('foe-img').style.opacity = '1';
    $('foe-img').style.transform = 'none';
    $('foe-img').className = '';
    $('foe-hp').style.width = '100%';
    $('foe-hpwrap').classList.remove('low');
    paintAlly();
    fxResize();
    B.q = null;
    var lineKey = g.id === 8 ? 'gl_s1' : (g.id === 9 ? 'gl_s2' : 'gl' + g.id);
    if (special) {
      /* 관장 슬롯에 또 한 명을 세우지 않는다 — 춤추는 수현이 혼자 */
      $('foe-img').className = 'dance';
      hideTrainer();
      if (stg0) stg0.classList.add('danceonly');
      say([lineKey]);
    } else if (window.PKTRAINER_SVG) {
      showTrainer(g);
      trainerSay('start');
      say([lineKey]);
    } else {
      setWaiting('“' + (BOSS_TEXT[g.id] || '') + '”');
      say([lineKey]);
    }
    setTimeout(function () { if (B.active) askQuestion(); }, 2900);
  }

  var FR = { id: 0 };
  function startFrames(key) {
    var arr = key === 'suhyeon2' ? (window.AIYA_SUHYEON2_FRAMES || []) : (window.AIYA_SUHYEON_FRAMES || []);
    if (!arr.length) return;
    var i = 0;
    $('foe-img').src = arr[0];
    FR.id = setInterval(function () {
      i = (i + 1) % arr.length;
      $('foe-img').src = arr[i];
    }, 90);
  }
  function stopFrames() { if (FR.id) { clearInterval(FR.id); FR.id = 0; } }

  function gymWin() {
    var g = B.gym;
    trainerSay('win');
    if (G.badges.indexOf(g.id) < 0) G.badges.push(g.id);
    saveBadges();
    addCandy(5); addBall('h', 1);
    play('say:gymwin');
    var gift = g.gift;
    var msg = '🏅 ' + josa(g.badge, '을', '를') + ' 얻었어!\n🍬 사탕 5개 · 🟡 하이퍼볼 1개';
    if (gift) {
      var gid = gift === 'pajama' ? 901 : 902;
      if (G.caught.indexOf(gid) < 0) G.caught.push(gid);
      if (G.dex.indexOf(gid) < 0) G.dex.push(gid);
      saveCaught(); saveDex();
      addCard(gid, 'x');
      msg += '\n\n⚡ 전설의 친구 ' + josa(mon(gid).n, '이', '가') + ' 함께하게 되었어!';
    }
    if (badgesOf8() === 8 && G.caught.indexOf(903) < 0) {
      G.caught.push(903);
      if (G.dex.indexOf(903) < 0) G.dex.push(903);
      saveCaught(); saveDex();
      addCard(903, 'x');
      msg += '\n\n🕷️ 배지를 모두 모아서 ' + mon(903).n + '도 왔어!';
      setTimeout(function () { play('say:badgeall'); }, 2200);
    }
    setTimeout(function () {
      showMsg('체육관 정복!', msg, function () {
        endBattle();
        switchTab('gym');
        paintGyms();
      });
    }, 800);
  }

  /* ============================================================
     FX (canvas)
     ============================================================ */
  var FX = { cv: null, ctx: null, parts: [], bolts: [], rings: [], imp: 0, raf: 0, t0: 0, dpr: 1, ix: 0, iy: 0 };

  function fxResize() {
    var cv = $('fx');
    if (!cv) return;
    var r = cv.getBoundingClientRect();
    FX.dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * FX.dpr));
    cv.height = Math.max(1, Math.round(r.height * FX.dpr));
    FX.cv = cv;
    FX.ctx = cv.getContext('2d');
  }

  function bolt(x1, y1, x2, y2) {
    var pts = [[x1, y1]], n = 7;
    for (var i = 1; i < n; i++) {
      var f = i / n;
      pts.push([x1 + (x2 - x1) * f + (Math.random() - 0.5) * 34, y1 + (y2 - y1) * f + (Math.random() - 0.5) * 26]);
    }
    pts.push([x2, y2]);
    return pts;
  }

  function fxCast(type) {
    if (!FX.ctx) fxResize();
    if (!FX.ctx) return;
    var W = FX.cv.width / FX.dpr, H = FX.cv.height / FX.dpr;
    var cx = W * 0.75, cy = H * 0.46;
    var col = typeColor(type);
    FX.parts = []; FX.bolts = []; FX.rings = [];
    FX.t0 = performance.now();
    FX.ix = cx; FX.iy = cy; FX.imp = 1;
    var i;
    if (type === 'electric') {
      for (i = 0; i < 4; i++) { FX.bolts.push(bolt(W * (0.10 + i * 0.08), -8, cx, cy)); }
      for (i = 0; i < 14; i++) {
        FX.parts.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, life: 320, max: 320, c: '#FFF06B', s: 3 });
      }
    } else if (type === 'psychic') {
      FX.rings = [{ r: 8, a: 1 }, { r: 8, a: 1, d: 140 }];
      for (i = 0; i < 18; i++) {
        var a = Math.random() * Math.PI * 2;
        FX.parts.push({ x: cx + Math.cos(a) * 20, y: cy + Math.sin(a) * 20, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 520, max: 520, c: col, s: 4 });
      }
    } else if (type === 'water' || type === 'ice') {
      for (i = 0; i < 26; i++) {
        var an = -0.2 + Math.random() * 1.2;
        FX.parts.push({ x: W * 0.18, y: H * 0.62, vx: 190 + Math.random() * 160, vy: -40 + Math.random() * 90, life: 620, max: 620, c: i % 3 ? col : '#dff6ff', s: 3 + Math.random() * 3 });
      }
      FX.rings = [{ r: 6, a: 1 }];
    } else if (type === 'fire') {
      for (i = 0; i < 24; i++) {
        FX.parts.push({ x: cx + (Math.random() - 0.5) * 30, y: cy + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 110, vy: -90 - Math.random() * 110, life: 620, max: 620, c: i % 4 ? col : '#FFE066', s: 4 + Math.random() * 4 });
      }
      FX.rings = [{ r: 8, a: 1 }];
    } else if (type === 'grass') {
      for (i = 0; i < 20; i++) {
        var an2 = Math.random() * Math.PI * 2;
        FX.parts.push({ x: cx, y: cy, vx: Math.cos(an2) * 120, vy: Math.sin(an2) * 120, life: 700, max: 700, c: i % 2 ? col : '#8BE06A', s: 5, leaf: 1 });
      }
      FX.rings = [{ r: 8, a: 1 }];
    } else {
      for (i = 0; i < 16; i++) {
        var an3 = Math.random() * Math.PI * 2;
        FX.parts.push({ x: cx, y: cy, vx: Math.cos(an3) * 190, vy: Math.sin(an3) * 190, life: 420, max: 420, c: i % 2 ? '#ffffff' : col, s: 4 });
      }
      FX.rings = [{ r: 6, a: 1 }];
    }
    if (!FX.raf) fxLoop();
  }

  /* 포획용 반짝임: 볼 위치에서 별빛이 터진다 */
  function fxSpark(x, y, strong) {
    if (!FX.ctx) fxResize();
    if (!FX.ctx) return;
    FX.parts = []; FX.bolts = []; FX.rings = [];
    FX.t0 = performance.now();
    FX.ix = x; FX.iy = y; FX.imp = 1;
    FX.rings = [{ x: x, y: y, r: 8, a: 1 }, { x: x, y: y, r: 8, a: 1, d: 130 }];
    var n = strong ? 30 : 14;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = (strong ? 150 : 80) + Math.random() * (strong ? 130 : 70);
      FX.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 460 + Math.random() * (strong ? 420 : 200),
        c: i % 3 === 0 ? '#FFE66B' : (i % 3 === 1 ? '#ffffff' : '#9BE0FF'),
        s: 3 + Math.random() * (strong ? 4 : 2), star: 1
      });
    }
    if (!FX.raf) fxLoop();
  }

  function fxLoop() {
    var ctx = FX.ctx, cv = FX.cv;
    if (!ctx) { FX.raf = 0; return; }
    var now = performance.now(), dt = now - FX.t0;
    ctx.setTransform(FX.dpr, 0, 0, FX.dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width / FX.dpr, cv.height / FX.dpr);
    var alive = 0, i;

    for (i = 0; i < FX.bolts.length; i++) {
      var pts = FX.bolts[i], a = Math.max(0, 1 - dt / 420);
      if (a <= 0) continue;
      alive++;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
      ctx.strokeStyle = '#FFE94A';
      ctx.lineWidth = 8;
      ctx.shadowColor = '#FFE94A';
      ctx.shadowBlur = 22;
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    }

    if (FX.imp > 0) {
      var it = dt / 520;
      if (it >= 1) { FX.imp = 0; }
      else {
        alive++;
        var rad = 16 + it * 58;
        var g2 = ctx.createRadialGradient(FX.ix, FX.iy, 0, FX.ix, FX.iy, rad);
        g2.addColorStop(0, 'rgba(255,255,255,' + (0.95 * (1 - it)) + ')');
        g2.addColorStop(0.55, 'rgba(255,255,255,' + (0.5 * (1 - it)) + ')');
        g2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(FX.ix, FX.iy, rad, 0, Math.PI * 2);
        ctx.fill();
        for (var st = 0; st < 6; st++) {
          var ang = st * Math.PI / 3 + it * 0.6;
          var len = rad * 1.15;
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - it)) + ')';
          ctx.lineWidth = 4 * (1 - it);
          ctx.beginPath();
          ctx.moveTo(FX.ix + Math.cos(ang) * rad * 0.4, FX.iy + Math.sin(ang) * rad * 0.4);
          ctx.lineTo(FX.ix + Math.cos(ang) * len, FX.iy + Math.sin(ang) * len);
          ctx.stroke();
        }
      }
    }

    for (i = 0; i < FX.rings.length; i++) {
      var rg = FX.rings[i];
      var tt = Math.max(0, dt - (rg.d || 0));
      if (tt > 520) continue;
      alive++;
      var r = 10 + tt * 0.24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - tt / 520) * 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(rg.x || cv.width / FX.dpr * 0.75, rg.y || cv.height / FX.dpr * 0.46, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (i = 0; i < FX.parts.length; i++) {
      var pt = FX.parts[i];
      if (dt > pt.life) continue;
      alive++;
      var k = dt / 1000;
      var x = pt.x + pt.vx * k, y = pt.y + pt.vy * k + 240 * k * k;
      var al = 1 - dt / pt.life;
      ctx.save();
      ctx.globalAlpha = al;
      ctx.fillStyle = pt.c;
      if (pt.leaf) {
        ctx.translate(x, y);
        ctx.rotate(dt / 120);
        ctx.fillRect(-pt.s, -pt.s / 2, pt.s * 2, pt.s);
      } else if (pt.star) {
        ctx.translate(x, y);
        ctx.rotate(dt / 260);
        ctx.beginPath();
        for (var s2 = 0; s2 < 8; s2++) {
          var ang2 = s2 * Math.PI / 4, rr = (s2 % 2) ? pt.s * 0.55 : pt.s * 1.9;
          if (s2 === 0) ctx.moveTo(Math.cos(ang2) * rr, Math.sin(ang2) * rr);
          else ctx.lineTo(Math.cos(ang2) * rr, Math.sin(ang2) * rr);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, pt.s * (0.4 + al), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (alive > 0) FX.raf = requestAnimationFrame(fxLoop);
    else {
      FX.raf = 0;
      ctx.clearRect(0, 0, cv.width / FX.dpr, cv.height / FX.dpr);
    }
  }

  /* ============================================================
     RANCH
     ============================================================ */
  var PETS = { list: [], timer: 0, bubble: null, plaza: null, blocks: [] };

  function ranchTop(H) { return H * 0.155; }
  function petBlocked(cx, cy, W, H) {
    var top = ranchTop(H);
    if (cx < 4 || cy < top || cx > W - 4 || cy > H - 6) return true;
    if (PETS.plaza) {
      var dx = cx - PETS.plaza.cx, dy = cy - PETS.plaza.cy;
      if (Math.sqrt(dx * dx + dy * dy) < PETS.plaza.r + 14) return true;
    }
    for (var i = 0; i < PETS.blocks.length; i++) {
      var b = PETS.blocks[i];
      if (cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h) return true;
    }
    return false;
  }
  /* 새 목적지 — 길이 아닌 풀밭 위, 건물·분수대·친구들을 피한 자리 (정수 px) */
  function petSpot(W, H, me) {
    var top = ranchTop(H);
    for (var i = 0; i < 30; i++) {
      var x = Math.round(6 + Math.random() * Math.max(10, W - 74));
      var y = Math.round(top + Math.random() * Math.max(10, H - top - 78));
      if (petBlocked(x + 31, y + 31, W, H)) continue;
      var ok = true;
      for (var j = 0; j < PETS.list.length; j++) {
        var o = PETS.list[j];
        if (!o || o === me) continue;
        var dx = x - o.x, dy = y - o.y;
        if (Math.sqrt(dx * dx + dy * dy) < 66) { ok = false; break; }
      }
      if (ok) return { x: x, y: y };
    }
    return null;
  }

  function ranchPets() {
    /* 병원에 입원 중인(부상) 친구는 마을 잔디밭을 돌아다니지 않는다 */
    var list = [];
    function ok(id) { return !isHurt(id); }
    if (G.caught.indexOf(G.partner) >= 0 && ok(G.partner)) list.push(G.partner);
    var rest = G.caught.slice().reverse();
    for (var i = 0; i < rest.length && list.length < 18; i++) {
      if (rest[i] !== G.partner && ok(rest[i])) list.push(rest[i]);
    }
    return list;
  }

  function renderRanch() {
    if ($('v-ranch').hidden) return;
    updateRanchTools();
    var st = $('statue-img');
    if (st && !st.getAttribute('href')) st.setAttribute('href', LEG_IMG.pajama || '');
    var pl = $('plaza');
    var rbox = $('ranch').getBoundingClientRect();
    if (pl && rbox.width) {
      var pb = pl.getBoundingClientRect();
      /* 분수대 물그릇 둘레만 비켜 간다 (광장 빛무리 전체를 막으면 가장자리로 밀린다) */
      PETS.plaza = {
        cx: pb.left - rbox.left + pb.width / 2,
        cy: pb.top - rbox.top + pb.height * 0.70,
        r: pb.width * 0.46
      };
    }
    PETS.blocks = [];
    ['btn-hosp', 'btn-shop', 'btn-lair'].forEach(function (bid) {
      var el = $(bid);
      if (!el) return;
      var bb = el.getBoundingClientRect();
      PETS.blocks.push({ x: bb.left - rbox.left - 8, y: bb.top - rbox.top - 8, w: bb.width + 16, h: bb.height + 16 });
    });
    var r = $('ranch');
    qa('.pet', r).forEach(function (n) { n.parentNode.removeChild(n); });
    if (PETS.bubble && PETS.bubble.parentNode) { PETS.bubble.parentNode.removeChild(PETS.bubble); PETS.bubble = null; }
    var ids = ranchPets();
    var emptyEl = $('ranch-empty');
    emptyEl.hidden = ids.length > 0;
    /* 포켓몬을 눌러 보라는 안내 — 친구가 있고 아직 눌러 본 적 없을 때만 */
    var hintEl = $('ranch-hint');
    if (hintEl) hintEl.classList.toggle('off', !ids.length || ST.get('pk.taphint', 0) === 1);
    if (!G.caught.length) {
      emptyEl.innerHTML = '<b>아직 잡은 포켓몬이 없어요</b><small>배틀에서 낱말을 맞히고<br>볼을 던져 친구를 만들어 보자!</small>';
      stopPets(); return;
    }
    if (!ids.length) {
      emptyEl.innerHTML = '<b>모두 병원에서 쉬고 있어요</b><small>🏥 병원에서 주사기로 치료하면<br>마을로 다시 돌아와요!</small>';
      stopPets(); return;
    }
    var W = r.clientWidth || 320, H = r.clientHeight || 260;
    var top = ranchTop(H);
    /* 좁은 화면에서는 친구 수를 줄여 서로 겹치지 않게 */
    var cap = Math.max(8, Math.min(18, Math.floor(W * H / 15000)));
    if (ids.length > cap) ids = ids.slice(0, cap);
    PETS.list = [];
    var n = ids.length;
    var cols = Math.max(2, Math.ceil(Math.sqrt(n * 1.4)));
    var rows = Math.ceil(n / cols);
    var cellW = Math.max(64, (W - 20) / cols);
    var cellH = Math.max(50, (H - top - 70) / rows);
    ids.forEach(function (id, i) {
      var el = D.createElement('div');
      el.className = 'pet';
      el.innerHTML = '<img src="' + monImg(id) + '" alt="">';
      /* 이름 없는 클릭 대상 방지 — 화면 낭독기·접근성 트리에 포켓몬 이름을 준다 */
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', (mon(id).n || '포켓몬') + ' 쓰다듬기');
      r.appendChild(el);
      var col = i % cols, row = Math.floor(i / cols);
      var p = {
        id: id, el: el,
        x: clamp(4 + col * cellW + Math.random() * Math.max(4, cellW - 68), 4, Math.max(4, W - 70)),
        y: clamp(top + 6 + row * cellH + Math.random() * Math.max(4, cellH - 58), top, Math.max(top, H - 78)),
        tx: 0, ty: 0, next: 0
      };
      p.x = Math.round(p.x); p.y = Math.round(p.y);
      /* 처음 자리도 건물·분수대·친구들을 피해서 */
      var clash = petBlocked(p.x + 31, p.y + 31, W, H);
      if (!clash) {
        for (var j0 = 0; j0 < PETS.list.length; j0++) {
          var o0 = PETS.list[j0];
          if (Math.sqrt(Math.pow(o0.x - p.x, 2) + Math.pow(o0.y - p.y, 2)) < 66) { clash = true; break; }
        }
      }
      if (clash) { var f0 = petSpot(W, H, p); if (f0) { p.x = f0.x; p.y = f0.y; } }
      p.tx = p.x; p.ty = p.y;
      p.spd = 24 + Math.random() * 12;          /* 24~36 px/s — 아장아장 걷는 속도 */
      p.ph = Math.random() * Math.PI * 2;       /* 걷기 바운스 위상 */
      p.face = '';
      p.next = performance.now() + 350 + Math.random() * 1400;
      p.rest = false;
      el.style.transition = 'none';
      el.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0)';
      p.z = String(8 + Math.min(14, Math.round(p.y / 26)));
      el.style.zIndex = p.z;
      PETS.list.push(p);
      on(el, 'click', function (e) { if (e) e.stopPropagation(); petTap(p); });
      on(el, 'keydown', function (e) {
        if (!e) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); e.stopPropagation(); petTap(p); }
      });
    });
    startPets();
    startSpawn();
    if (!PETS.bound) {
      PETS.bound = true;
      on(r, 'click', function (e) {
        var box = r.getBoundingClientRect();
        var mx = e.clientX - box.left, my = e.clientY - box.top;
        var best = null, bd = 48;
        for (var i = 0; i < PETS.list.length; i++) {
          var p = PETS.list[i];
          var dx = p.x + 31 - mx, dy = p.y + 31 - my;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < bd) { bd = d; best = p; }
        }
        if (best) petTap(best);
      });
    }
  }

  /* ============================================================
     포켓몬 걷기 — 매 프레임 조금씩 움직이는 연속 이동(rAF).
     목표점은 petSpot()으로 건물·분수대·친구를 피해 잡고,
     이동은 translate3d로 부드럽게, 걷는 동안만 살짝 아장아장.
     (v1의 자연스러운 배회를 되살리고 떨림·겹침만 없앤 판)
     ============================================================ */
  function startPets() {
    if (PETS.raf) return;
    PETS.last = performance.now();
    PETS.raf = requestAnimationFrame(petLoop);
  }
  function stopPets() {
    if (PETS.raf) { cancelAnimationFrame(PETS.raf); PETS.raf = 0; }
  }
  function petPickTarget(p, W, H) {
    var spot = null, last = null;
    /* 걸어갈 맛이 나게 — 지금 자리에서 충분히 떨어진 목적지를 고른다 */
    for (var t = 0; t < 6; t++) {
      var s0 = petSpot(W, H, p);
      if (!s0) break;
      last = s0;
      var ddx = s0.x - p.x, ddy = s0.y - p.y;
      if (Math.sqrt(ddx * ddx + ddy * ddy) > 90) { spot = s0; break; }
    }
    if (!spot) spot = last;
    if (!spot) return false;
    p.tx = spot.x; p.ty = spot.y;
    return true;
  }
  function petLoop(now) {
    var r = $('ranch');
    if (!r || $('v-ranch').hidden || !r.clientWidth) { stopPets(); return; }
    var W = r.clientWidth, H = r.clientHeight, top = ranchTop(H);
    var dt = Math.min(0.05, Math.max(0, (now - PETS.last) / 1000));
    PETS.last = now;
    for (var i = 0; i < PETS.list.length; i++) {
      var p = PETS.list[i];
      if (now > p.next) {
        p.next = now + 1400 + Math.random() * 2200;
        /* 가끔은 잠깐 쉬어 간다 — 멈춰 서서 두리번거리는 느낌 */
        if (Math.random() < 0.12) { p.tx = p.x; p.ty = p.y; p.rest = true; }
        else { p.rest = false; petPickTarget(p, W, H); }
      }
      var dx = p.tx - p.x, dy = p.ty - p.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var moving = false;
      if (!p.rest && d > 2) {
        var ux = dx / d, uy = dy / d;
        /* 분수대 둘레는 멈추지 않고 미끄러지듯 돌아서 간다 */
        if (PETS.plaza) {
          var bdx = p.x + 31 - PETS.plaza.cx, bdy = p.y + 31 - PETS.plaza.cy;
          var bd = Math.sqrt(bdx * bdx + bdy * bdy) || 1;
          if (bd < PETS.plaza.r + 10) {
            var rx = bdx / bd, ry = bdy / bd;
            var tx2 = -ry, ty2 = rx;
            if (tx2 * dx + ty2 * dy < 0) { tx2 = -tx2; ty2 = -ty2; }
            var vx2 = rx * 0.66 + tx2 * 0.9, vy2 = ry * 0.66 + ty2 * 0.9;
            var vl = Math.sqrt(vx2 * vx2 + vy2 * vy2) || 1;
            ux = vx2 / vl; uy = vy2 / vl;
          }
        }
        var step = Math.min(d, p.spd * dt);
        p.x += ux * step;
        p.y += uy * step;
        moving = step > 0.15;
      }
      /* 친구끼리 살짝 비켜서기 */
      for (var j = 0; j < PETS.list.length; j++) {
        if (j === i) continue;
        var o = PETS.list[j];
        var ox = p.x - o.x, oy = p.y - o.y;
        var od = Math.sqrt(ox * ox + oy * oy);
        if (od > 0.5 && od < 54) {
          var push = (54 - od) * 0.6 * dt;
          p.x += ox / od * push;
          p.y += oy / od * push * 0.7;
        }
      }
      /* 그래도 안쪽으로 파고들면 부드럽게 밀어낸다 */
      if (PETS.plaza) {
        var pdx = p.x + 31 - PETS.plaza.cx, pdy = p.y + 31 - PETS.plaza.cy;
        var pd = Math.sqrt(pdx * pdx + pdy * pdy);
        if (pd < PETS.plaza.r) {
          if (pd < 1) { pdx = 0; pdy = -1; pd = 1; }
          var back = Math.min((PETS.plaza.r - pd) * 0.45, 70 * dt);
          p.x += pdx / pd * back;
          p.y += pdy / pd * back * 0.9;
        }
      }
      p.x = clamp(p.x, 4, Math.max(4, W - 66));
      p.y = clamp(p.y, top + 2, Math.max(top + 2, H - 74));
      /* 가장자리에 걸려 벽을 타고 미끄러지지 않게 — 안쪽 목적지를 다시 잡는다 */
      if (!p.rest && (p.x <= 5 || p.x >= W - 67 || p.y <= top + 3 || p.y >= H - 75)) {
        petPickTarget(p, W, H);
      }
      var img = p.el.firstChild;
      if (img && Math.abs(dx) > 5) {
        var face = dx < 0 ? 'scaleX(-1)' : 'scaleX(1)';
        if (p.face !== face) { p.face = face; }
      }
      if (img) {
        var bob = 0, tilt = 0;
        if (moving) {
          bob = Math.abs(Math.sin(now / 165 + p.ph)) * -2.4;   /* 아장아장 */
          tilt = Math.sin(now / 165 + p.ph) * 1.8;
        }
        var tf = (p.face || 'scaleX(1)') + ' translate3d(0,' + bob.toFixed(2) + 'px,0) rotate(' + tilt.toFixed(2) + 'deg)';
        if (img.__tf !== tf) { img.style.transform = tf; img.__tf = tf; }
      }
      var tx = Math.round(p.x * 10) / 10, ty = Math.round(p.y * 10) / 10;
      if (p.drawnX !== tx || p.drawnY !== ty) {
        p.el.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
        p.drawnX = tx; p.drawnY = ty;
      }
      var z = String(8 + Math.min(14, Math.round(p.y / 26)));
      if (p.z !== z) { p.z = z; p.el.style.zIndex = z; }
    }
    PETS.raf = requestAnimationFrame(petLoop);
  }

  function hideRanchHint() {
    var h = $('ranch-hint');
    if (h) h.classList.add('off');
    try { ST.set('pk.taphint', 1); } catch (e) { }
  }

  function petTap(p) {
    hideRanchHint();
    var el = p.el;
    var img = el.querySelector('img');
    img.classList.remove('hop'); void img.offsetWidth; img.classList.add('hop');
    /* 💗는 누를 때만 잠깐 만들었다가 지운다 — 화면에 보이지 않는 클릭 대상이 남지 않게 */
    var h = el.querySelector('.hrt');
    if (!h) { h = D.createElement('span'); h.className = 'hrt'; h.textContent = '💗'; el.appendChild(h); }
    h.classList.remove('go'); void h.offsetWidth; h.classList.add('go');
    clearTimeout(h._rm);
    h._rm = setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 950);
    play('p' + p.id);
    openBubble(p.id);
  }

  function openBubble(id) {
    if (PETS.bubble && PETS.bubble.parentNode) PETS.bubble.parentNode.removeChild(PETS.bubble);
    var d = mon(id);
    var b = D.createElement('div');
    b.className = 'bubble';
    var tt = '';
    (d.t || []).forEach(function (t) { tt += '<span class="tchip" style="background:' + typeColor(t) + '">' + typeName(t) + '</span>'; });
    var canEvo = d.x && G.candy >= EVO_CANDY;
    var isPartner = G.partner === id;
    b.innerHTML =
      '<img src="' + monImg(id) + '" alt="">' +
      '<div class="bi"><div class="bn">' + d.n + '</div><div class="bs">' + monNo(id) + ' ' + tt +
      (d.leg ? ' <span class="tchip" style="background:#c08b00">전설</span>' : '') + '</div>' +
      '<div class="bacts">' +
      (isPartner ? '<button disabled>파트너</button>' : '<button class="pry" data-a="partner">⚔️ 파트너로</button>') +
      (d.x ? '<button class="pry evo" data-a="evo"' + (canEvo ? '' : ' disabled') + '>🍬 진화 (' + EVO_CANDY + ')</button>' : '') +
      '<button data-a="close">닫기</button>' +
      '</div></div>';
    $('ranch').appendChild(b);
    PETS.bubble = b;
    qa('[data-a]', b).forEach(function (btn) {
      on(btn, 'click', function () {
        var a = btn.getAttribute('data-a');
        if (a === 'partner') { setPartner(id); }
        else if (a === 'evo') { startEvolve(id); }
        else { b.parentNode.removeChild(b); PETS.bubble = null; }
      });
    });
  }

  function setPartner(id) {
    G.partner = id; B.allyId = id; ST.set('pk.partner', id);
    play('say:partner');
    toast(mon(id).n + ' 파트너!');
    paintStart(); paintAlly();
    renderRanch();
  }

  /* ============================================================
     DEX
     ============================================================ */
  var dexBuilt = false;
  function buildDex() {
    var grid = $('dexgrid');
    var html = '';
    var i, d;
    for (i = 1; i <= 151; i++) {
      d = mon(i);
      html += '<div class="cell lock" data-id="' + i + '"><span>' + (i < 10 ? '00' : (i < 100 ? '0' : '')) + i + '</span>' +
        '<img src="' + monImg(i) + '" alt=""><b>???</b></div>';
    }
    for (i = 901; i <= 903; i++) {
      d = mon(i);
      html += '<div class="cell lock legend" data-id="' + i + '"><span>★' + (i - 900) + '</span>' +
        '<img src="' + monImg(i) + '" alt=""><b>???</b></div>';
    }
    grid.innerHTML = html;
    dexBuilt = true;
    qa('.cell', grid).forEach(function (c) {
      on(c, 'click', function () { openMon(Number(c.getAttribute('data-id'))); });
    });
  }
  function paintDex() {
    if (!dexBuilt) buildDex();
    qa('#dexgrid .cell').forEach(function (c) {
      var id = Number(c.getAttribute('data-id'));
      var has = G.dex.indexOf(id) >= 0;
      c.classList.toggle('lock', !has);
      var b = c.querySelector('b');
      b.textContent = has ? mon(id).n : '???';
    });
    $('dex-count').textContent = G.dex.length + ' / ' + DEX_TOTAL;
    $('dex-badges').textContent = '배지 ' + badgesOf8() + ' / 8';
  }

  var monCb = null;
  function openMon(id) {
    var d = mon(id);
    var has = G.dex.indexOf(id) >= 0;
    if (!has) { toast('아직 만나지 못한 포켓몬이야'); return; }
    $('dm-img').src = monImg(id);
    $('dm-name').textContent = d.n;
    $('dm-no').textContent = monNo(id) + (d.leg ? ' · 전설' : '');
    var tt = '';
    (d.t || []).forEach(function (t) { tt += '<span class="tchip" style="background:' + typeColor(t) + '">' + typeName(t) + '</span>'; });
    $('dm-tags').innerHTML = tt;
    $('dm-desc').textContent = dexDesc(id) || flavorOf(id, d);
    var owned = G.caught.indexOf(id) >= 0;
    $('dm-msg').textContent = d.x ? ('진화하면 ' + josa(mon(d.x).n, '이', '가') + ' 돼요!') : '더 진화하지 않아요.';
    var evo = $('dm-evo');
    evo.hidden = !d.x;
    evo.disabled = !(d.x && G.candy >= EVO_CANDY && owned);
    evo.textContent = '🍬 진화하기 (' + G.candy + '/' + EVO_CANDY + ') · 성공 30%';
    $('dm-partner').hidden = !owned || G.partner === id;
    monCb = id;
    show('ov-mon');
    if (window.PKV2 && PKV2.mon) PKV2.mon.onMonOpen(id);
  }

  /* ============================================================
     EVOLUTION
     ============================================================ */
  var EVO_CANDY = 50;   /* 2026-12-17: 사탕 진화 비용 10 → 50 */
  function startEvolve(id) {
    var d = mon(id);
    if (!d.x) { toast('더 진화하지 않아요'); return; }
    if (G.candy < EVO_CANDY) { toast('🍬 사탕이 ' + (EVO_CANDY - G.candy) + '개 더 필요해'); return; }
    if (G.caught.indexOf(id) < 0) { toast('마을에 있는 친구만 진화할 수 있어'); return; }
    hide('ov-mon');
    if (PETS.bubble && PETS.bubble.parentNode) { PETS.bubble.parentNode.removeChild(PETS.bubble); PETS.bubble = null; }
    G.candy -= EVO_CANDY; saveCandy();
    var nx = d.x;
    var evoOk = Math.random() < 0.3;
    $('evo-go').textContent = '좋아!';
    $('evo-img').classList.remove('shiver');
    $('evo-img').src = monImg(id);
    $('evo-text').textContent = d.n + ', 진화한다!';
    $('evo-go').hidden = true;
    show('ov-evolve');
    play('say:evolve');
    setTimeout(function () {
      var fl = $('evo-flash');
      fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    }, 900);
    setTimeout(function () {
      if (!evoOk) {
        var im0 = $('evo-img');
        im0.classList.remove('shiver'); void im0.offsetWidth; im0.classList.add('shiver');
        $('evo-text').textContent = '앗! 조금 모자랐나 봐... 진화가 멈췄어!';
        play('say:wrong');
        $('evo-go').textContent = '아쉬워…';
        $('evo-go').hidden = false;
        toast('🍬 사탕 ' + EVO_CANDY + '개를 잃었어…');
        return;
      }
      $('evo-img').src = monImg(nx);
      $('evo-img').style.opacity = '1';
      for (var i = 0; i < 10; i++) {
        var s = D.createElement('span');
        s.className = 'spark';
        s.textContent = pick(['✨', '⭐', '💫', '🌟']);
        s.style.left = '50%'; s.style.top = '50%';
        s.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
        s.style.setProperty('--dy', (Math.random() * 200 - 100) + 'px');
        q('.evo', $('ov-evolve')).appendChild(s);
        (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1000); })(s);
      }
      $('evo-text').textContent = '축하해! ' + josa(mon(nx).n, '이', '가') + ' 되었어!';
      play('say:evolved');
      var i2 = G.caught.indexOf(id);
      if (i2 >= 0) G.caught.splice(i2, 1, nx);
      if (G.dex.indexOf(nx) < 0) G.dex.push(nx);
      var erec = addCard(nx, 'h');
      toast('✨ 진화 카드 획득! 카드첩에서 열어 봐!');
      if (G.partner === id) { G.partner = nx; ST.set('pk.partner', nx); }
      saveCaught(); saveDex();
      $('evo-go').hidden = false;
    }, 1750);
  }

  /* ============================================================
     TYPING
     ============================================================ */
  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var VSPLIT = { 'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ' };
  var JSPLIT = { 'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ' };
  var KEYMAP = {
    q: 'ㅂ', w: 'ㅈ', e: 'ㄷ', r: 'ㄱ', t: 'ㅅ', y: 'ㅛ', u: 'ㅕ', i: 'ㅑ', o: 'ㅐ', p: 'ㅔ',
    a: 'ㅁ', s: 'ㄴ', d: 'ㅇ', f: 'ㄹ', g: 'ㅎ', h: 'ㅗ', j: 'ㅓ', k: 'ㅏ', l: 'ㅣ',
    z: 'ㅋ', x: 'ㅌ', c: 'ㅊ', v: 'ㅍ', b: 'ㅠ', n: 'ㅜ', m: 'ㅡ',
    Q: 'ㅃ', W: 'ㅉ', E: 'ㄸ', R: 'ㄲ', T: 'ㅆ', O: 'ㅒ', P: 'ㅖ'
  };

  var SHIFT_JAMO = 'ㅃㅉㄸㄲㅆㅒㅖ';
  var SHIFT_MAP = { 'ㅂ': 'ㅃ', 'ㅈ': 'ㅉ', 'ㄷ': 'ㄸ', 'ㄱ': 'ㄲ', 'ㅅ': 'ㅆ', 'ㅐ': 'ㅒ', 'ㅔ': 'ㅖ' };
  var SHIFT_INV = { 'ㅃ': 'ㅂ', 'ㅉ': 'ㅈ', 'ㄸ': 'ㄷ', 'ㄲ': 'ㄱ', 'ㅆ': 'ㅅ', 'ㅒ': 'ㅐ', 'ㅖ': 'ㅔ' };
  function hasShiftJamo(text) {
    var ks = keysFor(text);
    for (var i = 0; i < ks.length; i++) if (SHIFT_JAMO.indexOf(ks[i].j) >= 0) return true;
    return false;
  }
  /* 받침이 있는 글자인지 (타자 ③ 쌍자음·받침 구분용) */
  function hasBatchim(text) {
    for (var i = 0; i < text.length; i++) {
      var c0 = text.charCodeAt(i) - 0xAC00;
      if (c0 < 0 || c0 > 11171) continue;
      if (c0 % 28) return true;
    }
    return false;
  }
  var TYPE1 = ['해', '배', '소', '비', '개', '공', '별', '꽃', '달', '밤', '손', '눈', '물', '불', '산', '집', '책', '양', '곰', '새', '돌', '꿈', '발', '잠']
    .filter(function (w) { return !hasShiftJamo(w); });
  var TYPE2 = [];
  var TYPE3 = [];
  var TYPE_DICT = [];
  (function () {
    var w1 = WORDS['1'] || [], w2 = WORDS['2'] || [], w3 = WORDS['3'] || [];
    /* ② 짧은 낱말: 받침 없는 2~3글자 */
    var two = w1.concat(w2).filter(function (w) {
      return w.length >= 2 && w.length <= 3 && !hasShiftJamo(w) && !hasBatchim(w);
    });
    TYPE2 = shuffled(two.filter(function (w, i, a) { return a.indexOf(w) === i; })).slice(0, 40);
    if (!TYPE2.length) TYPE2 = ['사자', '키위', '나무', '바다'];
    /* ③ 쌍자음과 받침: 쉬운 낱말을 먼저, 그다음 낱말 목록에서 */
    var easy3 = ['토끼', '사탕', '곰', '꽃', '학교', '신발', '감자', '손', '별', '방', '국', '산', '밤', '돌', '물', '집', '책'];
    var pool = [], seen = {}, i;
    function add(w) {
      if (!w || seen[w] || w.length > 4) return;
      seen[w] = 1; pool.push(w);
    }
    var words3 = w1.concat(w2, w3).filter(function (w) {
      return w.length <= 3 && (hasShiftJamo(w) || hasBatchim(w));
    });
    easy3.filter(function (w) { return hasShiftJamo(w) || hasBatchim(w); }).forEach(add);
    shuffled(words3).forEach(add);
    TYPE3 = pool.slice(0, 60);
    /* ④ 받아쓰기: 쉬운 2글자 낱말부터 (소리만 듣고 직접 쓴다) */
    var dict = TYPE2.concat(TYPE1).filter(function (w) { return !hasShiftJamo(w); });
    TYPE_DICT = shuffled(dict.filter(function (w, k, a) { return a.indexOf(w) === k; })).slice(0, 40);
  })();

  var TY = { level: 1, queue: [], idx: 0, word: '', keys: [], pos: 0, done: 0, active: false, id: 0, round: 0, shift: false, level3id: 0,
    hintLv: 2, hintShown: false, entered: [], tStart: 0, hintTimer: 0, mistakes: 0, okStreak: 0 };
  /* 타자 힌트는 버튼 대신 자동 — 2 = 3.5초 뒤 자모 힌트, 5 = 받어쓰기 */
  var HINT_AUTO = 2, HINT_DELAY = 3000;

  /* 한글 조합 자동기 (PATCH 09.2 · 09.3) */
  var VCOMB = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
  var JCOMB = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
  var JSPLIT2 = { 'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ' };
  var CONS_ALL = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function isCons(j) { return CONS_ALL.indexOf(j) >= 0; }
  function composeSeq(seq) {
    var out = '';
    var cho = '', jung = '', jong = '';
    function emit() {
      if (!cho && !jung) return;
      if (cho && jung) out += String.fromCharCode(0xAC00 + CHO.indexOf(cho) * 588 + JUNG.indexOf(jung) * 28 + (jong ? Math.max(0, JONG.indexOf(jong)) : 0));
      else out += cho + jung + jong;
      cho = ''; jung = ''; jong = '';
    }
    /* 받침이 있는 글자 뒤에 모음이 오면 받침이 다음 글자의 첫소리로 넘어간다 (키 → 키ㅇ → 키우) */
    function moveJong() {
      var j = jong;
      jong = '';
      if (JSPLIT2[j]) { var parts = JSPLIT2[j]; jong = parts[0]; return parts[1]; }
      return j;
    }
    for (var i = 0; i < (seq || []).length; i++) {
      var j = seq[i];
      if (isCons(j)) {
        if (!cho) cho = j;
        else if (cho && jung && !jong && JONG.indexOf(j) > 0) jong = j;
        else if (jong) {
          if (JCOMB[jong + j]) jong = JCOMB[jong + j];
          else { emit(); cho = j; }
        } else { emit(); cho = j; }
      } else {
        if (cho && jung && jong) {
          var nc = moveJong();
          emit();
          cho = nc; jung = j;
        } else if (cho && !jung) {
          jung = j;
        } else if (!cho && !jung) {
          jung = j;
        } else if (cho && jung && !jong) {
          if (VCOMB[jung + j]) jung = VCOMB[jung + j];
          else { emit(); jung = j; }
        } else { emit(); jung = j; }
      }
    }
    emit();
    return out;
  }
  function hintFor(word) {
    var st = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
    if (st && st.tyHint && st.tyHint[word] != null) return st.tyHint[word];
    return st ? (st.hintLevel || 1) : 1;
  }
  function setHintLevel(lv, word) {
    var st = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
    if (!st) return;
    if (word) { st.tyHint = st.tyHint || {}; st.tyHint[word] = lv; }
    else st.hintLevel = lv;
    PKV2.core.saveSet();
    syncHintUI();
  }
  function syncHintUI() {
    qa('[data-hlvl]').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-hlvl')) === (TY.hintLv || 1));
    });
  }
  /* 타자 화면 안쪽 안내 한 줄 — 검은 토스트가 자판을 가리지 않게 여기서 보여 준다 */
  function typeMsg(t) {
    var e = $('t-msg');
    if (!e) return false;
    e.textContent = t;
    e.hidden = false;
    e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    clearTimeout(TY._msgT);
    TY._msgT = setTimeout(function () { e.hidden = true; }, 2800);
    return true;
  }
  function clearTypeMsg() {
    var e = $('t-msg');
    if (e) { e.hidden = true; e.textContent = ''; }
    clearTimeout(TY._msgT);
  }

  function scheduleHint() {
    /* 2026-12-17: 몇 초 뒤 힌트를 띄우지 않는다 — 분해 자모는 문제와 함께 바로 보여 준다. */
    if (TY.hintTimer) { clearTimeout(TY.hintTimer); TY.hintTimer = 0; }
  }


  function keysFor(text) {
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i) - 0xAC00;
      if (code < 0 || code > 11171) continue;
      var cho = Math.floor(code / 588);
      var jung = Math.floor((code % 588) / 28);
      var jong = code % 28;
      out.push({ j: CHO[cho], s: i });
      var vs = VSPLIT[JUNG[jung]] || JUNG[jung];
      for (var k = 0; k < vs.length; k++) out.push({ j: vs[k], s: i });
      if (jong) {
        var js = JSPLIT[JONG[jong]] || JONG[jong];
        for (var m = 0; m < js.length; m++) out.push({ j: js[m], s: i });
      }
    }
    return out;
  }

  function typePool(level) {
    if (level === 1) return TYPE1;
    if (level === 2) return TYPE2;
    if (level === 4) return TYPE_DICT.length ? TYPE_DICT : TYPE2;
    return TYPE3.length ? TYPE3 : TYPE2;
  }

  function startType(level) {
    TY.shift = false; paintShift();
    TY.level = level;
    TY.queue = shuffled(typePool(level)).slice(0, 5);
    TY.idx = 0; TY.round = 0;
    G.tlevel = level; ST.set('pk.tlevel', level);
    qa('[data-tlevel]').forEach(function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-tlevel')) === level);
    });
    /* 타자 놀이도 시작할 때 방법을 한 번만 알려 준다 */
    playModeIntro({ type: 'type', level: level });
    nextTypeWord(true);
  }

  function nextTypeWord(first) {
    if (TY.idx >= TY.queue.length) { roundDone(); return; }
    var word = TY.queue[TY.idx];
    TY.word = word;
    TY.keys = keysFor(word);
    TY.pos = 0;
    TY.active = true;
    TY.tStart = Date.now();
    TY.hintShown = false;
    TY.entered = [];
    TY.mistakes = 0;
    TY.hintLv = TY.level === 4 ? 5 : HINT_AUTO;
    TY.hlIndex = TY.idx;
    clearTypeMsg();
    syncHintUI();
    var speakLater = function (k) {
      if (window.PKV2 && PKV2.voice && PKV2.voice.whenFree) {
        PKV2.voice.whenFree(function () { play(k); });
      } else play(k);
    };
    var img = $('t-img');
    img.hidden = true;
    img.removeAttribute('src');
    /* ④ 받아쓰기(힌트 없이)는 그림도 감춘다 — 소리만 듣고 직접 써야 한다 */
    var dictNow = (TY.hintLv || 1) >= 5;
    if (dictNow) {
      if (TY.level === 3) {
        var id0 = 0;
        for (var i0 = 1; i0 <= 151; i0++) { if (mon(i0).n === word) { id0 = i0; break; } }
        TY.level3id = id0;
        if (id0) speakLater('p' + id0); else speakLater(word);
      } else {
        speakLater(word);
      }
    } else if (TY.level === 3) {
      var id = 0;
      for (var i = 1; i <= 151; i++) { if (mon(i).n === word) { id = i; break; } }
      TY.level3id = id;
      if (id) { img.src = monImg(id); img.hidden = false; }
      else if (WIMG[word]) { img.src = WIMG[word]; img.hidden = false; }
      if (id) speakLater('p' + id);
      else if (WIMG[word]) speakLater(word);
    } else {
      if (WIMG[word]) { img.src = WIMG[word]; img.hidden = false; }
      speakLater(word);
    }
    drawType();
    scheduleHint();
  }

  function drawType() {
    var tt = $('t-title');
    if (tt) tt.textContent = (TY.hintLv || 1) >= 5 ? '듣고 써요'
      : TY.level === 1 ? '한 글자를 쳐요'
        : TY.level === 2 ? '낱말을 쳐요' : '어려운 글자를 쳐요';
    var w = TY.word;
    var dict = (TY.hintLv || 1) >= 5;
    var cur = TY.keys[TY.pos];
    var syl = cur ? cur.s : -1;
    var html = '';
    for (var i = 0; i < w.length; i++) {
      var cls = i < syl ? 'done' : (i === syl ? 'cur' : '');
      html += '<span class="sy ' + cls + '">' + (dict ? '?' : w[i]) + '</span>';
    }
    $('t-word').innerHTML = html;

    /* 실시간 조립 표시 */
    var comp = composeSeq(TY.entered);
    var tc = $('t-comp');
    if (tc) {
      var jt = (TY.entered || []).join('');
      tc.innerHTML = jt ? ('<span>' + jt + '</span><span class="arw">→</span><span>' + (comp || '…') + '</span>') : '';
    }

    var ha = $('thauto');
    var dictNow2 = (TY.hintLv || 1) >= 5;
    if (ha) {
      ha.textContent = dictNow2 ? '받아쓰기 · 소리만 듣고 써요' : '분해 자모를 보고 쳐 봐요';
      ha.classList.toggle('dict', !!dictNow2);
    }
    /* 받아쓰기에서는 '힌트' 머리말을 감춰 부제만 크게 읽히게 */
    var showHint = (TY.hintLv || 1) < 5;
    var g = '';
    /* 받아쓰기(힌트 없이)에서는 다음 글자 칩을 아예 그리지 않는다 */
    if (cur && showHint) {
      for (var k = 0; k < TY.keys.length; k++) {
        var kk = TY.keys[k];
        if (kk.s !== syl) continue;
        var gc = k < TY.pos ? 'did' : (k === TY.pos ? 'next' : '');
        var isV = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.indexOf(kk.j) >= 0;
        g += '<span class="jm ' + gc + (isV ? ' v' : '') + '">' + (showHint ? kk.j : '·') + '</span>';
      }
    }
    $('t-guide').innerHTML = g;
    var dots = '';
    for (var di = 0; di < 5; di++) dots += '<i class="' + (di < TY.idx ? 'on' : '') + '"></i>';
    $('t-progress').innerHTML = '<span class="prog">' + dots + '</span>';

    qa('.key').forEach(function (el) {
      var base = el.getAttribute('data-j');
      var sh2 = el.getAttribute('data-s') || '';
      var on2 = showHint && !!cur && (base === cur.j || (!!sh2 && sh2 === cur.j));
      el.classList.toggle('next', on2);
      el.classList.toggle('shiftneed', showHint && !!cur && !!sh2 && sh2 === cur.j);
    });
    var needShift = false;
    for (var q2 = 0; q2 < TY.keys.length; q2++) if (SHIFT_INV[TY.keys[q2].j]) needShift = true;
    var shKey = q('.key[data-j="SHIFT"]');
    if (shKey) {
      shKey.classList.toggle('hidden', !needShift);
      shKey.classList.toggle('next', showHint && !!cur && !!SHIFT_INV[cur.j]);
    }
    var tip = $('t-tip');
    if (tip) tip.hidden = !needShift;
    paintShift();
  }

  function updateKeyBlock() {
    var extra = 'ㄲㄸㅃㅆㅉㅐㅒㅔㅖㅚㅟㅢㅘㅙㅝㅞ';
    var need = false;
    for (var i = 0; i < TY.keys.length; i++) if (extra.indexOf(TY.keys[i].j) >= 0) { need = true; break; }
    var block = $('key-extra');
    if (block) block.hidden = !need;
  }

  var VOWEL_J = 'ㅛㅕㅑㅐㅔㅗㅓㅏㅣㅠㅜㅡ';
  function keyHtml(j) {
    var s = SHIFT_MAP[j];
    var cls = 'key' + (VOWEL_J.indexOf(j) >= 0 ? ' v' : '');
    return '<button class="' + cls + '" data-j="' + j + '"' + (s ? ' data-s="' + s + '"' : '') + '>' +
      (s ? '<i class="ks">' + s + '</i>' : '') + '<b>' + j + '</b></button>';
  }
  function buildKeyboard() {
    var kk = $('kk');
    var R1 = ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'];
    var R2 = ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'];
    var R3 = ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'];
    var html = '<div class="krow r1">';
    R1.forEach(function (j) { html += keyHtml(j); });
    html += '</div><div class="krow r2">';
    R2.forEach(function (j) { html += keyHtml(j); });
    html += '</div><div class="krow r3">';
    html += '<button class="key mod" data-j="SHIFT">⇧</button>';
    R3.forEach(function (j) { html += keyHtml(j); });
    html += '<button class="key mod" data-j="BACK">⌫</button>';
    html += '</div>';
    kk.innerHTML = html;
    qa('.key', kk).forEach(function (b) {
      on(b, 'click', function () { keyTap(b.getAttribute('data-j')); });
    });
  }

  function paintShift() {
    var sh = q('.key[data-j="SHIFT"]');
    if (sh) sh.classList.toggle('armed', TY.shift);
    var kk = $('kk');
    if (kk) kk.classList.toggle('shiftmode', TY.shift);
  }
  function keyTap(j) {
    if (!j) return;
    if (j === 'SHIFT') { TY.shift = !TY.shift; paintShift(); tone(640); return; }
    if (j === 'BACK') { backspaceKey(); return; }
    var out = j;
    if (TY.shift && SHIFT_MAP[j]) out = SHIFT_MAP[j];
    TY.shift = false;
    paintShift();
    pressJamo(out);
  }
  function backspaceKey() {
    if (TY.pos > 0) {
      TY.pos--;
      TY.active = true;
      tone(300);
      drawType();
    }
  }

  var AC = null;
  function tone(f) {
    if (AUDIO.sfx === false) return;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!AC) AC = new C();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(g); g.connect(AC.destination);
      g.gain.setValueAtTime(0.07, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.13);
      o.start(); o.stop(AC.currentTime + 0.14);
    } catch (e) { }
  }

  function pressJamo(j) {
    if (!TY.active) return;
    var cur = TY.keys[TY.pos];
    if (!cur) return;
    if (j === cur.j) {
      tone(520 + TY.pos * 22);
      TY.entered.push(j);
      TY.pos++;
      if (TY.pos >= TY.keys.length) {
        TY.active = false;
        drawType();
        typeDone();
      } else {
        drawType();
      }
    } else {
      var el = q('.key[data-s="' + j + '"]') || q('.key[data-j="' + j + '"]');
      if (el) { el.classList.add('bad'); setTimeout(function () { el.classList.remove('bad'); }, 320); }
      tone(180);
      /* 오입력: 누른 키와 지금 쪽에 필요한 키를 문제 카드와 함께 짚어 준다
         (조립된 '느' 같은 중간 글자를 보여 주면 카드 '눈'과 어깻나 보인다) */
      var dictNow = (TY.hintLv || 1) >= 5;
      var needJ = cur ? cur.j : '';
      var msg;
      if (dictNow) {
        msg = '‘' + j + '’' + josaOf(j, '이', '가') + ' 아니야. 잘 듣고 다시 써 봐!';
      } else {
        msg = '‘' + j + '’' + josaOf(j, '이', '가') + ' 아니라 ‘' + needJ + '’! ‘' + (TY.word || '')
          + '’' + josaOf(TY.word, '을', '를') + ' 다시 써 볼까?';
      }
      if (!typeMsg(msg)) toast(msg);
      {
        var line = $('t-guide');
        if (line) { line.classList.remove('shake'); void line.offsetWidth; line.classList.add('shake'); setTimeout(function () { line.classList.remove('shake'); }, 400); }
      }
      TY.mistakes = (TY.mistakes || 0) + 1;
    }
  }

  function typeDone() {
    var gain = TY.level === 1 ? 1 : (TY.level === 2 ? 2 : 3);
    var unaided = !TY.hintShown && !TY.mistakes;
    if ((TY.hintLv || 1) >= 4 && unaided) gain += 1;
    addCandy(gain);
    if (TY.level === 3) addBall('m', 1);
    play('say:typewin');
    if ((TY.hintLv || 1) >= 5) say(['v2.pra.19', 'v2.pra.09']);
    /* 작은 토스트 대신 화면 가운데 큼직한 사탕 보상 팝업 */
    candyPop(gain, TY.level === 3 ? '사탕 · 🔴 몬스터볼 +1' : '사탕');
    if (window.PKV2 && PKV2.core) {
      var jj = unaided ? 'P' : 'A';
      PKV2.core.putJudgment('T:' + TY.word, 'typing', jj, Date.now() - TY.tStart, { type: (TY.hintLv || 1) >= 5 ? 'dic' : 'typing' });
      var TYd = PKV2.core.TY();
      var key = (TY.hintLv || 1) >= 5 ? 'dic' : 'ty';
      var ar = TYd[key] || (TYd[key] = { n: 0, ok: 0 });
      ar.n++; if (jj === 'P') ar.ok++;
    }
    if (unaided) TY.okStreak = (TY.okStreak || 0) + 1; else TY.okStreak = 0;
    TY.idx++; TY.done++;
    setTimeout(function () {
      if (activeTab === 'type') nextTypeWord(false);
    }, 1200);
  }

  function roundDone() {
    TY.active = false;
    $('t-word').innerHTML = '<span class="sy cur">완성!</span>';
    $('t-guide').innerHTML = '';
    $('t-progress').innerHTML = '<span class="prog"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></span>';
    if (TY.level === 3) addBall('h', 1);
    toast('5개 모두 완성! ' + (TY.level === 3 ? '🟡 하이퍼볼 +1' : '최고야!'));
    TY.queue = shuffled(typePool(TY.level)).slice(0, 5);
    TY.idx = 0;
    setTimeout(function () {
      if (activeTab === 'type') nextTypeWord(true);
    }, 1800);
  }

  /* ============================================================
     PARENT EDITOR
     ============================================================ */
  var ED = { a: 0, b: 0, ans: 0, val: '', op: '+', open: false };

  function gatePw() {
    var st = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
    return (st && st.gate && st.gate.pw) ? st.gate.pw : '';
  }
  function newGateQ() {
    if (gatePw()) { ED.ans = -1; $('gate-q').textContent = '🔒 비밀번호'; return; }
    if (Math.random() < 0.5) {
      ED.a = 4 + rnd(9); ED.b = 2 + rnd(8); ED.ans = ED.a + ED.b;
      $('gate-q').textContent = ED.a + ' + ' + ED.b + ' = ?';
    } else {
      ED.a = 9 + rnd(9); ED.b = 2 + rnd(ED.a - 2); ED.ans = ED.a - ED.b;
      $('gate-q').textContent = ED.a + ' − ' + ED.b + ' = ?';
    }
  }
  function openEditor() {
    clearToast();
    if (ED.open) return;
    ED.open = true;
    ED.val = '';
    newGateQ();
    $('gate-inp').innerHTML = '&nbsp;';
    $('gate-inp').style.color = '#2f6fd0';
    $('ed-gate').hidden = false; $('ed-tools').hidden = true;
    var gp = $('ed-gateq');
    if (gp) gp.innerHTML = gatePw() ? '부모님 비밀번호를 눌러 주세요.' : '아이 옆에 계신가요? <br>계산을 맞히면 열려요.';
    show('ov-editor');
    try { history.pushState({ pkEd: 1 }, ''); } catch (e) { }
  }
  function closeEditor() {
    clearToast();
    hide('ov-editor');
    ED.val = '';
    if (ED.open) {
      ED.open = false;
      try { history.back(); } catch (e) { }
    }
    V2.gateCb = null;
    if (window.PKV2 && PKV2.ui) PKV2.ui.paintMain();
  }

  function buildPad() {
    var pad = $('gate-pad');
    var html = '';
    for (var i = 1; i <= 9; i++) html += '<button data-k="' + i + '">' + i + '</button>';
    html += '<button data-k="del">◀</button><button data-k="0">0</button><button data-k="ok" class="pri">확인</button>';
    pad.innerHTML = html;
    qa('button', pad).forEach(function (b) {
      on(b, 'click', function () {
        var k = b.getAttribute('data-k');
        if (k === 'del') { ED.val = ED.val.slice(0, -1); }
        else if (k === 'ok') { checkGate(); return; }
        else if (ED.val.length < 4) { ED.val += k; }
        $('gate-inp').innerHTML = ED.val ? ED.val : '&nbsp;';
      });
    });
  }

  function checkGate() {
    var v = ED.val;
    if (v === '1234' || (v.length && Number(v) === ED.ans)) {
      play('say:unlocked');
      $('ed-gate').hidden = true;
      $('ed-tools').hidden = false;
    } else {
      ED.val = '';
      $('gate-inp').innerHTML = '&nbsp;';
      $('gate-inp').style.color = '#e3350d';
      setTimeout(function () { $('gate-inp').style.color = '#2f6fd0'; }, 500);
      ED.a = 3 + rnd(7); ED.b = 2 + rnd(7); ED.ans = ED.a + ED.b;
      $('gate-q').textContent = ED.a + ' + ' + ED.b + ' = ?';
    }
  }

  function checkGate() {
    var v = ED.val;
    var pw = gatePw();
    var ok = pw ? (v === pw) : (v.length > 0 && Number(v) === ED.ans);
    if (ok) {
      play('say:unlocked');
      ED.val = '';
      $('ed-gate').hidden = true;
      $('ed-tools').hidden = false;
      if (window.PKV2 && PKV2.ui) PKV2.ui.paintSettings();
      var cb = V2.gateCb; V2.gateCb = null;
      if (cb) setTimeout(function () { hide('ov-editor'); cb(); }, 120);
    } else {
      ED.val = '';
      $('gate-inp').innerHTML = '&nbsp;';
      $('gate-inp').style.color = '#e3350d';
      setTimeout(function () { $('gate-inp').style.color = '#2f6fd0'; }, 500);
      newGateQ();
    }
  }

  function edAction(a) {
    if (a === 'candy') { addCandy(10); toast('🍬 사탕 +10'); }
    else if (a === 'ball') { addBall('m', 5); toast('🔴 몬스터볼 +5'); }
    else if (a === 'hyper') { addBall('h', 3); toast('🟡 하이퍼볼 +3'); }
    else if (a === 'master') { addBall('x', 1); toast('🟣 마스터볼 +1'); }
    else if (a === 'dexall') {
      var i;
      G.dex = [];
      for (i = 1; i <= 151; i++) G.dex.push(i);
      for (i = 901; i <= 903; i++) G.dex.push(i);
      /* 히든 전설 3종은 목장·파트너 선택에서 바로 쓸 수 있게 잡은 목록에도 넣는다 */
      for (i = 901; i <= 903; i++) if (G.caught.indexOf(i) < 0) G.caught.push(i);
      saveDex(); saveCaught(); refreshHUD(); paintDex(); paintStart();
      if (!$('ranchwrap').hidden) renderRanch();
      if (!G.cards.length) showDrawPreview(grantAllGrades(true));
      toast(G.cards.length ? '📖 도감 ' + DEX_TOTAL + '장 해금! 카드 뽑기로 열린 친구 카드를 모아보세요!'
        : '📖 도감 ' + DEX_TOTAL + '장 해금! AR·SR·SSR 카드도 준비했어!');
    } else if (a === 'cardall') {
      var drawn = grantAllGrades(true);
      if (!showDrawPreview(drawn)) toast('✨ 카드 3장을 뽑았어!');
    }
    else if (a === 'print') {
      hide('ov-editor');
      if (!G.cards.length) grantAllGrades();
      openPrint();
    }
    else if (a === 'resetlearn') {
      showMsg('학습 기록만 지울까요?', '글자별 정답률·복습 기록만 사라져요.\n포켓몬·사탕·카드는 그대로 남아요.', function () {
        ['v2.db', 'v2.rq', 'v2.log', 'v2.conf', 'v2.adv', 'v2.ty'].forEach(function (k) { ST.del(k); });
        location.reload();
      });
    }
    else if (a === 'reset') {
      showMsg('정말 초기화할까요?', '잡은 포켓몬, 사탕, 배지가 모두 사라져요.\n한 번 더 누르면 처음부터 시작해요.', function () {
        ['pk.dex', 'pk.caught', 'pk.candy', 'pk.balls', 'pk.badges', 'pk.partner', 'pk.diff', 'pk.tlevel', 'pk.cards', 'pk.injured'].concat(['v2.set', 'v2.db', 'v2.rq', 'v2.log', 'v2.conf', 'v2.adv', 'v2.ty']).forEach(function (k) { ST.del(k); });
        THUMB = {}; PRINT.slots = []; G.injured = {};
        loadState(); refreshHUD(); paintStart(); paintDex(); renderRanch(); paintGyms();
        if ($('cgrid')) $('cgrid').removeAttribute('data-n');
        if (!$('cardwrap').hidden) paintCards();
        hide('ov-editor');
        toast('처음부터 시작해요!');
      });
    }
  }

  var DEXDESC = {
    '1':'씨앗에서 새싹이 돋은 귀여운 친구. 햇살을 받으면 씨앗이 쑥쑥 자라요.',
    '2':'등에 꽃봉오리가 생겼어요. 향긋한 냄새로 친구를 불러요.',
    '3':'등에 큰 꽃이 활짝! 꽃잎을 흔들어 달콤한 향기를 뿌려요.',
    '4':'꼬리볼에 불꽃이 타오르는 장난꾸러기. 불꽃이 꺼지면 시무룩해져요.',
    '5':'두 발로 당당하게 선 용. 날카로운 발톱으로 낱말을 콕 집어요.',
    '6':'하늘을 나는 불꽃의 왕. 입에서 활활 불을 뿜어요.',
    '7':'등껍질이 조금씩 단단해져요. 물놀이를 제일 좋아해요!',
    '8':'등껍질에 털이 폭신폭신. 물속에서 빙글빙글 헤엄쳐요.',
    '9':'등에 물대포 두 문을 달았어요. 굵은 물줄기를 팡팡 쏘아요.',
    '10':'잎사귀를 냠냠 먹는 작은 애벌레. 천천히 기어 다녀요.',
    '11':'단단한 껍질 속에서 꿈을 꿔요. 곧 멋지게 변신할 거예요!',
    '12':'알록달록 날개로 팔랑팔랑. 꽃가루를 뿌려 친구를 웃겨요.',
    '13':'머리 뿔에 독이 살짝 있어요. 풀숲에서 낮잠을 자요.',
    '14':'껍질이 딱딱해졌어요. 조금만 건드려도 부르르 떨어요.',
    '15':'날개를 부웅부웅. 큰 침으로 낱말을 톡톡 찌르지요!',
    '16':'모래를 톡톡 뿌려 적을 놀라게 해요. 하늘을 짧게 날아요.',
    '17':'날갯짓이 힘차요. 낱말 소리를 멀리까지 실어 날라요.',
    '18':'넓은 날개로 하늘을 활짝. 빠른 속도로 어디든 날아가요.',
    '19':'앞니가 아주 튼튼해요. 무엇이든 깡충깡충 뛰어다녀요.',
    '20':'수염으로 주변을 살펴요. 빠른 발로 후다닥 도망가요.',
    '21':'짧은 부리로 땅을 콕콕. 놀라면 곧바로 날아올라요.',
    '22':'드릴 같은 부리로 낱말을 콕! 하늘 높이 솟구쳐요.',
    '23':'뱀처럼 미끈미끈. 혀를 날름거리며 냄새를 맡아요.',
    '24':'몸이 아주 길어요. 똘똘 감아 낱말을 꽉 붙잡지요!',
    '25':'볼에서 지지직 전기가 나는 파트너. 신나면 꼬리가 번쩍!',
    '26':'꼬리가 번개 모양이에요. 긴 꼬리로 전기를 모아요.',
    '27':'땅속에 집을 파는 친구. 발톱이 아주 날카로워요.',
    '28':'등에 가시가 돋았어요. 몸을 둥글게 말아 구르지요!',
    '29':'작고 부드러운 몸. 기분이 좋으면 콧노래를 흥얼흥얼.',
    '30':'달콤한 냄새를 풍겨요. 친구들이 자꾸 모여들어요.',
    '31':'힘센 여왕님. 뿔로 낱말을 쿵쿵 밀어내요.',
    '32':'큰 귀로 주변을 살펴요. 이빨이 아주 튼튼해요.',
    '33':'뿔이 하나 더 자랐어요. 화가 나면 뿔로 받아요.',
    '34':'땅을 울리는 힘센 왕. 커다란 몸으로 쿵쿵 걸어요.',
    '35':'별 모양 무늬가 귀여워요. 손가락을 흔들면 뭔가 일어나!',
    '36':'달빛을 좋아하는 요정. 반짝이는 마법을 부려요.',
    '37':'꼬리가 여섯 갈래로 살랑살랑. 따뜻한 불꽃을 품었어요.',
    '38':'아홉 꼬리가 금빛으로 빛나요. 아주 오래 산 지혜로운 친구!',
    '39':'풍선처럼 둥글둥글. 노래를 부르면 다들 잠이 와요.',
    '40':'몸이 아주 커졌어요. 큰 목소리로 노래를 불러요.',
    '41':'어두운 동굴에서 지내요. 초음파로 길을 찾아요.',
    '42':'입이 아주 커요. 하늘을 빠르게 날아다녀요.',
    '43':'머리에 잎이 돋았어요. 밤이 되면 발을 움직여요.',
    '44':'입에서 달콤한 냄새가 나요. 친구를 살금살금 끌어들이지!',
    '45':'큰 꽃이 입처럼 벌어져요. 꽃가루를 팡팡 뿌려요.',
    '46':'등에 버섯이 자라고 있어요. 버섯이 몸을 움직여요.',
    '47':'버섯이 커졌어요. 밤이면 어슬렁어슬렁 걸어 다녀요.',
    '48':'눈이 아주 커요. 촉수로 낱말을 톡톡 건드려요.',
    '49':'날개에 독가루가 묻어 있어요. 팔랑팔랑 날아요.',
    '50':'땅속에서 머리만 쏙. 땅을 파는 솜씨가 최고예요!',
    '51':'머리 셋이 함께 파요. 땅속 터널을 아주 잘 뚫어요.',
    '52':'동전이 반짝반짝. 발소리 없이 조용조용 걸어 다녀요.',
    '53':'몸매가 우아해요. 날카로운 발톱을 감추고 있어요.',
    '54':'머리가 아프면 염동력을 써요. 꽥! 하고 울어요.',
    '55':'물을 다루는 힘이 커졌어요. 아픈 친구를 낫게 해요.',
    '56':'화를 잘 내는 장난꾸러기. 펄쩍펄쩍 뛰어다녀요.',
    '57':'몸이 아주 튼튼해요. 화가 나면 쿵쿵 발을 구르지!',
    '58':'충직한 불꽃 강아지. 주인을 끝까지 지켜요.',
    '59':'커다란 갈기로 으르렁. 아주 빠르게 달려요.',
    '60':'배에 소용돌이 무늬가 있어요. 물속을 둥실둥실.',
    '61':'손에 물갈퀴가 생겼어요. 맷집이 아주 좋아요.',
    '62':'팔 힘이 장사예요. 물 위를 씽씽 헤엄쳐요.',
    '63':'하루 종일 자요. 잠든 채로도 순간이동을 해요!',
    '64':'숟가락을 돌려 마법을 부려요. 머리가 아주 좋아요.',
    '65':'지능이 최고인 마법사. 숟가락으로 낱말을 척척!',
    '66':'근육이 아주 빵빵해요. 힘겨루기를 좋아해요.',
    '67':'몸이 거대해졌어요. 팔로 낱말을 번쩍 들어요.',
    '68':'힘이 엄청 세요. 바위도 가볍게 던져 버려요.',
    '69':'입이 아주 커요. 달콤한 꿀 냄새로 유혹해요.',
    '70':'노란 꽃이 피었어요. 꿀 냄새를 팡팡 뿌려요.',
    '71':'큰 입으로 냠냠. 무엇이든 아주 많이 먹어 치워요.',
    '72':'투명한 몸에 빨간 구슬. 바닷속을 둥실둥실 떠다녀요.',
    '73':'촉수가 아주 많아요. 독을 살짝 뿌려요.',
    '74':'돌처럼 둥글둥글. 팔로 땅을 쿵쿵 두드려요.',
    '75':'바위처럼 단단해요. 몸을 굴려 쿵쿵 내려가지요!',
    '76':'크고 무거운 바위 몬스터. 발을 구르면 땅이 흔들려요.',
    '77':'불꽃 갈기를 가졌어요. 달리면 불꽃이 살랑살랑.',
    '78':'빠르게 달리는 불꽃 말. 갈기가 활활 타올라요.',
    '79':'아주 느긋한 친구. 꼬리에 물린 물고기가 놀고 있어요.',
    '80':'꼬리에 물린 물고기가 같이 생각해요. 아주 영리해졌어!',
    '81':'자석처럼 척척 붙는 몸. 전기를 모아 지지직!',
    '82':'자석 셋이 붙었어요. 강한 전기를 팡팡 쏴요.',
    '83':'머리에 파가 한 줌. 춤추듯 휘두르며 걸어요.',
    '84':'다리가 아주 빠른 새. 머리가 둘이에요!',
    '85':'머리 셋이 함께 달려요. 어디든 시원하게 달려가요.',
    '86':'하얀 몸에 뾰족 뿔. 바닷속에서 총총 걸어요.',
    '87':'얼음 바다의 미인. 차가운 숨을 후우 불어요.',
    '88':'미끌미끌 흙덩이. 냄새가 아주 강해요.',
    '89':'커다란 흙 몬스터. 몸을 부르르 흔들어요.',
    '90':'껍질 두 개로 꼭 닫아요. 바다의 조개 친구.',
    '91':'껍질에 가시가 잔뜩. 얼음물을 첨벙첨벙.',
    '92':'둥글둥글 유령. 낄낄 웃으며 사라졌다 나타나요.',
    '93':'혀가 아주 길어요. 핥으면 오싹오싹해져요.',
    '94':'그림자 속에서 미소. 어둠 속을 자유롭게 다녀요.',
    '95':'바위가 이어져 길쭉해요. 땅속을 쑥쑥 파요.',
    '96':'꿈을 먹고 사는 친구. 최면술로 스르르 잠들어요.',
    '97':'시계추를 흔들어 최면을 걸어요. 눈이 몽롱몽롱.',
    '98':'집게발이 아주 단단. 모래사장을 옆으로 걸어요.',
    '99':'큰 집게발이 무기예요. 낱말을 집게로 콱 잡아요!',
    '100':'공처럼 둥글어요. 굴러가면 지지지직 전기가 나요!',
    '101':'폭발을 좋아하는 장난꾸러기. 굴러다니다 펑!',
    '102':'알 여러 개가 모였어요. 모두 사이좋게 생각해요.',
    '103':'커다란 나무 같은 모습. 코코넛을 톡톡 떨어뜨려요.',
    '104':'머리에 뼈를 썼어요. 뼈다귀를 휘둘러 공격해요.',
    '105':'뼈다귀를 부메랑처럼 던져요. 아주 용감해요.',
    '106':'다리가 아주 길어요. 발차기가 굉장히 빠르지요.',
    '107':'주먹이 아주 빠른 권투 친구. 연타를 팡팡 날려요!',
    '108':'긴 혀로 낱말을 핥아요. 배가 아주 고파요.',
    '109':'동글동글 보라 연기. 냄새를 살짝 풍겨요.',
    '110':'얼굴이 둘이 되었어요. 독가스를 팡팡 뿌려요.',
    '111':'뿔이 아주 튼튼해요. 돌진하면 아무도 못 말려요.',
    '112':'크고 힘센 뿔 달린 친구. 걸으면 땅이 쿵쿵 울려요.',
    '113':'달걀을 나눠 주는 다정한 친구. 모두를 낫게 해요.',
    '114':'넝쿨이 잔뜩 엉켰어요. 휘휘 날려 낱말을 잡아요.',
    '115':'아기를 주머니에 넣고 다녀요. 엄마의 힘은 최고!',
    '116':'입에 물을 머금어 톡 쏴요. 아주 작고 귀여워요.',
    '117':'지느러미가 날개처럼 넓어요. 물속을 빠르게 달려요.',
    '118':'뿔로 톡톡. 물속에서 반짝반짝 헤엄쳐요.',
    '119':'금빛으로 반짝! 몸집이 크고 아주 우아해요.',
    '120':'별 모양 몸매. 바다에서 반짝반짝 빛나요.',
    '121':'보석처럼 빛나는 별. 마음을 읽을 수 있어요.',
    '122':'벽 앞에서 팬터마임! 마음으로 낱말을 전해요.',
    '123':'낫처럼 생긴 팔. 아주 빠르게 휘둘러요.',
    '124':'손에서 차가운 숨을 내뿜어요. 얼음으로 살짝 키스!',
    '125':'전기를 모으는 친구. 몸에서 지지직 불꽃이 튀어요.',
    '126':'몸이 뜨겁게 달아올라요. 불꽃을 팡팡 뿜어요.',
    '127':'큰 뿔을 자랑해요. 집게로 낱말을 번쩍 들어요!',
    '128':'세 개의 꼬리를 휘두르며 돌진! 힘이 장사예요.',
    '129':'힘없이 팔딱팔딱. 하지만 아주 끈질겨요!',
    '130':'잉어킹이 멋지게 변신! 입에서 광선을 쏴요.',
    '131':'등에 태워 주는 다정한 친구. 노래를 아주 좋아해요.',
    '132':'무엇이든 흉내 내요. 낱말 모양으로도 변신해요!',
    '133':'여러 모습으로 진화할 수 있어요. 아주 영리한 친구.',
    '134':'물을 자유롭게 다뤄요. 몸이 물처럼 반짝여요.',
    '135':'털에서 지지직 전기! 아주 빠르게 달려요.',
    '136':'불꽃 갈기를 가진 멋쟁이. 뜨거운 숨을 후우 불어요.',
    '137':'컴퓨터에서 태어난 친구. 숫자와 글자를 척척 읽어요.',
    '138':'고대 바다의 조개. 똑똑하고 눈이 아주 많아요.',
    '139':'나선 껍질이 멋져요. 촉수를 휘휘 늘어요.',
    '140':'단단한 껍질 속에 숨어요. 아주 오래된 친구예요.',
    '141':'껍질이 납작해졌어요. 바다 밑을 기어다녀요.',
    '142':'하늘을 나는 공룡. 아주 높이 빠르게 날아요.',
    '143':'하루 종일 잠만 자요. 배고프면 엄청 많이 먹어요.',
    '144':'얼음 하늘의 전설. 날개를 치면 눈보라가 와요.',
    '145':'번개를 타고 나는 전설. 날개에서 천둥이 울려요.',
    '146':'불꽃 날개의 전설. 하늘을 새빨갛게 물들여요.',
    '147':'물속에 사는 작은 용. 아주 상냥한 친구예요.',
    '148':'몸이 길쭉해졌어요. 머리에 날개가 돋았어요.',
    '149':'하늘을 나는 다정한 용. 바다를 건너 사람을 도와요.',
    '150':'유전자로 태어난 전설. 아주 강한 힘을 가졌어요.',
    '151':'모든 포켓몬의 조상. 아주 수줍고 장난기 많아요.',
    '901':'잠옷 차림으로 밤을 지키는 포근한 무술 히어로. 기합 소리는 누구보다 커요!',
    '902':'가슴의 아크 리액터로 무적의 힘을 내는 강철 히어로. 손바닥 빔 한 방이면 끝!',
    '903':'거미줄을 쏘며 위기를 재빨리 피하는 거미 히어로. 한글 낱말도 척척 잡아요!'
  };
  function dexDesc(id) { return DEXDESC[String(id)] || ''; }

  /* ============================================================
     CARDS — AR·SR·SSR 카드 · 카드깡 · 카드첩 · A4 16장 출력
     ============================================================ */
  var GRADES = [
    { k: 'AR',  w: 60, star: 2, hull: '#5f7288', starC: '#a9bccf', ink: '#26313d' },
    { k: 'SR',  w: 30, star: 4, hull: '#c9970c', starC: '#ffd75e', ink: '#4a3400' },
    { k: 'SSR', w: 10, star: 5, hull: '#7b3fbf', starC: '#ffd75e', ink: '#3a1a00' }
  ];
  function gradeOf(i) {
    i = Number(i);
    if (!(i >= 0)) i = 0;
    return GRADES[i] || GRADES[0];
  }
  function gradeIndex(k) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].k === k) return i;
    return 0;
  }
  /* 옛 8등급(E~SSR) 저장값 → AR/SR/SSR */
  var OLDGRADE = { 'E': 0, 'D': 0, 'C': 0, 'B': 0, 'A': 1, 'S': 1, 'SS': 2, 'SSR': 2 };
  function fixGrade(g) {
    if (typeof g === 'string') {
      if (OLDGRADE[g] != null) return OLDGRADE[g];
      var gi = gradeIndex(g);
      return gi;
    }
    g = Number(g);
    if (!(g >= 0)) return 0;
    if (g > 2) return g <= 3 ? 0 : (g <= 5 ? 1 : 2);
    return g;
  }
  var FLAVOR = {
    normal: ['무엇이든 냠냠 잘 먹는 든든한 친구야.', '낱말을 맞히면 기분 좋게 폴짝 뛰어!'],
    fire: ['뜨거운 불꽃을 뿜어 낱말을 활활 태워!', '따뜻한 마음으로 친구를 도와줘!'],
    water: ['물을 자유롭게 다루는 물놀이 대장!', '파도처럼 씩씩하게 헤엄쳐요.'],
    electric: ['볼에 콕 담기면 지지지직 빛이 나!', '낱말을 맞히면 번개처럼 빨라져!'],
    grass: ['잎사귀를 흔들어 숲속 친구를 불러!', '햇살을 먹고 쑥쑥 자라요.'],
    ice: ['차가운 얼음으로 길을 미끌미끌!', '더운 날엔 시원한 얼음이 최고야.'],
    fighting: ['주먹 대신 낱말로 힘을 겨뤄요!', '어려운 낱말도 태권킥처럼 시원하게!'],
    poison: ['몸에서 반짝이는 독가루를 내뿜어!', '조심조심, 스멀스멀 다가와요.'],
    ground: ['땅속을 파고들어 보물을 찾아!', '묵직한 발걸음으로 땅을 울려요.'],
    flying: ['하늘 높이 날아 낱말을 물어 와!', '바람을 타고 어디든지 날아가요.'],
    psychic: ['눈을 맞추면 마음이 통하는 친구!', '생각만으로 숟가락을 휘게 해요.'],
    bug: ['풀숲에서 조그맣게 인사해요.', '부지런히 걸어 다니며 꿀을 모아!'],
    rock: ['단단한 돌처럼 씩씩하고 튼튼해!', '돌을 던져 멀리멀리 날려 보내요.'],
    ghost: ['살금살금 나타나 깜짝 놀라게 해!', '어둠 속에서도 반짝반짝 빛나요.'],
    dragon: ['용의 기운을 품은 최강의 친구!', '하늘을 가르며 힘차게 솟아올라요.'],
    steel: ['반짝반짝 강철 갑옷을 입었어!', '무엇이 부딪혀도 끄떡없이 튼튼해!']
  };
  function flavorOf(id, d) {
    var t = (d.t && d.t[0]) || 'normal';
    var own = dexDesc(id);
    if (own) return own;
    var list = FLAVOR[t] || FLAVOR.normal;
    return list[Number(id) % list.length];
  }
  function cardHP(rec) {
    var d = mon(rec.id);
    return 50 + (d.r || 0) * 20 + fixGrade(rec.g) * 30;
  }

  function rollGrade(kind) {
    var boost = { m: 0, s: 0.06, h: 0.14, x: 0.30 }[kind] || 0;
    var i, w, ws = [], tw = 0;
    for (i = 0; i < GRADES.length; i++) {
      w = GRADES[i].w * (1 + boost * i);
      ws.push(w); tw += w;
    }
    var x = Math.random() * tw, acc = 0;
    for (i = 0; i < ws.length; i++) { acc += ws[i]; if (x <= acc) return i; }
    return 0;
  }
  function cardKey(rec) { return rec.id + ':' + rec.g; }
  function addCard(id, kind) {
    var rec = { id: Number(id), g: rollGrade(kind || 'm'), t: Date.now() };
    G.cards.push(rec);
    if (G.cards.length > 400) G.cards.splice(0, G.cards.length - 400);
    saveCards(); refreshHUD();
    return rec;
  }
  function saveCards() { ST.set('pk.cards', G.cards); }

  /* ---------- 그림 파일 캐시 ---------- */
  var CTMP = {};
  function cardImg(id) {
    id = Number(id);
    if (CTMP[id]) return CTMP[id];
    var im = new Image();
    var src = monImg(id);
    if (src) im.src = src; else im.empty = 1;
    CTMP[id] = im;
    return im;
  }
  function imReady(im) { return !!im && (!!im.empty || (im.complete && im.naturalWidth > 0)); }
  /* 카드에 쓰이는 그림(공식/2D/3D/이로치)까지 미리 불러온다 */
  function readyAll(list, cb) {
    var wait = [], seen = {};
    function grab(im) {
      if (!im || imReady(im)) return;
      if (seen[im.src.length + ':' + im.src.slice(-40)]) return;
      seen[im.src.length + ':' + im.src.slice(-40)] = 1;
      wait.push(im);
    }
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it == null) continue;
      var id = Number(typeof it === 'object' ? it.id : it);
      var gi = typeof it === 'object' ? fixGrade(it.g) : null;
      grab(cardImg(id));
      if (gi != null) grab(artImg(id, artSpec({ id: id, g: gi }).kind));
    }
    if (!wait.length) { cb(); return; }
    var left = wait.length, fired = false;
    var to = setTimeout(function () { if (!fired) { fired = true; cb(); } }, 2500);
    function done() { if (fired) return; if (--left <= 0) { fired = true; clearTimeout(to); cb(); } }
    for (var k = 0; k < wait.length; k++) {
      wait[k].addEventListener('load', done, false);
      wait[k].addEventListener('error', done, false);
    }
  }

  /* ---------- 캔버스 도우미 ---------- */
  var CFAM = "'Jua','Noto Sans CJK KR','Apple SD Gothic Neo',sans-serif";
  var BFAM = "'Pretendard','Noto Sans CJK KR','Apple SD Gothic Neo',sans-serif";

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function fitFont(ctx, text, maxW, size) {
    var s = size;
    while (s > 8) { ctx.font = '700 ' + s + 'px ' + CFAM; if (ctx.measureText(text).width <= maxW) return s; s -= 1; }
    return s;
  }
  function wrapText(ctx, text, maxW) {
    var lines = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var t2 = line + text.charAt(i);
      if (line && ctx.measureText(t2).width > maxW) { lines.push(line); line = text.charAt(i); }
      else line = t2;
    }
    if (line) lines.push(line);
    return lines;
  }
  /* 낱말 단위로 줄을 바꾼다 — 카드 설명이 '쓰러뜨린 / 다!'처럼 끊기지 않게 */
  function wrapWords(ctx, text, maxW) {
    var words = String(text).split(' '), rows = [], line = '', i;
    for (i = 0; i < words.length; i++) {
      var t2 = line ? line + ' ' + words[i] : words[i];
      if (line && ctx.measureText(t2).width > maxW) { rows.push(line); line = words[i]; }
      else line = t2;
    }
    if (line) rows.push(line);
    var out = [];
    for (i = 0; i < rows.length; i++) {
      if (!rows[i] || rows[i].indexOf(' ') >= 0 || ctx.measureText(rows[i]).width <= maxW) { out.push(rows[i]); continue; }
      var parts = wrapText(ctx, rows[i], maxW);
      for (var k = 0; k < parts.length; k++) out.push(parts[k]);
    }
    return out;
  }
  function starPath(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr2 = (i % 2) ? r * 0.45 : r;
      var px = cx + Math.cos(a) * rr2, py = cy + Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  function sparkle4(ctx, cx, cy, r, color) {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.14, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.14, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx, cy - r);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function gemPath(ctx, cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy - ry * 0.12);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy - ry * 0.12);
    ctx.closePath();
  }
  function crownPath(ctx, cx, cy, w, h, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy - h / 2);
    ctx.lineTo(cx - w / 6, cy + h * 0.1);
    ctx.lineTo(cx, cy - h * 0.62);
    ctx.lineTo(cx + w / 6, cy + h * 0.1);
    ctx.lineTo(cx + w / 2, cy - h / 2);
    ctx.lineTo(cx + w / 2, cy + h / 2);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke();
  }
  function prng(seed) {
    var s = (Number(seed) * 2654435761) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function hexRGB(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function mixColor(a, b, t) {
    var x = hexRGB(a), y = hexRGB(b);
    return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' +
      Math.round(x[1] + (y[1] - x[1]) * t) + ',' +
      Math.round(x[2] + (y[2] - x[2]) * t) + ')';
  }
  function shadeColor(h, t) { return mixColor(h, t < 0 ? '#000000' : '#ffffff', Math.abs(t)); }
  function alphaColor(h, a) {
    var c = hexRGB(h);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function gradLin(ctx, x0, y0, x1, y1, stops) {
    var gd = ctx.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) gd.addColorStop(stops[i][0], stops[i][1]);
    return gd;
  }
  function gradRad(ctx, x, y, r0, r1, stops) {
    var gd = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i++) gd.addColorStop(stops[i][0], stops[i][1]);
    return gd;
  }
  function sunRays(ctx, cx, cy, r0, r1, n, color, alpha, rot, spread) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    spread = spread || 0.05;
    for (var i = 0; i < n; i++) {
      var a = rot + (i / n) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - spread) * r0, cy + Math.sin(a - spread) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a + spread) * r0, cy + Math.sin(a + spread) * r0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function dotPattern(ctx, x, y, w, h, step, r, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    var row = 0;
    for (var yy = y; yy < y + h; yy += step, row++) {
      for (var xx = x + (row % 2 ? step / 2 : 0); xx < x + w; xx += step) {
        ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  function boltShape(ctx, cx, cy, s, color, rot) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.52, -s * 0.12);
    ctx.lineTo(s * 0.12, -s * 0.12);
    ctx.lineTo(s * 0.46, s);
    ctx.lineTo(-s * 0.5, -s * 0.04);
    ctx.lineTo(-s * 0.08, -s * 0.04);
    ctx.lineTo(-s * 0.36, -s * 0.72);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  function flameShape(ctx, x, y, s, c1, c2, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-s * 0.55, -s * 0.18, -s * 0.42, -s * 0.7, 0, -s);
    ctx.bezierCurveTo(s * 0.1, -s * 0.62, s * 0.5, -s * 0.5, s * 0.36, -s * 0.1);
    ctx.bezierCurveTo(s * 0.3, s * 0.16, -s * 0.18, s * 0.18, 0, 0);
    ctx.closePath();
    ctx.fillStyle = c1; ctx.fill();
    if (c2) {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.08);
      ctx.bezierCurveTo(-s * 0.3, -s * 0.25, -s * 0.2, -s * 0.55, 0, -s * 0.68);
      ctx.bezierCurveTo(s * 0.16, -s * 0.44, s * 0.26, -s * 0.3, s * 0.15, -s * 0.08);
      ctx.closePath();
      ctx.fillStyle = c2; ctx.fill();
    }
    ctx.restore();
  }
  function leafShape(ctx, x, y, s, rot, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 0.55, -s * 0.48, s, 0);
    ctx.quadraticCurveTo(s * 0.55, s * 0.48, 0, 0);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(s * 0.06, 0); ctx.lineTo(s * 0.86, 0); ctx.stroke();
    ctx.restore();
  }
  function waterWaves(ctx, cx, cy, n, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      ctx.beginPath(); ctx.arc(cx, cy, 46 + i * 28, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    ctx.restore();
  }
  function cloudPuff(ctx, cx, cy, s, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx - s * 0.55, cy + s * 0.12, s * 0.34, 0, Math.PI * 2);
    ctx.arc(cx - s * 0.12, cy - s * 0.16, s * 0.46, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.34, cy + s * 0.06, s * 0.36, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.6, cy + s * 0.2, s * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function treeSil(ctx, x, baseY, h, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    var w = h * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x - w * 0.16, baseY - h * 0.32);
    ctx.lineTo(x - w * 0.32, baseY - h * 0.5);
    ctx.lineTo(x - w * 0.2, baseY - h * 0.56);
    ctx.lineTo(x - w * 0.36, baseY - h * 0.78);
    ctx.lineTo(x - w * 0.14, baseY - h * 0.82);
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + w * 0.14, baseY - h * 0.82);
    ctx.lineTo(x + w * 0.36, baseY - h * 0.78);
    ctx.lineTo(x + w * 0.2, baseY - h * 0.56);
    ctx.lineTo(x + w * 0.32, baseY - h * 0.5);
    ctx.lineTo(x + w * 0.16, baseY - h * 0.32);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function facetMosaic(ctx, x, y, w, h, rnd2, cols, rows, palette, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    var cw = w / cols, ch = h / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x0 = x + c * cw, y0 = y + r * ch;
        var cA = palette[Math.floor(rnd2() * palette.length) | 0] || '#ffffff';
        var cB = palette[Math.floor(rnd2() * palette.length) | 0] || '#ffffff';
        var g1 = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
        g1.addColorStop(0, cA); g1.addColorStop(1, cB);
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw, y0); ctx.lineTo(x0 + cw * 0.5, y0 + ch); ctx.closePath();
        ctx.fillStyle = g1; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw * 0.5, y0 + ch); ctx.lineTo(x0, y0 + ch); ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.6; ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ---------- 아트워크: 등급마다 다른 그림 ---------- */
  var ALTCACHE = {};
  function artSrc(id, kind) {
    id = Number(id);
    if (kind === 'leg') return LEG_IMG[(LEGENDS[id] || {}).img] || '';
    if (kind === 'official') return POKE_IMG[String(id)] || '';
    var m = window.POKE_ALT || {};
    var hit = m[kind + ':' + id];
    return hit || POKE_IMG[String(id)] || '';
  }
  function artImg(id, kind) {
    var key = kind + ':' + id;
    if (ALTCACHE[key]) return ALTCACHE[key];
    var im = new Image();
    var src = artSrc(id, kind);
    if (src) im.src = src; else im.empty = 1;
    ALTCACHE[key] = im;
    return im;
  }
  /* 알파 경계(그림이 실제로 차지하는 자리) — 배경 장식이 얼굴을 가리지 않게 계산할 때 쓴다 */
  var BBOXCACHE = {};
  function artBox(im) {
    var k = im.src.length + ':' + im.src.slice(-40);
    if (BBOXCACHE[k]) return BBOXCACHE[k];
    var box = { x: 0, y: 0, w: 1, h: 1 };
    try {
      var cv = D.createElement('canvas');
      var n = 48;
      cv.width = n; cv.height = n;
      var c2 = cv.getContext('2d');
      c2.drawImage(im, 0, 0, n, n);
      var px = c2.getImageData(0, 0, n, n).data;
      var minX = n, minY = n, maxX = -1, maxY = -1;
      for (var y = 0; y < n; y++) {
        for (var x = 0; x < n; x++) {
          if (px[(y * n + x) * 4 + 3] > 26) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX >= 0) box = { x: minX / n, y: minY / n, w: (maxX - minX + 1) / n, h: (maxY - minY + 1) / n };
    } catch (e) { }
    BBOXCACHE[k] = box;
    return box;
  }
  /* AR은 2D 일러스트(dream), SR은 3D(home), SSR은 이로치 3D(home/shiny) */
  function artSpec(rec) {
    var gi = rec.g, id = Number(rec.id), odd = id % 2 === 1;
    var sp = { kind: 'official', zoom: 1, rot: 0, flip: false, hue: 0 };
    if (id >= 900) {
      sp.kind = 'leg';
      if (gi === 0) { sp.flip = odd; }
      else if (gi === 1) { sp.zoom = 1.05; sp.flip = !odd; }
      return sp;
    }
    if (gi === 0) { sp.kind = 'dream'; sp.flip = odd && id % 3 === 0; }
    else if (gi === 1) { sp.kind = 'home'; }
    else { sp.kind = 'shiny'; }
    return sp;
  }
  function drawArt(ctx, id, sp, x, y, w, h, o) {
    o = o || {};
    var im = artImg(id, sp.kind);
    if (!imReady(im)) return null;
    var iw = im.naturalWidth, ih = im.naturalHeight;
    if (!iw || !ih) return null;
    var s = (o.mode === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih));
    s *= (sp.zoom || 1) * (o.scale || 1);
    var dw = iw * s, dh = ih * s;
    var cx = x + w / 2 + (o.dx || 0);
    var top = (o.anchor === 'bottom') ? (y + h - dh - (o.dy || 0)) : (y + (h - dh) / 2 + (o.dy || 0));
    ctx.save();
    if (o.clip) { rr(ctx, x, y, w, h, o.clipR == null ? 10 : o.clipR); ctx.clip(); }
    ctx.translate(cx, top + dh / 2);
    if (sp.rot) ctx.rotate(sp.rot);
    if (sp.flip) ctx.scale(-1, 1);
    if (sp.hue && 'filter' in ctx) ctx.filter = 'hue-rotate(' + sp.hue + 'deg) saturate(1.15)';
    ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    var bb = artBox(im);
    return {
      cx: cx, top: top + bb.y * dh, bottom: top + (bb.y + bb.h) * dh,
      left: cx - dw / 2 + bb.x * dw, right: cx - dw / 2 + (bb.x + bb.w) * dw, dw: dw, dh: dh
    };
  }
  function drawMonIn(ctx, id, x, y, w, h, pad) {
    var im = artImg(id, 'official');
    if (!imReady(im)) return;
    var iw = im.naturalWidth, ih = im.naturalHeight;
    if (!iw || !ih) return;
    var s = Math.min((w - pad * 2) / iw, (h - pad * 2) / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* ---------- 타입별 풍경 (AR 감성 배경 · SR 풀아트 공용) ---------- */
  function landscape(ctx, x, y, w, h, t, tc, rnd2, soft) {
    var i;
    if (t === 'fire' || t === 'dragon') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#2a0a12'], [0.35, '#7a1a10'], [0.62, '#c2410c'], [1, '#3a0a04']]);
      ctx.fillRect(x, y, w, h);
      var sg = gradRad(ctx, x + w * 0.62, y + h * 0.42, 4, 70, [[0, 'rgba(255,220,120,1)'], [1, 'rgba(255,140,40,0)']]);
      ctx.fillStyle = sg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#25080c';
      ctx.beginPath(); ctx.moveTo(x - 10, y + h * 0.72);
      ctx.lineTo(x + w * 0.24, y + h * 0.3); ctx.lineTo(x + w * 0.36, y + h * 0.44);
      ctx.lineTo(x + w * 0.5, y + h * 0.26); ctx.lineTo(x + w * 0.78, y + h * 0.72);
      ctx.lineTo(x + w + 10, y + h); ctx.lineTo(x - 10, y + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,30,.75)';
      ctx.beginPath(); ctx.moveTo(x + w * 0.46, y + h * 0.3); ctx.lineTo(x + w * 0.5, y + h * 0.26);
      ctx.lineTo(x + w * 0.56, y + h * 0.34); ctx.lineTo(x + w * 0.5, y + h * 0.44); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,40,.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(x + w * (0.2 + i * 0.24), y + h);
        ctx.quadraticCurveTo(x + w * (0.3 + i * 0.24), y + h * 0.78, x + w * (0.16 + i * 0.3), y + h * 0.66); ctx.stroke();
      }
      for (i = 0; i < 16; i++) {
        var ex = x + rnd2() * w, ey = y + h * 0.2 + rnd2() * h * 0.7;
        ctx.globalAlpha = .4 + rnd2() * .6; ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.arc(ex, ey, 1 + rnd2() * 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (t === 'water' || t === 'ice') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#7fe3ff'], [0.35, '#2b8fd6'], [0.75, '#0d3f78'], [1, '#061c38']]);
      ctx.fillRect(x, y, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      for (i = 0; i < 5; i++) {
        var lx = x + w * (0.14 + i * 0.19);
        ctx.globalAlpha = .18; ctx.fillStyle = '#eaffff';
        ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(lx + 22, y); ctx.lineTo(lx + 62, y + h * 0.8); ctx.lineTo(lx + 20, y + h * 0.8); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0a2d52';
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.8);
      ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.72, x + w * 0.55, y + h * 0.85);
      ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.95, x + w, y + h * 0.8);
      ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,230,190,.6)'; ctx.lineWidth = 3;
      for (i = 0; i < 4; i++) {
        var wx = x + 16 + i * 22;
        ctx.beginPath(); ctx.moveTo(wx, y + h);
        ctx.quadraticCurveTo(wx + 8, y + h * 0.88, wx - 4, y + h * 0.8); ctx.stroke();
      }
      for (i = 0; i < 22; i++) {
        ctx.globalAlpha = .25 + rnd2() * .5; ctx.fillStyle = '#dffbff';
        ctx.beginPath(); ctx.arc(x + rnd2() * w, y + rnd2() * h, 0.8 + rnd2() * 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    } else if (t === 'electric') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#1b1436'], [0.4, '#3b2a6b'], [0.75, '#241a44'], [1, '#0d0a20']]);
      ctx.fillRect(x, y, w, h);
      for (i = 0; i < 4; i++) cloudPuff(ctx, x + w * (0.2 + i * 0.24), y + h * (0.16 + (i % 2) * 0.08), 34, '#6b5aa8', .45);
      boltShape(ctx, x + w * 0.28, y + h * 0.42, 54, '#fff28a', -0.12);
      boltShape(ctx, x + w * 0.66, y + h * 0.5, 40, '#ffffff', 0.16);
      ctx.save(); ctx.globalAlpha = .18; ctx.strokeStyle = '#b9c8ff'; ctx.lineWidth = 1.4;
      for (i = 0; i < 26; i++) {
        var rx = x + rnd2() * w, ry = y + rnd2() * h * 0.8;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 13); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#0b0820';
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.86);
      ctx.quadraticCurveTo(x + w * 0.4, y + h * 0.78, x + w, y + h * 0.9);
      ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    } else if (t === 'grass' || t === 'bug') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#d9f7c0'], [0.3, '#79c96a'], [0.68, '#2e7d43'], [1, '#12351f']]);
      ctx.fillRect(x, y, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      for (i = 0; i < 6; i++) {
        var bx = x + w * (0.1 + i * 0.16);
        ctx.globalAlpha = .16; ctx.fillStyle = '#f3ffd6';
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + 10, y); ctx.lineTo(bx + 46, y + h * 0.9); ctx.lineTo(bx + 24, y + h * 0.9); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (i = 0; i < 5; i++) treeSil(ctx, x + w * (0.08 + i * 0.21), y + h * (0.9 + (i % 2) * 0.06), h * (0.5 + (i % 3) * 0.12), '#1d5a34', .85);
      ctx.fillStyle = '#0e2a19';
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.9);
      ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.82, x + w, y + h * 0.92);
      ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
      for (i = 0; i < 8; i++) {
        ctx.globalAlpha = .5 + rnd2() * .5;
        leafShape(ctx, x + 10 + rnd2() * (w - 20), y + 10 + rnd2() * (h * 0.7), 8 + rnd2() * 8, rnd2() * 6.28, '#d6f7bd');
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    } else if (t === 'ghost' || t === 'psychic' || t === 'poison') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#241a4a'], [0.35, '#4a2b6e'], [0.7, '#2a1840'], [1, '#0d0718']]);
      ctx.fillRect(x, y, w, h);
      var gg = gradRad(ctx, x + w * 0.3, y + h * 0.26, 3, 60, [[0, 'rgba(190,160,255,.9)'], [1, 'rgba(190,160,255,0)']]);
      ctx.fillStyle = gg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d9c6ff';
      ctx.beginPath(); ctx.arc(x + w * 0.3, y + h * 0.26, 13, 0, Math.PI * 2); ctx.fill();
      for (i = 0; i < 8; i++) treeSil(ctx, x + 8 + i * (w / 7.4), y + h * 0.92, h * (0.42 + (i % 3) * 0.1), '#160b28', .8);
      ctx.save(); ctx.globalAlpha = .3; ctx.fillStyle = '#c9a6ff';
      for (i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.ellipse(x + w * (0.2 + i * 0.2), y + h * (0.62 + (i % 2) * 0.1), w * 0.22, 9, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      for (i = 0; i < 10; i++) {
        ctx.globalAlpha = .35 + rnd2() * .5; ctx.fillStyle = '#e0c8ff';
        ctx.beginPath(); ctx.arc(x + rnd2() * w, y + rnd2() * h * 0.8, 0.8 + rnd2() * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (t === 'rock' || t === 'ground' || t === 'fighting' || t === 'steel') {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#ffd9a8'], [0.35, '#e8a15a'], [0.7, '#8a4a26'], [1, '#3d1e10']]);
      ctx.fillRect(x, y, w, h);
      var rg = gradRad(ctx, x + w * 0.7, y + h * 0.22, 4, 50, [[0, 'rgba(255,246,200,1)'], [1, 'rgba(255,200,120,0)']]);
      ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#5c2f1a';
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.78); ctx.lineTo(x + w * 0.18, y + h * 0.58);
      ctx.lineTo(x + w * 0.34, y + h * 0.78); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w * 0.55, y + h * 0.8); ctx.lineTo(x + w * 0.74, y + h * 0.55);
      ctx.lineTo(x + w, y + h * 0.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a1c10';
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.86);
      ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.78, x + w, y + h * 0.88);
      ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = '#2a1208'; ctx.lineWidth = 1.4;
      for (i = 0; i < 5; i++) {
        var sx2 = x + 14 + rnd2() * (w - 28), sy2 = y + h * (0.15 + rnd2() * 0.5);
        ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 + 8, sy2 + 14); ctx.lineTo(sx2 + 2, sy2 + 22); ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = gradLin(ctx, 0, y, 0, y + h, [[0, '#bfe8ff'], [0.45, '#e8f8ff'], [0.68, '#cdeeb4'], [1, '#7ecb58']]);
      ctx.fillRect(x, y, w, h);
      cloudPuff(ctx, x + w * 0.3, y + h * 0.2, 40, '#ffffff', .95);
      cloudPuff(ctx, x + w * 0.76, y + h * 0.3, 30, '#ffffff', .8);
      ctx.fillStyle = '#a7e083';
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.68);
      ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.54, x + w * 0.64, y + h * 0.7);
      ctx.quadraticCurveTo(x + w * 0.86, y + h * 0.8, x + w, y + h * 0.66);
      ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#65b545';
      ctx.beginPath(); ctx.moveTo(x, y + h * 0.86);
      ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.74, x + w, y + h * 0.9);
      ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      cloudPuff(ctx, x + w * 0.5, y + h * 0.12, 26, '#ffffff', .7);
    }
    if (soft) {
      ctx.fillStyle = 'rgba(255,255,255,.20)';
      ctx.fillRect(x, y, w, h);
    }
  }

  /* ---------- 등급 뱃지 (캔버스) ---------- */
  function gradeChip(ctx, g, x, y, small) {
    var w = g.k.length >= 3 ? (small ? 34 : 44) : 36, h = small ? 16 : 22;
    rr(ctx, x, y, w, h, h / 2.6);
    ctx.fillStyle = g.hull; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 ' + (g.k.length >= 3 ? (small ? 8 : 11) : (small ? 9 : 13)) + 'px ' + CFAM;
    ctx.fillText(g.k, x + w / 2, y + h / 2 + 0.5);
    return w;
  }

  /* ---------- AR: 2D 일러스트 + 감성 풍경 + 실버 홀로 프레임 ---------- */
  function dAR(ctx, rec) {
    var id = Number(rec.id), d = mon(id), hero = heroOf(id);
    var t = (d.t && d.t[0]) || 'normal', tc = typeColor(t), tk = typeName(t), mv = moveOf(t);
    if (hero) mv = hero.mv;
    var g = gradeOf(rec.g), rnd2 = prng(id * 13 + 7);
    var sp = artSpec(rec);
    ctx.save();
    ctx.textBaseline = 'alphabetic';

    /* 실버 프레임 */
    rr(ctx, 2, 2, 296, 416, 18);
    ctx.fillStyle = gradLin(ctx, 0, 0, 300, 420,
      [[0, '#ffffff'], [0.3, '#dfe9f4'], [0.55, '#f6fbff'], [0.8, '#c3d3e2'], [1, '#eef5fb']]);
    ctx.fill();
    ctx.strokeStyle = '#8fa3b6'; ctx.lineWidth = 2; rr(ctx, 2, 2, 296, 416, 18); ctx.stroke();
    /* 홀로 시트 */
    ctx.save(); rr(ctx, 9, 9, 282, 402, 13); ctx.clip();
    ctx.fillStyle = gradLin(ctx, 9, 9, 291, 411, [[0, '#ffffff'], [1, '#f1f7fd']]); ctx.fillRect(9, 9, 282, 402);
    var holo = gradLin(ctx, 9, 9, 291, 411, [
      [0, 'rgba(190,225,255,.55)'], [0.3, 'rgba(225,205,255,.4)'], [0.6, 'rgba(200,255,235,.4)'], [1, 'rgba(255,235,205,.45)']]);
    ctx.fillStyle = holo; ctx.fillRect(9, 9, 282, 402);
    ctx.globalAlpha = .18; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    for (var hl = 0; hl < 20; hl++) { ctx.beginPath(); ctx.moveTo(9, 9 + hl * 21); ctx.lineTo(291, 9 + hl * 21 + 10); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.restore();

    /* 그림창 */
    var wx = 20, wy = 92, ww = 260, wh = 206;
    ctx.save(); rr(ctx, wx, wy, ww, wh, 10); ctx.clip();
    landscape(ctx, wx, wy, ww, wh, t, tc, rnd2, true);
    ctx.save();
    ctx.shadowColor = 'rgba(20,30,45,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    drawArt(ctx, id, sp, wx + 2, wy + 2, ww - 4, wh - 4, { mode: 'fit', anchor: 'center' });
    ctx.restore();
    ctx.fillStyle = gradLin(ctx, 0, wy + wh - 30, 0, wy + wh, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.22)']]);
    ctx.fillRect(wx, wy + wh - 30, ww, 30);
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; rr(ctx, wx - 1.5, wy - 1.5, ww + 3, wh + 3, 11); ctx.stroke();
    ctx.strokeStyle = 'rgba(140,165,190,.75)'; ctx.lineWidth = 1; rr(ctx, wx, wy, ww, wh, 10); ctx.stroke();

    /* 상단 글자 */
    ctx.textAlign = 'right';
    ctx.font = '700 20px ' + BFAM;
    var hpStr = String(cardHP(rec));
    var hpW = ctx.measureText(hpStr).width;
    ctx.fillStyle = '#243244';
    ctx.fillText(hpStr, 276, 34);
    ctx.fillStyle = 'rgba(36,50,68,.55)';
    ctx.font = '700 10px ' + BFAM;
    ctx.fillText('HP', 276 - hpW - 5, 33);
    gradeChip(ctx, g, 18, 16);
    var nfs = fitFont(ctx, d.n, 180, 23);
    ctx.textAlign = 'left';
    ctx.font = '700 ' + nfs + 'px ' + CFAM;
    ctx.fillStyle = '#1e2b3a';
    ctx.fillText(d.n, 20, 78);
    var tw2 = 16 + tk.length * 11;
    rr(ctx, 276 - tw2, 60, tw2, 18, 9); ctx.fillStyle = tc; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 10px ' + CFAM;
    ctx.fillText(tk, 276 - tw2 / 2, 69);

    /* 기술 */
    rr(ctx, 20, 308, 260, 24, 12);
    ctx.fillStyle = tc; ctx.fill();
    ctx.fillStyle = gradLin(ctx, 0, 308, 0, 332,
      [[0, 'rgba(255,255,255,.4)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.16)']]); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.4;
    rr(ctx, 20, 308, 260, 24, 12); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 14px ' + CFAM;
    ctx.fillText(mv, 150, 320.5);
    var dmg = 30 + (mon(id).r || 0) * 10 + (rec.g + 1) * 10;
    ctx.textAlign = 'right'; ctx.font = '700 15px ' + BFAM; ctx.fillStyle = '#2b3a4c';
    ctx.fillText(String(dmg), 272, 321);

    /* 설명 */
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(30,43,58,.8)';
    ctx.font = '400 11px ' + BFAM;
    var lines = wrapText(ctx, flavorOf(id, d), 250);
    for (var i = 0; i < lines.length && i < 2; i++) ctx.fillText(lines[i], 24, 340 + i * 15);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(30,43,58,.55)';
    ctx.font = '700 10.5px ' + BFAM;
    ctx.textAlign = 'left';
    ctx.fillText(monNo(id), 22, 400);
    var st = g.star, sx0 = 274 - (st - 1) * 14;
    for (i = 0; i < st; i++) starPath(ctx, sx0 + i * 14, 394, 6, '#89a2bb');

    /* 모서리 홀로 스팟 */
    for (i = 0; i < 3; i++) sparkle4(ctx, 24 + rnd2() * 252, 18 + rnd2() * 24, 2 + rnd2() * 2, 'rgba(255,255,255,.95)');
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2;
    rr(ctx, 6, 6, 288, 408, 15); ctx.stroke();
    ctx.restore();
  }

  /* ---------- SR: 3D 모델 + 금색 프레임 + 타입 에너지 폭발 풀아트 ---------- */
  function dSR(ctx, rec) {
    var id = Number(rec.id), d = mon(id), hero = heroOf(id);
    var t = (d.t && d.t[0]) || 'normal', tc = typeColor(t), tk = typeName(t), mv = moveOf(t);
    if (hero) mv = hero.mv;
    var g = gradeOf(rec.g), rnd2 = prng(id * 29 + 41);
    var sp = artSpec(rec);
    ctx.save();

    /* 금색 프레임 */
    rr(ctx, 2, 2, 296, 416, 18);
    ctx.fillStyle = gradLin(ctx, 0, 0, 300, 420,
      [[0, '#fff8cf'], [0.18, '#e8b93a'], [0.42, '#ffea9e'], [0.68, '#c99512'], [1, '#8a5f05']]);
    ctx.fill();
    ctx.strokeStyle = '#7a5600'; ctx.lineWidth = 2.4; rr(ctx, 2, 2, 296, 416, 18); ctx.stroke();
    ctx.save(); rr(ctx, 2, 2, 296, 416, 18); ctx.clip();
    ctx.globalAlpha = .35; ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1;
    for (var f = -8; f < 26; f++) { ctx.beginPath(); ctx.moveTo(f * 18, 0); ctx.lineTo(f * 18 + 40, 420); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore();

    /* 풀아트 */
    ctx.save();
    rr(ctx, 11, 11, 278, 398, 12); ctx.clip();
    ctx.fillStyle = gradRad(ctx, 150, 200, 16, 300,
      [[0, shadeColor(tc, .55)], [0.22, tc], [0.55, shadeColor(tc, -.35)], [1, '#170a14']]);
    ctx.fillRect(11, 11, 278, 398);
    sunRays(ctx, 150, 208, 20, 340, 22, alphaColor('#ffffff', .55), .5, 0, 0.024);
    sunRays(ctx, 150, 208, 20, 340, 22, 'rgba(255,205,80,.5)', .5, Math.PI / 22, 0.012);
    ctx.globalAlpha = .5; ctx.strokeStyle = 'rgba(255,240,180,.85)'; ctx.lineWidth = 2.2;
    for (var ring = 0; ring < 3; ring++) {
      ctx.beginPath(); ctx.arc(150, 208, 74 + ring * 30, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* 에너지 파편 */
    for (var k = 0; k < 14; k++) {
      var a = rnd2() * Math.PI * 2, rad = 60 + rnd2() * 120;
      var ex = 150 + Math.cos(a) * rad, ey = 200 + Math.sin(a) * rad * 0.95;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,244,200,.6)';
      ctx.fillRect(-1.5, -7, 3, 14);
      ctx.restore();
    }
    /* 몬스터 (3D 모델 크게) */
    ctx.save();
    ctx.shadowColor = 'rgba(255,225,120,.95)'; ctx.shadowBlur = 22;
    var art = drawArt(ctx, id, sp, 16, 72, 268, 300, { mode: 'cover', anchor: 'bottom' });
    ctx.restore();
    /* 아래·위 스크림 */
    ctx.fillStyle = gradLin(ctx, 0, 11, 0, 92, [[0, 'rgba(20,10,6,.7)'], [1, 'rgba(20,10,6,0)']]);
    ctx.fillRect(11, 11, 278, 82);
    ctx.fillStyle = gradLin(ctx, 0, 250, 0, 409, [[0, 'rgba(20,10,6,0)'], [1, 'rgba(20,10,6,.68)']]);
    ctx.fillRect(11, 250, 278, 159);

    /* 기술창 */
    var px = 20, py = 286, pw = 260, ph = 116;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    rr(ctx, px, py, pw, ph, 11);
    var pg = ctx.createLinearGradient(px, py, px, py + ph);
    pg.addColorStop(0, 'rgba(255,250,228,.94)'); pg.addColorStop(0.5, 'rgba(255,238,186,.92)'); pg.addColorStop(1, 'rgba(245,214,140,.94)');
    ctx.fillStyle = pg; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#c9970c'; ctx.lineWidth = 1.6; rr(ctx, px, py, pw, ph, 11); ctx.stroke();

    /* 상단 정보 */
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.save();
    ctx.shadowColor = 'rgba(60,30,0,.85)'; ctx.shadowBlur = 6;
    var nfs = fitFont(ctx, d.n, 150, 24);
    ctx.font = '700 ' + nfs + 'px ' + CFAM;
    var ng = ctx.createLinearGradient(0, 34, 0, 58);
    ng.addColorStop(0, '#fffce8'); ng.addColorStop(0.5, '#ffe07a'); ng.addColorStop(1, '#e0a40c');
    ctx.fillStyle = ng;
    ctx.fillText(d.n, 22, 56);
    ctx.font = '700 11px ' + BFAM; ctx.fillStyle = '#ffe9a0'; ctx.textAlign = 'right';
    ctx.fillText('HP', 234, 46);
    ctx.font = '700 22px ' + BFAM; ctx.fillStyle = '#ffffff';
    ctx.fillText(String(cardHP(rec)), 276, 48);
    ctx.restore();
    gradeChip(ctx, g, 20, 17, true);
    var tw2 = 16 + tk.length * 11;
    rr(ctx, 278 - tw2, 54, tw2, 17, 8); ctx.fillStyle = tc; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; rr(ctx, 278 - tw2, 54, tw2, 17, 8); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 9.5px ' + CFAM;
    ctx.fillText(tk, 278 - tw2 / 2, 62.5);

    /* 기술 */
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var cw2 = 20 + tk.length * 11;
    rr(ctx, px + 8, py + 8, cw2, 18, 9); ctx.fillStyle = tc; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; rr(ctx, px + 8, py + 8, cw2, 18, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 10px ' + CFAM;
    ctx.fillText(tk, px + 8 + cw2 / 2, py + 17.5);
    ctx.textAlign = 'left';
    ctx.font = '700 15px ' + CFAM; ctx.fillStyle = '#4a3400';
    ctx.fillText(mv, px + 14 + cw2, py + 23);
    var dmg = 90 + (mon(id).r || 0) * 20;
    ctx.textAlign = 'right'; ctx.font = '700 22px ' + BFAM; ctx.fillStyle = '#3a2500';
    ctx.fillText(String(dmg), px + pw - 12, py + 26);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '400 10px ' + BFAM; ctx.fillStyle = 'rgba(70,50,0,.85)';
    var fl = wrapText(ctx, flavorOf(id, d) + ' ' + (hero ? hero.mvDesc : (ABIL[t] || ABIL.normal)[2]), pw - 24);
    for (var i = 0; i < fl.length && i < 5; i++) ctx.fillText(fl[i], px + 12, py + 38 + i * 13);
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 9.5px ' + BFAM; ctx.fillStyle = 'rgba(90,60,0,.8)';
    ctx.fillText('약점 ' + tk + ' ×2', px + 12, py + ph - 8);
    ctx.textAlign = 'right';
    ctx.fillText(monNo(id), px + pw - 12, py + ph - 8);
    ctx.restore();

    /* 금빛 반짝임 + 모서리 보석 */
    for (var s2 = 0; s2 < 7; s2++) sparkle4(ctx, 18 + rnd2() * 264, 20 + rnd2() * 250, 2 + rnd2() * 3, 'rgba(255,250,210,.95)');
    var dm = [[150, 8], [292, 210], [150, 412], [8, 210]];
    for (var j = 0; j < dm.length; j++) {
      ctx.save(); ctx.translate(dm[j][0], dm[j][1]); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fff3c0'; ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeStyle = '#8a6a00'; ctx.lineWidth = 1.2; ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,250,215,.95)'; ctx.lineWidth = 1.6;
    rr(ctx, 4, 4, 292, 412, 17); ctx.stroke();
    ctx.restore();
  }

  /* ---------- SSR: ex 테라스탈 시크릿 레어 ---------- */
  var RAIN = ['#ff3b5c', '#ff8a1f', '#ffe94a', '#4ade80', '#38bdf8', '#8b7bff', '#ff5fd2'];
  function crystalShard(ctx, cx, cy, len, wid, rot, c1, c2) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.55);
    ctx.lineTo(wid, -len * 0.12);
    ctx.lineTo(0, len * 0.55);
    ctx.lineTo(-wid, -len * 0.12);
    ctx.closePath();
    var gd = ctx.createLinearGradient(-wid, -len * 0.5, wid, len * 0.5);
    gd.addColorStop(0, c1); gd.addColorStop(1, c2);
    ctx.fillStyle = gd; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.55); ctx.lineTo(0, len * 0.55); ctx.lineTo(-wid, -len * 0.12);
    ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
    ctx.restore();
  }
  var ABIL = {
    electric: ['번개 심장', '이 포켓몬이 기술을 맞으면 몸에서 번개가 튀어 오른다.', '상대의 낱말을 번개로 갈라 버린다!'],
    fire: ['불꽃 심장', '이 포켓몬이 기술을 맞으면 불꽃이 크게 타오른다.', '뜨거운 불꽃으로 상대를 태워 버린다!'],
    water: ['물결 심장', '이 포켓몬이 기술을 맞으면 물결이 사방으로 퍼진다.', '거센 물줄기로 상대를 밀어낸다!'],
    grass: ['새싹 심장', '이 포켓몬이 기술을 맞으면 잎사귀가 자라난다.', '덩굴을 뻗어 상대를 묶어 버린다!'],
    ice: ['얼음 심장', '이 포켓몬이 기술을 맞으면 얼음 결정이 빛난다.', '차가운 얼음으로 상대를 얼려 버린다!'],
    fighting: ['투지 심장', '이 포켓몬이 기술을 맞으면 주먹에 힘이 모인다.', '힘찬 주먹을 날려 상대를 날려 버린다!'],
    poison: ['독안개 심장', '이 포켓몬이 기술을 맞으면 독안개가 퍼진다.', '독안개로 상대를 흔들어 버린다!'],
    ground: ['대지 심장', '이 포켓몬이 기술을 맞으면 땅이 꿈틀거린다.', '땅을 갈라 상대를 삼켜 버린다!'],
    flying: ['바람 심장', '이 포켓몬이 기술을 맞으면 바람이 휘돈다.', '회오리바람으로 상대를 날려 버린다!'],
    psychic: ['마음 심장', '이 포켓몬이 기술을 맞으면 마음의 힘이 터진다.', '생각의 힘으로 상대를 눌러 버린다!'],
    bug: ['더듬이 심장', '이 포켓몬이 기술을 맞으면 더듬이가 반짝인다.', '재빠른 움직임으로 상대를 놀라게 한다!'],
    rock: ['바위 심장', '이 포켓몬이 기술을 맞으면 바위가 솟아오른다.', '거대한 바위를 던져 버린다!'],
    ghost: ['그림자 심장', '이 포켓몬이 기술을 맞으면 그림자가 길어진다.', '그림자 속에서 상대를 덮쳐 버린다!'],
    dragon: ['용의 심장', '이 포켓몬이 기술을 맞으면 용의 기운이 터진다.', '용의 힘으로 상대를 뒤흔든다!'],
    steel: ['강철 심장', '이 포켓몬이 기술을 맞으면 강철이 빛난다.', '단단한 강철로 상대를 밀어낸다!'],
    normal: ['노력 심장', '이 포켓몬이 기술을 맞으면 힘이 꿈틀거린다.', '온 힘을 다해 상대를 밀어낸다!']
  };
  function typeEmoji(t) {
    return ({ fire: '🔥', water: '💧', electric: '⚡', grass: '🍃', ice: '❄', fighting: '✊', poison: '☠',
      ground: '⛰', flying: '🕊', psychic: '🔮', bug: '🐛', rock: '🪨', ghost: '👻', dragon: '🐉',
      steel: '⚙', normal: '★' })[t] || '★';
  }
  function dSSR(ctx, rec) {

    var id = Number(rec.id), d = mon(id), hero = heroOf(id);
    var t = (d.t && d.t[0]) || 'normal', tc = typeColor(t), tk = typeName(t), mv = moveOf(t);
    if (hero) mv = hero.mv;
    var g = gradeOf(rec.g), rnd2 = prng(id * 17 + 91);
    var sp = artSpec(rec);
    ctx.save();

    /* ---- 무지개 프리즘 테두리 ---- */
    rr(ctx, 2, 2, 296, 416, 18);
    ctx.fillStyle = '#1a1030'; ctx.fill();
    ctx.save();
    rr(ctx, 2, 2, 296, 416, 18); ctx.clip();
    facetMosaic(ctx, -10, -10, 320, 130, rnd2, 24, 10, RAIN, .95);
    facetMosaic(ctx, -10, 310, 320, 130, rnd2, 24, 10, RAIN, .95);
    ctx.restore();
    ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 2.4; rr(ctx, 2, 2, 296, 416, 18); ctx.stroke();

    /* ---- 프리즘 아트 영역 ---- */
    ctx.save();
    rr(ctx, 10, 10, 280, 400, 12); ctx.clip();
    ctx.fillStyle = gradRad(ctx, 150, 200, 20, 300,
      [[0, '#fff8ff'], [0.35, '#e9d7ff'], [0.7, '#9b7bff'], [1, '#2a1a52']]);
    ctx.fillRect(10, 10, 280, 400);
    facetMosaic(ctx, 10, 10, 280, 400, rnd2, 9, 14, RAIN, .30);
    facetMosaic(ctx, 10, 10, 280, 400, rnd2, 9, 14,
      ['#ff9ec4', '#ffd166', '#9ef0b8', '#8fdcff', '#bda4ff', '#ffc08a'], .38);
    ctx.fillStyle = gradRad(ctx, 150, 176, 10, 158,
      [[0, 'rgba(255,255,255,.8)'], [0.42, 'rgba(255,240,255,.28)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(10, 10, 280, 400);

    /* ---- 뒤에서 뻗는 크리스탈 파편 ---- */
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2 + rnd2() * 0.22;
      var rad = 112 + rnd2() * 56;
      var sx = 150 + Math.cos(a) * rad * 1.06, sy = 196 + Math.sin(a) * rad * 1.0;
      var len = 34 + rnd2() * 46, wid = 9 + rnd2() * 13;
      crystalShard(ctx, sx, sy, len, wid, a + Math.PI / 2, RAIN[i % RAIN.length], RAIN[(i + 3) % RAIN.length]);
    }

    /* ---- 몬스터 (이로치 3D) ---- */
    ctx.save();
    ctx.shadowColor = 'rgba(255,236,140,.95)'; ctx.shadowBlur = 26;
    var art = drawArt(ctx, id, sp, 12, 44, 276, 246, { mode: 'fit', anchor: 'bottom' });
    ctx.restore();

    /* ---- 앞으로 튀어나오는 크리스탈 파편 ----
       그림(얼굴·상반신) 위에는 얹지 않는다 — 카드 바깥쪽 배경에만 조금 */
    var keep = art ? { l: art.left - 18, r: art.right + 18, t: art.top - 18, b: art.bottom + 18 } : null;
    for (var f2 = 0; f2 < 12; f2++) {
      var a2 = (f2 / 12) * Math.PI * 2 + 0.26 + rnd2() * 0.2;
      var rad2 = 96 + rnd2() * 52;
      var sx2 = 150 + Math.cos(a2) * rad2 * 1.1, sy2 = 200 + Math.sin(a2) * rad2;
      if (sy2 > 290) sy2 = sy2 - 40;
      var len2 = 26 + rnd2() * 30, wid2 = 7 + rnd2() * 11;
      if (keep && sx2 > keep.l && sx2 < keep.r && sy2 > keep.t && sy2 < keep.b) continue;
      if (sx2 < 16 || sx2 > 284 || sy2 < 18 || sy2 > 320) continue;
      ctx.save(); ctx.globalAlpha = .75;
      crystalShard(ctx, sx2, sy2, len2, wid2, a2 + Math.PI / 2, RAIN[(f2 + 2) % RAIN.length], RAIN[(f2 + 5) % RAIN.length]);
      ctx.restore();
    }
    for (var j = 0; j < 26; j++) {
      sparkle4(ctx, 16 + rnd2() * 268, 16 + rnd2() * 388, 1.6 + rnd2() * 3.4, j % 3 ? 'rgba(255,255,255,.95)' : '#ffe9a0');
    }

    /* 상단 스크림 */
    ctx.fillStyle = gradLin(ctx, 0, 10, 0, 76, [[0, 'rgba(20,10,40,.66)'], [1, 'rgba(20,10,40,0)']]);
    ctx.fillRect(10, 10, 280, 68);

    /* (머리 위 무지개 크리스탈 왕관은 얼굴을 가려서 넣지 않는다) */

    /* ---- 이름 · ex 뱃지 · HP ---- */
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.save();
    ctx.shadowColor = 'rgba(120,60,0,.9)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1;
    var nfs = fitFont(ctx, d.n, 132, 25);
    ctx.font = '700 ' + nfs + 'px ' + CFAM;
    var ng = ctx.createLinearGradient(22, 30, 22, 58);
    ng.addColorStop(0, '#fffbe0'); ng.addColorStop(0.45, '#ffd75e'); ng.addColorStop(1, '#c98a06');
    ctx.strokeStyle = 'rgba(90,50,0,.85)'; ctx.lineWidth = 3;
    ctx.strokeText(d.n, 22, 56);
    ctx.fillStyle = ng;
    ctx.fillText(d.n, 22, 56);
    var nameW = ctx.measureText(d.n).width;
    ctx.restore();
    var exW = 30, exX = 22 + nameW + 8;
    if (exX + exW > 214) exX = 214 - exW;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(exX, 58); ctx.lineTo(exX + exW, 58); ctx.lineTo(exX + exW - 5, 34); ctx.lineTo(exX - 5, 34);
    ctx.closePath();
    var exg = ctx.createLinearGradient(exX, 34, exX + exW, 58);
    exg.addColorStop(0, '#ffffff'); exg.addColorStop(1, '#ffe9a0');
    ctx.fillStyle = exg; ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#a9760a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'italic 700 15px ' + BFAM;
    ctx.fillText('ex', exX + exW / 2, 46);
    ctx.restore();
    rr(ctx, 22, 62, 54, 13, 6); ctx.fillStyle = 'rgba(60,40,90,.7)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,138,.85)'; ctx.lineWidth = 0.8; rr(ctx, 22, 62, 54, 13, 6); ctx.stroke();
    ctx.fillStyle = '#ffe9a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 8px ' + CFAM;
    ctx.fillText(hero ? '히어로' : '테라스탈', 49, 68.5);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 5;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 11px ' + BFAM; ctx.fillStyle = '#ffe9a0';
    ctx.fillText('HP', 232, 50);
    ctx.font = '700 24px ' + BFAM; ctx.fillStyle = '#ffffff';
    ctx.fillText('200', 276, 52);
    ctx.restore();
    rr(ctx, 22, 18, 40, 15, 6); ctx.fillStyle = 'rgba(30,16,50,.8)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,138,.9)'; ctx.lineWidth = 1; rr(ctx, 22, 18, 40, 15, 6); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 9px ' + CFAM; ctx.fillStyle = '#ffe9a0';
    ctx.fillText('SSR', 42, 25.5);

    /* ---- 반투명 은박 기술창 ---- */
    var px = 14, py = 236, pw = 272, ph = 158;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    rr(ctx, px, py, pw, ph, 10);
    ctx.fillStyle = 'rgba(226,232,240,.9)'; ctx.fill();
    ctx.restore();
    ctx.save(); rr(ctx, px, py, pw, ph, 10); ctx.clip();
    var holo = gradLin(ctx, px, py, px + pw, py + ph, [
      [0, 'rgba(255,190,220,.55)'], [0.25, 'rgba(255,235,170,.45)'], [0.5, 'rgba(190,255,215,.42)'],
      [0.75, 'rgba(175,225,255,.45)'], [1, 'rgba(215,190,255,.5)']]);
    ctx.fillStyle = holo; ctx.fillRect(px, py, pw, ph);
    ctx.globalAlpha = .3; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    for (var hl = 0; hl < 14; hl++) {
      ctx.beginPath(); ctx.moveTo(px, py + hl * 12); ctx.lineTo(px + pw, py + hl * 12 + 7); ctx.stroke();
    }
    ctx.globalAlpha = .2;
    for (var mt = 0; mt < 30; mt++) {
      ctx.fillStyle = mt % 2 ? '#ffffff' : '#94a3b8';
      ctx.fillRect(px, py + mt * 5.2, pw, 1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,226,138,.95)'; ctx.lineWidth = 1.6;
    rr(ctx, px, py, pw, ph, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.9;
    rr(ctx, px + 2, py + 2, pw - 4, ph - 4, 9); ctx.stroke();

    /* 특성 + 능력 */
    var abil = hero ? [hero.ab, hero.abDesc, hero.mvDesc] : (ABIL[t] || ABIL.normal);
    rr(ctx, px + 8, py + 8, 40, 17, 8);
    ctx.fillStyle = gradLin(ctx, px + 8, py + 8, px + 8, py + 25, [[0, '#e33a3a'], [1, '#8e0f0f']]);
    ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.1; rr(ctx, px + 8, py + 8, 40, 17, 8); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 10px ' + CFAM;
    ctx.fillText('특성', px + 28, py + 17);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 14px ' + CFAM;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4;
    ctx.strokeText(abil[0], px + 54, py + 21);
    ctx.fillStyle = '#9b1c1c';
    ctx.fillText(abil[0], px + 54, py + 21);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '400 9px ' + BFAM; ctx.fillStyle = 'rgba(30,26,45,.85)';
    var al = wrapWords(ctx, abil[1], pw - 24);
    for (var ai = 0; ai < al.length && ai < 3; ai++) ctx.fillText(al[ai], px + 12, py + 30 + ai * 11);

    /* 필살기 */
    var ay = py + 56;
    var ek = typeEmoji(t), pek = hero ? hero.em : ek;
    for (var e = 0; e < 3; e++) {
      ctx.beginPath(); ctx.arc(px + 18 + e * 17, ay + 8, 7.4, 0, Math.PI * 2);
      ctx.fillStyle = e < 2 ? tc : '#c9cfd8'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 8px ' + BFAM;
      ctx.fillText(e < 2 ? pek : '★', px + 18 + e * 17, ay + 8.5);
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 17px ' + CFAM;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.6;
    ctx.strokeText(mv, px + 70, ay + 14);
    ctx.fillStyle = '#241f38';
    ctx.fillText(mv, px + 70, ay + 14);
    ctx.textAlign = 'right';
    ctx.font = '700 25px ' + BFAM;
    ctx.fillStyle = '#1b1730';
    ctx.fillText('300', px + pw - 14, ay + 16);
    ctx.font = '400 9px ' + BFAM; ctx.fillStyle = 'rgba(30,26,45,.8)';
    ctx.textAlign = 'left';
    var dl = wrapWords(ctx, abil[2], pw - 96);
    for (var di = 0; di < dl.length && di < 3; di++) ctx.fillText(dl[di], px + 70, ay + 26 + di * 10);

    /* 하단 띠 */
    var by = py + ph - 30;
    ctx.save();
    rr(ctx, px + 3, by, pw - 6, 26, 8);
    ctx.fillStyle = gradLin(ctx, px, by, px, by + 26, [[0, '#ffe9a0'], [0.5, '#ffd24a'], [1, '#e0a40c']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,0,.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    ctx.textBaseline = 'middle';
    ctx.font = '700 8.5px ' + BFAM; ctx.fillStyle = '#5a3c00';
    ctx.textAlign = 'left';
    ctx.fillText('약점', px + 10, by + 8);
    ctx.beginPath(); ctx.arc(px + 38, by + 8, 5.6, 0, Math.PI * 2); ctx.fillStyle = tc; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 7px ' + BFAM;
    ctx.fillText(ek, px + 38, by + 8.5);
    ctx.textAlign = 'left'; ctx.fillStyle = '#5a3c00'; ctx.font = '700 10px ' + BFAM;
    ctx.fillText('×2', px + 46, by + 8);
    ctx.font = '700 8.5px ' + BFAM;
    ctx.fillText('후퇴', px + pw - 44, by + 8);
    ctx.fillStyle = 'rgba(30,20,0,.55)';
    ctx.beginPath(); ctx.arc(px + pw - 26, by + 8, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + pw - 14, by + 8, 5.6, 0, Math.PI * 2); ctx.fill();
    var rw = 148, rx = px + (pw - rw) / 2;
    ctx.save();
    rr(ctx, rx, by + 1, rw, 22, 6);
    ctx.fillStyle = 'rgba(22,18,34,.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,138,.9)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffe9a0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'italic 700 9px ' + BFAM;
    ctx.fillText('ex 룰', rx + 7, by + 8);
    ctx.fillStyle = '#e8e2f5'; ctx.font = '400 6.4px ' + BFAM;
    ctx.fillText('포켓몬 ex가 기절하면 상대는', rx + 34, by + 5.6);
    ctx.fillText('카드 2장을 더 가져간다', rx + 34, by + 12.4);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.font = '700 7px ' + BFAM; ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(monNo(id), px + pw - 6, py + ph + 9);
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.4;
    rr(ctx, 3, 3, 294, 414, 17); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 카드 한 장 그리기 (300 × 420 기준) ---------- */
  function dCard(ctx, rec) {
    var gi = rec.g;
    if (gi === 2) { dSSR(ctx, rec); return; }
    if (gi === 1) { dSR(ctx, rec); return; }
    dAR(ctx, rec);
  }

  function cardCanvas(rec, baseW) {
    var cv = D.createElement('canvas');
    var s = baseW / 300;
    cv.width = Math.round(300 * s);
    cv.height = Math.round(420 * s);
    var ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(s, s);
    dCard(ctx, rec);
    ctx.restore();
    cv.style.width = '100%';
    cv.style.display = 'block';
    cv.style.borderRadius = '10px';
    return cv;
  }

  /* ---------- 카드첩 ---------- */
  var CARDV = { filter: 'all' };
  var THUMB = {};
  function cardGroups() {
    var map = {}, out = [];
    for (var i = 0; i < G.cards.length; i++) {
      var r = G.cards[i], k = cardKey(r);
      var grp = map[k];
      if (!grp) { grp = { id: Number(r.id), g: r.g, t: r.t || 0, n: 0 }; map[k] = grp; out.push(grp); }
      grp.n++;
      if ((r.t || 0) > grp.t) grp.t = r.t;
    }
    if (CARDV.filter !== 'all') {
      var gi = gradeIndex(CARDV.filter);
      out = out.filter(function (x) { return x.g === gi; });
    }
    out.sort(function (a, b) { return (b.g - a.g) || (a.id - b.id); });
    return out;
  }
  function ensureThumbs(recs, cb) {
    var need = [], seen = {};
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (!r) continue;
      var k = cardKey(r);
      if (THUMB[k] || seen[k]) continue;
      seen[k] = 1; need.push(r);
    }
    if (!need.length) { cb(); return; }
    readyAll(need, function () {
      for (var j = 0; j < need.length; j++) {
        var r2 = need[j];
        try { THUMB[cardKey(r2)] = cardCanvas(r2, 150).toDataURL('image/png'); } catch (e) { THUMB[cardKey(r2)] = ''; }
      }
      cb();
    });
  }

  function paintFilters() {
    var box = $('cfilters');
    if (!box) return;
    var uniq = {}, per = [0, 0, 0], nAll = 0;
    for (var i = 0; i < G.cards.length; i++) {
      var k = cardKey(G.cards[i]);
      if (uniq[k]) continue;
      uniq[k] = 1; nAll++;
      if (per[G.cards[i].g] != null) per[G.cards[i].g]++;
    }
    var html = '<button data-f="all" class="' + (CARDV.filter === 'all' ? 'on' : '') + '">전체 ' + nAll + '</button>';
    for (var j = GRADES.length - 1; j >= 0; j--) {
      html += '<button data-f="' + GRADES[j].k + '" class="' + (CARDV.filter === GRADES[j].k ? 'on' : '') + '">' +
        GRADES[j].k + ' ' + per[j] + '</button>';
    }
    box.innerHTML = html;
    qa('button', box).forEach(function (b) {
      on(b, 'click', function () {
        CARDV.filter = b.getAttribute('data-f');
        $('cgrid').removeAttribute('data-n');
        paintCards();
      });
    });
  }

  function paintCards() {
    if ($('cardwrap').hidden) return;
    var box = $('cgrid');
    var list = cardGroups();
    paintFilters();
    var hi = 0;
    for (var i = 0; i < list.length; i++) if (list[i].g >= 1) hi++;
    $('card-count').textContent = G.cards.length + '장 · ' + list.length + '종';
    $('card-grade-sum').textContent = hi ? ('✦ SR 이상 ' + hi + '종') : '카드를 모아 보자!';
    if (!list.length) {
      box.innerHTML = '<div class="cempty"><b>' + (G.cards.length ? '이 등급 카드는 아직 없어요' : '아직 카드가 없어요') +
        '</b><small>포켓몬을 잡고 <b>몬스터 카드 확인!</b>을 누르면<br>카드가 카드첩에 쏙 들어와요.</small></div>';
      box.setAttribute('data-n', 'empty|' + CARDV.filter);
      return;
    }
    var sig = CARDV.filter + '|' + list.map(function (r) { return r.g + ':' + r.id + 'x' + r.n; }).join(',');
    if (box.getAttribute('data-n') === sig) return;
    ensureThumbs(list, function () {
      var html = '';
      for (var j = 0; j < list.length; j++) {
        var r = list[j];
        html += '<button class="ccard g' + r.g + '" data-i="' + j + '">' +
          '<img src="' + (THUMB[cardKey(r)] || '') + '" alt="">' +
          '<span class="cgn">' + gradeOf(r.g).k + '</span>' +
          (r.n > 1 ? '<span class="ccount">×' + r.n + '</span>' : '') +
          '<b>' + mon(r.id).n + '</b></button>';
      }
      box.innerHTML = html;
      box.setAttribute('data-n', sig);
      box.setAttribute('data-f', CARDV.filter);
      qa('.ccard', box).forEach(function (b) {
        on(b, 'click', function () { openCardView(list[Number(b.getAttribute('data-i'))]); });
      });
    });
  }

  var CV_REC = null;
  function openCardView(rec) {
    if (!rec) return;
    CV_REC = { id: Number(rec.id), g: rec.g, t: rec.t || Date.now() };
    var big = $('cbig');
    big.innerHTML = '<div class="cbusy">카드 준비 중…</div>';
    big.className = 'cbig g' + rec.g;
    show('ov-card');
    var g = gradeOf(rec.g), hero = heroOf(rec.id);
    $('cinfo').innerHTML = '<b class="cgn2 g' + rec.g + '">' + g.k + '</b>' +
      '<span>' + mon(rec.id).n + ' · ' + monNo(rec.id) + ' · ' + (hero ? '히어로 · 특성 ' + hero.ab : typeName((mon(rec.id).t || ['normal'])[0]) + ' 타입') + '</span>' +
      '<small>' + (rec.g === 2 ? (hero ? 'ex 히어로 시크릿 레어!' : 'ex 테라스탈 시크릿 레어!') : (rec.g === 1 ? '반짝반짝 슈퍼 레어!' : '소중한 아트 레어 카드')) + (rec.n > 1 ? ' · ×' + rec.n + '장 보유' : '') + '</small>';
    if (window.PKV2 && PKV2.mon) PKV2.mon.onCardOpen(rec);
    readyAll([rec], function () {
      big.innerHTML = '';
      big.appendChild(cardCanvas(CV_REC, 760));
    });
  }

  /* ---------- 카드깡 연출 ---------- */
  var GACH = { rec: null, ts: [], origin: 'catch' };
  function gLater(fn, ms) { GACH.ts.push(setTimeout(fn, ms)); }
  function gClear() { for (var i = 0; i < GACH.ts.length; i++) clearTimeout(GACH.ts[i]); GACH.ts = []; }

  function toneSeq(freqs, gap) {
    for (var i = 0; i < freqs.length; i++) {
      (function (f, d) { setTimeout(function () { tone(f); }, d); })(freqs[i], i * (gap || 110));
    }
  }
  function ensureAC() {
    if (!AC) {
      try {
        var C = window.AudioContext || window.webkitAudioContext;
        if (C) AC = new C();
      } catch (e) { AC = null; }
    }
    return AC;
  }
  function chime(freq, when, dur, type, vol, slide) {
    var ac = ensureAC();
    if (!ac) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, when);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, when + dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol || 0.07, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(when); o.stop(when + dur + 0.03);
    } catch (e) { }
  }
  function bellNote(f, when, vol) {
    chime(f, when, 1.0, 'sine', vol || 0.075);
    chime(f * 2.01, when, 0.7, 'triangle', (vol || 0.075) * 0.4);
    chime(f * 3.02, when, 0.45, 'sine', (vol || 0.075) * 0.16);
  }
  function drumNote(when, vol) {
    var ac = ensureAC();
    if (!ac) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, when);
      o.frequency.exponentialRampToValueAtTime(52, when + 0.26);
      g.gain.setValueAtTime(vol || 0.16, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.34);
      o.connect(g); g.connect(ac.destination);
      o.start(when); o.stop(when + 0.36);
    } catch (e) { }
  }
  /* 등급이 높을수록 웅장한 전설 팡파르 */
  function fanfare(gi) {
    var ac = ensureAC();
    if (!ac) { toneSeq(gi >= 5 ? [523, 659, 784, 1046] : [480, 620], 120); return; }
    var t0 = ac.currentTime + 0.03, i;
    if (gi <= 1) { toneSeq([480, 620], 150); return; }
    if (gi <= 3) {
      [523, 659, 784].forEach(function (f, k) { bellNote(f, t0 + k * 0.14, 0.055); });
      return;
    }
    if (gi === 4) {
      [523, 659, 784, 990].forEach(function (f, k) { bellNote(f, t0 + k * 0.13, 0.06); });
      chime(261, t0, 1.4, 'triangle', 0.05);
      return;
    }
    if (gi === 5) {
      drumNote(t0, 0.12);
      [523, 659, 784, 1046, 1318].forEach(function (f, k) { bellNote(f, t0 + 0.12 + k * 0.12, 0.065); });
      chime(261, t0 + 0.12, 1.7, 'triangle', 0.05);
      chime(392, t0 + 0.12, 1.7, 'triangle', 0.035);
      bellNote(2093, t0 + 0.8, 0.045);
      return;
    }
    if (gi === 6) {
      drumNote(t0, 0.15); drumNote(t0 + 0.42, 0.11);
      var run = [523, 587, 659, 784, 880, 1046, 1318, 1568];
      run.forEach(function (f, k) { bellNote(f, t0 + 0.1 + k * 0.095, 0.066); });
      chime(261, t0 + 0.1, 1.9, 'triangle', 0.055);
      chime(330, t0 + 0.1, 1.9, 'triangle', 0.04);
      chime(523, t0 + 0.1, 1.9, 'sine', 0.03);
      for (i = 0; i < 6; i++) chime(2093 + i * 220, t0 + 1.0 + i * 0.07, 0.5, 'sine', 0.022);
      return;
    }
    /* SSR — 전설의 대팡파르 */
    drumNote(t0, 0.2); drumNote(t0 + 0.34, 0.16); drumNote(t0 + 0.62, 0.18);
    var grand = [523, 659, 784, 1046, 1318, 1568, 2093];
    grand.forEach(function (f, k) { bellNote(f, t0 + 0.12 + k * 0.085, 0.07); });
    chime(130, t0 + 0.1, 2.4, 'sine', 0.1);
    chime(261, t0 + 0.1, 2.2, 'triangle', 0.06);
    chime(392, t0 + 0.1, 2.2, 'triangle', 0.045);
    chime(659, t0 + 0.1, 2.2, 'sine', 0.035);
    [1046, 1318, 1568, 2093, 2637].forEach(function (f, k) {
      chime(f, t0 + 1.05 + k * 0.08, 1.2, 'sine', 0.03);
    });
    for (i = 0; i < 10; i++) chime(2093 + i * 180, t0 + 1.5 + i * 0.06, 0.6, 'triangle', 0.018);
    chime(2637, t0 + 2.3, 1.6, 'sine', 0.035, 3520);
  }

  function makeNode(cls, box, html) {
    var el = D.createElement('div');
    el.className = cls;
    if (html) el.innerHTML = html;
    box.appendChild(el);
    return el;
  }

  function stageBurst(gi, box) {
    var n = gi >= 7 ? 26 : (gi >= 6 ? 18 : (gi >= 5 ? 10 : 4));
    var i;
    for (i = 0; i < n; i++) {
      var s = makeNode('cspark', box);
      s.textContent = ['✨', '⭐', '💫', '🌟', '✦'][i % 5];
      s.style.left = (10 + Math.random() * 80) + '%';
      s.style.top = (10 + Math.random() * 70) + '%';
      s.style.animationDelay = (Math.random() * 0.5) + 's';
      s.style.fontSize = (12 + Math.random() * 16) + 'px';
    }
    if (gi >= 5) {
      var ringN = gi >= 7 ? 4 : (gi >= 6 ? 3 : 2);
      for (i = 0; i < ringN; i++) {
        (function (d) {
          setTimeout(function () {
            var r = makeNode('burst' + (gi >= 6 ? ' rb' : ''), box);
            setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 1300);
          }, d);
        })(i * 220);
      }
    }
  }

  /* 희귀 등급(S·SS·SSR) 전용: 섬광 + 빛기둥 + 폭죽 */
  function firework(box, xPct, yPct, n, cols) {
    var core = makeNode('fwcore', box);
    core.style.left = xPct + '%'; core.style.top = yPct + '%';
    setTimeout(function () { if (core.parentNode) core.parentNode.removeChild(core); }, 900);
    for (var i = 0; i < n; i++) {
      var p = makeNode('firework', box);
      var a = (i / n) * Math.PI * 2 + Math.random() * 0.32;
      var dist = 54 + Math.random() * 96;
      var size = 4 + Math.random() * 5;
      p.style.left = xPct + '%'; p.style.top = yPct + '%';
      p.style.width = size + 'px'; p.style.height = size + 'px';
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', Math.round(Math.cos(a) * dist) + 'px');
      p.style.setProperty('--dy', Math.round(Math.sin(a) * dist) + 'px');
      p.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
      (function (node) {
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1500);
      })(p);
    }
  }
  function rareReveal(gi, box, stage) {
    var cols = gi >= 7
      ? ['#ffe9a0', '#ff5fd2', '#6bd5ff', '#ffffff', '#a78bfa']
      : (gi >= 6 ? ['#ffd75e', '#ff8ad4', '#8dd8ff', '#ffffff']
        : ['#ffe9a6', '#fff3c4', '#ffd75e', '#ffffff']);
    var fl = makeNode('gflash big', stage);
    setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 1100);
    var pillar = makeNode('gpillar p' + gi, stage);
    setTimeout(function () { if (pillar.parentNode) pillar.parentNode.removeChild(pillar); }, 1700);
    firework(box, 22, 28, gi >= 7 ? 24 : (gi >= 6 ? 20 : 16), cols);
    firework(box, 78, 32, gi >= 7 ? 24 : (gi >= 6 ? 20 : 16), cols);
    if (gi >= 6) {
      setTimeout(function () { firework(box, 30, 64, 18, cols); }, 260);
      setTimeout(function () { firework(box, 70, 68, 18, cols); }, 430);
    }
    if (gi >= 7) setTimeout(function () { firework(box, 50, 16, 26, cols); }, 620);
  }

  function openGacha(rec, origin) {
    if (!rec) return;
    gClear();
    GACH.rec = rec;
    GACH.origin = origin || 'catch';
    var gi = rec.g, g = gradeOf(gi);
    var stage = $('gstage');
    stage.className = 'gstage gr' + gi;
    var pack = $('gpack'), card = $('gcard'), flip = $('gflip'), front = $('gfront');
    pack.hidden = false; pack.className = 'gpack';
    card.hidden = true; card.className = 'gcard';
    flip.className = 'gflip';
    front.className = 'gfront';
    front.innerHTML = '';
    var stamp = $('gstamp');
    stamp.className = 'gstamp'; stamp.textContent = '';
    $('gburst').className = 'gburst'; $('gburst').innerHTML = '';
    $('gactions').hidden = true;
    $('gstage').setAttribute('data-grade', g.k);
    show('ov-gacha');

    readyAll([rec], function () {
      if (GACH.rec !== rec) return;
      front.innerHTML = '';
      front.appendChild(cardCanvas(rec, 620));
    });

    gLater(function () { pack.classList.add('tear'); tone(320); }, 820);
    gLater(function () {
      pack.hidden = true;
      var fl = makeNode('gflash', stage);
      setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 700);
      tone(880);
      card.hidden = false;
      card.classList.add('in');
    }, 1020);
    gLater(function () { flip.classList.add('flip'); tone(660); }, 1500);
    gLater(function () {
      fanfare(gi);
      stageBurst(gi, $('gburst'));
      if (gi >= 5) {
        rareReveal(gi, $('gburst'), stage);
        setTimeout(function () { play('say:rare'); }, 650);
      }
      stamp.textContent = g.k;
      stamp.className = 'gstamp go g' + gi;
      var back = 8;
      if (gi === 7) back = 20;
      var i;
      for (i = 0; i < back; i++) {
        (function (d) { setTimeout(function () { tone(1046 + Math.random() * 900); }, d); })(i * 70);
      }
    }, 2080);
    gLater(function () { $('gactions').hidden = false; }, 2980);
  }

  function closeGacha() { gClear(); hide('ov-gacha'); }

  /* ---------- A4 16장 시트 ---------- */
  var SH_W = 2480, SH_H = 3508;
  var PRINT = { slots: [], url: null, img: null };
  function printSlots() {
    if (!PRINT.slots.length) {
      for (var i = 0; i < 16; i++) PRINT.slots.push(null);
    }
    return PRINT.slots;
  }
  function autoFill() {
    var sl = printSlots(), i, k;
    for (i = 0; i < 16; i++) sl[i] = null;
    if (!G.cards.length) return 0;
    var sorted = G.cards.slice().sort(function (a, b) { return (b.g - a.g) || (a.id - b.id); });
    var uniq = [], seen = {};
    for (i = 0; i < sorted.length; i++) {
      if (seen[sorted[i].id]) continue;
      seen[sorted[i].id] = 1; uniq.push(sorted[i]);
    }
    var src = uniq.concat(sorted);
    var n = 0;
    for (k = 0; k < 16 && k < src.length; k++) { sl[k] = src[k]; n++; }
    return n;
  }

  function drawEmptySlot(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = '#e9eff5'; ctx.lineWidth = 2;
    rr(ctx, x + 6, y + 6, w - 12, h - 12, 20); ctx.stroke();
    ctx.fillStyle = '#e2ebf3';
    ctx.font = '700 ' + Math.round(w * 0.09) + 'px ' + CFAM;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('빈 칸', x + w / 2, y + h / 2);
    ctx.restore();
  }

  function drawSheet(ctx, slots) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, SH_W, SH_H);
    var M = 64, GUT = 26;
    var cw = (SH_W - M * 2 - GUT * 3) / 4;
    var ch = cw * 420 / 300;
    var rh = (SH_H - M * 2 - GUT * 3) / 4;
    var i, r, c;

    ctx.save();
    ctx.strokeStyle = '#c8d3dd'; ctx.lineWidth = 2.5; ctx.setLineDash([14, 12]);
    for (i = 1; i < 4; i++) {
      var gx = M + i * cw + (i - 0.5) * GUT;
      ctx.beginPath(); ctx.moveTo(gx, M * 0.45); ctx.lineTo(gx, SH_H - M * 0.45); ctx.stroke();
      var gy = M + i * rh + (i - 0.5) * GUT;
      ctx.beginPath(); ctx.moveTo(M * 0.45, gy); ctx.lineTo(SH_W - M * 0.45, gy); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    for (r = 0; r < 4; r++) {
      for (c = 0; c < 4; c++) {
        var x = M + c * (cw + GUT);
        var y = M + r * (rh + GUT) + (rh - ch) / 2;
        var rec = slots[r * 4 + c];
        if (rec) {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(cw / 300, ch / 420);
          dCard(ctx, rec);
          ctx.restore();
        } else {
          drawEmptySlot(ctx, x, y, cw, ch);
        }
      }
    }
    ctx.restore();
  }

  function renderSheet() {
    var sl = printSlots();
    var recs = [];
    for (var i = 0; i < sl.length; i++) if (sl[i]) recs.push(sl[i]);
    var cv = $('pa4cv');
    $('p-note').textContent = '만드는 중…';
    readyAll(recs, function () {
      cv.width = SH_W; cv.height = SH_H;
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, SH_W, SH_H);
      drawSheet(ctx, sl);
      var done = function (url) {
        if (PRINT.url && PRINT.url !== url) { try { URL.revokeObjectURL(PRINT.url); } catch (e) { } }
        PRINT.url = url;
        var img = $('pa4img');
        img.src = url;
        img.hidden = false;
        $('pa4').classList.add('ready');
        var dl = $('p-dl');
        dl.href = url; dl.hidden = false;
        var n = 0;
        for (var k = 0; k < sl.length; k++) if (sl[k]) n++;
        $('p-note').textContent = 'A4 세로 · 4×4 · ' + n + '/16장';
      };
      if (cv.toBlob) {
        cv.toBlob(function (blob) {
          if (!blob) { try { done(cv.toDataURL('image/png')); } catch (e) { } return; }
          done(URL.createObjectURL(blob));
        }, 'image/png');
      } else {
        try { done(cv.toDataURL('image/png')); } catch (e) { }
      }
    });
  }

  function paintSlots() {
    var sl = printSlots();
    var box = $('slots');
    var live = [];
    for (var i = 0; i < 16; i++) if (sl[i]) live.push(sl[i]);
    ensureThumbs(live, function () {
      var html = '';
      for (var j = 0; j < 16; j++) {
        var r = sl[j];
        html += '<button class="slot' + (r ? ' has g' + r.g : '') + '" data-i="' + j + '">' +
          (r ? '<span class="sin"><img src="' + (THUMB[cardKey(r)] || '') + '" alt=""><b>' + mon(r.id).n + '</b>' +
            '<i class="sg">' + gradeOf(r.g).k + '</i></span>' : '<span class="splus">+</span>') +
          '</button>';
      }
      box.innerHTML = html;
      qa('.slot', box).forEach(function (b) {
        on(b, 'click', function () { openPicker(Number(b.getAttribute('data-i'))); });
      });
    });
  }

  var PICK_I = 0;
  function openPicker(i) {
    PICK_I = i;
    var box = $('pickgrid');
    $('pick-title').textContent = (i + 1) + '번 칸에 넣을 카드';
    box.innerHTML = '<div class="cbusy">불러오는 중…</div>';
    $('pickwrap').hidden = false;
    if (!G.cards.length) {
      box.innerHTML = '<div class="cempty"><b>아직 카드가 없어요</b><small>포켓몬을 잡아 카드를 모아 보자!</small></div>';
      return;
    }
    var list = G.cards.slice().sort(function (a, b) { return (b.g - a.g) || (a.id - b.id); });
    ensureThumbs(list.slice(0, 120), function () {
      var html = '<button class="ccard pickclear" data-i="-1"><span class="pclr">✕<br>비우기</span></button>';
      for (var j = 0; j < list.length && j < 120; j++) {
        var r = list[j];
        html += '<button class="ccard g' + r.g + '" data-i="' + j + '">' +
          '<img src="' + (THUMB[cardKey(r)] || '') + '" alt="">' +
          '<span class="cgn">' + gradeOf(r.g).k + '</span><b>' + mon(r.id).n + '</b></button>';
      }
      box.innerHTML = html;
      qa('.ccard', box).forEach(function (b) {
        on(b, 'click', function () {
          var k = Number(b.getAttribute('data-i'));
          printSlots()[PICK_I] = k < 0 ? null : list[k];
          $('pickwrap').hidden = true;
          paintSlots();
          renderSheet();
        });
      });
    });
    box.scrollTop = 0;
  }

  function openPrint() {
    printSlots();
    var i, any = false;
    for (i = 0; i < 16; i++) if (PRINT.slots[i]) { any = true; break; }
    if (!any) {
      var n = autoFill();
      if (!n) { toast('아직 카드가 없어요! 포켓몬을 잡아 보자'); return; }
    }
    $('pickwrap').hidden = true;
    show('ov-print');
    paintSlots();
    renderSheet();
  }

  /* ---------- 부모님 도구: 3등급 카드 뽑기 ---------- */
  /* 뽑기 풀 — 도감에 열린(해금된) 몬스터가 먼저, 그다음 잡은 친구, 마지막에 전체.
     includeAll 이 false 면 해금분만, true 면 전체 154마리 */
  function cardDrawPool(includeAll) {
    var seen = {}, ids = [];
    function push(x) {
      x = Number(x);
      if (!x || seen[x] || !monImg(x)) return;
      seen[x] = 1; ids.push(x);
    }
    var i;
    for (i = 0; i < G.dex.length; i++) push(G.dex[i]);
    for (i = 0; i < G.caught.length; i++) push(G.caught[i]);
    if (includeAll || !ids.length) {
      for (i = 1; i <= 151; i++) push(i);
      for (i = 901; i <= 903; i++) push(i);
    }
    if (!ids.length) ids.push(25);
    return ids;
  }
  /* 풀에서 아직 안 쓴 몬스터를 무작위로 하나 고른다 (풀이 작으면 중복 허용) */
  function pickFromPool(pool, used) {
    var avail = [], i;
    for (i = 0; i < pool.length; i++) if (!used[pool[i]]) avail.push(pool[i]);
    var src = avail.length ? avail : pool;
    var id = src[rnd(src.length)];
    used[id] = 1;
    return id;
  }
  /* AR·SR·SSR 3등급을 한 장씩 — 해금된 몬스터 중에서 매번 다른 친구가 나온다 */
  function grantAllGrades(quiet) {
    var prim = cardDrawPool(false), all, used = {}, picked = [], gi, i;
    var src = prim.slice();
    /* 해금된 친구가 3마리보다 적으면 전체 풀에서 모자란 만큼만 채운다 */
    if (src.length < 3) {
      all = shuffled(cardDrawPool(true));
      for (i = 0; i < all.length && src.length < 3; i++) if (src.indexOf(all[i]) < 0) src.push(all[i]);
    }
    for (gi = 0; gi < 3; gi++) {
      var id = pickFromPool(src, used);
      var rec = { id: id, g: gi, t: Date.now() + gi };
      G.cards.push(rec);
      picked.push(rec);
    }
    if (G.cards.length > 400) G.cards.splice(0, G.cards.length - 400);
    saveCards(); refreshHUD();
    if (!$('cardwrap').hidden) { $('cgrid').removeAttribute('data-n'); paintCards(); }
    if (!quiet) toast('✨ 카드 3장을 뽑았어!');
    return picked;
  }

  /* 뽑은 카드를 부모님 도구 화면에서 바로 보여 준다 */
  function showDrawPreview(recs) {
    var box = $('ed-draw');
    if (!box || !recs || !recs.length) return false;
    box.hidden = false;
    box.innerHTML = '<div class="edbusy">카드 준비 중…</div>';
    readyAll(recs, function () {
      box.innerHTML = '';
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        var wrap = D.createElement('div');
        wrap.className = 'edcard g' + r.g;
        try { wrap.appendChild(cardCanvas(r, 132)); } catch (e) { }
        var lab = D.createElement('b');
        lab.textContent = gradeOf(r.g).k + ' ' + mon(r.id).n;
        wrap.appendChild(lab);
        box.appendChild(wrap);
      }
    });
    return true;
  }

  /* ---------- 목장 · 도감 · 카드첩 전환 ---------- */
  var ranchView = 'ranch';
  function refreshRanch() {
    $('ranchwrap').hidden = ranchView !== 'ranch';
    $('dexwrap').hidden = ranchView !== 'dex';
    $('cardwrap').hidden = ranchView !== 'card';
    qa('#v-ranch .seg button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-seg') === ranchView);
    });
    if (ranchView === 'ranch') { renderRanch(); }
    else if (ranchView === 'dex') { stopPets(); stopSpawn(); paintDex(); }
    else { stopPets(); stopSpawn(); paintCards(); }
  }

  /* ============================================================
     목장 드롭 — 몬스터볼 · 보물상자(한 자리 덧셈) 이벤트
     ============================================================ */
  var RSP = { items: [], timer: 0 };
  var CH = { a: 0, b: 0, ans: 0, el: null, rec: null, done: false };

  function stopSpawn() {
    if (RSP.timer) { clearTimeout(RSP.timer); RSP.timer = 0; }
    for (var i = 0; i < RSP.items.length; i++) {
      var el = RSP.items[i];
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
    RSP.items = [];
  }
  function startSpawn() {
    if (RSP.timer || $('ranchwrap').hidden) return;
    scheduleSpawn(2600 + Math.random() * 2600);
  }
  function scheduleSpawn(ms) {
    if (RSP.timer) clearTimeout(RSP.timer);
    RSP.timer = setTimeout(function () {
      RSP.timer = 0;
      if (activeTab !== 'ranch' || ranchView !== 'ranch' || $('ranchwrap').hidden) return;
      if (G.caught.length && RSP.items.length < 2) spawnItem();
      scheduleSpawn(12000 + Math.random() * 8000);
    }, ms);
  }

  function spawnItem() {
    var r = $('ranch');
    if (!r) return;
    var W = r.clientWidth || 320, H = r.clientHeight || 260;
    var kind = Math.random() < 0.55 ? 'ball' : 'chest';
    var el = D.createElement('div');
    el.className = 'ritem ' + kind;
    el.innerHTML = '<span class="rin">' + (kind === 'ball' ? '<span class="rb"></span>' : '<span class="rc">🎁</span>') + '</span>';
    var groundTop = H * 0.16;
    var x = 10 + Math.random() * Math.max(10, W - 68);
    var y = groundTop + Math.random() * Math.max(10, H - groundTop - 76);
    /* 분수대·건물 위에 떨어지지 않게 */
    for (var t = 0; t < 12 && petBlocked(x + 24, y + 24, W, H); t++) {
      x = 10 + Math.random() * Math.max(10, W - 68);
      y = groundTop + Math.random() * Math.max(10, H - groundTop - 76);
    }
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    el.style.zIndex = '45';
    r.appendChild(el);
    RSP.items.push(el);
    on(el, 'click', function (e) {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      takeItem(el, kind);
    });
  }

  function dropItem(el) {
    var i = RSP.items.indexOf(el);
    if (i >= 0) RSP.items.splice(i, 1);
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function takeItem(el, kind) {
    if (!el || el.getAttribute('data-taken')) return;
    el.setAttribute('data-taken', '1');
    el.classList.add('taken');
    if (kind === 'ball') {
      addBall('m', 1);
      tone(780);
      setTimeout(function () { tone(1180); }, 90);
      toast('🔴 몬스터볼 +1');
      sparkBurst(el, ['✨', '⭐', '🔴']);
      setTimeout(function () { dropItem(el); }, 420);
      return;
    }
    CH.el = el;
    CH.rec = null;
    CH.done = false;
    $('chest-quiz').hidden = false;
    $('chest-open').hidden = true;
    $('chest-card').hidden = true;
    $('chest-ok').hidden = false;
    $('chest-panel').classList.remove('shake');
    newSum();
    show('ov-chest');
    play('say:tap');
  }

  function sparkBurst(el, chars) {
    var r = $('ranch');
    if (!r || !el) return;
    var x = parseFloat(el.style.left) + 20, y = parseFloat(el.style.top) + 20;
    for (var i = 0; i < 8; i++) {
      var s = D.createElement('div');
      s.className = 'dspark';
      s.textContent = pick(chars);
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      s.style.setProperty('--dy', (-40 - Math.random() * 60) + 'px');
      r.appendChild(s);
      (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 1000); })(s);
    }
  }

  function newSum() {
    var a = 1 + rnd(6);
    var b = 1 + rnd(Math.max(2, 9 - a));
    CH.a = a; CH.b = b; CH.ans = a + b;
    $('cq').textContent = a + ' + ' + b + ' = ?';
    var opts = [CH.ans];
    var cand = shuffled([CH.ans - 1, CH.ans + 1, CH.ans + 2, CH.ans - 2, CH.ans + 3, CH.ans - 3]);
    for (var i = 0; i < cand.length && opts.length < 4; i++) {
      if (cand[i] > 0 && cand[i] <= 12 && opts.indexOf(cand[i]) < 0) opts.push(cand[i]);
    }
    var list = shuffled(opts);
    var box = $('cchoices');
    box.innerHTML = '';
    list.forEach(function (v) {
      var b2 = D.createElement('button');
      b2.className = 'cqbtn';
      b2.textContent = String(v);
      on(b2, 'click', function () { chestAnswer(v, b2); });
      box.appendChild(b2);
    });
  }

  function chestAnswer(v, btn) {
    if (CH.done) return;
    if (v === CH.ans) {
      CH.done = true;
      btn.classList.add('ok');
      var all = qa('.cqbtn', $('cchoices'));
      for (var i = 0; i < all.length; i++) all[i].disabled = true;
      tone(660); setTimeout(function () { tone(880); }, 100);
      setTimeout(function () { tone(1200); }, 210);
      setTimeout(chestWin, 520);
    } else {
      btn.classList.add('no');
      btn.disabled = true;
      tone(180);
      var p = $('chest-panel');
      p.classList.remove('shake');
      void p.offsetWidth;
      p.classList.add('shake');
      setTimeout(function () { p.classList.remove('shake'); }, 520);
    }
  }

  function rollChest() {
    var x = Math.random();
    var cardYet = x >= 0.5 && G.caught.length > 0;
    if (!cardYet) {
      var y = Math.random();
      var kind = y < 0.6 ? 'm' : (y < 0.85 ? 's' : (y < 0.97 ? 'h' : 'x'));
      addBall(kind, 1);
      return { type: 'ball', kind: kind };
    }
    var pool = G.caught.slice();
    var id = pool[rnd(pool.length)];
    var rec = addCard(id, 'h');
    CH.rec = rec;
    return { type: 'card', rec: rec };
  }

  var BALL_LABEL = { m: '몬스터볼', s: '슈퍼볼', h: '하이퍼볼', x: '마스터볼' };
  var BALL_DOT = { m: '#ff5b3c', s: '#4fa3ff', h: '#f7d33a', x: '#a86bff' };

  function chestWin() {
    $('chest-quiz').hidden = true;
    $('chest-open').hidden = false;
    var r = rollChest();
    $('chest-panel').classList.remove('shake');
    if (r.type === 'ball') {
      $('c-icon').textContent = '🎁';
      $('c-icon').className = 'cbigicon ball' + r.kind;
      $('creward').innerHTML = '<i class="cdot" style="background:' + BALL_DOT[r.kind] + '"></i>' + BALL_LABEL[r.kind] + ' 1개!';
      $('creward-sub').textContent = '가방에 쏙 들어갔어!';
      $('chest-card').hidden = true;
      $('chest-ok').hidden = false;
      tone(980); setTimeout(function () { tone(1320); }, 110);
    } else {
      $('c-icon').innerHTML = '<svg class="ico"><use href="#ico-card"/></svg>';
      $('c-icon').className = 'cbigicon card';
      $('creward').innerHTML = '<b>❓ 두근두근 몬스터 카드!</b>';
      $('creward-sub').textContent = '카드팩을 열어 어떤 등급인지 확인해 봐!';
      $('chest-card').hidden = false;
      $('chest-ok').hidden = false;
      tone(760); setTimeout(function () { tone(1010); }, 110);
    }
  }

  function closeChest() {
    hide('ov-chest');
    if (CH.el) { dropItem(CH.el); CH.el = null; }
    if (ranchView === 'ranch' && activeTab === 'ranch') { $('cgrid').removeAttribute('data-n'); }
  }

  /* ============================================================
     마을 — 병원 · 몬스터볼 상점 · 부상 시스템
     ============================================================ */
  var HOSP = { id: 0, sum: null };
  var SHOP = [
    { k: 'm', price: 5, name: '몬스터볼' },
    { k: 's', price: 12, name: '슈퍼볼' },
    { k: 'h', price: 20, name: '하이퍼볼' },
    { k: 'x', price: 50, name: '마스터볼' }
  ];
  var INJ_MAX = 10;

  function saveInjured() { ST.set('pk.injured', G.injured); }
  function injuredCount() { var n = 0; for (var k in G.injured) if (G.injured[k] > 0) n++; return n; }
  function isHurt(id) { return !!(G.injured && G.injured[Number(id)] > 0); }
  function healthyIds() {
    var out = [];
    for (var i = 0; i < G.caught.length; i++) if (!isHurt(G.caught[i])) out.push(G.caught[i]);
    return out;
  }
  function injurePartner() {
    var id = allyId();
    if (!id) return;
    G.injured[id] = INJ_MAX;
    saveInjured();
    B.injuredNow = id;
    refreshHudBadge();
  }
  /* 한 판을 마칠 때마다 부상 친구의 남은 판수가 1씩 줄어든다 */
  function tickInjuries() {
    var changed = false;
    for (var k in G.injured) {
      if (!G.injured.hasOwnProperty(k)) continue;
      if (B.injuredNow && String(B.injuredNow) === String(k)) continue;
      G.injured[k] = G.injured[k] - 1;
      if (G.injured[k] <= 0) delete G.injured[k];
      changed = true;
    }
    if (changed) { saveInjured(); refreshHudBadge(); }
  }
  /* 파트너가 부상이면 건강한 친구가 대신 나선다.
     단, 저장된 파트너(pk.partner)는 바꾸지 않는다 — 치유되면 파트너로 돌아온다. */
  function ensurePartner() {
    if (!G.caught.length) return false;
    B.allyId = Number(G.partner);
    if (G.caught.indexOf(Number(G.partner)) < 0) B.allyId = G.caught[0];
    if (!isHurt(B.allyId)) return true;
    var h = healthyIds();
    if (!h.length) return false;
    B.allyId = h[0];
    play('say:partner');
    /* 배틀 화면이 다 뜬 뒤에 알려 준다 (clearToast에 지워지지 않게) */
    setTimeout(function () { toast(josa(mon(B.allyId).n, '이', '가') + ' 대신 나서요!'); }, 900);
    refreshHudBadge();
    return true;
  }
  /* 이번 배틀에 실제로 나서는 친구 */
  function allyId() { return Number(B.allyId || G.partner); }
  function allyMon() { return mon(allyId()); }
  function allyImg() { return monImg(allyId()); }
  function refreshHudBadge() {
    var b = $('hosp-badge');
    if (!b) return;
    var n = injuredCount();
    b.hidden = n <= 0;
    b.textContent = String(n);
    var btn = $('btn-hosp');
    if (btn) btn.classList.toggle('warn', n > 0);
  }

  /* ---------- 병원 ---------- */
  function openHospital() {
    $('hosp-list').innerHTML = '';
    $('hosp-quiz').hidden = true;
    paintHospital();
    show('ov-hosp');
  }
  function paintHospital() {
    var box = $('hosp-list');
    var ids = [];
    for (var k in G.injured) if (G.injured[k] > 0) ids.push(Number(k));
    ids.sort(function (a, b) { return G.injured[b] - G.injured[a]; });
    $('hosp-sub').textContent = ids.length
      ? ids.length + '마리가 병원에서 쉬고 있어요'
      : '지금은 다친 친구가 없어요. 모두 건강해요!';
    if (!ids.length) {
      box.innerHTML = '<div class="hempty"><b>🏥 텅 빈 병동</b><small>다친 친구가 생기면 여기로 와요.<br>주사기 치료로 바로 낫게 해 줄 수 있어요!</small></div>';
      return;
    }
    var html = '';
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], rem = G.injured[id];
      html += '<div class="bed" data-id="' + id + '">' +
        '<div class="bbody"><img src="' + monImg(id) + '" alt=""><span class="pillow"></span>' +
        '<span class="ivpole"><i class="bag">💧</i><i class="line"></i></span></div>' +
        '<div class="binfo"><b>' + mon(id).n + '</b><small>' + rem + '번 더 놀면 회복해요</small>' +
        '<div class="bbar"><i style="width:' + Math.round(rem / INJ_MAX * 100) + '%"></i></div></div>' +
        '<button class="syrbtn" data-syr="' + id + '">💉</button></div>';
    }
    box.innerHTML = html;
    qa('[data-syr]', box).forEach(function (b) {
      on(b, 'click', function () { startSyringe(Number(b.getAttribute('data-syr'))); });
    });
  }

  /* ---------- 주사기 치료 (한 자리 덧셈) ---------- */
  function startSyringe(id) {
    HOSP.id = id;
    $('hosp-quiz').hidden = false;
    $('syr-done').hidden = true;
    $('syr-sub').textContent = mon(id).n + '를 치료하려면 정답을 맞혀요!';
    $('syr-panel').classList.remove('shake');
    var q = makeSum();
    $('syr-q').textContent = q.a + ' + ' + q.b + ' = ?';
    HOSP.sum = q;
    var box = $('syr-choices');
    box.innerHTML = '';
    q.choices.forEach(function (v) {
      var b = D.createElement('button');
      b.className = 'cqbtn';
      b.textContent = String(v);
      on(b, 'click', function () { syrAnswer(v, b); });
      box.appendChild(b);
    });
    show('ov-syr');
    tone(560);
  }
  function makeSum() {
    var a = 1 + rnd(6);
    var b = 1 + rnd(Math.max(2, 9 - a));
    var ans = a + b;
    var opts = [ans];
    var cand = shuffled([ans - 1, ans + 1, ans + 2, ans - 2, ans + 3, ans - 3]);
    for (var i = 0; i < cand.length && opts.length < 4; i++) {
      if (cand[i] > 0 && cand[i] <= 12 && opts.indexOf(cand[i]) < 0) opts.push(cand[i]);
    }
    return { a: a, b: b, ans: ans, choices: shuffled(opts) };
  }
  function syrAnswer(v, btn) {
    if (!HOSP.sum) return;
    if (v === HOSP.sum.ans) {
      HOSP.sum = null;
      btn.classList.add('ok');
      qa('.cqbtn', $('syr-choices')).forEach(function (b) { b.disabled = true; });
      tone(700);
      setTimeout(syrHeal, 420);
    } else {
      btn.classList.add('no');
      btn.disabled = true;
      tone(180);
      var p = $('syr-panel');
      p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake');
      setTimeout(function () { p.classList.remove('shake'); }, 520);
    }
  }
  function syrHeal() {
    $('hosp-quiz').hidden = true;
    $('syr-done').hidden = false;
    $('syr-img').src = monImg(HOSP.id);
    $('syr-title').textContent = '주사 맞았어!';
    $('syr-msg').textContent = '잠깐만 기다려…';
    var nd = $('syr-needle');
    nd.classList.remove('go'); void nd.offsetWidth; nd.classList.add('go');
    play('heal:start');
    setTimeout(function () {
      var fl = $('syr-flash');
      fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      for (var i = 0; i < 10; i++) {
        var s = D.createElement('span');
        s.className = 'spark';
        s.textContent = pick(['✨', '⭐', '💫', '💖']);
        s.style.left = '50%'; s.style.top = '50%';
        s.style.setProperty('--dx', (Math.random() * 180 - 90) + 'px');
        s.style.setProperty('--dy', (Math.random() * 160 - 80) + 'px');
        q('.syrscene', $('ov-syr')).appendChild(s);
        (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1000); })(s);
      }
      tone(980); setTimeout(function () { tone(1320); }, 110);
    }, 700);
    setTimeout(function () {
      delete G.injured[HOSP.id];
      saveInjured(); refreshHudBadge(); paintHospital(); paintStart(); updateRanchTools();
      renderRanch();
      $('syr-title').textContent = '치료 완료!';
      $('syr-msg').textContent = josa(mon(HOSP.id).n, '이', '가') + ' 건강해졌어! 바로 마을에서 놀 수 있어요.';
      play('heal:done');
    }, 1500);
  }

  /* ---------- 몬스터볼 상점 ---------- */
  function openShop() {
    paintShop();
    show('ov-shop');
    tone(620);
  }
  function paintShop() {
    $('shop-candy').textContent = String(G.candy);
    var html = '';
    for (var i = 0; i < SHOP.length; i++) {
      var it = SHOP[i];
      var can = G.candy >= it.price;
      html += '<div class="shoprow' + (can ? '' : ' off') + '">' +
        '<span class="sdot ' + it.k + '"></span>' +
        '<div class="sinfo"><b>' + it.name + '</b>' +
        '<span class="sprice">🍬 ' + it.price + '</span></div>' +
        '<span class="shave">보유 ' + (G.balls[it.k] || 0) + '개</span>' +
        '<button class="sbuy" data-buy="' + it.k + '"' + (can ? '' : ' disabled') + '>사기</button></div>';
    }
    $('shoplist').innerHTML = html;
    qa('[data-buy]', $('shoplist')).forEach(function (b) {
      on(b, 'click', function () { buyBall(b.getAttribute('data-buy')); });
    });
  }
  function buyBall(kind) {
    var it = null;
    for (var i = 0; i < SHOP.length; i++) if (SHOP[i].k === kind) it = SHOP[i];
    if (!it) return;
    if (G.candy < it.price) { toast('🍬 사탕이 ' + (it.price - G.candy) + '개 더 필요해'); return; }
    addCandy(-it.price);
    addBall(kind, 1);
    tone(880); setTimeout(function () { tone(1180); }, 90);
    toast('🛒 ' + it.name + '을(를) 샀어요!');
    paintShop();
  }


  /* ============================================================
     로켓단 아지트 · 빼앗긴 파트너 구출 (2026-12-17)
     ============================================================ */
  var LAIR = { q: null, id: 0 };
  function stolenList() {
    var v = ST.get('pk.stolen', []);
    if (!v || !v.length) return [];
    return v.map(Number).filter(function (n) { return n > 0; });
  }
  function saveStolen(v) { ST.set('pk.stolen', v || []); }
  function refreshLairBadge() {
    var b = $('lair-badge');
    if (!b) return;
    var n = stolenList().length;
    b.hidden = n <= 0;
    b.textContent = String(n);
    var btn = $('btn-lair');
    if (btn) btn.classList.toggle('warn', n > 0);
  }
  /* 로켓단에게 파트너를 빼앗긴다 (도감·카드는 그대로 유지) */
  function fleeToRocket() {
    var pid = Number(allyId());
    var d = mon(pid);
    var list = stolenList();
    if (list.indexOf(pid) < 0) list.push(pid);
    saveStolen(list);
    var i = G.caught.indexOf(pid);
    if (i >= 0) G.caught.splice(i, 1);
    delete G.injured[pid];
    saveInjured(); saveCaught();
    if (Number(G.partner) === pid) {
      var rest = G.caught.slice();
      G.partner = rest.length ? rest[0] : 0;
      ST.set('pk.partner', G.partner);
    }
    B.allyId = null;
    refreshHUD(); refreshLairBadge(); paintStart(); updateRanchTools();
    play('r2.stolen');
    var jp = (window.PKV2 && PKV2.josaPart) ? PKV2.josaPart : function () { return '을'; };
    setTimeout(function () {
      showMsg('로켓단에게 빼앗겼어!', d.n + jp(d.n, '을', '를') + ' 로켓단이 데려갔어!\n마을의 로켓단 아지트에서 구해 와!',
        function () {
          stopFrames();
          endBattle();
          switchTab('ranch');
          ranchView = 'ranch';
          refreshRanch();
          setTimeout(openLair, 350);
        }, null, '아지트로 가기');
    }, 520);
  }

  function openLair() {
    var list = stolenList();
    var id = list.length ? list[list.length - 1] : 0;
    LAIR.id = id;
    LAIR.q = null;
    var pet = $('cage-pet'), empty = $('cage-empty'), hint = $('cage-hint'), cage = $('cage');
    if (pet) { pet.src = id ? monImg(id) : ''; pet.hidden = !id; }
    if (empty) empty.hidden = !!id;
    if (hint) hint.hidden = !id;
    if (cage) { cage.classList.remove('break'); }
    /* 돌아다니는 로켓단 포켓몬 — 감옥에 갇힌 친구와 같은 포켓몬은 피한다 */
    var lm = [52, 109, 95].filter(function (n) { return n !== id; });
    ['lm1', 'lm2', 'lm3'].forEach(function (k, i) {
      var el = $(k);
      if (el) { var im = el.querySelector('img'); if (im) im.src = monImg(lm[i % lm.length]); }
    });
    var rf = $('rocket-img');
    if (rf && window.R2_ROCKET_IMG) rf.src = window.R2_ROCKET_IMG;
    var stg0 = $('lairstage');
    if (stg0 && window.R2_LAIR_IMG) {
      stg0.style.backgroundImage = 'url("' + window.R2_LAIR_IMG + '")';
      stg0.classList.add('hasimg');
    }
    if ($('lair-quiz')) $('lair-quiz').hidden = true;
    if ($('lair-done')) $('lair-done').hidden = true;
    if ($('hammer')) $('hammer').hidden = true;
    var say0 = $('rocket-say');
    if (say0) say0.textContent = id
      ? (list.length > 1 ? '빼앗은 친구가 ' + list.length + '마리나 있다! 문을 부숴 봐라!' : '네 친구는 우리가 가져갔다! 문을 부술 수 있으면 가져가 봐라!')
      : '아지트는 조용하다... 지금은 빼앗은 친구가 없네!';
    show('ov-lair');
    if (id) play('r2.hideout');
  }
  function closeLair() {
    hide('ov-lair');
    LAIR.q = null;
    refreshLairBadge();
    refreshRanch();
  }
  function lairQuiz() {
    if (!LAIR.id) { toast('지금은 빼앗긴 친구가 없어요'); return; }
    var a = 10 + rnd(9);            /* 10~18 */
    var plus = Math.random() < 0.5;
    var b = 1 + rnd(8);             /* 1~8 */
    if (!plus && b > a) plus = true;
    var ans = plus ? a + b : a - b;
    LAIR.q = ans;
    var qq = $('lq-q');
    if (qq) qq.textContent = a + (plus ? ' + ' : ' - ') + b + ' = ?';
    var sub = $('lq-sub');
    if (sub) sub.textContent = '망치로 문을 부수려면 계산을 맞혀!';
    var opts = [ans], guard = 0;
    while (opts.length < 4 && guard++ < 60) {
      var v = ans + (rnd(7) - 3);
      if (v < 1 || v > 99 || opts.indexOf(v) >= 0) continue;
      opts.push(v);
    }
    opts = shuffled(opts);
    var box = $('lq-choices');
    if (box) {
      box.innerHTML = '';
      opts.forEach(function (v) {
        var btn = D.createElement('button');
        btn.className = 'lqbtn';
        btn.textContent = String(v);
        btn.addEventListener('click', function () { lairAnswer(v, btn); }, false);
        box.appendChild(btn);
      });
    }
    if ($('lair-quiz')) $('lair-quiz').hidden = false;
    tone(720);
  }
  function lairAnswer(v, btn) {
    if (!LAIR.q) return;
    if (v !== LAIR.q) {
      if (btn) { btn.classList.add('no'); btn.disabled = true; }
      tone(200);
      var pn = $('lair-quiz');
      if (pn) { pn.classList.remove('shake'); void pn.offsetWidth; pn.classList.add('shake'); }
      return;
    }
    LAIR.q = null;
    if ($('lair-quiz')) $('lair-quiz').hidden = true;
    var hm = $('hammer');
    if (hm) { hm.hidden = false; }
    tone(520); setTimeout(function () { tone(760); }, 120); setTimeout(function () { tone(1040); }, 260);
    var cage = $('cage');
    if (cage) cage.classList.add('break');
    setTimeout(function () { if (hm) hm.hidden = true; }, 950);
    setTimeout(lairRescue, 900);
  }
  function lairRescue() {
    var id = Number(LAIR.id);
    var list = stolenList();
    var i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    saveStolen(list);
    if (id) {
      if (G.caught.indexOf(id) < 0) G.caught.push(id);
      if (!Number(G.partner)) { G.partner = id; ST.set('pk.partner', id); }
      saveCaught();
    }
    var d = mon(id);
    var t = $('lair-done-title'), m = $('lair-done-msg');
    if (t) t.textContent = '문을 부쉈어!';
    var nm = (d && d.n) ? d.n : '친구';
    var jp = (window.PKV2 && PKV2.josaPart) ? PKV2.josaPart : function (w, a, b) { return b; };
    if (m) m.textContent = nm + jp(nm, '이', '가') + ' 마을로 무사히 돌아왔어!';
    /* 감옥은 비운다 — 구출된 친구는 더 이상 갇혀 있지 않다 */
    var pet0 = $('cage-pet'), empty0 = $('cage-empty'), hint0 = $('cage-hint');
    if (pet0) { pet0.hidden = true; pet0.removeAttribute('src'); }
    if (empty0) { empty0.hidden = false; empty0.textContent = '구출 완료!'; }
    if (hint0) hint0.hidden = true;
    if ($('lair-done')) $('lair-done').hidden = false;
    play('r2.rescue');
    refreshHUD(); refreshLairBadge(); paintStart(); updateRanchTools();
  }

  function updateRanchTools() {
    var n = injuredCount();
    var b = $('hosp-badge');
    if (b) { b.hidden = n <= 0; b.textContent = String(n); }
    var btn = $('btn-hosp');
    if (btn) btn.classList.toggle('warn', n > 0);
    refreshLairBadge();
  }

  /* ============================================================
     TABS / INIT
     ============================================================ */
  var activeTab = 'battle';

  function switchTab(name) {
    if (activeTab === name) return;
    if (activeTab === 'battle' && name !== 'battle' && B.active) {
      stopTimer();
      B.paused = true;
    }
    activeTab = name;
    /* 하단 탭이 있는 화면일 때만 탭 표시를 옮긴다 (타자 화면은 놀이 버튼으로 들어온다) */
    if (q('.tab[data-tab="' + name + '"]')) {
      qa('.tab').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === name); });
    }
    $('v-battle').hidden = name !== 'battle';
    $('v-ranch').hidden = name !== 'ranch';
    $('v-type').hidden = name !== 'type';
    $('v-gym').hidden = name !== 'gym';
    /* 타자 화면에서는 안내 토스트가 자판을 가리지 않게 위쪽으로 (style.css) */
    var app0 = $('app');
    if (app0) app0.classList.toggle('typing', name === 'type');
    stopPets();
    stopAudio();
    clearToast();
    var tip0 = $('v2tip');
    if (tip0) { tip0.hidden = true; tip0.textContent = ''; }
    if (name !== 'ranch') stopSpawn();
    if (name === 'ranch') { refreshRanch(); }
    if (name === 'type') {
      if (!TY.active && !TY.word) startType(G.tlevel);
    }
    if (name === 'gym') paintGyms();
    if (name === 'battle') {
      if (B.active && B.paused) { B.paused = false; resumeQuestion(); }
      else if (!B.active) { hide('play'); hide('bstage'); show('start'); paintStart(); }
    }
  }

  /* 다른 탭에 다녀와도 진행 중이던 문제를 그대로 이어 간다 */
  function resumeQuestion() {
    if (!B.q) { B.busy = false; askQuestion(); return; }
    /* 시간 초과·정답 뒤 화면을 떠났다 돌아온 경우에는 다음 문제로 */
    if (B.pendingNext || B.q.solved) { B.pendingNext = false; B.busy = false; askQuestion(); return; }
    B.busy = false;
    if (!B.q.wronged) startTimer();
    if (B.q.v2 && window.PKV2 && PKV2.core && PKV2.core.speak) { PKV2.core.speak(B.q); return; }
    play(B.q.key);
  }

  /* ============================================================
     V2 연동 브리지 (v2_core / v2_merge / v2_ui 와 연결)
     ============================================================ */
  function v2StartBattle(opts) {
    if (!ensurePartner()) { noFighter(); return; }
    opts = opts || {};
    if (window.PKV2 && PKV2.merge && opts.label !== '합체 배틀' && !opts.merge) PKV2.merge._active = false;
    B.ticked = false; B.injuredNow = null;
    B.mode = opts.mode === 'adv' ? 'adv' : 'free';
    B.diff = G.diff;
    /* 시간 설정: 부모님 설정/메인의 연습(무제한)·도전(25초)을 그대로 따른다 */
    var pr0 = !!(window.PKV2 && PKV2.core && PKV2.core.S() && PKV2.core.S().mode === 'practice');
    B.practice = pr0; PRACTICE.on = pr0;
    B.t.left = null;
    B.qmode = (G.qmode || 'word');
    var enc = rollEncounter();
    var id = enc.id;
    var d = mon(id);
    B.enc = enc.ev;
    var hp0 = opts.hp ? Math.max(enc.hp, opts.hp) : enc.hp;
    B.foe = { id: id, max: hp0, hp: hp0, r: d.r || 0 };
    B.hearts = 3; B.hpCost = {}; B.pendingNext = false; B.combo = 0; B.busy = false; B.correct = 0; B.throwing = false;
    B.winCounted = false; B.evoPending = 0;
    B.gym = null; B.catch = { phase: 'normal', fails: 0, downs: 0 }; B.pendingCard = null;
    switchTab('battle');
    beginBattle();
    if (opts.intro && window.PKV2 && PKV2.voice && PKV2.voice.intro) PKV2.voice.intro(opts.intro);
  }

  function v2AfterHit(tier, q) {
    var adv = B.mode === 'adv' && window.PKV2 && PKV2.core && PKV2.core.ADstate().on;
    if (B.foe.hp <= 0) {
      if (adv) {
        PKV2.core.afterAnswer(tier, q);
        PKV2.core.ADstate().finished = true;
        v2Finish();
      } else if (B.mode === 'gym') winBattle();
      else winBattle();
      return;
    }
    if (adv) {
      var r = PKV2.core.afterAnswer(tier, q);
      if (r === 'finish') v2Finish();
      else setTimeout(function () { if (B.active) askQuestion(); }, 700);
    } else {
      setTimeout(function () { if (B.active) askQuestion(); }, 700);
    }
  }

  function v2Correct(tier, opts) {
    var q = (opts && opts.q) || B.q;
    var dmg = ({ PERFECT: 3, GOOD: 2, ASSISTED: 1, LEARNING: 1 })[tier] || 1;
    var candy = ({ PERFECT: 2, GOOD: 1, ASSISTED: 1, LEARNING: 0 })[tier];
    stopTimer();
    B.busy = true;
    if (q) q.solved = true;
    if (candy) addCandy(candy);
    if (tier === 'PERFECT') {
      B.combo++; B.correct++;
      if (B.correct % 3 === 0) { addBall('m', 1); toast('몬스터볼 +1'); }
      if (B.combo >= 2) comboShow(B.combo);
      if (B.combo === 5) setTimeout(function () { play('combo_5'); }, 700);
      emo('ally', ['🤩', '😎', '🔥']);
    } else {
      B.combo = 0; comboHide();
      emo('ally', ['😊', '🙂', '💪']);
    }
    if (q && q.hideImg && q.img) {
      var im = $('wimg'); if (im) { im.src = q.img; im.style.display = ''; $('wcard').classList.remove('noimg'); }
    }
    var t = (allyMon().t || ['normal'])[0];
    if (!ttsSrc('mv:' + t)) t = 'normal';
    attackTier(tier);
    lungeAlly();
    fxCast(t);
    setTimeout(function () { hitFoe(dmg); v2AfterHit(tier, q); }, 520);
  }

  function v2Wrong(q, opts) {
    opts = opts || {};
    B.combo = 0; comboHide();
    var out = false;
    if (!B.practice && q) {
      /* 같은 문제에서는 몇 번을 틀리든·시간이 끝나든 하트는 딱 1개만 깎는다 */
      var qk = (q.qid != null ? q.qid : q.id) + '|' + (q.ms || 0);
      B.hpCost = B.hpCost || {};
      if (!B.hpCost[qk]) {
        B.hpCost[qk] = 1; q.heart = 1;
        B.hearts--; renderHearts();
      }
      if (B.hearts <= 0) out = true;
    }
    if (!opts.merge && !opts.timeout && !B.practice) {
      var wc = $('wcard');
      if (wc) { wc.classList.remove('shake'); void wc.offsetWidth; wc.classList.add('shake'); setTimeout(function () { wc.classList.remove('shake'); }, 620); }
    }
    /* 연습 모드에서는 불쾌한 연출을 최소화한다 (PATCH 06.8) */
    emo('ally', B.practice ? ['🙂', '😊', '💪'] : ['😢', '💪', '😊']);
    if (out) {
      B.busy = true;
      play('say:wrong');
      setTimeout(function () { if (B.active) flee(); }, 900);
      return;
    }
    B.busy = false;
    relaxTimer();
  }

  function v2Finish() {
    stopTimer();
    if (!B.active) return;
    if (B.foe.hp > 0) {
      B.foe.hp = 0;
      $('foe-hp').style.width = '0%';
      lungeAlly();
      var t = (allyMon().t || ['normal'])[0];
      attackTier('PERFECT');
      fxCast(t);
      setTimeout(function () { if (B.active) winBattle(); }, 900);
    } else {
      winBattle();
    }
  }

  function v2ImgFail(q) {
    toast('그림을 불러오지 못했어. 다른 문제로 넘어갈게!');
    stopTimer();
    setTimeout(function () { if (B.active) askQuestion(); }, 420);
  }

  function v2ToolFirst(kind) {
    var st = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
    if (!st) return;
    st.toolSeen = st.toolSeen || {};
    if (st.toolSeen[kind]) return;
    st.toolSeen[kind] = 1;
    if (PKV2.core) PKV2.core.saveSet();
    if (kind === 'hint') { toast('💡 힌트 · 조금 더 알려줄게'); play('v2.ph.hint_read'); }
    else { toast('🧹 하나 지우기 · 틀린 답 하나를 지워'); play('v2.ph.retry_ok'); }
  }

  function v2SetPractice(on) {
    PRACTICE.on = !!on;
    B.practice = !!on;
    paintModes();
  }
  function v2NeedGate(cb) {
    if (!$('ed-tools').hidden) { if (cb) cb(); return; }
    V2.gateCb = cb || null;
    openEditor();
  }

  var V2 = { gateCb: null };

  window.PKH = {
    G: G, B: B, ST: ST,
    mon: mon, monImg: monImg, monNo: monNo, typeColor: typeColor, typeName: typeName,
    allyImg: allyImg, replay: replayQuestion,
    play: play, say: say, playSeq: function (list, cb) { say(list); if (cb) setTimeout(cb, 10); },
    stopAudio: stopAudio, toast: toast, showMsg: showMsg,
    addCandy: addCandy, addBall: addBall, refreshHUD: refreshHUD,
    hasTTS: function (k) { return !!ttsSrc(k); },
    isPlaying: function () {
      try {
        return !!(AU.el && !AU.el.paused && AU.el.currentTime > 0 &&
          AU.el.currentTime < (AU.el.duration || 0) - 0.05);
      } catch (e) { return false; }
    },
    unlockAudio: unlockAudio,
    setAudio: function (rate, vol) {
      AUDIO.rate = rate || 1; AUDIO.vol = (vol == null ? 1 : vol);
      var st0 = (window.PKV2 && PKV2.core) ? PKV2.core.S() : null;
      if (st0 && st0.voice) { AUDIO.sfx = st0.voice.sfx !== false; }
      try { if (AU.el) { AU.el.volume = AUDIO.vol; AU.el.defaultPlaybackRate = AUDIO.rate; AU.el.playbackRate = AUDIO.rate; } } catch (e) { }
    },
    startBattle: v2StartBattle, v2Correct: v2Correct, v2Wrong: v2Wrong, v2Finish: v2Finish,
    ask: askQuestion, nextQuestion: askQuestion, end: endBattle,
    getQ: function () { return B.q; }, getDiff: function () { return G.diff; }, getLimit: function () { return timeLimit(); },
    startTimer: startTimer, stopTimer: stopTimer, relaxTimer: relaxTimer,
    setPractice: v2SetPractice,
    goTab: switchTab, gotoTab: switchTab,
    gateOpen: function () { return !$('ed-tools').hidden; },
    needGate: v2NeedGate,
    reloadAll: function () { location.reload(); },
    compose: composeSeq,
    saveCards: saveCards,
    imgFail: v2ImgFail,
    TY: TY, startType: startType, composeSeq: composeSeq, nextTypeWord: nextTypeWord, keysFor: keysFor,
    closeEditor: function () { if (typeof closeEditor === 'function') closeEditor(); }
  };

  function bind() {
    /* 타자 힌트 레벨 · 조립 표시 (PATCH 09) */
    var tg = $('t-guide');
    if (tg && !$('t-comp')) {
      var tc0 = document.createElement('div');
      tc0.className = 'tcomp'; tc0.id = 't-comp';
      tg.parentNode.insertBefore(tc0, tg.nextSibling);
    }
    var th = $('thint');
    if (th && !$('t-hintbtn')) {
      var hb = document.createElement('button');
      hb.id = 't-hintbtn'; hb.textContent = '💡';
      hb.setAttribute('aria-label', '힌트 보기');
      hb.addEventListener('click', function () { TY.hintShown = true; drawType(); }, false);
      th.appendChild(hb);
    }
    qa('.tab').forEach(function (b) {
      on(b, 'click', function () {
        var t = b.getAttribute('data-tab');
        if (t === 'settings') { openEditor(); return; }
        switchTab(t);
      });
    });
    qa('[data-play]').forEach(function (b) {
      on(b, 'click', function () { openPlay(b.getAttribute('data-play')); });
    });
    if ($('play-close')) on($('play-close'), 'click', closePlay);
    if ($('btn-village')) on($('btn-village'), 'click', function () { switchTab('ranch'); });
    /* 2026-12-14 · 메인 히어로: 파트너를 쓰다듬으면 대답한다 */
    if ($('hero-mon')) on($('hero-mon'), 'click', heroTap);
    if ($('btn-play-gym')) on($('btn-play-gym'), 'click', function () {
      unlockAudio(); switchTab('gym'); paintGyms(); tone(720);
    });
    qa('[data-mode]').forEach(function (b) {
      on(b, 'click', function () {
        var m = b.getAttribute('data-mode');
        G.qmode = m; ST.set('pk.qmode', m);
        paintModes();
        startWild(G.diff, false);
      });
    });
    if ($('btn-practice')) on($('btn-practice'), 'click', function () {
      PRACTICE.on = !PRACTICE.on;
      paintModes();
      toast(PRACTICE.on ? '🕐 연습 모드 · 시간 제한 없음' : '⏱️ 시간 제한 25초');
    });
    qa('[data-lv]').forEach(function (b) {
      on(b, 'click', function () {
        G.diff = Number(b.getAttribute('data-lv'));
        ST.set('pk.diff', G.diff);
        paintModes();
      });
    });
    if ($('spk')) on($('spk'), 'click', function (e) {
      if (e) e.stopPropagation();
      replayQuestion();
    });
    if ($('qbar-spk')) on($('qbar-spk'), 'click', function (e) {
      if (e) e.stopPropagation();
      replayQuestion();
    });
    if ($('t-spk')) on($('t-spk'), 'click', function (e) {
      if (e) e.stopPropagation();
      if (!TY.word) return;
      if (window.PKV2 && PKV2.core && PKV2.core.sayWord) PKV2.core.sayWord(TY.word);
      else if (ttsSrc(TY.word)) play(TY.word);
    });
    on($('wcard'), 'click', function () { if (B.active && B.q) replayQuestion(); });
    on($('btn-hint'), 'click', function () {
      if (!B.q || B.busy) return;
      v2ToolFirst('hint');
      if (B.q.v2 && window.PKV2 && PKV2.core) { PKV2.core.hint(B.q); return; }
      var word = B.q.word, i, c = '';
      for (i = 0; i < word.length; i++) {
        var code = word.charCodeAt(i) - 0xAC00;
        c += (code >= 0 && code <= 11171) ? CHO[Math.floor(code / 588)] : '?';
      }
      toast('초성 힌트: ' + c);
      setDis('btn-hint', true);
    });
    on($('btn-drop'), 'click', function () {
      if (!B.q || B.busy) return;
      v2ToolFirst('drop');
      if (B.q.v2 && window.PKV2 && PKV2.core) { PKV2.core.drop(B.q); return; }
      var btns = $('choices').children, cand = [];
      for (var i = 0; i < btns.length; i++) {
        if (B.q.choices[i] !== B.q.word && !btns[i].classList.contains('gone') && !btns[i].disabled) cand.push(i);
      }
      if (!cand.length) return;
      var k = pick(cand);
      btns[k].classList.add('gone');
      setDis('btn-drop', true);
    });
    on($('btn-run'), 'click', exitBattleAsk);
    if ($('t-quit')) on($('t-quit'), 'click', function () {
      TY.active = false;
      if (TY.hintTimer) { clearTimeout(TY.hintTimer); TY.hintTimer = 0; }
      stopAudio(); clearToast();
      switchTab('battle');
    });
    if ($('btn-exit')) on($('btn-exit'), 'click', exitBattleAsk);
    on($('btn-editor'), 'click', openEditor);
    on($('ed-close'), 'click', closeEditor);
    if ($('ed-x')) on($('ed-x'), 'click', closeEditor);
    if ($('ed-cancel')) on($('ed-cancel'), 'click', closeEditor);
    if ($('ov-editor')) on($('ov-editor'), 'click', function (e) { if (e.target === $('ov-editor')) closeEditor(); });
    window.addEventListener('popstate', function () {
      if (ED.open) { ED.open = false; hide('ov-editor'); ED.val = ''; }
    }, false);
    qa('[data-ed]').forEach(function (b) {
      on(b, 'click', function () { edAction(b.getAttribute('data-ed')); });
    });
    qa('#v-ranch .seg button').forEach(function (b) {
      on(b, 'click', function () { ranchView = b.getAttribute('data-seg'); refreshRanch(); });
    });
    if ($('r-card')) on($('r-card'), 'click', function () {
      hide('ov-caught');
      openGacha(B.pendingCard);
    });
    if ($('g-go')) on($('g-go'), 'click', function () {
      var o = GACH.origin;
      closeGacha();
      if (o === 'catch') endBattle();
      else if (o === 'evo') openCatch();
      else if (activeTab === 'ranch') refreshRanch();
    });
    if ($('g-book')) on($('g-book'), 'click', function () {
      var o = GACH.origin;
      closeGacha();
      if (o === 'catch') endBattle();
      else if (o === 'evo') { openCatch(); return; }
      switchTab('ranch'); ranchView = 'card'; refreshRanch();
    });
    if ($('btn-hosp')) on($('btn-hosp'), 'click', function (e) {
      if (e) e.stopPropagation();
      openHospital();
    });
    if ($('btn-shop')) on($('btn-shop'), 'click', function (e) {
      if (e) e.stopPropagation();
      openShop();
    });
    if ($('hosp-close')) on($('hosp-close'), 'click', function () { hide('ov-hosp'); });
    if ($('syr-close')) on($('syr-close'), 'click', function () { HOSP.sum = null; hide('ov-syr'); });
    if ($('syr-ok')) on($('syr-ok'), 'click', function () { hide('ov-syr'); paintHospital(); });
    if ($('shop-close')) on($('shop-close'), 'click', function () { hide('ov-shop'); });
    /* 로켓단 아지트 */
    if ($('btn-lair')) on($('btn-lair'), 'click', function (e) { if (e) e.stopPropagation(); openLair(); });
    if ($('lair-close')) on($('lair-close'), 'click', closeLair);
    if ($('cage')) on($('cage'), 'click', function (e) { if (e) e.stopPropagation(); lairQuiz(); });
    if ($('lq-close')) on($('lq-close'), 'click', function () { $('lair-quiz').hidden = true; LAIR.q = null; });
    if ($('lair-ok')) on($('lair-ok'), 'click', closeLair);
    /* 상단 스탯바: 도감·카드를 눌러 바로 이동 */
    if ($('w-go-dex')) on($('w-go-dex'), 'click', function () {
      switchTab('ranch'); ranchView = 'dex'; refreshRanch();
    });
    if ($('w-go-card')) on($('w-go-card'), 'click', function () {
      switchTab('ranch'); ranchView = 'card'; refreshRanch();
    });
    if ($('chest-close')) on($('chest-close'), 'click', function () { hide('ov-chest'); });
    if ($('chest-ok')) on($('chest-ok'), 'click', function () { closeChest(); });
    if ($('chest-card')) on($('chest-card'), 'click', function () {
      var rec = CH.rec;
      closeChest();
      openGacha(rec, 'ranch');
    });
    if ($('cv-close')) on($('cv-close'), 'click', function () { hide('ov-card'); });
    if ($('cv-print')) on($('cv-print'), 'click', function () {
      if (CV_REC) { var sl0 = printSlots(); for (var q0 = 0; q0 < 16; q0++) { if (!sl0[q0]) { sl0[q0] = CV_REC; break; } } }
      hide('ov-card');
      openPrint();
    });
    if ($('c-print')) on($('c-print'), 'click', function () { openPrint(); });
    if ($('p-close')) on($('p-close'), 'click', function () { $('pickwrap').hidden = true; hide('ov-print'); });
    if ($('p-auto')) on($('p-auto'), 'click', function () {
      if (!G.cards.length) { toast('아직 카드가 없어요!'); return; }
      autoFill(); paintSlots(); renderSheet();
      toast('높은 등급부터 16장을 채웠어요');
    });
    if ($('p-clear')) on($('p-clear'), 'click', function () {
      printSlots();
      for (var q1 = 0; q1 < 16; q1++) PRINT.slots[q1] = null;
      paintSlots(); renderSheet();
    });
    if ($('pick-close')) on($('pick-close'), 'click', function () { $('pickwrap').hidden = true; });
    if ($('ov-card')) on($('ov-card'), 'click', function (e) {
      if (e.target === $('ov-card')) hide('ov-card');
    });
    on($('t-card'), 'click', function () {
      if (!TY.word) return;
      if (TY.level === 3 && TY.level3id) play('p' + TY.level3id);
      else play(TY.word);
    });
    qa('[data-tlevel]').forEach(function (b) {
      on(b, 'click', function () { startType(Number(b.getAttribute('data-tlevel'))); });
    });
    qa('.bball').forEach(function (b) {
      on(b, 'click', function () { throwBall(b.getAttribute('data-ball')); });
    });
    on($('catch-close'), 'click', function () { hide('ov-catch'); endBattle(); });
    on($('r-go'), 'click', function () { hide('ov-caught'); endBattle(); });
    on($('r-partner'), 'click', function () {
      if (B.lastCaught) setPartner(B.lastCaught);
      hide('ov-caught'); endBattle();
    });
    on($('evo-go'), 'click', function () {
      hide('ov-evolve');
      paintStart(); paintAlly(); renderRanch();
      if (!$('dexwrap').hidden) paintDex();
      if (EVO_AFTER) { var f = EVO_AFTER; EVO_AFTER = null; f(); }
    });
    on($('dm-close'), 'click', function () { hide('ov-mon'); });
    on($('dm-evo'), 'click', function () { if (monCb) startEvolve(monCb); });
    on($('dm-partner'), 'click', function () {
      if (monCb) { setPartner(monCb); hide('ov-mon'); }
    });
    D.addEventListener('keydown', function (e) {
      unlockAudio();
      if (e.key === 'Escape' && ED.open) { closeEditor(); return; }
      if (activeTab !== 'type' || !TY.active) return;
      var k = e.key;
      if (k === 'Shift') { TY.shift = !TY.shift; paintShift(); return; }
      if (k === 'Backspace') { backspaceKey(); e.preventDefault(); return; }
      if (KEYMAP[k]) { pressJamo(KEYMAP[k]); e.preventDefault(); }
      else if (k.length === 1 && 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.indexOf(k) >= 0) {
        pressJamo(k); e.preventDefault();
      }
    }, false);
    /* 첫 터치 어느 것이든 오디오 채널을 열어 둔다(모바일 자동재생 차단 우회) */
    ['pointerdown', 'touchstart', 'click'].forEach(function (ev) {
      D.addEventListener(ev, function () { unlockAudio(); }, true);
    });
    window.addEventListener('resize', function () {
      fxResize();
      if (activeTab === 'ranch' && !$('ranchwrap').hidden) renderRanch();
    }, false);
    D.addEventListener('visibilitychange', function () {
      if (D.hidden) { stopTimer(); stopAudio(); stopPets(); }
      else if (activeTab === 'ranch' && !$('ranchwrap').hidden) startPets();
    }, false);
  }

  function v2Boot() {
    if (!window.PKV2) return;
    if (PKV2.core) PKV2.core.boot(window.PKH);
    if (PKV2.voice) PKV2.voice.bind(window.PKH);
    if (PKV2.ui) PKV2.ui.boot(window.PKH);
    if (PKV2.core) {
      PRACTICE.on = false;
      B.practice = false;
      var v = PKV2.core.S().voice || {};
      window.PKH.setAudio(v.rate || 1, v.vol == null ? 1 : v.vol);
    }
    paintModes();
  }

  /* ============================================================
     놀이 선택 — 글자 합체 · 낱말 놀이 · 타자 놀이
     ============================================================ */
  var PLAY_GROUPS = {
    merge: {
      t: '🧩 글자 합체', s: '자음·모음부터 받침까지 6가지',
      items: [
        { k: 'cj', e: '🔤', n: '① 자음탐험', d: '‘이응’을 듣고 찾아요' },
        { k: 'vw', e: '🅰️', n: '② 모음탐험', d: '‘아’ 소리를 듣고 찾아요' },
        { k: 'mg3', e: '🔠', n: '③ 자음찾기', d: '가·나·다 — 자음을 골라요' },
        { k: 'mg2', e: '🔄', n: '④ 모음찾기', d: '가·거·고 — 모음을 골라요' },
        { k: 'mg6', e: '📦', n: '⑤ 받침붙이기', d: '바 + ㅁ = 밤' },
        { k: 'mg4', e: '🧩', n: '⑥ 글자 만들기', d: 'ㄱ + ㅏ = 가' }
      ]
    },
    word: {
      t: '📖 낱말 놀이', s: '그림·읽기·빈칸·소리·순서로 낱말을 익혀요',
      items: [
        { k: 'wA', e: '🖼️', n: '① 그림 보고 찾기', d: '그림에 맞는 낱말' },
        { k: 'wC', e: '🔎', n: '② 낱말 읽기', d: '읽고 그림 고르기' },
        { k: 'wD', e: '🔲', n: '③ 빈칸 채우기', d: '나 □' },
        { k: 'wE', e: '🧱', n: '④ 순서 맞추기', d: '바·나·나' },
        { k: 'wB', e: '🔊', n: '⑤ 소리 듣고 찾기', d: '듣고 낱말 고르기' }
      ]
    },
    type: {
      t: '⌨️ 타자 놀이', s: '자판으로 직접 써 봐요',
      items: [
        { k: 't1', e: '⌨️', n: '① 한 글자', d: '가·나·새' },
        { k: 't2', e: '✍️', n: '② 짧은 낱말', d: '사자·키위' },
        { k: 't3', e: '💪', n: '③ 쌍자음과 받침', d: '토끼·사탕' },
        { k: 't4', e: '🎧', n: '④ 받아쓰기', d: '듣고 혼자 쓰기' }
      ]
    }
  };
  function openPlay(group) {
    var g = PLAY_GROUPS[group];
    if (!g) return;
    var t = $('play-title'), sub = $('play-sub'), list = $('play-list');
    if (t) t.textContent = g.t;
    if (sub) sub.textContent = g.s;
    var html = '';
    g.items.forEach(function (it) {
      html += '<button class="playrow" data-pm="' + it.k + '">' +
        '<i>' + it.e + '</i><span><b>' + it.n + '</b><small>' + it.d + '</small></span>' +
        '<em>시작 ›</em></button>';
    });
    if (list) {
      list.innerHTML = html;
      qa('[data-pm]', list).forEach(function (b) {
        on(b, 'click', function () { startPlayItem(b.getAttribute('data-pm')); });
      });
    }
    show('ov-play');
    tone(640);
  }
  function closePlay() { hide('ov-play'); }
  function isPracticeNow() {
    return !!(window.PKV2 && PKV2.core && PKV2.core.S().mode === 'practice');
  }
  function startPlayItem(k) {
    closePlay();
    /* 2026-12-17: 글자합체 6종 — 자음탐험·모음탐험은 야생 배틀, 나머지는 합체 배틀 */
    if (k === 'cj' || k === 'vw') {
      var qm = (k === 'cj') ? 'cons' : 'vow';
      G.qmode = qm;
      ST.set('pk.qmode', qm);
      paintModes();
      unlockAudio();
      startWild(G.diff, isPracticeNow());
      return;
    }
    if (k.indexOf('mg') === 0) {
      var lv = Number(k.slice(2)) || 1;
      unlockAudio();
      PKV2.merge.start(lv);
      var it0 = PLAY_GROUPS.merge.items.filter(function (x) { return x.k === k; })[0];
      if (it0) toast('🧩 ' + it0.n.slice(2));
      return;
    }
    if (k.charAt(0) === 'w') {
      var ty = k.charAt(1);
      if (PKV2.core && PKV2.core.setWordPlay) PKV2.core.setWordPlay(ty);
      G.qmode = 'word'; ST.set('pk.qmode', 'word'); paintModes();
      startWild(G.diff, isPracticeNow());
      return;
    }
    if (k.charAt(0) === 't') {
      var lvn = Number(k.charAt(1)) || 1;
      switchTab('type');
      TY.active = false;
      if (lvn === 4) {
        /* ④ 받아쓰기: 글자·자모 가이드를 모두 가리고 소리만 듣고 친다 */
        setHintLevel(5, null);
        startType(4);
        if (!typeMsg('🎧 듣고 혼자 써 봐요!')) toast('🎧 듣고 혼자 써 봐요!');
        return;
      }
      var lvl = lvn >= 3 ? 3 : lvn;
      setHintLevel(HINT_AUTO, null);
      startType(lvl);
      if (!typeMsg('⌨️ 자판으로 써 봐요!')) toast('⌨️ 자판으로 써 봐요!');
      return;
    }
  }

  function init() {
    loadState();
    refreshHUD();
    paintStart();
    updateRanchTools();
    buildKeyboard();
    buildPad();
    bind();
    v2Boot();
    fxResize();
    setTimeout(function () {
      if (activeTab === 'battle' && !B.active) paintStart();
    }, 50);
  }

  if (location.search.indexOf('dbg') >= 0) {
    window.__PK = {
      B: B, G: G, TY: TY, mon: mon, catchFoe: function () { B.foe.hp = 0; }, paint: paintStart,
      addCard: addCard, cards: function () { return G.cards; }, gacha: openGacha,
      gradeOf: gradeOf, openPrint: openPrint, PRINT: PRINT, printSlots: printSlots,
      refill: function () { G.balls = { m: 99, s: 9, h: 9, x: 9 }; saveBalls(); },
      paintCards: paintCards, dexDesc: dexDesc, CardCanvas: cardCanvas,
      spawnItem: spawnItem, takeItem: takeItem, CH: CH, RSP: RSP, chestWin: chestWin,
      G_injured: function () { return G.injured; }, injure: injurePartner, hospital: openHospital,
      shop: openShop, startSyringe: startSyringe, HOSP: HOSP, buyBall: buyBall,
      ensurePartner: ensurePartner, startEvolve: startEvolve,
      newQuestion: newQuestion, ENG: ENG, PRACTICE: PRACTICE, TYPE1: TYPE1, TYPE2: TYPE2, TYPE3: TYPE3,
      newSum: newSum, chestAnswer: chestAnswer, rollChest: rollChest, revive: catchRevive, catchLose: catchLose, grantAll: grantAllGrades,
      enc: function (k) { B.enc = k; encounterFx(); }, win: winBattle, flee: flee, steal: fleeToRocket,
      lair: openLair, lairQuiz: lairQuiz, evo: runPartnerEvolve, six: function () {
        for (var i = 0; i < 3; i++) G.cards.push({ id: 25 + i, g: i, t: Date.now() });
        saveCards(); refreshHUD();
      }
    };
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init);
  else init();
})();
