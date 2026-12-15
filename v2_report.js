/* ============================================================
   ⚡ 포켓몬 한글 마스터 V2.0 — v2_report.js
   모험 결과 요약 · 부모님 학습 리포트 · 백업/복원 (PATCH 14)
   ============================================================ */
(function () {
  'use strict';
  var PKV2 = window.PKV2 = window.PKV2 || {};
  var D = PKV2.D;
  var $ = function (id) { return document.getElementById(id); };
  function C() { return PKV2.core; }
  function H() { return window.PKH; }
  function S() { return C().S(); }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  var PER = 'today';

  function periodStart(p) {
    var now = Date.now();
    if (p === 'today') { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
    if (p === '7') return now - 7 * 86400000;
    if (p === '30') return now - 30 * 86400000;
    return 0;
  }
  function logs(p) {
    var t0 = periodStart(p);
    return C().LOG().filter(function (x) { return x.t >= t0; });
  }

  function stats(p) {
    var L = logs(p);
    var s = { n: L.length, P: 0, G: 0, A: 0, L: 0, X: 0, hint: 0, ms: 0, msn: 0 };
    L.forEach(function (x) {
      /* 예전 기록은 'PERFECT'처럼 긴 이름으로 저장돼 있다 — 둘 다 센다 */
      var j = x.j === 'PERFECT' ? 'P' : x.j === 'GOOD' ? 'G' : x.j === 'ASSISTED' ? 'A'
        : x.j === 'LEARNING' ? 'L' : x.j;
      if (j === 'P') s.P++; else if (j === 'G') s.G++; else if (j === 'A') s.A++;
      else if (j === 'L') s.L++; else if (j === 'X') s.X++;
      if (x.hint) s.hint++;
      if (x.ms && x.ms < 60000) { s.ms += x.ms; s.msn++; }
    });
    var den = s.P + s.G + s.A + s.X;
    s.rate = den ? Math.round(s.P / den * 100) : null;
    s.avg = s.msn ? Math.round(s.ms / s.msn / 100) / 10 : 0;
    s.minutes = Math.round(s.ms / 6000) / 10;
    s.indep = s.P;
    s.retry = s.G;
    return s;
  }

  /* ---------- 모험 결과 ----------
     2026-12-15: 만 5세가 버튼 4개 중에서 고르기 어려워 '오늘도 해냈어!' 선택 창을 없앴다.
     사탕·도감·학습 기록 저장은 배틀 안에서 이미 끝나므로, 여기서는 창 없이
     짧은 축하 토스트만 띄우고 메인(배틀 탭 첫 화면)으로 돌아간다. */
  function summary() {
    var ov = $('ov-sum');
    if (ov) { ov.hidden = true; ov.innerHTML = ''; }
    var AD = C().ADstate();
    var res = AD.res || {};
    var candy = (res.P || 0) * 2 + (res.G || 0) + (res.A || 0);
    /* 하루 목표 달성 여부 (토스트는 하나뿐이라 한 줄에 같이 적는다) */
    var goal = S().goal || {};
    var st = stats('today');
    var goalDone = (goal.type === 'minutes' && st.minutes >= (goal.value || 10)) ||
      (goal.type === 'runs' && (C().ADV().runs || 0) >= (goal.value || 2));
    if (AD.done > 0) {
      H().toast('🎉 오늘도 해냈어! 사탕 ' + candy + '개 🍬' + (goalDone ? ' · 🎯 오늘 목표 달성!' : ''));
    }
    /* 메인 화면으로 — 다른 탭에 있었어도 배틀 홈으로 돌아온다 */
    if (H().gotoTab) { try { H().gotoTab('battle'); } catch (e) { } }
    if (PKV2.ui && PKV2.ui.paintMain) { try { PKV2.ui.paintMain(); } catch (e) { } }
  }

  /* ---------- 부모님 리포트 ---------- */
  function open() {
    if (!H().gateOpen()) { H().toast('부모님 확인이 필요해요'); return; }
    var ov = $('ov-report');
    if (!ov) return;
    ov.hidden = false;
    render();
  }
  function close() { if ($('ov-report')) $('ov-report').hidden = true; }

  function render() {
    var box = $('v2rep');
    if (!box) return;
    var s = stats(PER);
    var stage = S().level || 1;
    var stg = D.STAGES[stage - 1] || D.STAGES[0];
    var share = S().familyMode !== 'family';
    var html = '<div class="rephead"><b>학습 리포트</b><button id="rep-close">✕</button></div>';
    html += '<div class="reptabs">' +
      ['today:오늘', '7:7일', '30:30일', 'all:전체'].map(function (x) {
        var k = x.split(':')[0], t = x.split(':')[1];
        return '<button data-per="' + k + '"' + (PER === k ? ' class="on"' : '') + '>' + t + '</button>';
      }).join('') + '</div>';
    if (share) {
      html += '<div class="repwarn">외부 공유용 모드에서는 개인 학습 기록을 표시하지 않아요. 가족 전용 모드로 바꾸면 볼 수 있어요.</div>';
    } else {
      html += '<div class="repgrid">' +
        '<div><span>학습 시간</span><b>' + s.minutes + '분</b></div>' +
        '<div><span>완료한 모험</span><b>' + (PER === 'today' ? (C().ADV().runs || 0) : '-') + '회</b></div>' +
        '<div><span>총 문제</span><b>' + s.n + '개</b></div>' +
        '<div><span>독립 정답</span><b>' + s.indep + '개</b></div>' +
        '<div><span>재도전 성공</span><b>' + s.retry + '개</b></div>' +
        '<div><span>힌트 사용</span><b>' + s.hint + '회</b></div>' +
        '<div><span>독립 정답률</span><b>' + (s.rate == null ? '미측정' : s.rate + '%') + '</b></div>' +
        '<div><span>평균 응답</span><b>' + (s.avg ? s.avg + '초' : '-') + '</b></div>' +
        '<div><span>현재 학습 단계</span><b>' + (stg.ico || '') + ' ' + stage + '단계 ' + stg.name + '</b></div>' +
        '<div><span>하루 목표</span><b>' + goalText() + '</b></div>' +
        '</div>';
      html += '<div class="replbl">글자별 숙달 지도 <small>글자를 누르면 자세히 볼 수 있어요</small></div><div class="repmap" id="repmap"></div>';
      html += '<div class="replbl">10개 영역 성취도</div><div class="repareas" id="repareas"></div>';
      html += '<div class="replbl">혼동 분석</div><div class="repconf" id="repconf"></div>';
    }
    html += '<div class="replbl">하루 학습 목표</div><div class="repgoal">' +
      '<button data-goal="5">5분</button><button data-goal="10">10분</button><button data-goal="15">15분</button>' +
      '<button data-goal="run2">모험 2회</button></div>';
    html += '<div class="replbl">저장 · 백업</div><div class="repdata">' +
      '<button id="rep-backup">💾 전체 백업 파일</button>' +
      '<button id="rep-restore">📂 백업 불러오기</button>' +
      '<div class="repsave" id="repsave"></div></div>';
    box.innerHTML = html;
    var cl = $('rep-close'); if (cl) cl.addEventListener('click', close, false);
    Array.prototype.forEach.call(box.querySelectorAll('[data-per]'), function (b) {
      b.addEventListener('click', function () { PER = b.getAttribute('data-per'); render(); }, false);
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-goal]'), function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-goal');
        if (g === 'run2') { S().goal = { type: 'runs', value: 2 }; }
        else { S().goal = { type: 'minutes', value: Number(g) }; }
        C().saveSet(); render();
        H().toast('하루 목표를 저장했어요');
      }, false);
    });
    var bk = $('rep-backup'); if (bk) bk.addEventListener('click', backup, false);
    var rs = $('rep-restore'); if (rs) rs.addEventListener('click', function () { var f = $('rep-file'); if (f) f.click(); }, false);
    if (!share) { paintMap(); paintAreas(); paintConf(); }
    saveNote();
  }

  function goalText() {
    var g = S().goal || {};
    return g.type === 'runs' ? ('모험 ' + g.value + '회') : (g.value + '분');
  }

  function paintMap() {
    var box = $('repmap');
    if (!box) return;
    var items = C().DB();
    var keys = Object.keys(items).filter(function (k) { return k.indexOf('S:') === 0 || k.indexOf('J:') === 0 || k.indexOf('V:') === 0; });
    keys.sort(function (a, b) {
      var ra = items[a], rb = items[b];
      return (rb.last || 0) - (ra.last || 0);
    });
    if (!keys.length) { box.innerHTML = '<div class="repempty">아직 학습 기록이 없어요.</div>'; return; }
    var html = '';
    keys.slice(0, 60).forEach(function (k) {
      var r = items[k];
      var lab = C().MLAB[C().labelOf(r)];
      html += '<button class="mcell" data-id="' + k + '" title="' + lab.k + '">' +
        '<span class="ci">' + lab.i + '</span><span class="cc">' + k.slice(2) + '</span>' +
        '<span class="cp">' + (C().rateOf(r) == null ? '' : C().rateOf(r) + '%') + '</span></button>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('.mcell'), function (b) {
      b.addEventListener('click', function () { detail(b.getAttribute('data-id')); }, false);
    });
  }
  function detail(id) {
    var r = C().DB()[id] || {};
    var box = $('repdetail');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<div class="detcard"><b>' + id.slice(2) + '</b> ' + C().labelText(r) +
      '<div class="detrows">' +
      '<span>출제 ' + (r.n || 0) + '회</span><span>첫 정답 ' + (r.ok || 0) + '</span>' +
      '<span>첫 오답 ' + (r.no || 0) + '</span><span>재도전 ' + (r.retry || 0) + '</span>' +
      '<span>힌트 ' + (r.hint || 0) + '</span><span>따라하기 ' + (r.follow || 0) + '</span>' +
      '<span>평균 ' + (C().avgMs(r) ? (C().avgMs(r) / 1000).toFixed(1) + '초' : '-') + '</span>' +
      '</div>' +
      '<div class="detrecent">최근: ' + ((r.recent || []).slice(-10).join(' ') || '-') + '</div>' +
      '<button class="v2btn ghost" id="det-close">닫기</button></div>';
    var c = $('det-close'); if (c) c.addEventListener('click', function () { box.hidden = true; }, false);
  }
  function paintAreas() {
    var box = $('repareas');
    if (!box) return;
    var TY = C().TY();
    var html = '';
    D.AREAS.forEach(function (a) {
      var st = TY[a.key] || { n: 0, ok: 0 };
      var p = st.n ? Math.round(st.ok / st.n * 100) : 0;
      html += '<div class="abar"><span class="an">' + a.name + '</span>' +
        '<span class="at"><i style="width:' + p + '%"></i></span>' +
        '<span class="ap">' + (st.n ? p + '%' : '기록 없음') + '</span></div>';
    });
    box.innerHTML = html;
  }
  function paintConf() {
    var box = $('repconf');
    if (!box) return;
    var CF = C().CONF();
    var arr = Object.keys(CF).map(function (k) { return { k: k, v: CF[k] }; })
      .filter(function (x) { return x.v.n > 0; })
      .sort(function (a, b) { return b.v.n - a.v.n; }).slice(0, 6);
    if (!arr.length) { box.innerHTML = '<div class="repempty">아직 자주 혼동하는 글자가 없어요.</div>'; return; }
    var html = '';
    arr.forEach(function (x) {
      var p = x.k.split('>');
      var days = Math.max(0, Math.round((Date.now() - x.v.last) / 86400000));
      var when = days === 0 ? '오늘' : ('최근 ' + days + '일 내');
      html += '<div class="crow"><span class="co">' + p[0] + '</span><span class="cx">↔</span><span class="co">' + p[1] + '</span>' +
        '<span class="cn">' + when + ' ' + x.v.n + '회</span>' +
        '<button data-f="' + x.k + '">집중 연습 시작</button></div>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('[data-f]'), function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-f').split('>');
        close();
        C().focusPractice(p[0], p[1]);
      }, false);
    });
  }

  function saveNote() {
    var e = $('repsave');
    if (!e) return;
    e.innerHTML = '학습 기록은 이 기기의 앱 저장소(localStorage)에 저장돼요. 기기 변경이나 브라우저 데이터 삭제로 지워질 수 있어요.';
  }

  /* ---------- 백업 / 복원 ---------- */
  function collect() {
    var out = { app: 'pokemon-hangul-master', v: 2, ts: Date.now(), game: {}, learn: {} };
    ['pk.dex','pk.caught','pk.candy','pk.balls','pk.badges','pk.partner','pk.diff','pk.tlevel','pk.cards','pk.injured','pk.qmode','pk.gradev'].forEach(function (k) {
      var v = localStorage.getItem(k);
      if (v != null) out.game[k] = v;
    });
    ['v2.set','v2.db','v2.rq','v2.log','v2.conf','v2.adv','v2.ty'].forEach(function (k) {
      var v = localStorage.getItem(k);
      if (v != null) out.learn[k] = v;
    });
    if (S().familyMode !== 'family') {
      /* 외부 공유용: 가족 자료·개인 학습 기록 제외 (PATCH 02.4) */
      delete out.learn['v2.log'];
      delete out.learn['v2.db'];
      if (out.learn['v2.set']) {
        try {
          var st = JSON.parse(out.learn['v2.set']);
          st.family = { child: '친구', members: [] };
          out.learn['v2.set'] = JSON.stringify(st);
        } catch (e) { }
      }
    }
    return out;
  }
  function backup() {
    var data = collect();
    var txt = JSON.stringify(data);
    try {
      var blob = new Blob([txt], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '포켓몬한글마스터_백업_' + todayStr() + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      H().toast('백업 파일을 만들었어요');
    } catch (e) { H().toast('백업 파일을 만들지 못했어요'); }
  }
  function restoreFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(String(fr.result));
        if (!data || data.app !== 'pokemon-hangul-master' || !data.learn) throw new Error('bad');
        var cur = collect();
        var diff = diffOf(cur, data);
        var box = $('repdiff');
        if (!box) return;
        box.hidden = false;
        box.innerHTML = '<div class="detcard"><b>불러올 데이터</b>' +
          '<div class="detrows">' + diff + '</div>' +
          '<div class="v2row2"><button class="v2btn" id="rep-apply">이 데이터로 복원</button>' +
          '<button class="v2btn ghost" id="rep-cancel">그만두기</button></div></div>';
        var ap = $('rep-apply');
        if (ap) ap.addEventListener('click', function () { apply(data); }, false);
        var cn = $('rep-cancel');
        if (cn) cn.addEventListener('click', function () { box.hidden = true; }, false);
      } catch (e) {
        H().toast('백업 파일을 읽을 수 없어요. 기존 기록은 그대로예요.');
      }
    };
    fr.readAsText(file);
  }
  function diffOf(cur, nw) {
    function cnt(o) {
      try { return JSON.parse(o.learn['v2.log'] || '[]').length; } catch (e) { return 0; }
    }
    function candy(o) { try { return JSON.parse(o.game['pk.candy'] || '0'); } catch (e) { return 0; } }
    function dex(o) { try { return JSON.parse(o.game['pk.dex'] || '[]').length; } catch (e) { return 0; } }
    return '<span>현재 문제 기록 ' + cnt(cur) + ' → ' + cnt(nw) + '</span>' +
      '<span>현재 사탕 ' + candy(cur) + ' → ' + candy(nw) + '</span>' +
      '<span>현재 도감 ' + dex(cur) + ' → ' + dex(nw) + '종</span>';
  }
  function apply(data) {
    try {
      Object.keys(data.game || {}).forEach(function (k) { localStorage.setItem(k, data.game[k]); });
      Object.keys(data.learn || {}).forEach(function (k) { localStorage.setItem(k, data.learn[k]); });
      H().reloadAll();
      H().toast('백업에서 복원했어요');
      if ($('repdiff')) $('repdiff').hidden = true;
      render();
    } catch (e) { H().toast('복원하지 못했어요. 기존 기록은 그대로예요.'); }
  }

  PKV2.report = {
    summary: summary, open: open, close: close, render: render,
    stats: stats, backup: backup, restoreFile: restoreFile, collect: collect
  };
})();
