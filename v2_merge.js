/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_merge.js
   한글 합체 배틀 (PATCH 04) · LEVEL 1~6
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};
  var D = PKV2.D;
  var $ = function (id) { return document.getElementById(id); };
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffled(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) { var j = rnd(i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  var VOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  /* 받침 조각은 아이가 구별하기 쉬운 홀받침만 섞는다 */
  var SIMPLE_JONG = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  function isVowel(j) { return VOW.indexOf(j) >= 0; }
  function C() { return PKV2.core; }

  function sounds(key, cb) { if (PKV2.core && PKV2.core.hasTTS(key)) window.PKH.play(key); }

  /* 조각 준비 */
  function buildPieces(q) {
    var sp = D.split(q.data.target) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var lv = q.data.level;
    var cho = sp.cho, jung = sp.jung, jong = sp.jong;
    var conPool = D.JAMO.filter(function (j) { return j !== cho; });
    var vowPool = D.VBASIC.filter(function (j) { return j !== jung; });
    var p = { cho: [], jung: [], jong: [], fixedCho: null, fixedJung: null };
    if (lv === 1) {
      var spec = null;
      (D.MERGE.L1 || []).forEach(function (s) { if (s.w === q.data.target) spec = s; });
      var parts = spec ? spec.parts.slice() : [cho, pick(conPool), jung, pick(vowPool)];
      p.cho = shuffled(parts.filter(function (x) { return !isVowel(x); }));
      p.jung = shuffled(parts.filter(isVowel));
    } else if (lv === 2) {
      p.fixedCho = cho;
      p.jung = shuffled([jung].concat(shuffled(vowPool).slice(0, 2)));
    } else if (lv === 3) {
      p.fixedJung = jung;
      p.cho = shuffled([cho].concat(shuffled(conPool).slice(0, 2)));
    } else if (lv === 4 || lv === 5) {
      p.cho = shuffled([cho].concat(shuffled(conPool).slice(0, 1)));
      p.jung = shuffled([jung].concat(shuffled(vowPool).slice(0, 1)));
    } else {
      /* ⑤ 받침 붙이기: 앞 글자(초성+중성)는 칸에 고정, 빈 받침 칸 하나만 고른다 */
      p.fixedCho = cho;
      p.fixedJung = jung;
      if (jong) {
        var jp = SIMPLE_JONG.filter(function (j) { return j !== jong; });
        p.jong = shuffled([jong].concat(shuffled(jp).slice(0, 2)));
      } else {
        /* 받침 없는 글자가 뽑혔을 때는 그림이 있는 받침 글자로 바꿔 준다 (안전망) */
        var fix = (D.W7_MERGE || []).filter(function (m) { return m.base === composedFront(cho, jung); });
        if (!fix.length) fix = (D.W7_MERGE || []).filter(function (m) { return hasPic(m.word); });
        if (!fix.length) fix = D.W7_MERGE || [];
        if (fix.length) {
          var pick0 = pick(fix);
          var fsp = D.split(pick0.base) || sp;
          q.data.target = pick0.word; q.data.cho = fsp.cho; q.data.jung = fsp.jung; q.data.jong = pick0.jong;
          p.fixedCho = fsp.cho; p.fixedJung = fsp.jung;
          p.jong = shuffled([pick0.jong].concat(shuffled(SIMPLE_JONG.filter(function (j) { return j !== pick0.jong; })).slice(0, 2)));
        }
      }
    }
    return p;
  }
  function composedFront(cho, jung) {
    return (PKV2.D && PKV2.D.syl) ? PKV2.D.syl(cho, jung, '') : '';
  }
  function hasPic(w) { try { return !!(PKV2.core && PKV2.core.hasImg && PKV2.core.hasImg(w)); } catch (e) { return false; } }

  function hintFor(lv) {
    if (lv === 2) return '알맞은 모음을 골라 봐!';
    if (lv === 3) return '알맞은 자음을 골라 봐!';
    if (lv === 5) return '소리만 듣고 글자를 만들어 봐!';
    if (lv >= 6) return '글자 아래에 받침을 붙여 봐!';
    return '조각을 눌러 봐!';
  }

  function render(q) {
    var v = $('v2q');
    if (!v) return;
    v.hidden = false;
    q.pieces = buildPieces(q);
    q.slot = { cho: null, jung: null, jong: null };
    var lv = q.data.level;
    var html = '<div class="mg mgL' + lv + '">';
    html += '<div class="mgstage" id="mg-board"></div>';
    html += '<div class="mghint" id="mg-line">' + hintFor(lv) + '</div>';
    html += '<div class="mgtray" id="mg-tray"></div>';
    html += '</div>';
    v.innerHTML = html;
    paint(q);
    /* 게임 방법 안내가 끝난 뒤에 글자 음성을 들려준다 */
    if (PKV2.voice && PKV2.voice.whenFree) PKV2.voice.whenFree(function () { speak(q); });
    else speak(q);
  }

  function speak(q) {
    var sp = D.split(q.data.target) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var key = C().hasTTS(q.data.target) ? q.data.target : (C().hasTTS('v2.syl.' + q.data.target) ? 'v2.syl.' + q.data.target : null);
    if (key) { window.PKH.play(key); return; }
    var seq = [];
    ['v2.jamo.' + sp.cho, 'v2.vow.' + sp.jung].forEach(function (k) { if (C().hasTTS(k)) seq.push(k); });
    if (seq.length) window.PKH.playSeq(seq);
  }

  function composed(q) {
    var fp = q.pieces || {};
    var cho = q.slot.cho || fp.fixedCho || '';
    var jung = q.slot.jung || fp.fixedJung || '';
    var jong = q.slot.jong || '';
    if (cho && jung) return D.syl(cho, jung, jong);
    return cho + jung + jong;
  }

  function paint(q) {
    var board = $('mg-board'), tray = $('mg-tray');
    if (!board || !tray) return;
    var sp = D.split(q.data.target) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var lv = q.data.level;
    var pieces = q.pieces || {};
    var frontFixed = !!(pieces.fixedCho && pieces.fixedJung);
    var choShown = q.slot.cho || pieces.fixedCho || '';
    var jungShown = q.slot.jung || pieces.fixedJung || '';
    var jongShown = q.slot.jong || '';
    var hasJong = !!(sp.jong || (pieces.jong && pieces.jong.length));
    function cell(kind, val, extra) {
      var cls = 'mgcell ' + kind;
      if (val) cls += ' on' + (extra === 'fixed' ? ' fixed' : '');
      else cls += ' ' + (extra || 'blank');
      return '<button class="' + cls + '" data-slot="' + kind + '">' +
        (val ? val : '<i class="q">?</i>') + '</button>';
    }
    var html = '';
    var boardCls = '';
    if (frontFixed) {
      /* ⑤ 받침 붙이기 — 그림 + 목표 글자 + 초·중·종성 배치
         가로 모음(ㅏ·ㅓ·ㅣ…)은 초성·중성을 나란히, 받침은 아래에 (강·산·양)
         세로 모음(ㅗ·ㅜ…)은 초성 위·중성 아래·받침 아래 (곰·공) */
      var pic = '';
      try {
        if (PKV2.core && PKV2.core.hasImg && PKV2.core.hasImg(q.data.target)) {
          pic = '<img class="mgpic" src="' + PKV2.core.imgOf(q.data.target) + '" alt="">';
        }
      } catch (e) { pic = ''; }
      var sideBySide = D.HORIZONTAL.indexOf(sp.jung) < 0;   /* ㅏ·ㅓ·ㅣ 는 좌우 결합형 */
      html += '<div class="mgword">' + pic +
        '<span class="mgtgt big" id="mg-target">' + q.data.target + '</span></div>';
      html += '<div class="mgstack' + (sideBySide ? ' horiz' : '') + '">';
      html += '<span class="mgfix cho">' + pieces.fixedCho + '</span>';
      html += '<span class="mgfix jung">' + pieces.fixedJung + '</span>';
      html += cell('jong', jongShown, 'blank');
      html += '</div>';
    } else {
      var blind = (lv === 5);
      html += '<div class="mgword"><span class="mgtgt' + (blind ? ' blind' : '') +
        '" id="mg-target">' + (blind ? '?' : q.data.target) + '</span></div>';
      /* ㅗ·ㅜ·ㅛ·ㅠ 는 실제 글자처럼 초성 위 · 중성 아래 → 글자와 조각을 위아래로 */
      var vert = D.HORIZONTAL.indexOf(sp.jung) >= 0;
      if (vert) boardCls = ' colstage';
      html += '<div class="mgcells' + (vert ? ' vert' : '') + '">';
      html += cell('cho', choShown, pieces.fixedCho ? 'fixed' : 'blank');
      html += cell('jung', jungShown, pieces.fixedJung ? 'fixed' : 'blank');
      if (hasJong && !pieces.fixedJung) html += cell('jong', jongShown, 'blank');
      html += '</div>';
    }
    board.className = 'mgstage' + boardCls;
    board.innerHTML = html;
    /* 보드에서 조각 빼기 */
    Array.prototype.forEach.call(board.querySelectorAll('.mgcell.on'), function (b) {
      if (b.classList.contains('fixed')) return;
      b.addEventListener('click', function () {
        if (q.locked) return;
        q.slot[b.getAttribute('data-slot')] = null;
        paint(q);
      }, false);
    });
    var t = '';
    function row(list, kind) {
      if (!list.length) return '';
      var h = '<div class="mgrow">';
      for (var i = 0; i < list.length; i++) {
        var j = list[i];
        var used = q.slot[kind] === j;
        h += '<button class="mgpiece' + (isVowel(j) ? ' v' : ' c') + (used ? ' used' : '') +
          '" data-k="' + kind + '" data-j="' + j + '"' + (used ? ' disabled' : '') + '>' + j + '</button>';
      }
      return h + '</div>';
    }
    t += row(q.pieces.cho, 'cho') + row(q.pieces.jung, 'jung') + row(q.pieces.jong, 'jong');
    tray.innerHTML = t;
    Array.prototype.forEach.call(tray.querySelectorAll('.mgpiece'), function (b) {
      b.addEventListener('click', function () { tap(q, b.getAttribute('data-k'), b.getAttribute('data-j')); }, false);
      /* 드래그: 끌어다 보드 위에서 놓아도 가까운 칸에 자동 정렬 (PATCH 04.3) */
      b.addEventListener('pointerdown', function (ev) {
        b._drag = true;
        try { b.setPointerCapture(ev.pointerId); } catch (e) { }
      }, false);
      b.addEventListener('pointerup', function (ev) {
        if (!b._drag) return;
        b._drag = false;
        var dx = ev.clientX, dy = ev.clientY;
        var el2 = document.elementFromPoint(dx, dy);
        var onBoard = false;
        while (el2) { if (el2.id === 'mg-board' || el2.id === 'v2q' || el2.id === 'v2otray') { onBoard = true; break; } el2 = el2.parentNode; }
        if (onBoard) tap(q, b.getAttribute('data-k'), b.getAttribute('data-j'));
      }, false);
    });
  }

  function tap(q, kind, j) {
    if (q.locked) return;
    var sp = D.split(q.data.target) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var want = kind === 'cho' ? sp.cho : kind === 'jung' ? sp.jung : sp.jong;
    if (q.slot[kind] === j) return;
    if (j === want) {
      q.slot[kind] = j;
      window.PKH.play(isVowel(j) ? ('v2.vow.' + j) : ('v2.jamo.' + j));
      paint(q);
      check(q);
    } else {
      /* 실제로 만들어지는 글자를 보여준다 (PATCH 04.7 / 06.6) */
      q.attempts++;
      var trial = { cho: q.slot.cho || q.pieces.fixedCho || '', jung: q.slot.jung || q.pieces.fixedJung || '', jong: q.slot.jong || '' };
      trial[kind] = j;
      var made = '';
      if (trial.cho && trial.jung) made = D.syl(trial.cho, trial.jung, trial.jong || '');
      else made = trial.cho + trial.jung + trial.jong;
      q.data._made = made;
      var line = $('mg-line');
      if (line) {
        var jp = (window.PKV2 && PKV2.josaPart) ? PKV2.josaPart : function (t, a, b) { return a; };
        line.textContent = '‘' + made + '’' + jp(made, '이', '가') + ' 되었네! 이번에는 ‘'
          + q.data.target + '’' + jp(q.data.target, '을', '를') + ' 만들어 볼까?';
      }
      if (made) {
        var k2 = C().hasTTS(made) ? made : ('v2.syl.' + made);
        if (C().hasTTS(k2)) window.PKH.play(k2);
      }
      var board = $('mg-board');
      if (board) {
        board.classList.remove('shake');
        void board.offsetWidth;
        board.classList.add('shake');
      }
      q.data.made = made;
      if (PKV2.core) {
        PKV2.core.addConf(q.data.target, made, 'syll');
        PKV2.core.putJudgment(q.id, 'syll', 'X', 0, { type: 'M', stage: q.stage });
      }
      if (window.PKH) window.PKH.v2Wrong(q, { out: false, attempts: q.attempts, merge: true, made: made });
    }
  }

  function check(q) {
    var sp = D.split(q.data.target) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var okCho = q.pieces.fixedCho ? true : q.slot.cho === sp.cho;
    var okJung = q.pieces.fixedJung ? true : q.slot.jung === sp.jung;
    var okJong = sp.jong ? q.slot.jong === sp.jong : true;
    if (!(okCho && okJung && okJong)) return;
    q.locked = true;
    var board = $('mg-board');
    if (board) board.classList.add('done');
    var w = composed(q);
    var line = $('mg-line');
    if (line) line.textContent = '‘' + w + '’ 완성!';
    var k = C().hasTTS(q.data.target) ? q.data.target : ('v2.syl.' + q.data.target);
    window.setTimeout(function () {
      if (C().hasTTS(k)) window.PKH.play(k);
    }, 260);
    window.setTimeout(function () {
      if (PKV2.core) PKV2.core.success(q);
    }, 620);
  }

  /* 의존성이 있는 answer()를 core에서 부를 때 */
  function answer(q, idx) { }

  PKV2.merge = {
    render: render, answer: answer, check: check, paint: paint,
    start: function (level) {
      var core = PKV2.core;
      var lv = level || 1;
      core.ADstate().on = false;
      window.PKH.setPractice(core.S().mode === 'practice');
      PKV2.merge._lv = lv;
      PKV2.merge._active = true;
      window.PKH.startBattle({ mode: 'free', hp: 0, label: '합체 배틀',
        intro: (PKV2.voice && PKV2.voice.introKeyFor) ? PKV2.voice.introKeyFor({ type: 'merge', level: lv }) : '' });
    },
    _lv: 1, _active: false
  };
  PKV2._mergeNext = function () {
    return PKV2.core.mergeQuestion(PKV2.merge._lv);
  };
})();
