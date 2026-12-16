/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_voice.js
   음성 안내 · 자모 이름/소리 구분 · 한 글자씩 읽기 · 첫 실행 인사 (PATCH 13)
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};
  var D = PKV2.D;
  var H = null;

  function core() { return PKV2.core; }
  function S() { return core().S(); }

  function has(key) { return !!(H && H.hasTTS(key)); }

  /* 자음: 이름(기역)과 소리(그)를 구분해서 읽는다 (PATCH 13.3) */
  function jamo(j, asName) {
    if (!H) return false;
    if (asName) {
      if (has('v2.jamo.' + j)) { H.play('v2.jamo.' + j); return true; }
      return false;
    }
    var s = D.JSOUND[j];
    if (s && has(s)) { H.play(s); return true; }
    if (has('v2.jamo.' + j)) { H.play('v2.jamo.' + j); return true; }
    return false;
  }
  function jamoNameLine(j, cb) {
    /* “이 글자의 이름은 기역이야.” */
    if (!H) return;
    var seq = ['v2.ph.jamo_name', 'v2.jamo.' + j, 'v2.ph.jamo_is'];
    seq = seq.filter(has);
    H.playSeq(seq, cb);
  }
  function mergeLine(cho, jung, word, cb) {
    /* “기역과 아를 합치면 가!” */
    if (!H) return;
    var seq = [];
    if (has('v2.ph.and') && has('v2.jamo.' + cho) && has('v2.vow.' + jung)) {
      seq.push('v2.jamo.' + cho, 'v2.ph.and', 'v2.vow.' + jung, 'v2.ph.plus_is');
    }
    var k = has(word) ? word : (has('v2.syl.' + word) ? 'v2.syl.' + word : null);
    if (k) seq.push(k);
    H.playSeq(seq, cb);
  }
  function vowel(v) {
    if (has('v2.vow.' + v)) { H.play('v2.vow.' + v); return true; }
    return false;
  }
  /* 낱말을 한 글자씩 읽고, 화면에서도 같은 글자를 강조 (PATCH 13.4) */
  function readSlow(word, onEach, cb) {
    if (!H) return;
    var chars = D.syllables(word), seq = [];
    chars.forEach(function (c) {
      var k = has(c) ? c : (has('v2.syl.' + c) ? 'v2.syl.' + c : null);
      if (k) seq.push({ k: k, c: c });
    });
    var i = 0;
    function step() {
      if (i < seq.length) {
        if (onEach) onEach(i, seq[i].c);
        H.play(seq[i].k, function () { i++; step(); });
        return;
      }
      if (has(word)) H.play(word, cb);
      else if (cb) cb();
    }
    step();
  }
  function praise(tier) { return core().praise(tier); }

  /* ===== 문장 문제 — 통째로 읽어 주는 음성 =====
     조각조각 이어 붙이면 ‘수…이…가…어…요’처럼 끊겨 들리므로
     문장마다 edge-tts로 만든 완성 음성(v2.sentq./v2.sentfull.)을 쓴다. */
  function sentenceAudio(q) {
    if (!q || !q.data || !q.data.s) return '';
    return (q.solved ? 'v2.sentfull.' : 'v2.sentq.') + q.data.s;
  }
  function saySentence(q, cb) {
    var k = sentenceAudio(q);
    if (k && has(k)) { H.play(k, cb); return true; }
    return false;
  }

  /* ===== 게임 방법 안내(인트로) — 시작할 때 한 번만 =====
     인트로가 끝나기 전에는 첫 문제 음성이 겹치지 않도록 whenFree()로 미룬다. */
  var IN_W = { A: 'v2.in.wA', B: 'v2.in.wB', C: 'v2.in.wC', F: 'v2.in.wC', G: 'v2.in.wC', D: 'v2.in.wD', E: 'v2.in.wE' };
  function introKeyFor(o) {
    o = o || {};
    if (o.type === 'cons') return 'r2.in.cons';
    if (o.type === 'vow') return 'r2.in.vow';
    if (o.type === 'jamo') return 'v2.in.jamo';
    if (o.type === 'merge') {
      var lv = o.level || 1;
      if (lv >= 6) return 'v2.in.mg6';
      if (lv === 2) return 'v2.in.mg2';
      if (lv === 3) return 'v2.in.mg3';
      return 'v2.in.mg1';
    }
    if (o.type === 'type') return (o.level >= 4) ? 'v2.in.dict' : 'v2.in.type';
    if (o.type === 'adv') {
      var st = o.level || 1;
      if (st <= 2) return 'v2.in.jamo';
      if (st === 3) return 'v2.in.mg1';
      if (st === 4) return 'v2.in.mg2';
      if (st === 5) return 'v2.in.mg3';
      if (st === 6) return 'v2.in.wA';
      if (st === 7) return 'v2.in.mg6';
      return 'v2.in.wD';
    }
    return IN_W[o.wordPlay || ''] || 'v2.in.wA';
  }
  var introOn = false, introWait = [];
  function flushIntro() {
    var list = introWait.splice(0);
    for (var i = 0; i < list.length; i++) { try { list[i](); } catch (e) { } }
  }
  function intro(key) {
    if (!key || !has(key)) { flushIntro(); return; }
    introOn = true;
    var fired = false;
    function fire() {
      if (fired) return; fired = true;
      H.play(key, function () { introOn = false; flushIntro(); });
      /* 재생 이벤트가 끝나지 않는 예외 대비 — 최대 9초 뒤에는 풀어 준다 */
      setTimeout(function () { if (introOn) { introOn = false; flushIntro(); } }, 9000);
    }
    /* 이미 재생 중인 소리(인사말 등)가 있으면 끝난 뒤에 안내 음성을 시작한다 */
    var tries = 0;
    function wait() {
      var busy = false;
      try { busy = !!(H.isPlaying && H.isPlaying()); } catch (e) { busy = false; }
      if (busy && tries < 50) { tries++; setTimeout(wait, 120); return; }
      fire();
    }
    wait();
  }
  function whenFree(fn) {
    if (typeof fn !== 'function') return;
    if (introOn) introWait.push(fn); else fn();
  }

  /* 첫 실행 인사 — 아이 이름 사용, 반복 실행 시 짧게 (PATCH 13.2) */
  function greeting() {
    var s = S();
    var name = (s.familyMode === 'family' && s.family && s.family.child) ? s.family.child : '';
    if (s.firstRun) {
      s.firstRun = false; core().saveSet();
      var seq = ['v2.ph.hello', 'v2.ph.hello2'].filter(has);
      if (seq.length) H.playSeq(seq);
      else if (has('say:hello')) H.play('say:hello');
    } else {
      if (has('v2.ph.ready')) H.play('v2.ph.ready');
    }
  }

  /* 음성 엔진/한국어 음성 확인 (PATCH 13.8) */
  function available() {
    if (!H) return false;
    return has('v2.ph.hello') || has('say:hello');
  }
  function bind(H0) {
    H = H0;
    var v = S().voice;
    if (H.setAudio) H.setAudio(v.rate, v.vol);
  }
  PKV2.voice = {
    bind: bind, has: has, jamo: jamo, jamoNameLine: jamoNameLine, mergeLine: mergeLine,
    vowel: vowel, readSlow: readSlow, praise: praise, greeting: greeting, available: available,
    sentenceAudio: sentenceAudio, saySentence: saySentence, introKeyFor: introKeyFor,
    intro: intro, whenFree: whenFree
  };
})();
