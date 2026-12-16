/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_core.js
   학습 DB · 맞춤 출제 · 정답 판정 · 오답 교정 · 복습 · 오늘의 모험
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};
  var D = PKV2.D;
  var T = D.TUNE;

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffled(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) { var j = rnd(i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function now() { return Date.now(); }
  function daysAgo(n) { return now() - n * 86400000; }

  /* ================= 저장 ================= */
  var K = { set: 'v2.set', db: 'v2.db', rq: 'v2.rq', log: 'v2.log', conf: 'v2.conf', adv: 'v2.adv', ty: 'v2.ty' };
  function rd(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

  function defSet() {
    return {
      mode: 'challenge', sec: 25, level: 1, choiceN: 3, ratio: T.ratio.slice(),
      goal: { type: 'runs', value: 2 },
      voice: { rate: 1, vol: 1, sfx: true, bgm: true },
      familyMode: 'family',
      family: JSON.parse(JSON.stringify(D.FAMILY_DEFAULT)),
      gate: { pw: '' },
      firstRun: true,
      hintLevel: 1,
      learnOn: true,
      shareClean: false
    };
  }
  var S = defSet();
  var DB = {};
  var RQ = [];      /* 복습 대기열 [{id, at, tries}] */
  var LOG = [];     /* 판정 기록 */
  var CONF = {};    /* 혼동 기록 '목표>고른답' */
  var ADV = { date: '', runs: 0, ms: 0, letters: [], goals: {} };
  var TY2 = {};     /* 영역별 성취도 */

  function load() {
    var s = rd(K.set, null);
    var had = !!s;
    if (s) {
      for (var k in S) if (!(k in s)) s[k] = S[k];
      S = s;
    }
    /* 저장된 값이 깨졌거나 범위를 벗어났을 때만 코드 기본값으로 되돌린다 (기록은 건드리지 않는다) */
    var lv = Number(S.level);
    if (!(lv >= 1 && lv <= 8)) S.level = 1;
    else S.level = Math.round(lv);
    var cn = Number(S.choiceN);
    if (!(cn >= 2 && cn <= 4)) S.choiceN = 3;
    else S.choiceN = Math.round(cn);
    /* 하루 목표는 '모험 횟수'로 통일 */
    if (!S.goal || S.goal.type !== 'runs') S.goal = { type: 'runs', value: 2 };
    /* 시간 설정 — 2026-12-17부터 기본은 도전(25초). 제한시간은 부모님 설정에서만 바꾼다. */
    if (S.mode !== 'practice' && S.mode !== 'challenge') S.mode = 'challenge';
    var sec0 = Number(S.sec);
    if (!(sec0 >= 5 && sec0 <= 120)) S.sec = 25;
    else S.sec = Math.round(sec0);
    /* 2026-12-17 개편: 연습/도전 선택 메뉴가 사라져 모두 도전 모드로 통일한다 (한 번만) */
    if (Number(rd('v2.modev', 0)) < 1) {
      S.mode = 'challenge'; S.sec = 25; wr('v2.modev', 1);
    }
    DB = rd(K.db, {}) || {};
    RQ = rd(K.rq, []) || [];
    LOG = rd(K.log, []) || [];
    CONF = rd(K.conf, {}) || {};
    var a = rd(K.adv, null);
    if (a) { ADV = a; if (ADV.date !== today()) { ADV.date = today(); ADV.runs = 0; ADV.ms = 0; ADV.letters = []; } }
    else ADV.date = today();
    if (!ADV.letters) ADV.letters = [];
    TY2 = rd(K.ty, {}) || {};
  }
  function saveSet() { wr(K.set, S); }
  function saveDB() { wr(K.db, DB); }
  function saveRQ() { wr(K.rq, RQ); }
  function saveLog() { if (LOG.length > 2500) LOG = LOG.slice(-2500); wr(K.log, LOG); }
  function saveConf() { wr(K.conf, CONF); }
  function saveADV() { wr(K.adv, ADV); }
  function saveTY() { wr(K.ty, TY2); }

  /* ================= 학습 항목 ================= */
  var MLAB = {
    none: { i: '⬜', k: '미학습' }, learning: { i: '⚪', k: '학습 중' },
    great: { i: '🟢', k: '숙달' }, good: { i: '🔵', k: '양호' },
    review: { i: '🟡', k: '복습 필요' }, focus: { i: '🔴', k: '집중 학습' }
  };
  function rec(id, kind) {
    var r = DB[id];
    if (!r) {
      r = DB[id] = {
        id: id, kind: kind || 'word', stage: 0, n: 0, ok: 0, no: 0, retry: 0, hint: 0, follow: 0,
        streak: 0, last: 0, lw: 0, recent: [], conf: '', ms: 0, msn: 0, nr: 0
      };
    }
    return r;
  }
  function validRecent(r) { return (r.recent || []).filter(function (x) { return x !== 'L'; }).slice(-10); }
  function rateOf(r) {
    var v = validRecent(r);
    if (!v.length) return null;
    return Math.round(v.filter(function (x) { return x === 'P'; }).length / v.length * 100);
  }
  function labelOf(r) {
    if (!r || !r.recent || !r.recent.length) return 'none';
    var v = validRecent(r);
    if (v.length < 5) return 'learning';
    var p = rateOf(r);
    if (p >= 90) return 'great';
    if (p >= 70) return 'good';
    if (p >= 50) return 'review';
    return 'focus';
  }
  function labelText(r) { return MLAB[labelOf(r)].i + ' ' + MLAB[labelOf(r)].k; }
  function avgMs(r) { return r.msn ? Math.round(r.ms / r.msn) : 0; }

  function reviewDays(streak) {
    var d = T.reviewDays;
    return d[Math.min(streak, d.length) - 1] || 30;
  }

  function tierCode(j) {
    if (j === 'P' || j === 'PERFECT') return 'P';
    if (j === 'G' || j === 'GOOD') return 'G';
    if (j === 'A' || j === 'ASSISTED') return 'A';
    if (j === 'L' || j === 'LEARNING') return 'L';
    return 'X';
  }
  function putJudgment(id, kind, j, ms, opts) {
    j = tierCode(j);
    var r = rec(id, kind);
    r.n++;
    r.last = now();
    r.ms += ms || 0; r.msn++;
    if (j === 'P') { r.ok++; r.streak++; r.recent.push('P'); r.nr = now() + reviewDays(r.streak) * 86400000; }
    else if (j === 'G') { r.retry++; r.streak++; r.recent.push('G'); r.nr = now() + reviewDays(r.streak) * 86400000; }
    else if (j === 'A') { r.hint++; r.streak = 0; r.recent.push('A'); r.nr = now(); }
    else if (j === 'L') { r.follow++; r.recent.push('L'); }
    else if (j === 'X') { r.no++; r.lw = now(); r.streak = 0; r.recent.push('X'); r.nr = now(); }
    if (r.recent.length > 20) r.recent = r.recent.slice(-20);
    if (j === 'P' && r.stage < (opts && opts.stage || 0)) r.stage = opts.stage;
    LOG.push({ t: now(), id: id, kind: kind, j: j, type: opts && opts.type || '', st: opts && opts.stage || 0, ms: ms || 0, hint: (opts && opts.hint) || 0 });
    saveLog(); saveDB();
    if (j === 'X' || j === 'A') queueReview(id, kind);
    return r;
  }
  function queueReview(id, kind) {
    for (var i = 0; i < RQ.length; i++) if (RQ[i].id === id) { RQ[i].at = now(); return; }
    RQ.push({ id: id, kind: kind, at: now(), tries: 0 });
    if (RQ.length > 60) RQ = RQ.slice(-60);
    saveRQ();
  }
  function dequeueReview(id) {
    for (var i = 0; i < RQ.length; i++) if (RQ[i].id === id) { RQ.splice(i, 1); break; }
    saveRQ();
  }
  function addConf(target, chosen, kind) {
    var key = target + '>' + chosen;
    var c = CONF[key] || (CONF[key] = { n: 0, last: 0, kind: kind || 'word' });
    c.n++; c.last = now();
    var r = rec('W:' + target, 'word');
    if (r) r.conf = chosen;
    saveConf();
  }
  function areaStat(key, ok) {
    var a = TY2[key] || (TY2[key] = { n: 0, ok: 0 });
    a.n++; if (ok) a.ok++;
    saveTY();
  }

  /* ================= 표시 도우미 ================= */
  var H = null;
  function boothost(host) { H = host; load(); H.PKV2 = PKV2; }
  function play(key) { if (H && key) H.play(key); }
  function playSeq(list) { if (H) H.playSeq(list); }
  function toast(t) { if (H) H.toast(t); }

  var _lastPraise = -1;
  function praise(tier) {
    var i;
    if (tier === 'PERFECT') { do { i = rnd(8); } while (i === _lastPraise && 8 > 1); }
    else if (tier === 'GOOD') { i = 4 + rnd(2); }
    else if (tier === 'ASSISTED') { i = 6 + rnd(2); }
    else { i = 0 + rnd(2); }
    _lastPraise = i;
    playSeq([D.PRAISE[i]]);
    return D.PRAISE_TXT[i];
  }

  /* ================= 낱말·글자 자료 ================= */
  function imgOf(word, alternate) {
    var multi = window.PKV2_IMGS_MULTI || {};
    if (alternate && multi[word] && multi[word].length) return pick(multi[word]);
    var w = window.AIYA_WORD_IMGS || {};
    return w[word] || '';
  }
  function hasImg(word) { return !!imgOf(word); }
  /* 그림이 있는 모든 낱말 (AIYA_WORD_IMGS) — 낱말 놀이 문제 가짓수를 넓히는 바탕 (2026-12-17) */
  var IMGPOOL = null;
  function imgPool() {
    if (IMGPOOL) return IMGPOOL;
    var src = window.AIYA_WORD_IMGS || {}, out = [];
    for (var k in src) {
      if (!src[k]) continue;
      var ok = k.length >= 1 && k.length <= 4;
      for (var i = 0; ok && i < k.length; i++) if (!D.isHangul(k.charAt(i))) ok = false;
      if (ok && out.indexOf(k) < 0) out.push(k);
    }
    IMGPOOL = out;
    return out;
  }
  function imgItems() {
    return imgPool().map(function (w) { return { kind: 'word', word: w, stage: 6 }; });
  }
  function ttsOf(text) {
    if (!H) return null;
    return H.hasTTS(text) ? text : null;
  }
  function sylTTS(ch) {
    if (!H) return null;
    if (H.hasTTS(ch)) return ch;
    var k = 'v2.syl.' + ch;
    if (H.hasTTS(k)) return k;
    return null;
  }
  function sayWord(word) {
    /* 낱말은 한 글자씩 끊지 않고 완성된 단어 음성으로 또박또박 읽는다 */
    var whole = ttsOf(word);
    if (whole) { play(whole); return; }
    if (H && H.hasTTS && H.hasTTS('v2.w.' + word)) { play('v2.w.' + word); return; }
    /* 완성 단어 음성이 없을 때만 마지막 수단으로 글자별 재생 */
    var chars = D.syllables(word), seq = [];
    for (var i = 0; i < chars.length; i++) {
      var k = sylTTS(chars[i]);
      if (k) seq.push(k);
    }
    if (seq.length) playSeq(seq);
  }
  function jamoSay(j, asName) {
    if (!H) return;
    if (asName) {
      play('v2.jamo.' + j);
    } else {
      var s = D.JSOUND[j];
      if (s && H.hasTTS(s)) play(s); else play('v2.jamo.' + j);
    }
  }

  /* ================= 문제 만들기 ================= */
  var QN = 0;

  function choiceCount(stage) {
    /* 놀이 난이도 설정(2·3·4) — 기본 3개 (만 5세에게 4개는 너무 많다) */
    var n = Number(S.choiceN) || 3;
    if (n < 2) n = 3;
    return n > 4 ? 4 : n;
  }
  function similarTo(a) {
    var s = D.SIMILAR[a] || [];
    return s.concat([a]);
  }
  function wordDistractors(word, pool, n) {
    var bad = similarTo(word);
    var cand = pool.filter(function (w) {
      if (w === word) return false;
      for (var i = 0; i < bad.length; i++) if (w === bad[i]) return false;
      if (word.indexOf(w) >= 0 || w.indexOf(word) >= 0) return false;
      return true;
    });
    var same = shuffled(cand.filter(function (w) { return w.length === word.length; }));
    var other = shuffled(cand.filter(function (w) { return w.length !== word.length; }));
    return same.concat(other).slice(0, n);
  }
  function labelChoices(correct, pool, n) {
    var out = [correct];
    var cand = shuffled(pool.filter(function (x) { return x !== correct; }));
    for (var i = 0; i < cand.length && out.length < n; i++) out.push(cand[i]);
    return shuffled(out);
  }

  /* 단계별 후보 아이템 */
  function stagePool(stage) {
    var out = [];
    if (stage === 1) {
      D.JORDER.forEach(function (j) { out.push({ kind: 'jamo', word: j, stage: 1 }); });
      D.C1_WORDS.forEach(function (w) { if (hasImg(w)) out.push({ kind: 'word', word: w, stage: 1, type: 'JC' }); });
    } else if (stage === 2) {
      D.VBASIC.forEach(function (v) { out.push({ kind: 'vowel', word: v, stage: 2 }); });
    } else if (stage === 3) {
      ['가','너','모','수','미','고','누','사','노','두'].forEach(function (s) { out.push({ kind: 'syll', word: s, stage: 3 }); });
    } else if (stage === 4) {
      D.SWAP_V.forEach(function (p) { out.push({ kind: 'syll', word: p[1], base: p[0], stage: 4 }); });
    } else if (stage === 5) {
      D.SWAP_C.forEach(function (p) { out.push({ kind: 'syll', word: p[1], base: p[0], stage: 5 }); });
    } else if (stage === 6) {
      D.W6_EASY.concat(D.W6_MID).forEach(function (w) { if (hasImg(w)) out.push({ kind: 'word', word: w, stage: 6 }); });
    } else if (stage === 7) {
      D.W7_IMG.forEach(function (w) { out.push({ kind: 'word', word: w, stage: 7 }); });
      D.W7_TEXT.forEach(function (w) { out.push({ kind: 'word', word: w, stage: 7, noimg: true }); });
      D.W7_MERGE.forEach(function (m) { out.push({ kind: 'syll', word: m.word, stage: 7 }); });
    } else {
      D.SENT.forEach(function (s, i) { if (!s.family || S.familyMode === 'family') out.push({ kind: 'sent', word: s.s, idx: i, stage: 8 }); });
      D.W6_EASY.forEach(function (w) { if (hasImg(w)) out.push({ kind: 'word', word: w, stage: 8 }); });
    }
    return out;
  }
  function itemId(kind, word) {
    var p = kind === 'jamo' ? 'J:' : kind === 'vowel' ? 'V:' : kind === 'syll' ? 'S:' : kind === 'sent' ? 'N:' : kind === 'pokename' ? 'P:' : 'W:';
    return p + word;
  }
  /* 2단계 '모음 탐험'에는 모음 문제만 — 자음·낱말 문제는 어느 경로로도 섞이지 않는다 */
  function vowelOnly(it) { return !!(it && it.kind === 'vowel'); }
  function prevPools(stage) {
    var prev = [];
    for (var s = Math.max(1, stage - 2); s < stage; s++) {
      var list = stagePool(s);
      if (s === 1) {
        /* 1단계 복습은 자음만 — '양·모자' 같은 첫소리 낱말 문제는 2단계 이후에 섞지 않는다 */
        list = list.filter(function (x) { return x.kind === 'jamo'; });
      }
      if (stage === 2) list = list.filter(vowelOnly);   /* 2단계는 복습도 모음만 */
      prev = prev.concat(list);
    }
    return prev;
  }
  function poolForStage(stage) {
    var p = stagePool(stage).slice();
    if (stage === 2) p = p.filter(vowelOnly);
    return p.concat(prevPools(stage));
  }

  /* 문제 유형 고르기 (PATCH 08 힌트 단계적 감소) */
  function typeFor(it, r) {
    var m = labelOf(r);
    if (it.kind === 'sent') return 'S';
    if (it.kind === 'vowel') {
      /* 초반에는 쉬운 기본 모음(ㅏㅓㅗㅜ)을 소리로 찾기 — ㅑ·ㅕ 같은 고난도 변별은 뒤로 */
      var easyV = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'].indexOf(it.word) >= 0;
      if (!easyV) return 'V1';
      if (AD.on && AD.stage === 2 && AD.i < 2) return 'V1';
      return (r && r.n >= 1) || Math.random() < 0.35 ? 'V2' : 'V1';
    }
    if (it.kind === 'jamo') return 'J1';
    if (it.kind === 'syll') {
      if (it.stage === 7) return 'M';
      return r && r.n >= 1 ? 'M' : 'M';
    }
    if (it.kind === 'word') {
      if (it.noimg) return r && r.n >= 1 ? 'D' : 'B';
      if (m === 'great' && r.n >= 2) return Math.random() < 0.5 ? 'F' : 'G';
      if (m === 'good') return Math.random() < 0.5 ? 'C' : 'D';
      if (it.noimg) return 'B';
      var chars0 = D.syllables(it.word).length;
      if (r && r.n >= 1) return chars0 >= 2 ? pick(['A', 'B', 'D', 'E']) : pick(['A', 'B']);
      return chars0 >= 2 ? pick(['A', 'B', 'D']) : pick(['A', 'B']);
    }
    return 'A';
  }

  function mkChoicesImgs(correctWord, pool, n) {
    var opts = [correctWord];
    var cand = shuffled(pool.filter(function (w) { return w !== correctWord && hasImg(w) && similarTo(correctWord).indexOf(w) < 0; }));
    for (var i = 0; i < cand.length && opts.length < n; i++) opts.push(cand[i]);
    return shuffled(opts).map(function (w) { return { label: w, img: imgOf(w, true) }; });
  }

  function makeItemQuestion(it) {
    if (it.family) return makeFamilyQuestion(it);
    var r = rec(itemId(it.kind, it.word), it.kind);
    var type = it.type || typeFor(it, r);
    var n = choiceCount(it.stage);
    var q = {
      v2: true, type: type, stage: it.stage, kind: it.kind, id: itemId(it.kind, it.word),
      word: it.word, img: '', tts: null, choices: [], cIdx: 0, prompt: '', special: '', data: {},
      attempts: 0, hints: 0, dropped: 0, locked: false, wrongs: [], heart: 0, review: !!it.review,
      ms: now()
    };

    if (type === 'JC') {
      var w0 = it.word;
      var sp0 = D.split(w0) || { cho: 'ㄱ' };
      var poolJC = D.JORDER.slice();
      q.type = 'JC'; q.kind = 'jamo'; q.word = sp0.cho; q.id = 'J:' + sp0.cho; q.stage = 1;
      q.data.word = w0;   /* 오답 교정 안내에 쓸 낱말 */
      /* josa()는 낱말까지 붙여 돌려주므로 조사만 붙인다 — '우유'우유는… 중복 방지 */
      q.prompt = '‘' + w0 + '’' + josaPart(w0, '은', '는') + ' 어떤 소리로 시작할까?';
      q.img = hasImg(w0) ? imgOf(w0) : '';
      q.tts = hasTTSOf(w0) ? w0 : null;
      q.choices = labelChoices(sp0.cho, poolJC, choiceCount(1)).map(function (x) { return { label: x, jamo: true }; });
      q.cIdx = q.choices.map(function (c) { return c.label; }).indexOf(sp0.cho);
      if (q.cIdx < 0) q.cIdx = 0;
      q.qid = ++QN;
      return q;
    }
    if (type === 'J1') {
      /* 자음 탐험 — 자음의 '이름'(이응)이나 '소리'(응)를 듣고 그 자음을 찾는다 */
      var nameAsk = Math.random() < 0.72;
      var jj = it.word;
      var poolJ = D.JORDER.slice();
      q.prompt = nameAsk ? ('‘' + D.JNAME[jj] + '’' + josaPart(D.JNAME[jj], '을', '를') + ' 찾아볼까?')
        : ('‘' + (D.JSOUND[jj] || jj) + '’ 소리로 시작하는 자음을 찾아볼까?');
      q.tts = nameAsk ? 'v2.jamo.' + jj : null;
      q.word = jj; q.kind = 'jamo'; q.id = 'J:' + jj;
      q.choices = labelChoices(jj, poolJ, Math.max(4, n)).map(function (x) { return { label: x, jamo: true }; });
      q.askName = nameAsk;
    } else if (type === 'V1') {
      var vv = it.word;
      var poolV = D.VBASIC;
      /* 2단계 첫 문제들은 쉬운 기본 모음끼리만 — ㅑ·ㅕ 같은 어려운 모음은 보기에도 넣지 않는다 */
      if (AD.on && AD.stage === 2 && AD.i < 2) {
        var easyP = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'];
        var filtered = poolV.filter(function (v0) { return easyP.indexOf(v0) >= 0; });
        if (filtered.length >= choiceCount(2)) poolV = filtered;
      }
      q.prompt = '‘' + D.VNAME[vv] + '’ 소리를 찾아볼까?';
      q.tts = 'v2.vow.' + vv;
      q.choices = labelChoices(vv, poolV, n).map(function (x) { return { label: x, jamo: true, vowel: true }; });
    } else if (type === 'V2') {
      /* 비슷한 모음 비교 */
      var pair = null;
      D.VPAIRS.forEach(function (p) { if (p.indexOf(it.word) >= 0) pair = p; });
      if (!pair) return makeItemQuestion(Object.assign({}, it, { type: 'V1' }));
      var other = pair[0] === it.word ? pair[1] : pair[0];
      q.prompt = '‘' + D.VNAME[it.word] + '’는 어느 모양일까?';
      q.tts = 'v2.vow.' + it.word;
      q.data.dir = D.VDIR[it.word] || '';
      /* 비슷한 모음 + 다른 모음 2개 = 보기 4개 */
      var vpool = [it.word, other].concat(shuffled(D.VBASIC.filter(function (x) {
        return x !== it.word && x !== other;
      })).slice(0, 2));
      q.choices = shuffled(vpool).map(function (x) { return { label: x, jamo: true, vowel: true }; });
    } else if (type === 'M') {
      q.special = 'merge';
      q.data = mergeSpec(it);
      q.prompt = q.data.audioOnly ? '잘 듣고 글자를 만들어 볼까?' : ('‘' + q.data.target + '’' + (q.data.jong ? '을' : '를') + ' 만들어 볼까?');
      q.id = 'S:' + q.data.target;
      q.word = q.data.target;
    } else if (type === 'S') {
      var sen = D.SENT[it.idx];
      q.special = 'sentence';
      q.data = sen;
      q.prompt = '문장을 읽어볼까?';
      q.id = 'N:' + sen.s;
      q.word = sen.s;
      if (sen.img && hasImg(sen.img)) q.img = imgOf(sen.img);
      var opts = sen.opts.slice();
      /* 문장 빈칸도 보기 4개로 */
      if (opts.length < 4) {
        var extra = shuffled(D.SENT.filter(function (x) { return x.s !== sen.s; }).map(function (x) { return x.blank; }));
        for (var e0 = 0; e0 < extra.length && opts.length < 4; e0++) {
          if (opts.indexOf(extra[e0]) < 0 && extra[e0] !== sen.blank) opts.push(extra[e0]);
        }
      }
      q.choices = shuffled(opts).map(function (x) { return { label: x }; });
      q.cIdx = q.choices.map(function (c) { return c.label; }).indexOf(sen.blank);
    } else if (type === 'A' || type === 'B') {
      q.img = hasImg(it.word) ? imgOf(it.word) : '';
      q.tts = ttsOf(it.word);
      q.prompt = '';
      q.hideImg = (type === 'B');
      var words = imgPool();
      if (it.stage === 1) words = D.C1_WORDS.filter(hasImg);
      q.choices = labelChoices(it.word, words, n).map(function (x) { return { label: x }; });
      if (q.choices.length < n) q.choices = labelChoices(it.word, (window.POKE_WORDS && window.POKE_WORDS['1'] || []).concat(it.word), n).map(function (x) { return { label: x }; });
    } else if (type === 'C' || type === 'F') {
      q.img = '';
      q.tts = ttsOf(it.word);
      q.prompt = type === 'F' ? '처음 보는 낱말이야. 스스로 읽어볼까?' : '';
      q.bigWord = it.word;
      var poolC = imgPool().filter(function (w) { return w !== it.word; });
      q.choices = mkChoicesImgs(it.word, poolC, n).map(function (c) { return { label: c.label, img: c.img, pickImg: true }; });
    } else if (type === 'D') {
      q.img = hasImg(it.word) ? imgOf(it.word) : '';
      q.tts = null;
      var chars = D.syllables(it.word);
      var at = Math.random() < 0.5 ? 0 : chars.length - 1;
      if (chars.length < 2) at = 0;
      var missing = chars[at];
      q.prompt = '';
      q.data = { at: at, chars: chars.slice(), missing: missing };
      q.bigWord = chars.map(function (c, i) { return i === at ? '□' : c; }).join('');
      var poolD = q.choices = [];
      var dpool = ['ㄱ','ㄴ','ㅁ','ㅅ','ㅇ','ㅈ','ㅎ'].map(function (c) { return D.syl(c, 'ㅏ'); });
      var sameOnset = D.JAMO.filter(function (c) { return c !== D.split(missing).cho; });
      dpool = dpool.concat(sameOnset.map(function (c) { return D.syl(c, D.split(missing).jung); }));
      q.choices = labelChoices(missing, shuffled(dpool), n).map(function (x) { return { label: x }; });
    } else if (type === 'E') {
      q.img = hasImg(it.word) ? imgOf(it.word) : '';
      q.tts = ttsOf(it.word);
      q.special = 'order';
      q.bigWord = it.word;
      var sy = D.syllables(it.word);
      /* 2026-12-17: 보기 순서가 정답 순서와 같으면 그냥 읽기만 하면 된다.
         글자가 서로 다른 낱말은 반드시 ‘틀린 순서’로 섞어서 낸다. */
      var pieces = sy.map(function (c, i) { return { c: c, i: i }; });
      var answer = sy.join('');
      var unique = {};
      sy.forEach(function (c) { unique[c] = 1; });
      if (Object.keys(unique).length > 1) {
        for (var tryN = 0; tryN < 16; tryN++) {
          pieces = shuffled(sy.map(function (c, i) { return { c: c, i: i }; }));
          if (pieces.map(function (x) { return x.c; }).join('') !== answer) break;
        }
      } else {
        pieces = shuffled(pieces);
      }
      q.data = { pieces: pieces, len: sy.length, chars: sy.slice() };
      q.choices = [];
      q.orderPieces = q.data.pieces;
    } else if (type === 'G') {
      q.special = 'read';
      q.bigWord = it.word;
      q.tts = ttsOf(it.word);
      q.img = hasImg(it.word) ? imgOf(it.word) : '';
      q.prompt = '이번에는 직접 읽어볼까?';
      q.choices = [];
    }
    q.cIdx = 0;
    if (q.choices.length) {
      var ci = -1;
      for (var i2 = 0; i2 < q.choices.length; i2++) {
        var c2 = q.choices[i2];
        var match = q.special === 'sentence' ? (c2.label === q.data.blank)
          : q.special === 'merge' ? false
            : (c2.label === (q.special === 'order' ? q.word : (q.kind === 'jamo' ? q.word : (q.kind === 'vowel' ? q.word : q.word))));
        if (match) { ci = i2; break; }
      }
      q.cIdx = ci < 0 ? 0 : ci;
    }
    /* 정답 위치 편중 방지 */
    if (q.choices.length > 1) {
      var want = rnd(q.choices.length);
      if (want !== q.cIdx) {
        var tmp = q.choices[want]; q.choices[want] = q.choices[q.cIdx]; q.choices[q.cIdx] = tmp;
      }
      q.cIdx = want;
      var cc = q.choices[q.cIdx];
      /* 자리 바꾼 뒤 정답이 맞는지 검증 */
      var okMatch = q.special === 'sentence' ? (cc.label === q.data.blank) : (cc.label === q.word);
      if (!okMatch) {
        for (var j3 = 0; j3 < q.choices.length; j3++) {
          var cc2 = q.choices[j3];
          if (q.special === 'sentence' ? cc2.label === q.data.blank : cc2.label === q.word) { q.cIdx = j3; break; }
        }
      }
    }
    q.qid = ++QN;
    return q;
  }

  /* 가족 미션 문제 (PATCH 11.6) — 이름에서 한 글자 찾기 */
  function makeFamilyQuestion(it) {
    var word = it.word;
    var chars = D.syllables(word);
    var at = (it.at != null && it.at < chars.length) ? it.at : rnd(chars.length);
    var missing = chars[at];
    var q = {
      v2: true, type: 'D', stage: it.stage || 6, kind: 'word', id: 'W:' + word, word: word,
      img: '', tts: hasTTSOf(word) ? word : null, prompt: '',
      bigWord: chars.map(function (c, i) { return i === at ? '□' : c; }).join(''),
      special: '', data: { at: at, chars: chars.slice(), missing: missing },
      choices: [], cIdx: 0, attempts: 0, hints: 0, dropped: 0, locked: false, wrongs: [], heart: 0,
      family: true, ms: now(), qid: ++QN
    };
    q.prompt = '‘' + word + '’ 이름을 완성해 줘!';
    var opts = [missing];
    D.syllables(word).forEach(function (c) { if (c !== missing && opts.length < 4 && opts.indexOf(c) < 0) opts.push(c); });
    ['가','나','모','미','수','사','도','리'].forEach(function (c) { if (opts.length < 4 && opts.indexOf(c) < 0) opts.push(c); });
    q.choices = shuffled(opts).map(function (x) { return { label: x }; });
    q.cIdx = q.choices.map(function (c) { return c.label; }).indexOf(missing);
    if (q.cIdx < 0) q.cIdx = 0;
    return q;
  }
  function hasTTSOf(k) { return !!(H && H.hasTTS(k)); }
  /* 받침 유무로 조사 고르기 — 규칙은 v2_data.js 한 곳에 있다 (자모 'ㅁ'은 '미음'으로 판단) */
  function josa(word, withJong, withoutJong) {
    if (PKV2.josa) return PKV2.josa(word, withJong, withoutJong);
    var s = String(word || '');
    if (!s.length) return withoutJong;
    var c = s.charCodeAt(s.length - 1);
    if (c >= 0x3131 && c <= 0x314E) return withJong;
    if (c >= 0x314F && c <= 0x3163) return withoutJong;
    if (c < 0xAC00 || c > 0xD7A3) return withoutJong;
    return ((c - 0xAC00) % 28) ? withJong : withoutJong;
  }
  function josaPart(word, withJong, withoutJong) {
    if (PKV2.josaPart) return PKV2.josaPart(word, withJong, withoutJong);
    var s = String(word == null ? '' : word);
    var c = s.length ? s.charCodeAt(s.length - 1) : 0;
    var jong = (c >= 0xAC00 && c <= 0xD7A3) ? ((c - 0xAC00) % 28) !== 0
      : (c >= 0x3131 && c <= 0x314E) ? true : false;
    return jong ? withJong : withoutJong;
  }

  /* 보기 안전망 — 정답이 빠졌거나 보기가 4개 미만이면 채워 넣는다.
     어떤 경우에도 "빈 화면/정답 없는 문제"가 나오지 않게 하는 방어 코드. */
  function sanitize(q) {
    if (!q) return q;
    if (q.special === 'merge' || q.special === 'order' || q.special === 'read') return q;
    if (!q.choices) q.choices = [];
    /* 정답 글자: 문장은 빈칸, 빠진 글자 문제는 그 글자, 나머지는 낱말 */
    var target = q.special === 'sentence' ? (q.data && q.data.blank)
      : (q.type === 'D' && q.data && q.data.missing) ? q.data.missing
        : q.word;
    function at(lbl) { for (var i = 0; i < q.choices.length; i++) if (q.choices[i].label === lbl) return i; return -1; }
    /* 같은 보기 중복 제거 */
    var seen = {}, uniq = [];
    for (var u = 0; u < q.choices.length; u++) {
      var lb = q.choices[u] && q.choices[u].label;
      if (lb == null || seen[lb]) continue;
      seen[lb] = 1; uniq.push(q.choices[u]);
    }
    q.choices = uniq;
    var ci = at(target);
    if (ci < 0 && target != null) {
      q.choices.push({ label: target, jamo: q.kind === 'jamo', vowel: q.kind === 'vowel' });
      ci = q.choices.length - 1;
    }
    /* 4개로 고정 — 정답은 절대 빼지 않는다 */
    while (q.choices.length > 4) {
      var cut = -1;
      for (var c = q.choices.length - 1; c >= 0; c--) {
        if (q.choices[c].label !== target) { cut = c; break; }
      }
      if (cut < 0) break;
      q.choices.splice(cut, 1);
    }
    var want = choiceCount(q.stage || 1);
    while (q.choices.length > want) {
      var cut0 = -1;
      for (var c0 = q.choices.length - 1; c0 >= 0; c0--) {
        if (q.choices[c0].label !== target) { cut0 = c0; break; }
      }
      if (cut0 < 0) break;
      q.choices.splice(cut0, 1);
    }
    if (q.choices.length < want) {
      var pool;
      if (q.kind === 'jamo') pool = D.JORDER.slice();
      else if (q.kind === 'vowel') pool = D.VBASIC.slice();
      else pool = (D.W6_EASY || []).concat(D.W6_MID || []).filter(hasImg);
      pool = shuffled(pool);
      for (var i2 = 0; i2 < pool.length && q.choices.length < want; i2++) {
        if (at(pool[i2]) >= 0) continue;
        q.choices.push({ label: pool[i2], jamo: q.kind === 'jamo', vowel: q.kind === 'vowel' });
      }
    }
    ci = at(target);
    if (ci >= 0) q.cIdx = ci;
    return q;
  }

  /* 합체 문제 규격 (PATCH 04) */
  function mergeSpec(it) {
    var word = it.word;
    if (word.length > 1) word = word.charAt(0);
    var sp = D.split(word) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var lvl = 4;
    if (it.stage === 3) lvl = Math.random() < 0.5 ? 1 : 2;
    else if (it.stage === 4) lvl = 2;
    else if (it.stage === 5) lvl = 3;
    else if (it.stage === 7) lvl = 6;
    else if (it.stage === 8) lvl = 4;
    return { target: word, cho: sp.cho, jung: sp.jung, jong: sp.jong, level: lvl, audioOnly: lvl === 5 };
  }
  function mergeQuestion(level, target) {
    var lv = level || 1;
    var list = D.MERGE['L' + lv] || D.MERGE.L1;
    var it0 = pick(list);
    var word = target || it0.w;
    var sp = D.split(word) || { cho: 'ㄱ', jung: 'ㅏ', jong: '' };
    var q = {
      v2: true, type: 'M', stage: lv >= 6 ? 7 : 3, kind: 'syll', id: 'S:' + word, word: word,
      special: 'merge', data: mergeSpec({ word: word, stage: lv >= 6 ? 7 : 3 }), qid: ++QN,
      attempts: 0, hints: 0, dropped: 0, locked: false, wrongs: [], heart: 0, choices: [], cIdx: 0,
      ms: now()
    };
    q.data.level = lv;
    q.data.fixedCho = it0.cho || null;
    q.data.fixedJung = it0.jung || null;
    q.data.audioOnly = lv === 5;
    q.prompt = lv === 5 ? '잘 듣고 글자를 만들어 볼까?' : ('‘' + word + '’' + (sp.jong ? '을' : '를') + ' 만들어 볼까?');
    return q;
  }

  /* 오늘의 모험 문제 계획 (PATCH 07.4 비율 · 편중 방지) */
  function buildPlan(n, stage) {
    var cur = stagePool(stage);
    var prev = prevPools(stage);
    if (stage === 2) cur = cur.filter(vowelOnly);   /* 2단계는 모음만 */
    if (!cur.length) cur = stagePool(1);
    function bucketOf(it) {
      var r = DB[itemId(it.kind, it.word)];
      if (!r || !r.n) return 'fresh';
      if (r.nr && r.nr <= now()) return 'rare';   /* 장기 복습 도래 (PATCH 07.6) */
      var L = labelOf(r);
      if (L === 'focus' || L === 'review' || r.lw) return 'rare';
      return 'rev';
    }
    var wantFresh = Math.round(n * S.ratio[0] / 100);
    var wantRev = Math.round(n * S.ratio[1] / 100);
    var wantRare = n - wantFresh - wantRev;
    var out = [], used = {};
    function take(list, k, flag) {
      list = shuffled(list);
      for (var i = 0; i < list.length && k > 0; i++) {
        var it = list[i], key = it.word;
        if (used[key]) continue;
        used[key] = 1;
        var c = {};
        for (var kk in it) c[kk] = it[kk];
        if (flag) c.review = true;
        out.push(c); k--;
      }
    }
    /* 1) 복습 대기열 */
    var due = RQ.filter(function (x) { return x.at <= now(); }).map(function (x) {
      var pool = cur.concat(prev);
      for (var i = 0; i < pool.length; i++) if (itemId(pool[i].kind, pool[i].word) === x.id) return pool[i];
      return null;
    }).filter(Boolean);
    take(due, Math.min(Math.max(wantRare, 1), due.length), true);
    /* 2) 자주 틀린 문제 */
    take(cur.filter(function (it) { return bucketOf(it) === 'rare'; }), Math.max(0, wantRare - out.length), true);
    /* 3) 복습 */
    take(cur.filter(function (it) { return bucketOf(it) === 'rev'; }), wantRev, true);
    /* 4) 새 문제 */
    take(cur.filter(function (it) { return bucketOf(it) === 'fresh'; }), wantFresh, false);
    /* 5) 부족분: 이번 단계 → 이전 단계 */
    take(cur, n - out.length, false);
    take(prev, n - out.length, false);
    if (!out.length) take(cur.length ? cur : stagePool(1), n, false);

    /* 종류 다양성: 최소 2종류 */
    var kinds = {};
    out.forEach(function (o) { kinds[o.kind] = 1; });
    if (Object.keys(kinds).length < 2 && cur.length) {
      var other = shuffled(cur.filter(function (o) { return !kinds[o.kind]; }));
      for (var oi = 0; oi < other.length && out.length; oi++) {
        var idx = out.length - 1 - oi;
        if (idx < 0) break;
        if (used[other[oi].word]) continue;
        used[out[idx].word] = 0;
        var c2 = {};
        for (var k2 in other[oi]) c2[k2] = other[oi][k2];
        c2.review = true;
        out[idx] = c2;
        used[c2.word] = 1;
      }
    }
    /* 1단계: 자음 문제 최소 2개 */
    if (stage === 1) {
      var jamoItems = stagePool(1).filter(function (o) { return o.kind === 'jamo'; });
      var jc = out.filter(function (o) { return o.kind === 'jamo'; }).length;
      for (var ji = 0; jc < 2 && ji < jamoItems.length && ji < out.length; ji++) {
        var cand = jamoItems[ji];
        if (used[cand.word]) continue;
        var pos = out.length - 1 - ji;
        if (pos < 0) break;
        used[out[pos].word] = 0;
        var cj = {};
        for (var kj in cand) cj[kj] = cand[kj];
        out[pos] = cj; used[cj.word] = 1; jc++;
      }
    }
    /* 연속 같은 낱말 방지 */
    out = shuffled(out);
    for (var k3 = 1; k3 < out.length; k3++) {
      if (out[k3].word === out[k3 - 1].word) {
        var mv = out.splice(k3, 1)[0];
        out.push(mv);
      }
    }
    /* 2단계: 쉬운 기본 모음(ㅏㅓㅗㅜㅡㅣ)을 먼저, ㅑ·ㅕ 같은 고난도 모음은 뒤에 */
    if (stage === 2) {
      var easyV = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'];
      var e0 = out.filter(function (o) { return easyV.indexOf(o.word) >= 0; });
      var h0 = out.filter(function (o) { return easyV.indexOf(o.word) < 0; });
      out = shuffled(e0).concat(shuffled(h0));
    }
    return out.slice(0, n);
  }

  /* ================= 오늘의 모험 상태 ================= */
  var AD = {
    on: false, stage: 1, n: T.adventureN, i: 0, mode: 'practice', plan: [], done: 0,
    res: { P: 0, G: 0, A: 0, L: 0, W: 0 }, words: [], t0: 0, finished: false,
    requeued: {}, lastId: '', correctPos: [], hard: 0, candy: 0, reviewed: []
  };
  function resetAD(stage, mode, n) {
    AD.on = true; AD.stage = stage; AD.mode = mode; AD.n = n || T.adventureN;
    AD.i = 0; AD.done = 0; AD.res = { P: 0, G: 0, A: 0, L: 0, W: 0 };
    AD.words = []; AD.t0 = now(); AD.finished = false; AD.requeued = {}; AD.lastId = '';
    AD.candy = 0; AD.reviewed = []; AD.letters = []; AD.hasFamily = false;
    AD.plan = buildPlan(AD.n, stage);
  }

  function makeAdv() {
    var it = AD.plan[AD.i] || { kind: 'word', word: pick(D.C1_WORDS), stage: AD.stage };
    var q = makeItemQuestion(it);
    /* 안전망: 2단계 모음 탐험에서는 자음·낱말 문제가 절대 나오지 않는다 */
    if (AD.stage === 2 && !(q && (q.kind === 'vowel' || q.type === 'V1' || q.type === 'V2'))) {
      q = makeItemQuestion({ kind: 'vowel', word: pick(D.VBASIC), stage: 2 });
    }
    return q;
  }
  function setWordPlay(t) { S.wordPlay = t || ''; saveSet(); }
  /* 최근에 낸 문제는 다시 내지 않는다 — 같은 낱말만 반복 출제되던 문제 방지 */
  var RECENT_FREE = [];
  function resetFreeRecent() { RECENT_FREE.length = 0; }
  function freshItem(pool2, want) {
    var usable = [], i, it;
    for (i = 0; i < pool2.length; i++) {
      it = pool2[i];
      if (!it || !it.word) continue;
      if ((want === 'D' || want === 'E') && D.syllables(it.word).length < 2) continue;
      if ((want === 'A' || want === 'C' || want === 'B') && !hasImg(it.word)) continue;
      usable.push(it);
    }
    if (!usable.length) usable = pool2.slice();
    /* 풀의 절반(최대 8개)은 쉬게 두고, 나머지에서만 뽑는다 → 한 바퀴 돌면 전부 다시 후보 */
    var keepN = Math.min(8, Math.max(2, Math.floor(usable.length / 2)));
    var recent = RECENT_FREE.slice(-keepN);
    var left = [];
    for (i = 0; i < usable.length; i++) {
      if (recent.indexOf(itemId(usable[i].kind, usable[i].word)) < 0) left.push(usable[i]);
    }
    if (!left.length) { RECENT_FREE.length = 0; left = usable; }
    var got = pick(left);
    RECENT_FREE.push(itemId(got.kind, got.word));
    if (RECENT_FREE.length > 24) RECENT_FREE.shift();
    return got;
  }
  /* plain=true 이면 낱말 놀이 세부 모드(wordPlay)를 무시한다 — 체육관은 여러 유형을 섞어 낸다 */
  function makeFree(mode, plain) {
    if (!H) return null;
    /* 자음 탐험 — 자음 이름/소리를 듣고 찾기 (그림 낱말 문제는 섞지 않는다) */
    if (mode === 'cons') {
      return makeItemQuestion({ kind: 'jamo', word: pick(D.JORDER), stage: 1, type: 'J1' });
    }
    /* 모음 탐험 — 모음 소리·모양 찾기 */
    if (mode === 'vow') {
      var vv = pick(D.VBASIC);
      return makeItemQuestion({ kind: 'vowel', word: vv, stage: 2, type: Math.random() < 0.3 ? 'V2' : 'V1' });
    }
    if (mode === 'jamo') {
      return makeItemQuestion({ kind: 'jamo', word: pick(D.JORDER), stage: 1, type: 'J1' });
    }
    /* 낱말 놀이 — 그림이 있는 낱말 전체를 문제 가짓수로 쓴다 (2026-12-17) */
    var pool2 = imgItems();
    if (!pool2.length) pool2 = stagePool(6);
    /* 낱말 놀이 세부 모드(그림·읽기·빈칸·순서·듣기) */
    var want = plain ? '' : (S.wordPlay || '');
    var pickIt = freshItem(pool2, want);
    if (want) {
      return makeItemQuestion({ kind: 'word', word: pickIt.word, stage: 6, type: want, noimg: pickIt.noimg });
    }
    return makeItemQuestion(pickIt);
  }


  /* ================= 힌트 · 하나 지우기 (PATCH 06.7) ================= */
  function hint(q) {
    if (!q || q.locked) return;
    var target = q.special === 'sentence' ? q.data.blank : q.word;
    q.hints++;
    /* 자모·모음 문제는 한 글자 — D.syllables()에는 빈 배열이므로 '글자 0개야!'가 나오지 않게 */
    var chars = (q.kind === 'jamo' || q.kind === 'vowel' || q.special === 'merge') ? [target] : D.syllables(target);
    if (!chars.length && target) chars = [target];
    if (q.hints === 1) {
      /* 그림 다시 보기 · 문제 음성 · 글자 수 */
      if (q.img) {
        var im = $('wimg');
        if (im) { im.src = q.img; im.style.display = ''; var wc = $('wcard'); if (wc) wc.classList.remove('noimg'); }
      }
      speakQ(q);
      /* 첫소리·자모·모음 문제는 '글자 1개'라는 말이 뜻이 모호하다 → 무엇을 들을지 바로 알려 준다 */
      if (q.type === 'JC' || q.kind === 'jamo' || q.kind === 'vowel') showTip('첫 소리를 잘 들어 봐!');
      else showTip('글자 ' + chars.length + '개야! 소리를 잘 들어 봐.');
      playSeq(['v2.ph.listen_careful']);
    } else if (q.hints === 2) {
      var v = $('v2q');
      if (v && chars.length) {
        v.hidden = false;
        v.innerHTML = '<div class="v2bigword">' + chars[0] + ' ' + chars.slice(1).map(function () { return '□'; }).join(' ') + '</div>';
      }
      showTip('첫 글자는 ‘' + chars[0] + '’야!');
      var k = hasTTSOf(chars[0]) ? chars[0] : 'v2.syl.' + chars[0];
      playSeq(['v2.ph.first_is', k]);
    } else {
      markCorrect(q);
      showTip('이번엔 이 칸을 눌러봐!');
    }
    q.locked = false;
  }
  function drop(q) {
    if (!q || q.locked || !q.choices || q.choices.length < 3) return;
    var box = $('choices');
    if (!box) return;
    var btns = box.children, cand = [];
    for (var i = 0; i < q.choices.length; i++) {
      if (i !== q.cIdx && btns[i] && !btns[i].disabled) cand.push(i);
    }
    if (!cand.length) return;
    var k = pick(cand);
    btns[k].classList.add('gone');
    btns[k].disabled = true;
    q.dropped++; q.hints++;
    var bd0 = $('btn-drop'); if (bd0) bd0.disabled = true;
    toast('하나 지웠어!');
    var remain = 0;
    for (var j = 0; j < q.choices.length; j++) if (btns[j] && !btns[j].disabled) remain++;
    if (remain <= 1) { markCorrect(q); showTip('남은 칸을 눌러봐!'); }
    q.locked = false;
  }

  /* ================= 화면 그리기 ================= */
  function clearPanels() {
    var v = $('v2q'), pl = $('play');
    hideNextQ();
    var tt0 = $('qbar-title'); if (tt0) tt0.textContent = '';
    if (v) { v.hidden = true; v.innerHTML = ''; }
    if (pl) pl.classList.remove('v2nocard', 'v2mgmode', 'v2hidecard', 'v2readmode', 'v2nospk', 'v2listen', 'v2listen-sm');
    var wl0 = $('wlisten'); if (wl0) wl0.hidden = true;
    var wc = $('wcard'); if (wc) wc.classList.remove('v2big', 'v2imgpick');
    var img = $('wimg'); if (img) { img.style.display = ''; img.removeAttribute('src'); }
  }
  /* 상단 헤더 제목 — 아스트라처럼 한글 제목으로 통일 (2026-12-14) */
  function titleOf(q) {
    if (q.special === 'merge') {
      var lv = (q.data && q.data.level) || 1;
      if (lv === 6) return '받침을 붙여요';
      if (lv === 2) return '모음을 찾아요';
      if (lv === 3) return '자음을 찾아요';
      if (lv === 5) return '소리를 듣고 만들어요';
      return '글자를 만들어요';
    }
    if (q.special === 'sentence') return '문장을 읽어요';
    if (q.special === 'order') return '순서를 맞춰요';
    if (q.special === 'read') return '스스로 읽어 봐요';
    switch (q.type) {
      case 'JC': return '첫소리를 찾아요';
      case 'J1': return '자음을 찾아요';
      case 'V1': case 'V2': return '모음을 찾아요';
      case 'A': return '그림의 이름을 찾아요';
      case 'B': return '소리를 듣고 골라요';
      case 'C': case 'F': return '글자를 읽고 골라요';
      case 'D': return '빈칸을 채워요';
      case 'E': return '순서를 맞춰요';
      case 'G': return '스스로 읽어 봐요';
    }
    return '한글 놀이';
  }

  function render(q, voiceNow) {
    clearPanels();
    var ttl = $('qbar-title');
    if (ttl) ttl.textContent = titleOf(q);
    var box = $('choices'), card = $('wcard'), img = $('wimg'), hint = $('qhint');
    box.innerHTML = '';
    /* 보기 3개: 글자가 짧으면 한 줄 3칸, 길면 위 2개 + 가운데 정렬 1개 (빈 칸 테두리가 남지 않게) */
    var threeCls = '';
    if (q.choices.length === 3) {
      var shortAll = true;
      for (var sc0 = 0; sc0 < q.choices.length; sc0++) {
        var cl0 = String((q.choices[sc0] && q.choices[sc0].label) || '');
        if (cl0.length > 3 || q.choices[sc0].img) { shortAll = false; break; }
      }
      threeCls = ' three' + (shortAll ? ' three3' : '');
    }
    box.className = 'choices v2' + (q.choices.length === 2 ? ' two' : threeCls);
    if (hint) { hint.hidden = true; hint.textContent = ''; hint.style.fontSize = ''; }
    card.classList.remove('noimg', 'v2big', 'v2imgpick', 'v2hideimg');
    paintDots();
    /* 듣기형(소리 듣고 고르기·그림 없는 빈칸): 빈 그림 자리를 큼직한 듣기 안내로 채운다 (PATCH 16) */
    var listenMode = (q.type === 'B') || (q.type === 'D' && !q.img);
    var plp = $('play');
    if (plp) {
      plp.classList.toggle('v2prac', S.mode === 'practice');
      plp.classList.toggle('v2ja', q.type === 'J1' || q.type === 'V1' || q.type === 'V2' || q.type === 'JC');
      /* 읽기 문제(C·F·G): 안내 문구 + 큰 낱말을 '다시 듣기' 위에 크게 */
      plp.classList.toggle('v2readmode', q.type === 'C' || q.type === 'F' || q.type === 'G');
      /* G(스스로 읽기)는 패널 안에 '들어보기'가 있어 큰 다시 듣기를 겹치지 않게 숨긴다 */
      plp.classList.toggle('v2nospk', q.special === 'read');
    }

    if (q.special === 'merge') {
      var pl0 = $('play'); if (pl0) pl0.classList.add('v2mgmode');
      PKV2.merge.render(q); H.startTimer(); return;
    }
    if (q.special === 'sentence') { renderSentence(q); }
    else if (q.special === 'order') { renderOrder(q); }
    else if (q.special === 'read') { renderRead(q); }
    if (q.special) {
      var pl2 = $('play');
      if (pl2) pl2.classList.add('v2nocard');
      H.startTimer();
      autoSpeak(q, voiceNow);
      return;
    }

    /* 문제 패널(안내 문구·큰 글자) */
    var v = $('v2q');
    var panel = '';
    if (q.prompt) panel += '<div class="v2prompt">' + q.prompt + '</div>';
    if (q.type === 'C' || q.type === 'F') panel += '<div class="v2bigword">' + (q.bigWord || q.word) + '</div>';
    if (q.type === 'D') panel += '<div class="v2bigword">' + q.bigWord + '</div>';
    if (panel && v) { v.hidden = false; v.innerHTML = panel; }

    /* 그림 카드 */
    var showImg = (q.type === 'A' || q.type === 'B' || q.type === 'D' || q.type === 'JC') && q.img;
    /* 소리 듣고 찾기(B)·읽기(C/F/G)는 그림을 일부러 감춘다 → 빈 카드 자국도 없앤다
       (B는 빈 자리에 듣기 안내를 세우므로 카드는 남긴다) */
    var cardHidden = !listenMode && (!showImg || q.type === 'C' || q.type === 'F' || q.type === 'G');
    if (plp) {
      plp.classList.toggle('v2hidecard', cardHidden);
      plp.classList.toggle('v2listen', listenMode && !cardHidden);
      plp.classList.toggle('v2listen-sm', listenMode && !cardHidden && q.type === 'D');
    }
    var wl = $('wlisten');
    if (wl) {
      wl.hidden = !(listenMode && !cardHidden);
      if (!wl.hidden) {
        var wlt = $('wlisten-txt'), wls = $('wlisten-sub'), wlm = $('wlisten-mon');
        if (wlt) wlt.textContent = (q.type === 'D') ? '빈칸에 들어갈 소리를 들어 봐!' : '소리를 잘 들어 봐!';
        if (wls) wls.textContent = (q.type === 'D') ? '귀를 쫑긋! 다시 듣기를 눌러도 돼' : '어떤 낱말인지 귀를 쫑긋!';
        if (wlm) {
          try {
            var am = H.allyImg ? H.allyImg() : '';
            if (am) { wlm.src = am; wlm.hidden = false; } else { wlm.hidden = true; }
          } catch (e) { wlm.hidden = true; }
        }
      }
    }
    if (q.type === 'B' || q.type === 'C' || q.type === 'F' || q.type === 'G' || ((q.type === 'D' || q.type === 'JC') && !q.img)) {
      img.style.display = 'none'; img.removeAttribute('src');
      card.classList.add('noimg');
    } else if (showImg) {
      img.onerror = function () { if (H && H.imgFail) H.imgFail(q); };
      img.src = q.img; img.style.display = '';
    } else {
      img.style.display = 'none';
      card.classList.add('noimg');
    }

    for (var i = 0; i < q.choices.length; i++) {
      (function (idx) {
        var c = q.choices[idx];
        var b = document.createElement('button');
        b.className = 'choice v2c' + (c.jamo ? ' ja' : '') + (c.pickImg ? ' imgpick' : '');
        if (c.img) {
          b.innerHTML = '<img src="' + c.img + '" alt="">';
          var im2 = b.querySelector('img');
          if (im2) im2.onerror = function () { if (H && H.imgFail) H.imgFail(q); };
        }
        else b.innerHTML = '<span class="cl">' + c.label + '</span>';
        b.addEventListener('click', function () { answer(q, idx); }, false);
        box.appendChild(b);
      })(i);
    }
    fitChoices(box);
    H.startTimer();
    autoSpeak(q, voiceNow);
  }

  /* 긴 낱말은 칸에 맞게 글자를 줄여 자동 조절 (PATCH 01.4 · 4차 보강)
     글꼴이 무엇이든(Jua·기기 기본) 카드 밖으로 삐져나오지 않도록
     실제 글자 폭을 재서 크기를 정하고, 너무 작아지면 3칸 → 2+1 배치로 넘긴다. */
  var _mc = null;
  function measureFit(lab, inner, cur) {
    try {
      if (!_mc) _mc = document.createElement('canvas').getContext('2d');
      var cs = getComputedStyle(lab);
      _mc.font = '100px ' + (cs.fontFamily || 'sans-serif');
      var w100 = _mc.measureText(String(lab.textContent || '')).width;
      if (!w100) return cur;
      var ideal = Math.floor((inner * 100) / w100);
      return Math.min(cur, ideal);
    } catch (e) { return cur; }
  }
  function fitChoices(box) {
    var items = Array.prototype.slice.call(box.children);
    var smallest = 99;
    items.forEach(function (b) {
      var lab = b.querySelector('.cl');
      if (!lab) return;
      var inner = b.clientWidth - 10;          /* 좌우 여백 2px + 테두리 + 6px 여유 */
      if (inner <= 0) { smallest = 0; return; }
      var fs = parseFloat(getComputedStyle(lab).fontSize) || 30;
      fs = measureFit(lab, inner, fs);
      /* 실측 폭으로 한 번 더 확인 (세밀한 글꼴 차이 대비) */
      var guard = 0;
      lab.style.fontSize = fs + 'px';
      while ((lab.scrollWidth > b.clientWidth - 8) && fs > 12 && guard < 24) {
        fs -= 1; lab.style.fontSize = fs + 'px'; guard++;
      }
      if (fs < smallest) smallest = fs;
    });
    /* 3칸 배치에서 글자가 너무 작아지면 위 2개 + 가운데 1개로 넘긴다 */
    if (smallest < 17 && box.classList.contains('three3') && items.length === 3) {
      box.classList.remove('three3');
      items.forEach(function (b) {
        var lab = b.querySelector('.cl');
        if (lab) lab.style.fontSize = '';
      });
      fitChoices(box);
    }
  }

  function speakQ(q) {
    if (!H) return;
    if (q.special === 'merge') { if (!q.data.audioOnly) play(sylTTS(q.data.target) || ttsOf(q.data.target)); return; }
    /* 문장 빈칸: ‘수…이…가…어…요’처럼 끊지 않고 문장 통째 음성을 한 번에 재생 */
    if (q.special === 'sentence') {
      if (!(PKV2.voice && PKV2.voice.saySentence(q))) playSeq([ttsOf('v2.ph.listen_word')]);
      return;
    }
    if (q.type === 'B') { if (q.tts) play(q.tts); else sayWord(q.word); return; }
    if (q.type === 'JC') { if (q.tts) play(q.tts); else sayWord(q.prompt); return; }
    if (q.type === 'C' || q.type === 'F' || q.type === 'G') return; /* 정답 음성 먼저 재생 금지 */
    if (q.tts) play(q.tts);
    else if (q.type === 'J1') jamoSay(q.word, q.askName);
    else if (q.type === 'V1' || q.type === 'V2') play('v2.vow.' + q.word);
    else if (q.type === 'D') { /* 읽기 문제: 정답 음성을 먼저 들려주지 않는다 */ }
  }

  /* 문제 음성은 게임 방법 안내(인트로)가 끝난 뒤에 재생한다 */
  function autoSpeak(q, voiceNow) {
    if (!H) return;
    if (voiceNow) { speakQ(q); return; }
    setTimeout(function () {
      if (H.getQ() !== q) return;
      if (PKV2.voice && PKV2.voice.whenFree) {
        PKV2.voice.whenFree(function () { if (H.getQ() === q) speakQ(q); });
      } else speakQ(q);
    }, 320);
  }

  /* 문장 문제 */
  function renderSentence(q) {
    var v = $('v2q'); if (!v) return;
    v.hidden = false;
    var sen = q.data;
    var html = '<div class="v2sent">' + (q.img ? '<img src="' + q.img + '" alt="">' : '<div class="noimg">💬</div>') +
      '<div class="stxt">' + sen.s.replace(sen.blank, '<span class="blank">□</span>') + '</div></div>';
    html += '<div class="v2hintline">빈칸에 들어갈 말을 골라볼까?</div>';
    v.innerHTML = html;
    var box = $('choices');
    for (var i = 0; i < q.choices.length; i++) {
      (function (idx) {
        var b = document.createElement('button');
        b.className = 'choice v2c wide';
        b.textContent = q.choices[idx].label;
        b.addEventListener('click', function () { answer(q, idx); }, false);
        box.appendChild(b);
      })(i);
    }
  }
  function renderOrder(q) {
    var v = $('v2q'); if (!v) return;
    v.hidden = false;
    var pieces = q.data.pieces;
    var html = '<div class="v2ordertop">' + (q.img ? '<img src="' + q.img + '" alt="">' : '') +
      '<div class="v2orderword" id="v2ow"></div></div>' +
      '<div class="v2ordertray" id="v2otray"></div>' +
      '<div class="v2hintline">글자를 순서대로 눌러 낱말을 만들어봐</div>';
    v.innerHTML = html;
    paintOrder(q);
  }
  function paintOrder(q) {
    var ow = $('v2ow'), tray = $('v2otray');
    if (!ow || !tray) return;
    var slots = '';
    for (var i = 0; i < q.data.len; i++) {
      var has0 = !!(q.placed && q.placed[i]);
      slots += '<span class="oslot' + (has0 ? ' on' : '') + '">' + (has0 ? q.placed[i] : '<i class="ph">□</i>') + '</span>';
    }
    ow.innerHTML = slots;
    var html = '';
    for (var k = 0; k < q.data.pieces.length; k++) {
      var p = q.data.pieces[k];
      html += '<button class="opiece' + (p.used ? ' used' : '') + '" data-p="' + k + '"' + (p.used ? ' disabled' : '') + '>' + p.c + '</button>';
    }
    tray.innerHTML = html;
    Array.prototype.forEach.call(tray.querySelectorAll('.opiece'), function (b) {
      b.addEventListener('click', function () { orderTap(q, Number(b.getAttribute('data-p'))); }, false);
    });
  }
  function orderTap(q, k) {
    if (q.locked) return;
    var p = q.data.pieces[k];
    if (!p || p.used) return;
    if (!q.placed) q.placed = [];
    var need = q.data.chars[q.placed.length];
    if (p.c === need) {
      q.placed.push(p.c); p.used = true;
      play(sylTTS(p.c));
      paintOrder(q);
      if (q.placed.length >= q.data.len) success(q);
    } else {
      wrong(q, -1, p.c);
    }
  }
  function renderRead(q) {
    var v = $('v2q'); if (!v) return;
    v.hidden = false;
    var html = '<div class="v2read">' + (q.img ? '<img src="' + q.img + '" alt="">' : '') +
      '<div class="v2readword">' + q.word + '</div></div>' +
      '<div class="v2row2">' +
      '<button class="v2btn" id="v2read-listen">🔊 들어보기</button>' +
      '<button class="v2btn ok" id="v2read-ok">✅ 읽었어요</button>' +
      '<button class="v2btn ghost" id="v2read-again">🔁 다시</button></div>' +
      '<div class="v2hintline" id="v2readline">소리 내어 읽어보고 ‘읽었어요’를 눌러줘</div>';
    v.innerHTML = html;
    var listen = $('v2read-listen'), ok = $('v2read-ok'), again = $('v2read-again');
    if (listen) listen.addEventListener('click', function () {
      if (q.locked) return;
      q.hints++; q.listened = true;
      sayWord(q.word);
      var l = $('v2readline'); if (l) l.textContent = '이렇게 읽어. 따라 읽어볼까?';
    }, false);
    if (again) again.addEventListener('click', function () { H.ask(); }, false);
    if (ok) ok.addEventListener('click', function () { success(q); }, false);
  }

  function paintDots() {
    var d = $('v2dots');
    if (!d) return;
    if (!AD.on) { d.hidden = true; return; }
    d.hidden = false;
    var html = '';
    for (var i = 0; i < AD.n; i++) html += '<i class="' + (i < AD.done ? 'on' : '') + '"></i>';
    d.innerHTML = html;
  }

  /* ================= 정답·오답 ================= */
  function answer(q, idx) {
    if (!q || q.locked) return;
    if (q.special === 'merge') { PKV2.merge.answer(q, idx); return; }
    var ch = q.choices[idx];
    if (!ch || ch.disabled) return;
    if (idx === q.cIdx) success(q, ch);
    else wrong(q, idx);
  }
  function success(q, ch) {
    q.locked = true;
    var tier = q.follow ? 'LEARNING'
      : (q.hints > 0 || q.dropped > 0 || q.attempts >= 3) ? 'ASSISTED'
        : q.attempts === 0 ? 'PERFECT' : 'GOOD';
    finish(q, tier);
  }
  function finish(q, tier) {
    var box = $('choices');
    if (box) {
      var btns = box.children;
      for (var i = 0; i < btns.length; i++) {
        var c = q.choices[i];
        if (!c) continue;
        if (i === q.cIdx) btns[i].classList.add('ok');
        else if (!btns[i].disabled) btns[i].classList.add('dim');
      }
    }
    var ms = now() - (q.ms || now());
    var r = putJudgment(q.id, q.kind, tier, ms, { type: q.type, stage: q.stage, hint: q.hints });
    areaStat(areaOf(q), tier === 'PERFECT' || tier === 'GOOD');
    if (tier === 'PERFECT' || tier === 'GOOD') {
      dequeueReview(q.id);
      if (AD.on && AD.words.indexOf(q.word) < 0) AD.words.push(q.word);
      if (AD.on && AD.letters) { /* 오늘 배운 글자 */ }
      if (AD.on) { recordADLetters(q); }
    }
    /* 혼동 기록은 오답 시에만 */
    var txt = praise(tier);
    if (H) H.v2Correct(tier, { q: q, text: txt });
    /* 문장 문제는 맞힌 뒤 빈칸을 정답으로 채워 완성문장을 보여 준다
       (다음 문제 음성과 겹치지 않게 소리는 내지 않고, '다시 듣기'로 읽어 준다) */
    if (q.special === 'sentence' && q.data && q.data.blank) {
      var st = document.querySelector('#v2q .stxt');
      if (st) st.innerHTML = '<span class="done">' + q.data.s + '</span>';
    }
  }
  function areaOf(q) {
    if (q.kind === 'jamo') return 'ja';
    if (q.kind === 'vowel') return 'vo';
    if (q.type === 'M') return 'mg';
    if (q.type === 'S') return 'sen';
    if (q.type === 'B') return 'snd';
    if (q.type === 'C' || q.type === 'F' || q.type === 'G') return 'rd';
    if (q.type === 'A') return 'pic';
    if (q.type === 'D' || q.type === 'E') return q.stage >= 7 ? 'bt' : 'rd';
    return 'pic';
  }
  function recordADLetters(q) {
    if (!AD.letters) AD.letters = [];
    var list = D.syllables(q.word || '');
    list.forEach(function (c) {
      if (AD.letters.indexOf(c) < 0) AD.letters.push(c);
    });
    var id = itemId(q.kind, q.word);
    rec(id, q.kind).stage = q.stage;
    saveDB();
  }

  /* 오답 (PATCH 06 단계별 교정) */
  function wrong(q, idx, customLabel) {
    if (!q || q.locked) return;
    q.attempts++;
    q.hadWrong = true;
    var chosen = idx >= 0 && q.choices[idx] ? q.choices[idx] : null;
    var pickedLabel = chosen ? chosen.label : (customLabel || '');
    var target = q.special === 'sentence' ? q.data.blank : q.word;
    var box = $('choices');
    var btns = box ? box.children : [];
    if (chosen && btns[idx]) {
      btns[idx].classList.add('no');
      btns[idx].disabled = true;
      btns[idx].setAttribute('aria-disabled', 'true');
    }
    /* 혼동 기록 */
    if (pickedLabel && pickedLabel !== target) addConf(target, pickedLabel, q.kind);
    if (AD.on) { AD.res.W++; }
    var remain = 0;
    for (var i = 0; i < q.choices.length; i++) {
      var b = btns[i];
      if (b && !b.disabled) remain++;
    }
    var r = rec(q.id, q.kind);
    putJudgment(q.id, q.kind, 'X', now() - (q.ms || now()), { type: q.type, stage: q.stage });
    areaStat(areaOf(q), false);

    var tips = ['v2.ph.retry_ok', 'v2.ph.think_more', 'v2.ph.almost', 'v2.ph.can_find'];
    var said = '';
    if (q.attempts === 1) {
      /* 1차: 누른 글자 이름만 말하지 않고 정답 글자와 연결해 설명한다 */
      var jp = D.JNAME, vp = D.VNAME;
      if (q.type === 'JC' && q.data && q.data.word) {
        var wp = q.data.word;
        said = '‘' + pickedLabel + '’' + josaPart(pickedLabel, '이라고', '라고') + ' 읽어.'
          + ' ‘' + wp + '’' + josaPart(wp, '은', '는') + ' ‘' + target + '’ 소리로 시작해!';
      } else if (q.kind === 'jamo' || q.kind === 'vowel') {
        var nameOf = q.kind === 'jamo' ? jp : vp;
        var pn = nameOf[pickedLabel] || '';
        var tn = nameOf[target] || '';
        said = '‘' + pickedLabel + '’' + josaPart(pickedLabel, '이라고', '라고') + ' 읽어.'
          + (pn ? ' ‘' + pn + '’ 소리야.' : '')
          + ' 정답은 ‘' + target + '’!' + (tn ? ' ‘' + tn + '’ 소리야.' : '');
      } else {
        var syls = D.syllables(pickedLabel).join(', ');
        said = '‘' + pickedLabel + '’라고 읽어. ' + (syls ? syls + '!' : '');
      }
      sayPicked(pickedLabel);
    } else if (q.attempts === 2) {
      var t0 = D.syllables(target)[0], p0 = D.syllables(pickedLabel)[0];
      if (q.kind === 'vowel' || q.kind === 'jamo') {
        said = vowelDirection(q) || '모양을 다시 살펴볼까?';
        playSeq([pick(tips)]);
      } else if (t0 && p0 && t0 === p0) {
        said = '앞 글자는 둘 다 ‘' + t0 + '’네. 뒤에 있는 글자를 살펴볼까?';
        playSeq(['v2.ph.both_front']);
      } else if (t0) {
        said = '첫 글자는 ‘' + t0 + '’야!';
        playSeq(['v2.ph.first_is', sylTTS(t0) || 'v2.ph.next_q']);
      } else {
        said = pick(['다시 한번 살펴볼까?', '모양을 잘 보고 골라보자!']);
        playSeq([pick(tips)]);
      }
    } else {
      /* 3차부터는 정답 칸을 살짝 비춰 준다 — 화면을 가리는 패널 없이 바로 터치 */
      said = '이번엔 이 칸을 눌러봐!';
      markCorrect(q);
      playSeq([ttsOf(target) || 'v2.ph.together']);
    }
    if (remain <= 1) markCorrect(q);
    /* 어떤 경우에도 풀어 둔다 — 남은 보기를 바로 다시 터치할 수 있게 */
    q.locked = false; q.followWait = false;
    showTip(said || pick(['다시 해볼까?']));
    if (H) H.v2Wrong(q, { out: false, attempts: q.attempts });
  }
  function showTip(t, ms) {
    var e = $('v2tip');
    if (!e) return;
    e.textContent = t;
    e.hidden = false;
    setTimeout(function () { if (e.textContent === t) e.hidden = true; }, ms || 3400);
  }
  function vowelDirection(q) {
    if (q.kind !== 'vowel') return '';
    var pair = null;
    D.VPAIRS.forEach(function (p) { if (p.indexOf(q.word) >= 0) pair = p; });
    if (!pair) return '';
    return D.VDIR[q.word] + '. ' + D.VDIR[pair[0] === q.word ? pair[1] : pair[0]] + '.';
  }
  /* 정답 칸을 살짝 비춰 준다 (잠그지 않고 터치만 유도) */
  function markCorrect(q) {
    if (!q || !q.choices || q.cIdx == null) return;
    var box = $('choices');
    if (!box) return;
    for (var i = 0; i < box.children.length; i++) {
      var b = box.children[i];
      if (i === q.cIdx) { b.classList.add('ans'); b.disabled = false; }
      else if (!b.disabled) b.classList.add('dim');
    }
  }

  function sayPicked(label) {
    if (!label || !H) return;
    var whole = ttsOf(label);
    if (whole) { playSeq(['v2.ph.this_is', whole]); return; }
    var chars = D.syllables(label);
    var seq = ['v2.ph.this_is'];
    if (chars.length) {
      chars.forEach(function (c) { var k = sylTTS(c); if (k) seq.push(k); });
      seq.push('v2.ph.read_as');
    } else if (H.hasTTS(label)) seq.push(label);
    playSeq(seq);
  }

  function showCompare(q, pickedLabel) {
    q.locked = false;
    var v = $('v2q');
    if (!v) return;
    v.hidden = false;
    var target = q.special === 'sentence' ? q.data.blank : q.word;
    var common = [];
    var a = D.syllables(target), b = D.syllables(pickedLabel);
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) common.push(a[i]);
    function cells(word) {
      var out = '';
      var chars = D.syllables(word);
      for (var i = 0; i < chars.length; i++) {
        var isCommon = common.indexOf(chars[i]) >= 0;
        out += '<span class="' + (isCommon ? 'same' : 'diff') + '">' + chars[i] + '</span>';
      }
      return out;
    }
    var html = '<div class="v2cmp">' +
      '<div class="ccard"><div class="cimg">' + (q.img ? '<img src="' + q.img + '" alt="">' : '🧩') + '</div><div class="cword">' + cells(target) + '</div><div class="clbl">정답</div></div>' +
      '<div class="ccard"><div class="cimg">✏️</div><div class="cword">' + cells(pickedLabel) + '</div><div class="clbl">내가 고른 것</div></div>' +
      '</div>' +
      '<div class="v2hintline">‘' + target + '’를 한 번 따라 눌러봐</div>' +
      '<button class="v2btn ok wide" id="v2follow">👆 ‘' + target + '’ 따라 선택</button>';
    v.innerHTML = html;
    var fb = $('v2follow');
    if (fb) fb.addEventListener('click', function () {
      q.follow = true;
      playSeq([ttsOf(target) || 'v2.ph.together']);
      success(q);
    }, false);
    playSeq([ttsOf(target) || 'v2.ph.together']);
    var box = $('choices');
    if (box) Array.prototype.forEach.call(box.children, function (b, i) {
      /* 정답 보기는 그대로 눌러서 맞힐 수 있게 둔다 (틀린 보기만 잠근다) */
      if (i === q.cIdx) { b.disabled = false; b.classList.remove('dim'); b.classList.add('ans'); }
      else { b.disabled = true; b.classList.add('dim'); }
    });
  }

  function timeout(q) {
    if (!q || q.locked || q.timedOut) return;
    q.attempts++;
    q.timedOut = true;
    q.locked = true;
    q.solved = true;
    putJudgment(q.id, q.kind, 'X', (H.getLimit() || 20) * 1000, { type: q.type, stage: q.stage });
    areaStat(areaOf(q), false);
    /* 정답을 보여 주고 보기를 모두 잠근다 — 시간 초과 뒤에 정답을 눌러 사탕·데미지가 들어가지 않게 */
    var target = q.special === 'sentence' ? ((q.data && q.data.blank) || q.word) : q.word;
    markCorrect(q);
    var box0 = $('choices');
    if (box0) Array.prototype.forEach.call(box0.children, function (b) { b.disabled = true; });
    showTip('시간이 다 됐어! 정답은 ‘' + target + '’' + josaPart(target, '이야', '야'), 5200);
    playSeq([ttsOf(target) || 'v2.ph.timeup']);
    if (H) H.v2Wrong(q, { out: false, attempts: q.attempts, timeout: true });
    /* 아이가 안내를 읽고 스스로 넘길 수 있게 '다음 문제' 버튼을 함께 띄운다 */
    showNextQ(q);
    /* 잠시 정답을 보여 주고 넘어간다 (최소 3.2초 — 안내를 읽을 시간을 준다) */
    setTimeout(function () {
      if (!H || !H.B || !H.B.active || H.B.busy) return;
      if (H.B.q !== q) return;
      /* 다른 탭을 보고 있으면 넘기지 않고 돌아왔을 때 이어 간다 */
      if (H.B.paused) { H.B.pendingNext = true; return; }
      H.ask();
    }, 3200);
  }
  /* 시간 초과 안내와 함께 뜼는 '다음 문제' 버튼 */
  function showNextQ(q) {
    var box = $('choices');
    if (!box || !box.parentNode) return;
    var btn = document.getElementById('v2-nextq');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'v2-nextq';
      btn.className = 'v2nextq';
      btn.type = 'button';
      box.parentNode.insertBefore(btn, box.nextSibling);
    }
    btn.textContent = '다음 문제 →';
    btn.hidden = false;
    btn.onclick = function () {
      btn.hidden = true;
      if (!H || !H.B || !H.B.active) return;
      if (H.B.q !== q) return;
      H.ask();
    };
  }
  function hideNextQ() {
    var btn = document.getElementById('v2-nextq');
    if (btn) { btn.hidden = true; btn.onclick = null; }
  }

  /* ================= 모험 진행 ================= */
  function startAdventure(opts) {
    opts = opts || {};
    var stage = opts.stage || S.level || 1;
    var mode = S.mode === 'practice' ? 'practice' : 'challenge';
    S.mode = mode; S.level = stage; saveSet();
    resetAD(stage, mode, opts.n || T.adventureN);
    if (PKV2.family && PKV2.family.injectAdventure) PKV2.family.injectAdventure();
    H.setPractice(mode === 'practice');
    H.startBattle({ mode: 'adv', hp: T.advHp, label: '오늘의 모험', intro: introKey({ type: 'adv', level: stage }) });
    ADV.runs = (ADV.runs || 0) + 1; ADV.date = today(); saveADV();
    /* 홈의 '오늘 0/2회' 목표 칩을 바로 갱신 */
    if (PKV2.ui && PKV2.ui.paintMain) { try { PKV2.ui.paintMain(); } catch (e) { } }
  }
  function startFree(mode) {
    AD.on = false;
    H.setPractice(S.mode === 'practice');
    H.startBattle({ mode: 'free', hp: 0, label: '자유 연습', intro: introKey(mode === 'jamo' ? { type: 'jamo' } : { type: 'word', wordPlay: S.wordPlay }) });
  }
  /* 게임 방법 안내 음성 키 (v2_voice 가 만들어 준다) */
  function introKey(o) {
    try { return (PKV2.voice && PKV2.voice.introKeyFor) ? PKV2.voice.introKeyFor(o) : ''; } catch (e) { return ''; }
  }
  function afterAnswer(tier, q) {
    if (AD.on) {
      var rk = tier === 'PERFECT' ? 'P' : tier === 'GOOD' ? 'G' : tier === 'ASSISTED' ? 'A' : tier === 'LEARNING' ? 'L' : 'W';
      AD.res[rk] = (AD.res[rk] || 0) + 1;
      if (tier !== 'PERFECT' && tier !== 'GOOD') scheduleRequeue(q);
      else if (q && q.hadWrong) scheduleRequeue(q);
      AD.done++;
      paintDots();
      AD.i++;
      if (AD.done >= AD.n) { AD.finished = true; return 'finish'; }
      return 'next';
    }
    return 'next';
  }

  /* 오답·힌트를 쓴 항목은 3~5문제 뒤에 한 번만 다시 낸다 (PATCH 07.5) */
  function scheduleRequeue(q) {
    if (!AD.on || !q) return;
    var key = q.id || q.word;
    if (AD.requeued[key]) return;
    AD.requeued[key] = 1;
    var gap = T.requeueGap[0] + rnd(T.requeueGap[1] - T.requeueGap[0] + 1);
    var at = AD.i + gap;
    if (at >= AD.n) at = AD.n - 1;
    if (at <= AD.i) return;
    var it = { kind: q.kind, word: q.word, stage: q.stage, review: true };
    if (q.kind === 'sent' && q.data && q.data.s) {
      for (var i2 = 0; i2 < D.SENT.length; i2++) if (D.SENT[i2].s === q.data.s) it.idx = i2;
      it.word = q.data.s;
    }
    if (q.kind === 'word') it.type = pick(['A', 'B', 'D']);
    AD.plan[at] = it;
    AD.reviewed.push(q.word);
  }
  function onBattleEnd() {
    if (AD.on && AD.done > 0) {
      var sec = Math.round((now() - AD.t0) / 1000);
      ADV.ms = (ADV.ms || 0) + sec * 1000;
      saveADV();
    }
    if (AD.on && AD.finished) {
      /* 2026-12-15: '오늘도 해냈어!' 선택 창을 띄우지 않고 바로 메인(홈)으로 돌아간다.
         저장·보상은 배틀 안에서 이미 끝났고, v2_report.summary 는 짧은 토스트만 보여 준다. */
      PKV2.report.summary();
      AD.on = false;
      paintDots();
      var ovs = document.getElementById('ov-sum');
      if (ovs) { ovs.hidden = true; }
      if (PKV2.ui && PKV2.ui.checkAdvice) setTimeout(PKV2.ui.checkAdvice, 400);
    } else {
      AD.on = false;
      paintDots();
    }
  }

  /* 집중 연습: 혼동 쌍 5문제 */
  function focusPractice(target, chosen) {
    var pool = poolForStage(S.level).filter(function (it) { return it.word === target || it.word === chosen; });
    if (!pool.length) pool = [{ kind: 'word', word: target, stage: S.level }];
    resetAD(S.level, S.mode === 'practice' ? 'practice' : 'challenge', 5);
    AD.plan = [];
    for (var i = 0; i < 5; i++) {
      var base = pool[i % pool.length];
      var c = { kind: base.kind, word: base.word, stage: base.stage };
      if (i % 2 === 1) c.word = chosen;
      if (base.stage == null) c.stage = S.level;
      AD.plan.push(c);
    }
    H.setPractice(S.mode === 'practice');
    H.startBattle({ mode: 'adv', hp: 12, label: '집중 연습', intro: introKey({ type: 'adv', level: S.level }) });
  }

  /* ================= 글자 조합 검증 (PATCH 04.8) ================= */
  function verifyCompose() {
    var tests = [['ㄱ','ㅏ','','가'],['ㄴ','ㅓ','','너'],['ㅁ','ㅗ','','모'],['ㅅ','ㅜ','','수'],
      ['ㅁ','ㅣ','','미'],['ㅂ','ㅏ','ㅁ','밤'],['ㅅ','ㅗ','ㄴ','손'],['ㅁ','ㅜ','ㄹ','물'],
      ['ㄱ','ㅏ','ㅇ','강'],['ㄱ','ㅗ','','고'],['ㅇ','ㅟ','','위'],['ㄱ','ㅘ','','과']];
    var bad = [];
    tests.forEach(function (t) {
      var got = D.syl(t[0], t[1], t[2]);
      if (got !== t[3]) bad.push({ want: t[3], got: got });
    });
    return bad;
  }

  PKV2.core = {
    boot: boothost, S: function () { return S; }, get Sobj() { return S; },
    DB: function () { return DB; }, LOG: function () { return LOG; }, RQ: function () { return RQ; },
    CONF: function () { return CONF; }, ADV: function () { return ADV; }, TY: function () { return TY2; },
    saveSet: saveSet, saveDB: saveDB,
    rec: rec, labelOf: labelOf, labelText: labelText, rateOf: rateOf, avgMs: avgMs, MLAB: MLAB,
    itemId: itemId, stagePool: stagePool, poolForStage: poolForStage,
    makeAdv: makeAdv, makeFree: makeFree, resetFreeRecent: resetFreeRecent, makeItemQuestion: makeItemQuestion, mergeQuestion: mergeQuestion,
    render: render, answer: answer, timeout: timeout, success: success, finish: finish,
    startAdventure: startAdventure, startFree: startFree, afterAnswer: afterAnswer, onBattleEnd: onBattleEnd,
    focusPractice: focusPractice, ADstate: function () { return AD; },
    verifyCompose: verifyCompose, paintDots: paintDots, clearPanels: clearPanels,
    imgOf: imgOf, hasImg: hasImg, sayWord: sayWord, praise: praise, putJudgment: putJudgment,
    addConf: addConf, queueReview: queueReview, dequeueReview: dequeueReview, reviewDays: reviewDays,
    showCompare: showCompare, typeFor: typeFor, areaOf: areaOf, choiceCount: choiceCount,
    hint: hint, drop: drop, speak: speakQ, render2: render,
    mergeSpec: mergeSpec, labelChoices: labelChoices, sanitize: sanitize, setWordPlay: setWordPlay,
    hasTTS: function (k) { return !!(H && H.hasTTS(k)); }
  };
})();
