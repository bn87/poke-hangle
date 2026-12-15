/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_family.js
   우리 가족 한글 탐험 (PATCH 11) — 가족 전용 모드에서만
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
  function pick(a) { return a[rnd(a.length)]; }
  function isFamily() { return S().familyMode === 'family'; }
  function members() { return (S().family && S().family.members) || D.FAMILY_DEFAULT.members; }
  function child() { return (S().family && S().family.child) || '수민'; }
  function nameOf(m) { return m && (m.name || ''); }
  function has(k) { return !!(H() && H().hasTTS(k)); }
  function sayKey(k) { if (has(k)) H().play(k); }
  function sayWord(w) {
    var chars = D.syllables(w), seq = [];
    chars.forEach(function (c) { var k = has(c) ? c : ('v2.syl.' + c); if (has(k)) seq.push(k); });
    if (has(w)) seq.push(w);
    if (seq.length) H().playSeq(seq);
  }

  /* 공통 글자 찾기 */
  function commonOf(a, b) {
    var A = D.syllables(a), B = D.syllables(b);
    for (var i = 0; i < A.length; i++) if (B.indexOf(A[i]) >= 0) return A[i];
    return '';
  }

  function open() {
    if (!isFamily()) { H().toast('가족 전용 모드에서만 볼 수 있어요'); return; }
    var ov = $('ov-family');
    if (!ov) return;
    ov.hidden = false;
    renderHome();
  }
  function close() { if ($('ov-family')) $('ov-family').hidden = true; }

  function renderHome() {
    var box = $('v2fam');
    if (!box) return;
    var c = child();
    var ms = members();
    var second = ms[1] ? nameOf(ms[1]) : '수현';
    var html = '<div class="famhead"><b>우리 가족 한글 탐험</b><button id="v2fam-close">✕</button></div>';
    html += '<div class="famnames">';
    ms.forEach(function (m) {
      if (!m || !m.name) return;
      html += '<button class="famname" data-name="' + m.name + '">' + (m.role ? '<small>' + m.role + '</small>' : '') + '<b>' + m.name + '</b></button>';
    });
    html += '</div>';
    html += '<div class="famgrid">';
    html += '<button data-fam="build">🧩 내 이름 만들기<small>' + c + ' 이름을 조합해요</small></button>';
    html += '<button data-fam="common">🔍 공통 글자 찾기<small>' + c + ' · ' + second + '</small></button>';
    html += '<button data-fam="expand">🌱 낱말로 늘리기<small>수박 · 수영 · 수건</small></button>';
    html += '<button data-fam="sent">💬 가족 문장<small>짧은 문장을 읽어요</small></button>';
    html += '</div><div class="fambody" id="v2fambody"></div>';
    box.innerHTML = html;
    var cl = $('v2fam-close'); if (cl) cl.addEventListener('click', close, false);
    Array.prototype.forEach.call(box.querySelectorAll('.famname'), function (b) {
      b.addEventListener('click', function () { showName(b.getAttribute('data-name')); }, false);
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-fam]'), function (b) {
      b.addEventListener('click', function () { activity(b.getAttribute('data-fam')); }, false);
    });
  }
  function body() { return $('v2fambody'); }

  function showName(n) {
    var b = body();
    if (!b) return;
    sayWord(n);
    var html = '<div class="famcard"><b>' + n + '</b><div class="v2sylrow">';
    D.syllables(n).forEach(function (c) { html += '<span class="v2syl">' + c + '</span>'; });
    html += '</div>';
    D.syllables(n).forEach(function (c) {
      var sp = D.split(c) || {};
      html += '<div class="famsp">' + c + ' = ' + (sp.cho || '') + ' + ' + (sp.jung || '') + (sp.jong ? ' + ' + sp.jong : '') + '</div>';
    });
    html += '</div>';
    b.innerHTML = html;
  }

  function activity(kind) {
    var b = body();
    if (!b) return;
    var c = child();
    var ms = members();
    var second = ms[1] ? nameOf(ms[1]) : '수현';
    if (kind === 'build') {
      /* 내 이름 조합 */
      var chars = D.syllables(c);
      var pieces = [];
      chars.forEach(function (ch) { pieces.push(ch); });
      /* 방해 조각 */
      var extra = ['가','나','다','모','미','고','누','사'];
      for (var i = 0; i < 3; i++) pieces.push(pick(extra));
      var sh = pieces.sort(function () { return Math.random() - 0.5; });
      var html = '<div class="famcard"><div class="famtitle">“' + c + ' 이름을 만들어 볼까?”</div>' +
        '<div class="v2mword" id="famword"></div><div class="v2mtray" id="famtray">';
      sh.forEach(function (p, k) { html += '<button class="v2opt pc" data-k="' + k + '">' + p + '</button>'; });
      html += '</div><div class="v2hintline" id="famline">첫 글자부터 순서대로 눌러봐</div></div>';
      b.innerHTML = html;
      var st = { placed: [], pieces: sh };
      function paint() {
        var w = $('famword');
        if (w) w.innerHTML = chars.map(function (ch, i) { return '<span class="v2slot' + (st.placed[i] ? ' on' : '') + '">' + (st.placed[i] || '') + '</span>'; }).join('');
      }
      paint();
      Array.prototype.forEach.call($('famtray').querySelectorAll('.v2opt'), function (btn) {
        btn.addEventListener('click', function () {
          var k = Number(btn.getAttribute('data-k'));
          var v = st.pieces[k];
          if (v === chars[st.placed.length]) {
            st.placed.push(v); btn.disabled = true;
            sayKey(v);
            paint();
            if (st.placed.length === chars.length) {
              sayWord(c);
              $('famline').textContent = '🎉 ' + c + '! 이름을 완성했어!';
              H().addCandy(3);
              H().playSeq(['v2.ph.my_name']);
              var cs = $('v2sylrow');
            }
          } else {
            $('famline').textContent = '다시 볼까? 첫 글자는 ‘' + chars[0] + '’야.';
            if (has('v2.ph.retry_ok')) H().play('v2.ph.retry_ok');
          }
        }, false);
      });
    } else if (kind === 'common') {
      var com = commonOf(c, second);
      var opts = [com];
      D.syllables(c).concat(D.syllables(second)).forEach(function (x) { if (x !== com && opts.length < 3 && opts.indexOf(x) < 0) opts.push(x); });
      opts = opts.sort(function () { return Math.random() - 0.5; });
      var html2 = '<div class="famcard"><div class="famtitle">“' + c + '랑 ' + second + ' 이름에 똑같이 들어가는 글자는 뭘까?”</div>' +
        '<div class="fampair"><span>' + c + '</span><span>' + second + '</span></div><div class="v2mopts">';
      opts.forEach(function (o) { html2 += '<button class="v2opt" data-v="' + o + '">' + o + '</button>'; });
      html2 += '</div><div class="v2hintline" id="famline"></div></div>';
      b.innerHTML = html2;
      if (has('v2.ph.common')) H().play('v2.ph.common');
      Array.prototype.forEach.call(b.querySelectorAll('.v2opt'), function (btn) {
        btn.addEventListener('click', function () {
          var v = btn.getAttribute('data-v');
          if (v === com) {
            btn.classList.add('ok');
            $('famline').textContent = '🎉 맞았어! 두 이름에 ‘' + com + '’가 들어 있어!';
            Array.prototype.forEach.call(b.querySelectorAll('.fampair span'), function (s) {
              s.innerHTML = D.syllables(s.textContent).map(function (ch) { return ch === com ? '<b class="hl">' + ch + '</b>' : ch; }).join('');
            });
            sayKey(com);
            H().addCandy(2);
          } else {
            btn.classList.add('no'); btn.disabled = true;
            $('famline').textContent = '다시 한번 찾아볼까?';
          }
        }, false);
      });
    } else if (kind === 'expand') {
      var base = D.syllables(c)[0] || '수';
      var words = D.NAME_EXPAND[base] || ['수박'];
      var html3 = '<div class="famcard"><div class="famtitle">‘' + base + '’가 들어간 낱말을 읽어볼까?</div><div class="famwords">';
      words.forEach(function (w) {
        html3 += '<button class="famword" data-w="' + w + '">' + w.replace(base, '<b class="hl">' + base + '</b>') + '</button>';
      });
      html3 += '</div><div class="v2hintline">낱말을 누르면 읽어줘요</div></div>';
      b.innerHTML = html3;
      Array.prototype.forEach.call(b.querySelectorAll('.famword'), function (btn) {
        btn.addEventListener('click', function () {
          sayWord(btn.getAttribute('data-w'));
          btn.classList.add('on');
        }, false);
      });
    } else {
      /* 가족 문장 */
      var list = D.SENT.filter(function (s) { return s.family; });
      var html4 = '<div class="famcard"><div class="famtitle">가족 문장을 읽어볼까?</div>';
      list.forEach(function (s, i) {
        html4 += '<button class="famsent" data-i="' + i + '">' + s.s.replace(s.blank, '<b class="hl">' + s.blank + '</b>') + '</button>';
      });
      html4 += '<div class="v2hintline">문장을 누르면 읽어줘요</div></div>';
      b.innerHTML = html4;
      Array.prototype.forEach.call(b.querySelectorAll('.famsent'), function (btn) {
        btn.addEventListener('click', function () {
          var s = list[Number(btn.getAttribute('data-i'))];
          var chars = D.syllables(s.s), seq = [];
          chars.forEach(function (ch) { if (has(ch)) seq.push(ch); });
          if (seq.length) H().playSeq(seq);
        }, false);
      });
    }
  }

  /* 오늘의 모험에 가끔 가족 미션 등장 (PATCH 11.6) */
  function injectAdventure() {
    if (!isFamily()) return;
    var AD = C().ADstate();
    if (!AD.on || !AD.plan || AD.plan.length < 3) return;
    if (Math.random() > 0.4) return;
    var c = child();
    var chars = D.syllables(c);
    if (chars.length < 2) return;
    var at = rnd(chars.length);
    AD.plan[AD.plan.length - 1] = { kind: 'syll', word: c, stage: 6, family: true, at: at };
    AD.hasFamily = true;
  }

  PKV2.family = {
    open: open, close: close, render: renderHome, activity: activity,
    isFamily: isFamily, child: child, members: members, injectAdventure: injectAdventure,
    commonOf: commonOf
  };
})();
