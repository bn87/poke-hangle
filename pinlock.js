/* 부모 암호 잠금 (2026-12-15) — 8711 입력하면 이 기기에서는 다시 묻지 않음 */
(function () {
  'use strict';
  var KEY = 'poke_hangul_pin_ok';
  var PIN = '8711';
  var buf = '';

  function stored() {
    try { return localStorage.getItem(KEY) === PIN; } catch (e) { return false; }
  }

  function unlock() {
    var el = document.getElementById('pk-pinlock');
    if (el) { el.hidden = true; if (el.parentNode) el.parentNode.removeChild(el); }
    document.documentElement.classList.remove('pk-locked');
    document.documentElement.className = document.documentElement.className.replace(/\bpk-locked\b/g, '').replace(/\s+/g, ' ').trim();
    try { document.dispatchEvent(new CustomEvent('pk:unlocked')); } catch (e) { }
  }

  function paintPad(box) {
    var pad = box.querySelector('.pl-pad');
    if (!pad || pad.children.length) return;
    var order = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    order.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pl-key' + (k === 'del' || k === 'ok' ? ' pl-ghost' : '');
      if (k === 'del') { b.textContent = '\u232b'; b.setAttribute('aria-label', '지우기'); }
      else if (k === 'ok') { b.textContent = '\u2713'; b.setAttribute('aria-label', '확인'); }
      else { b.textContent = k; b.setAttribute('aria-label', k); }
      b.dataset.k = k;
      pad.appendChild(b);
    });
  }

  function paintDots() {
    var dots = document.querySelectorAll('#pk-pinlock .pl-dots i');
    for (var i = 0; i < dots.length; i++) {
      if (i < buf.length) dots[i].classList.add('on'); else dots[i].classList.remove('on');
    }
  }

  function msg(t) {
    var m = document.querySelector('#pk-pinlock .pl-msg');
    if (!m) return;
    if (t) { m.textContent = t; m.classList.add('on'); } else { m.textContent = ''; m.classList.remove('on'); }
  }

  function shake() {
    var box = document.getElementById('pk-pinlock');
    if (!box) return;
    box.classList.remove('shake');
    void box.offsetWidth;
    box.classList.add('shake');
    if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) { } }
  }

  function press(k) {
    if (!document.getElementById('pk-pinlock')) return;
    if (k === 'del') { buf = buf.slice(0, -1); msg(''); paintDots(); return; }
    if (k === 'ok') { check(); return; }
    if (buf.length >= 4) return;
    buf += k;
    paintDots();
    msg('');
    if (buf.length === 4) setTimeout(check, 90);
  }

  function check() {
    if (buf === PIN) {
      try { localStorage.setItem(KEY, PIN); } catch (e) { }
      msg('');
      unlock();
      return;
    }
    buf = '';
    paintDots();
    shake();
    msg('암호가 달라요. 다시 눌러 주세요');
    setTimeout(function () { if (!document.getElementById('pk-pinlock')) return; msg(''); }, 1800);
  }

  function start() {
    if (stored()) { unlock(); return; }
    var box = document.getElementById('pk-pinlock');
    if (!box) return;
    paintPad(box);
    if (box.dataset.wired) return;
    box.dataset.wired = '1';
    box.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.pl-key') : null;
      if (b && b.dataset.k) press(b.dataset.k);
    });
    document.addEventListener('keydown', function (e) {
      if (!document.getElementById('pk-pinlock')) return;
      if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { press('del'); e.preventDefault(); }
      else if (e.key === 'Enter') { press('ok'); e.preventDefault(); }
    });
  }

  window.__pkPinLock = {
    isUnlocked: function () { return !document.getElementById('pk-pinlock'); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) { } }
  };
  start();
})();
