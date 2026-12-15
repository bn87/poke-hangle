/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_ui.js
   메인 화면 (PATCH 01) · 부모님 설정 화면 (PATCH 02/03/11/13/14)
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};
  var D = PKV2.D;
  var $ = function (id) { return document.getElementById(id); };
  function H() { return window.PKH; }
  function C() { return PKV2.core; }
  function S() { return C().S(); }
  function rnd(n) { return Math.floor(Math.random() * n); }

  /* ---------- 메인 화면 ---------- */
  /* 단계 선택 팝업에 보여 줄 설명·예시 (2026-12-14) */
  var STAGE_EXTRA = {
    1: { d: '자음 이름을 듣고 골라요', s: 'ㄱ ㄴ ㄷ' },
    2: { d: '모음 소리를 듣고 골라요', s: 'ㅏ ㅓ ㅗ' },
    3: { d: '자음과 모음이 만나 한 글자', s: 'ㄱ + ㅏ' },
    4: { d: '가운데 모음을 바꿔요', s: '가 · 거 · 고' },
    5: { d: '첫 자음을 바꿔요', s: '가 · 나 · 다' },
    6: { d: '받침 없는 낱말을 읽어요', s: '나무' },
    7: { d: '글자 아래에 받침을 붙여요', s: '바 + ㅁ' },
    8: { d: '짧은 문장을 읽고 골라요', s: '문장' }
  };
  function paintMain() {
    var s = S();
    var stg = D.STAGES[(s.level || 1) - 1] || D.STAGES[0];
    var no = $('adv-stage-no'), nm = $('adv-stage-name'), st = $('adv-stage'), ic = $('adv-stage-ico');
    if (no) no.textContent = stg.id + '단계';
    if (ic) ic.textContent = stg.ico || 'ㄱ';
    if (nm) nm.textContent = stg.name;
    if (st && !no) st.textContent = (stg.ico || '') + ' ' + stg.name;
    var sub = $('adv-sub');
    if (sub) sub.textContent = (s.mode === 'practice' ? '연습 · 무제한' : '25초 · 하트 3개') + ' · 6문제';
    /* 연습(무제한) ↔ 도전(25초) — 부모님 설정과 같은 값 */
    Array.prototype.forEach.call(document.querySelectorAll('#adv-mode [data-advm]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-advm') === (s.mode === 'practice' ? 'practice' : 'challenge'));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-mode2]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode2') === s.mode);
    });
    var fam = $('btn-family');
    if (fam) fam.hidden = (s.familyMode !== 'family');
    var goal = $('v2goalchip');
    if (goal) {
      var st2 = PKV2.report.stats('today');
      var g = s.goal || {};
      var done = g.type === 'runs' ? (C().ADV().runs || 0) : st2.minutes;
      var want = g.value || 10;
      goal.textContent = (done >= want ? '🎯 오늘 목표 달성!' : '🎯 오늘 ' + Math.round(done) + '/' + want + (g.type === 'runs' ? '회' : '분'));
      goal.classList.toggle('ok', done >= want);
    }
    /* 공유 모드: 가족 이름·전설 이름을 일반 이름으로 */
    var share = s.familyMode !== 'family';
    var hero = $('v2sharechip');
    if (hero) hero.hidden = !share;
  }

  function setMode(m) {
    /* 연습(무제한) ↔ 도전(25초) — 메인·단계 팝업·부모님 설정이 같은 값을 본다 */
    S().mode = (m === 'practice') ? 'practice' : 'challenge';
    C().saveSet();
    H().setPractice(S().mode === 'practice');
    paintMain(); paintStageMode(); paintSettings();
    H().toast(S().mode === 'practice' ? '🌿 연습 모드 · 시간 제한 없음' : '⏱️ 도전 모드 · 25초 · 하트 3개');
  }

  /* ---------- 단계 선택 팝업 “어디로 떠날까?” (2026-12-14) ---------- */
  function paintStageMode() {
    var m = (S().mode === 'practice') ? 'practice' : 'challenge';
    Array.prototype.forEach.call(document.querySelectorAll('#stgmode [data-stgm]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-stgm') === m);
    });
  }
  function openStages(from) {
    var list = $('stglist');
    if (!list) return;
    _fromPlay = from || '';
    var cur = S().level || 1;
    var html = '';
    D.STAGES.forEach(function (st) {
      var ex = STAGE_EXTRA[st.id] || {};
      html += '<button class="stgrow' + (st.id === cur ? ' on' : '') + '" data-stgsel="' + st.id + '">' +
        '<span class="no">' + st.id + '</span>' +
        '<span class="tx"><b>' + st.name + '</b><small>' + (ex.d || st.tip) + '</small></span>' +
        (st.id === cur ? '<span class="star">\u2b50</span>' : '<span class="sm">' + (ex.s || '') + '</span>') +
        '</button>';
    });
    list.innerHTML = html;
    Array.prototype.forEach.call(list.querySelectorAll('[data-stgsel]'), function (b) {
      b.addEventListener('click', function () { pickStage(Number(b.getAttribute('data-stgsel'))); }, false);
    });
    paintStageMode();
    var ov = $('ov-stage');
    if (ov) ov.hidden = false;
  }
  var _fromPlay = '';
  function closeStages() {
    var ov = $('ov-stage');
    if (ov) ov.hidden = true;
    _fromPlay = '';
  }
  function pickStage(id) {
    if (!id) return;
    S().level = id; C().saveSet();
    paintMain();
    closeStages();
    H().unlockAudio();
    PKV2.voice.greeting();
    H().toast((D.STAGES[id - 1] || {}).name + ' ' + id + '단계 시작!');
    C().startAdventure({ stage: id, mode: S().mode });
  }

  /* ---------- 부모님 설정 (단일 화면) ---------- */
  function paintSettings() {
    var s = S();
    var box = $('v2set');
    if (!box) return;

    /* 시작 단계 1~8 */
    var stg = $('v2stages');
    if (stg) {
      var html = '';
      D.STAGES.forEach(function (st) {
        html += '<button class="stgbtn' + (s.level === st.id ? ' on' : '') + '" data-stg="' + st.id + '">' +
          '<b><em class="stgico">' + (st.ico || '') + '</em> ' + st.id + '단계</b><small>' + st.name + '</small></button>';
      });
      stg.innerHTML = html;
      Array.prototype.forEach.call(stg.querySelectorAll('[data-stg]'), function (b) {
        b.addEventListener('click', function () {
          S().level = Number(b.getAttribute('data-stg')); C().saveSet(); paintSettings(); paintMain();
          H().toast('시작 단계를 ' + S().level + '단계로 바꿨어요');
        }, false);
      });
    }

    /* 놀이 난이도 (2 / 3 / 4) */
    Array.prototype.forEach.call(document.querySelectorAll('#v2choicen [data-cn]'), function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-cn')) === (Number(s.choiceN) || 4));
    });

    /* 시간 (연습·무제한 / 도전·25초) */
    Array.prototype.forEach.call(document.querySelectorAll('#v2mode [data-m2]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-m2') === (s.mode || 'challenge'));
    });

    /* 하루 목표 (모험 횟수) */
    var gl = $('v2goalset');
    if (gl) {
      var g = s.goal || {};
      var val = g.type === 'runs' ? ('run' + g.value) : 'run2';
      Array.prototype.forEach.call(gl.querySelectorAll('[data-g2]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-g2') === val);
      });
    }

    /* 한국어 음성 */
    var v = s.voice || {};
    var rate = Number(v.rate || 1);
    Array.prototype.forEach.call(document.querySelectorAll('#v2voicespd [data-vr]'), function (b) {
      var vr = Number(b.getAttribute('data-vr'));
      var match = (vr < 0.95 && rate < 0.95) || (vr > 1.05 && rate > 1.05) || (vr >= 0.95 && vr <= 1.05 && rate >= 0.95 && rate <= 1.05);
      b.classList.toggle('on', match);
    });
    var lab = $('v2v-ratelab');
    if (lab) lab.textContent = rate < 0.95 ? '천천히 (' + rate.toFixed(1) + '배)' : (rate > 1.05 ? '빠르게 (' + rate.toFixed(1) + '배)' : '보통 (1.0배)');
    var av = $('v2v-avail');
    if (av) av.textContent = PKV2.voice.available() ? '✅ 한국어 음성이 준비되어 있어요' : '⚠️ 이 기기에서는 음성을 재생할 수 없어요';

    /* 리포트 요약 */
    var st3 = PKV2.report.stats('today');
    if ($('v2repsum')) {
      $('v2repsum').textContent = '오늘 문제 ' + st3.n + '개 · 독립 정답률 ' +
        (st3.rate == null ? '미측정' : st3.rate + '%') + ' · 학습 ' + st3.minutes + '분';
    }
    if ($('v2datav')) $('v2datav').textContent = '데이터는 이 기기 앱 저장소에만 보관돼요.';
  }

  function bindSettings() {
    var cn = $('v2choicen');
    if (cn) Array.prototype.forEach.call(cn.querySelectorAll('[data-cn]'), function (b) {
      b.addEventListener('click', function () {
        S().choiceN = Number(b.getAttribute('data-cn')); C().saveSet(); paintSettings();
        H().toast('보기 ' + S().choiceN + '개로 바꿨어요');
      }, false);
    });
    var md = $('v2mode');
    if (md) Array.prototype.forEach.call(md.querySelectorAll('[data-m2]'), function (b) {
      b.addEventListener('click', function () {
        S().mode = b.getAttribute('data-m2') === 'practice' ? 'practice' : 'challenge';
        C().saveSet(); H().setPractice(S().mode === 'practice');
        paintSettings(); paintMain();
        H().toast(S().mode === 'practice' ? '연습 모드 · 시간 제한 없음' : '도전 모드 · 25초 · 하트 3개');
      }, false);
    });
    var gl = $('v2goalset');
    if (gl) Array.prototype.forEach.call(gl.querySelectorAll('[data-g2]'), function (b) {
      b.addEventListener('click', function () {
        var v2 = b.getAttribute('data-g2');
        S().goal = { type: 'runs', value: Number(v2.slice(3)) };
        C().saveSet(); paintSettings(); paintMain();
      }, false);
    });
    var vs = $('v2voicespd');
    if (vs) Array.prototype.forEach.call(vs.querySelectorAll('[data-vr]'), function (b) {
      b.addEventListener('click', function () {
        S().voice.rate = Number(b.getAttribute('data-vr')); C().saveSet();
        H().setAudio(S().voice.rate, S().voice.vol);
        paintSettings();
      }, false);
    });
    var rate = $('v2v-rate'), vol = $('v2v-vol');
    if (rate) rate.addEventListener('input', function () {
      S().voice.rate = Number(rate.value); C().saveSet();
      H().setAudio(S().voice.rate, S().voice.vol);
    }, false);
    if (vol) vol.addEventListener('input', function () {
      S().voice.vol = Number(vol.value); C().saveSet();
      H().setAudio(S().voice.rate, S().voice.vol);
    }, false);
    Array.prototype.forEach.call(document.querySelectorAll('[data-sfx]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sfx');
        S().voice[k] = !S().voice[k]; C().saveSet();
        H().setAudio(S().voice.rate, S().voice.vol);
        paintSettings();
      }, false);
    });
    var vt = $('v2v-test');
    if (vt) vt.addEventListener('click', function () { PKV2.voice.readSlow('나무'); }, false);
    var ds = $('v2data-backup');
    if (ds) ds.addEventListener('click', function () { PKV2.report.backup(); }, false);
    var dr = $('v2data-restore');
    if (dr) dr.addEventListener('click', function () { var f = $('rep-file'); if (f) f.click(); }, false);
    var rp = $('v2openrep');
    if (rp) rp.addEventListener('click', function () { PKV2.report.open(); }, false);
    var file = $('rep-file');
    if (file) file.addEventListener('change', function () {
      if (file.files && file.files[0]) PKV2.report.restoreFile(file.files[0]);
      file.value = '';
    }, false);
  }

  /* ---------- 메인 화면 버튼 ---------- */
  function bindMain() {
    var adv = $('btn-adventure');
    if (adv) adv.addEventListener('click', function () {
      H().unlockAudio();
      PKV2.voice.greeting();
      var stage = S().level || 1;
      /* 단계 자동 추천 (PATCH 03) */
      var rec = recommendStage();
      if (rec > stage && !S()._advised) { S()._advised = 1; }
      C().startAdventure({ stage: stage, mode: S().mode });
    }, false);
    /* 연습(무제한) ↔ 도전(25초) */
    Array.prototype.forEach.call(document.querySelectorAll('#adv-mode [data-advm]'), function (b) {
      b.addEventListener('click', function () { H().unlockAudio(); setMode(b.getAttribute('data-advm')); }, false);
    });
    var stageChip = $('adv-stage');
    if (stageChip) stageChip.addEventListener('click', function () {
      H().unlockAudio();
      openStages();
    }, false);
    var stgx = $('ov-stage-x');
    if (stgx) stgx.addEventListener('click', closeStages, false);
    var stgo = $('stg-go');
    if (stgo) stgo.addEventListener('click', function () { pickStage(S().level || 1); }, false);
    var stgm = $('stgmode');
    if (stgm) Array.prototype.forEach.call(stgm.querySelectorAll('[data-stgm]'), function (b) {
      b.addEventListener('click', function () {
        S().mode = b.getAttribute('data-stgm') === 'practice' ? 'practice' : 'challenge';
        C().saveSet(); H().setPractice(S().mode === 'practice');
        paintStageMode(); paintMain(); paintSettings();
      }, false);
    });
    var stgov = $('ov-stage');
    if (stgov) stgov.addEventListener('click', function (e) { if (e.target === stgov) closeStages(); }, false);
    Array.prototype.forEach.call(document.querySelectorAll('[data-mode2]'), function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode2')); }, false);
    });
    var mg = $('btn-merge');
    if (mg) mg.addEventListener('click', function () {
      H().unlockAudio();
      PKV2.merge.start(Math.min(6, Math.max(1, (S().level || 1) >= 6 ? 6 : (S().level || 1) - 1)));
      H().toast('🧩 합체 배틀 시작!');
    }, false);
    var fam = $('btn-family');
    if (fam) fam.addEventListener('click', function () { PKV2.family.open(); }, false);
    var rep = $('btn-report');
    if (rep) rep.addEventListener('click', function () {
      H().needGate(function () { PKV2.report.open(); });
    }, false);
    var cl = $('v2fam-close');
    if (cl) cl.addEventListener('click', function () { PKV2.family.close(); }, false);
  }

  /* 다음 단계 추천: 최근 10개 중 8개 이상 독립 정답 + 서로 다른 항목 3개 이상 */
  function recommendStage() {
    var cur = S().level || 1;
    var DB = C().DB();
    var pool = C().poolForStage(cur), ok = 0, n = 0, kinds = {};
    pool.forEach(function (it) {
      var r = DB[C().itemId(it.kind, it.word)];
      if (!r) return;
      var v = (r.recent || []).filter(function (x) { return x !== 'L'; }).slice(-10);
      v.forEach(function (x) { n++; if (x === 'P') ok++; });
      if (r.n) kinds[it.word] = 1;
    });
    if (n >= 10 && ok >= 8 && Object.keys(kinds).length >= 3) return Math.min(8, cur + 1);
    return cur;
  }
  function checkAdvice() {
    var cur = S().level || 1;
    var rec = recommendStage();
    var chip = $('v2advice');
    if (!chip) return;
    if (rec > cur) {
      chip.hidden = false;
      chip.innerHTML = '🎉 ‘' + (D.STAGES[cur - 1] || {}).name + '’를 잘하고 있어요! <button id="v2go-next">' + ((D.STAGES[rec - 1] || {}).ico || '') + ' ' + rec + '단계로 가볼까?</button>';
      var b = $('v2go-next');
      if (b) b.addEventListener('click', function () {
        S().level = rec; C().saveSet(); paintMain(); checkAdvice();
        H().toast(rec + '단계로 올라갔어요!');
      }, false);
    } else chip.hidden = true;
  }

  function boot(host) {
    bindMain(); bindSettings();
    paintMain(); paintStageMode(); paintSettings();
    setTimeout(checkAdvice, 800);
  }
  PKV2.ui = { boot: boot, paintMain: paintMain, paintSettings: paintSettings, setMode: setMode, recommendStage: recommendStage, checkAdvice: checkAdvice, openStages: openStages, closeStages: closeStages, pickStage: pickStage, paintStageMode: paintStageMode };
})();
