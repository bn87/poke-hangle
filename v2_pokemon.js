/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_pokemon.js
   포획 후 이름 읽기 · 이름 미션 · 도감/카드첩 학습 연동 (PATCH 12)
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
  function H() { return window.PKH; }
  function C() { return PKV2.core; }
  var NM = { id: 0, mode: '', done: {}, q: null, pid: 0 };

  function nameOf(id) { return H().mon(id).n; }
  function imgOf(id) { return H().monImg(id); }
  function hasTTS(k) { return H().hasTTS(k); }
  function sylKey(c) { return hasTTS(c) ? c : (hasTTS('v2.syl.' + c) ? 'v2.syl.' + c : null); }
  function fullKey(id) { return hasTTS('p' + id) ? 'p' + id : null; }

  /* ---------- 포획 직후 이름 읽기 ---------- */
  function onCaught(id) {
    NM.id = id; NM.done = {}; NM.pid++;
    var n = nameOf(id);
    var box = $('v2name');
    if (!box) return;
    var chars = D.syllables(n);
    var html = '<div class="v2nametop"><span class="v2namelbl">이름을 읽어볼까?</span>' +
      '<button class="v2spk" id="v2name-spk">🔊</button></div>' +
      '<div class="v2sylrow" id="v2sylrow">';
    for (var i = 0; i < chars.length; i++) html += '<span class="v2syl" data-i="' + i + '">' + chars[i] + '</span>';
    html += '</div><div class="v2hintline" id="v2nameline">한 글자씩 읽어볼까?</div>' +
      '<div class="v2row2"><button class="v2btn" id="v2name-mission">📖 이름 맞히고 사탕 받기</button></div>';
    box.innerHTML = html;
    box.hidden = false;
    var spk = $('v2name-spk');
    if (spk) spk.addEventListener('click', function () { readName(id); }, false);
    var mb = $('v2name-mission');
    if (mb) mb.addEventListener('click', function () { openMission(id); }, false);
    readName(id);
  }
  function readName(id) {
    var n = nameOf(id);
    var chars = D.syllables(n);
    var row = $('v2sylrow');
    var i = 0;
    function step() {
      if (i >= chars.length) {
        var fk = fullKey(id);
        if (fk) H().play(fk);
        return;
      }
      if (row) {
        Array.prototype.forEach.call(row.children, function (c) { c.classList.remove('on'); });
        var el2 = row.children[i];
        if (el2) el2.classList.add('on');
      }
      var k = sylKey(chars[i]);
      i++;
      if (k) H().play(k, step); else step();
    }
    step();
  }

  /* ---------- 이름 미션 ---------- */
  function openMission(id, fromDex) {
    if (NM.done[id]) { H().toast('이 친구 이름은 이미 맞혔어!'); return; }
    var n = nameOf(id), chars = D.syllables(n);
    var q;
    if (chars.length <= 1) q = { mode: 'order', chars: chars, id: id };
    else if (chars.length === 2 || Math.random() < 0.5) q = { mode: 'miss', chars: chars, id: id };
    else q = { mode: 'order', chars: chars, id: id };
    if (chars.length >= 2 && Math.random() < 0.22) q = { mode: 'type', chars: chars, id: id };
    q.fromDex = !!fromDex;
    q.attempts = 0; q.hints = 0; q.stage = 'name'; q.pid = ++NM.pid;
    NM.q = q;
    var ov = $('ov-name');
    if (!ov) return;
    var panel = $('v2mission');
    var head = '<div class="v2mhead"><b>' + n + '</b> 이름을 맞혀볼까?</div>' +
      '<div class="v2mimg"><img src="' + imgOf(id) + '" alt=""></div>';
    var body = '';
    if (q.mode === 'miss') {
      var at = rnd(chars.length);
      var miss = chars[at];
      var pool = D.VOWEL.map(function (v) { return D.syl('ㄴ', v); });
      D.SYLLPOOL = D.SYLLPOOL || ['가','나','다','라','마','바','사','아','자','카','타','파','하','너','노','누','니','미','무','모','서','소','수','시'];
      pool = D.SYLLPOOL.slice();
      var opts = [miss];
      shuffled(pool.filter(function (x) { return x !== miss; })).slice(0, 1).forEach(function (x) { opts.push(x); });
      opts = shuffled(opts);
      q.answer = miss; q.at = at;
      var shown = chars.map(function (c, i) { return i === at ? '<span class="v2blank">□</span>' : '<span class="v2f">' + c + '</span>'; }).join('');
      body = '<div class="v2mword">' + shown + '</div><div class="v2mopts">';
      opts.forEach(function (o) { body += '<button class="v2opt" data-v="' + o + '">' + o + '</button>'; });
      body += '</div>';
    } else if (q.mode === 'order') {
      q.answer = n;
      var pieces = shuffled(chars.map(function (c) { return c; })).map(function (c, i) { return { c: c, i: i }; });
      body = '<div class="v2mword" id="v2mword"></div><div class="v2mtray">';
      pieces.forEach(function (p, k) { body += '<button class="v2opt pc" data-k="' + k + '">' + p.c + '</button>'; });
      body += '</div>';
      q.pieces = pieces; q.placed = [];
    } else {
      /* 이름 직접 입력 (자모 키패드) */
      q.answer = n;
      body = '<div class="v2mword"><span id="v2typeword"></span></div>' +
        '<div class="v2compose" id="v2compose"></div><div class="v2keypad" id="v2keypad"></div>';
    }
    body += '<div class="v2hintline" id="v2mline">' + (q.mode === 'type' ? '글자를 하나씩 눌러 이름을 만들어봐' : '답을 골라봐') + '</div>' +
      '<div class="v2row2"><button class="v2btn ghost" id="v2m-listen">🔊 들어보기</button>' +
      '<button class="v2btn ghost" id="v2m-close">그만하기</button></div>';
    panel.innerHTML = head + body;
    panel.hidden = false;
    ov.hidden = false;
    var listen = $('v2m-listen'); if (listen) listen.addEventListener('click', function () { q.hints = 1; readName(id); }, false);
    var close = $('v2m-close'); if (close) close.addEventListener('click', function () { hideMission(); }, false);
    if (q.mode === 'miss') {
      Array.prototype.forEach.call(panel.querySelectorAll('.v2opt'), function (b) {
        b.addEventListener('click', function () { missAnswer(q, b.getAttribute('data-v'), b); }, false);
      });
    } else if (q.mode === 'order') {
      Array.prototype.forEach.call(panel.querySelectorAll('.v2opt.pc'), function (b) {
        b.addEventListener('click', function () { orderTap(q, Number(b.getAttribute('data-k')), b); }, false);
      });
      paintOrderWord(q);
    } else {
      buildKeypad(q);
      paintTypeWord(q);
    }
    var fk = fullKey(id);
    if (fk) setTimeout(function () { if (NM.q === q) H().play(fk); }, 350);
  }
  function hideMission() { if ($('ov-name')) $('ov-name').hidden = true; }

  function line(t) { var e = $('v2mline'); if (e) e.textContent = t; }

  function missAnswer(q, v, btn) {
    if (q.locked) return;
    if (v === q.answer) {
      q.locked = true;
      if (btn) btn.classList.add('ok');
      reward(q);
    } else {
      q.attempts++;
      if (btn) { btn.classList.add('no'); btn.disabled = true; }
      q.hints = q.hints || (q.attempts >= 2 ? 1 : 0);
      line('다시 한번 살펴볼까? ‘' + q.answer + '’가 들어가.');
      if (q.attempts >= 2) {
        Array.prototype.forEach.call($('v2mission').querySelectorAll('.v2opt'), function (b) {
          if (b.getAttribute('data-v') === q.answer) b.classList.add('show');
        });
      }
      if (H()) H().play('v2.ph.retry_ok');
    }
  }
  function paintOrderWord(q) {
    var w = $('v2mword');
    if (!w) return;
    var html = '';
    for (var i = 0; i < q.chars.length; i++) html += '<span class="v2slot' + (q.placed[i] ? ' on' : '') + '">' + (q.placed[i] || '') + '</span>';
    w.innerHTML = html;
  }
  function orderTap(q, k, btn) {
    if (q.locked) return;
    var p = q.pieces[k];
    if (!p) return;
    if (q.pieces[k].used) return;
    if (p.c === q.chars[q.placed.length]) {
      q.pieces[k].used = true;
      q.placed.push(p.c);
      if (btn) btn.disabled = true;
      var sk = sylKey(p.c); if (sk) H().play(sk);
      paintOrderWord(q);
      if (q.placed.length === q.chars.length) { q.locked = true; reward(q); }
    } else {
      q.attempts++;
      q.hints = q.hints || (q.attempts >= 2 ? 1 : 0);
      line('순서를 다시 볼까? 첫 글자는 ‘' + q.chars[0] + '’야.');
      if (btn) { btn.classList.add('bad'); setTimeout(function () { btn.classList.remove('bad'); }, 300); }
      if (H()) H().play('v2.ph.retry_ok');
    }
  }

  /* 이름 직접 입력 (자모 키패드 + 조합 미리보기) */
  function buildKeypad(q) {
    var kp = $('v2keypad');
    if (!kp) return;
    var keys = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅎ','ㅋ','ㅌ','ㅍ','ㅊ',
      'ㅏ','ㅓ','ㅗ','ㅜ','ㅡ','ㅣ','ㅑ','ㅕ','ㅛ','ㅠ'];
    var html = '';
    keys.forEach(function (j) { html += '<button class="vk' + ('ㅏㅓㅗㅜㅡㅣㅑㅕㅛㅠ'.indexOf(j) >= 0 ? ' v' : '') + '" data-j="' + j + '">' + j + '</button>'; });
    html += '<button class="vk mod" data-j="BACK">⌫</button>';
    kp.innerHTML = html;
    q.seq = [];
    Array.prototype.forEach.call(kp.querySelectorAll('.vk'), function (b) {
      b.addEventListener('click', function () {
        if (q.locked) return;
        var j = b.getAttribute('data-j');
        if (j === 'BACK') { q.seq.pop(); }
        else q.seq.push(j);
        paintTypeWord(q);
        if (j !== 'BACK') {
          var txt = H().compose(q.seq);
          if (txt === q.answer) { q.locked = true; reward(q); }
        }
      }, false);
    });
  }
  function paintTypeWord(q) {
    var w = $('v2typeword'), cp = $('v2compose');
    var txt = H().compose(q.seq || []);
    if (w) w.textContent = txt || '　';
    if (cp) {
      var ch = '';
      for (var i = 0; i < q.answer.length; i++) ch += (i < txt.length ? '●' : '○');
      cp.textContent = ch;
    }
  }

  function reward(q) {
    q.hints = q.hints || (q.attempts > 0 ? 1 : 0);
    var candy = q.fromDex ? 0 : (q.attempts === 0 && !q.hints ? 2 : 1);
    NM.done[q.id] = true;
    if (candy && H()) H().addCandy(candy);
    if (H()) {
      H().playSeq([D.PRAISE[rnd(D.PRAISE.length)]]);
      H().toast(candy ? ('🍬 사탕 +' + candy + ' · 이름을 읽었어!') : '이름을 잘 읽었어! 🎉');
    }
    C().putJudgment('P:' + nameOf(q.id), 'pokename', q.attempts === 0 && !q.hints ? 'P' : 'A', 0, { type: 'name' });
    line('정답! 이름을 잘 읽었어 🎉');
    var mb = $('v2name-mission');
    if (mb) { mb.disabled = true; mb.textContent = '✅ 이름 맞히기 완료'; }
    setTimeout(function () { hideMission(); }, 1400);
  }

  /* ---------- 도감 ---------- */
  function onMonOpen(id) {
    var row = $('v2dexrow');
    if (!row) return;
    row.hidden = false;
    var n = nameOf(id);
    row.innerHTML = '<div class="v2dexname" id="v2dexname">' + n + '</div>' +
      '<div class="v2dexbtns">' +
      '<button data-dx="say">🔊 이름 듣기</button>' +
      '<button data-dx="split">📖 글자 분리</button>' +
      '<button data-dx="quiz">🧩 이름 맞히기</button>' +
      '<button data-dx="type">⌨️ 이름 입력하기</button>' +
      '</div><div class="v2dexsplit" id="v2dexsplit" hidden></div>' +
      '<div class="v2dexfind" id="v2dexfind"></div>';
    Array.prototype.forEach.call(row.querySelectorAll('[data-dx]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-dx');
        if (k === 'say') readName(id);
        else if (k === 'split') {
          var box = $('v2dexsplit');
          box.hidden = false;
          var chars = D.syllables(n), html = '';
          chars.forEach(function (c) {
            var sp = D.split(c) || {};
            html += '<div class="v2sp"><b>' + c + '</b><small>' + (sp.cho || '') + ' + ' + (sp.jung || '') + (sp.jong ? ' + ' + sp.jong : '') + '</small></div>';
          });
          box.innerHTML = html;
        } else if (k === 'quiz') openMission(id, true);
        else if (k === 'type') { NM.done[id] = false; openMissionForType(id); }
      }, false);
    });
    /* 배운 글자가 들어간 친구 찾기 */
    findFriends(id, row);
  }
  function openMissionForType(id) {
    var n = nameOf(id), chars = D.syllables(n);
    var q = { mode: 'type', chars: chars, id: id, attempts: 0, hints: 0 };
    NM.q = q;
    var ov = $('ov-name'), panel = $('v2mission');
    if (!ov || !panel) return;
    panel.innerHTML = '<div class="v2mhead"><b>' + n + '</b> 이름을 입력해볼까?</div>' +
      '<div class="v2mword"><span id="v2typeword"></span></div>' +
      '<div class="v2compose" id="v2compose"></div><div class="v2keypad" id="v2keypad"></div>' +
      '<div class="v2hintline" id="v2mline">글자를 하나씩 눌러 이름을 만들어봐</div>' +
      '<div class="v2row2"><button class="v2btn ghost" id="v2m-listen">🔊 들어보기</button>' +
      '<button class="v2btn ghost" id="v2m-close">그만하기</button></div>';
    ov.hidden = false; panel.hidden = false;
    var listen = $('v2m-listen'); if (listen) listen.addEventListener('click', function () { q.hints = 1; readName(id); }, false);
    var close = $('v2m-close'); if (close) close.addEventListener('click', hideMission, false);
    buildKeypad(q); paintTypeWord(q);
  }
  function findFriends(id, row) {
    var box = $('v2dexfind');
    if (!box) return;
    var learned = [];
    var DB = C().DB();
    for (var k in DB) {
      if (k.indexOf('S:') === 0 && C().labelOf(DB[k]) === 'great') learned.push(k.slice(2));
    }
    if (!learned.length) { box.innerHTML = ''; return; }
    var pickLetter = learned[learned.length - 1];
    var names = [];
    for (var i = 1; i <= 151; i++) {
      var n = H().mon(i).n;
      if (n.indexOf(pickLetter) >= 0 && H().G.dex.indexOf(i) >= 0) names.push(n);
    }
    if (!names.length) {
      for (var j = 1; j <= 151; j++) {
        var n2 = H().mon(j).n;
        if (n2.indexOf(pickLetter) >= 0) names.push(n2);
      }
    }
    if (!names.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="v2findlbl">‘' + pickLetter + '’ 들어간 친구 ' + names.length + '마리</div>' +
      '<div class="v2findlist">' + names.slice(0, 8).map(function (n) { return '<span>' + n + '</span>'; }).join('') + '</div>';
  }

  /* ---------- 카드첩: 이름을 누르면 읽기 ---------- */
  function onCardOpen(rec) {
    var box = $('v2cardname');
    if (!box || !rec) return;
    var n = nameOf(rec.id);
    box.innerHTML = '<button class="v2namebtn" id="v2cardnamebtn">📖 ' + n + '</button>' +
      '<div class="v2dexsplitsmall" id="v2cardsplit"></div>';
    var b = $('v2cardnamebtn');
    if (b) b.addEventListener('click', function () {
      readName(rec.id);
      var sp = $('v2cardsplit');
      var html = '';
      D.syllables(n).forEach(function (c) {
        var s = D.split(c) || {};
        html += '<span class="v2sp2"><b>' + c + '</b><small>' + (s.cho || '') + '+' + (s.jung || '') + (s.jong ? '+' + s.jong : '') + '</small></span>';
      });
      if (sp) sp.innerHTML = html;
      if (!rec.nm) { rec.nm = 1; H().saveCards && H().saveCards(); }
    }, false);
  }

  PKV2.mon = { onCaught: onCaught, onMonOpen: onMonOpen, onCardOpen: onCardOpen, openMission: openMission, readName: readName, NM: NM };
})();
