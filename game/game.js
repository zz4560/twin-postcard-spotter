/* Twin Postcards — game state, input, sound and overlays.
   Scenes and difference definitions live in scenes.js (window.TwinScenes).
   Everything runs offline from static files; no network, no libraries. */
(function () {
  'use strict';
  var S = window.TwinScenes;
  var LEVELS = S.LEVELS, W = S.W, H = S.H;

  var $ = function (id) { return document.getElementById(id); };
  var canvasL = $('canvasLeft'), canvasR = $('canvasRight');
  var wrapL = $('wrapLeft'), wrapR = $('wrapRight');

  /* ---------- persistent progress (best effort; file:// may refuse) ---------- */
  var store = {
    get: function () {
      try { return JSON.parse(window.localStorage.getItem('twin-postcards') || '{}'); }
      catch (e) { return {}; }
    },
    set: function (v) {
      try { window.localStorage.setItem('twin-postcards', JSON.stringify(v)); } catch (e) { /* in-memory only */ }
    }
  };
  var saved = store.get();

  /* ---------- state ---------- */
  var state = {
    level: 0,
    found: [],            /* boolean per difference */
    mistakes: 0,
    hintsLeft: 3,
    hintsUsed: 0,
    seconds: 0,
    score: 0,
    completed: saved.completed || [false, false, false, false],
    stars: saved.stars || [0, 0, 0, 0],
    totalScore: saved.totalScore || 0,
    totalSeconds: saved.totalSeconds || 0,
    sound: saved.sound !== false,
    finished: false,
    frozen: false,        /* screenshot states hold the clock still */
    hint: null,           /* {x,y,until} pulsing hint ring */
    misses: [],           /* recent wrong guesses {x,y,side,until} */
    crosshair: { x: W / 2, y: H / 2, visible: false }
  };

  /* deterministic screenshot / deep-link state: ?level=2&found=3&time=754&mistakes=1 */
  var params = new URLSearchParams(window.location.search);
  var shotLevel = parseInt(params.get('level') || '', 10);
  var shotFound = parseInt(params.get('found') || '', 10);
  var shotTime = parseInt(params.get('time') || '', 10);
  var shotMistakes = parseInt(params.get('mistakes') || '', 10);
  var isShotState = params.has('level') || params.has('found') || params.has('time');

  /* ---------- sound: tiny WebAudio synth, no audio files ---------- */
  var audioCtx = null;
  function tone(freq, start, dur, type, gain) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime + start;
      var osc = audioCtx.createOscillator(), g = audioCtx.createGain();
      osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain || 0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + dur + 0.05);
    } catch (e) { /* sound is decoration */ }
  }
  function chime() { tone(880, 0, 0.28, 'sine', 0.15); tone(1318, 0.09, 0.34, 'sine', 0.12); }
  function thud() { tone(196, 0, 0.22, 'triangle', 0.14); tone(147, 0.05, 0.26, 'triangle', 0.1); }
  function fanfare() { [659, 784, 988, 1319].forEach(function (f, i) { tone(f, i * 0.13, 0.42, 'sine', 0.14); }); }

  /* ---------- rendering ---------- */
  function fitCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || 760;
    var targetW = Math.round(cssW * dpr);
    var targetH = Math.round(targetW * H / W);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW; canvas.height = targetH;
    }
    return targetW / W;
  }

  function drawRing(c, d, now) {
    var pulse = 1 + Math.sin(now / 320) * 0.035;
    c.save();
    c.beginPath(); c.arc(d.x, d.y, d.r * pulse, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,214,90,.20)'; c.fill();
    c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.92)'; c.stroke();
    c.lineWidth = 5.5; c.strokeStyle = '#f2604c'; c.stroke();
    /* check badge at the top-right of the ring */
    var bx = d.x + d.r * 0.72, by = d.y - d.r * 0.72;
    c.beginPath(); c.arc(bx, by, 15, 0, Math.PI * 2);
    c.fillStyle = '#2e9e5b'; c.fill();
    c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke();
    c.beginPath();
    c.moveTo(bx - 7, by + 0.5); c.lineTo(bx - 2, by + 6); c.lineTo(bx + 8, by - 6);
    c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
    c.restore();
  }

  function drawBoard(canvas, twin, now) {
    var scale = fitCanvas(canvas);
    var c = canvas.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    LEVELS[state.level].draw(c, twin);
    var diffs = LEVELS[state.level].diffs;
    for (var i = 0; i < diffs.length; i++) {
      if (state.found[i]) drawRing(c, diffs[i], now);
    }
    /* hint pulse */
    if (state.hint && now < state.hint.until) {
      var remain = (state.hint.until - now) / 2200;
      var rr2 = state.hint.r * (1.7 - remain * 0.7);
      c.save();
      c.beginPath(); c.arc(state.hint.x, state.hint.y, rr2, 0, Math.PI * 2);
      c.fillStyle = 'rgba(242,182,61,.22)'; c.fill();
      c.lineWidth = 5; c.setLineDash([12, 9]);
      c.strokeStyle = '#f2b63d'; c.stroke();
      c.restore();
    }
    /* wrong-guess ripples on this side */
    state.misses.forEach(function (m) {
      if (m.side !== (twin ? 'R' : 'L') || now > m.until) return;
      var age = 1 - (m.until - now) / 650;
      c.save();
      c.beginPath(); c.arc(m.x, m.y, 12 + age * 30, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(214,63,46,' + (0.9 - age * 0.7) + ')';
      c.lineWidth = 4; c.stroke();
      c.strokeStyle = 'rgba(214,63,46,.95)'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(m.x - 10, m.y - 10); c.lineTo(m.x + 10, m.y + 10);
      c.moveTo(m.x + 10, m.y - 10); c.lineTo(m.x - 10, m.y + 10);
      c.stroke();
      c.restore();
    });
    /* keyboard crosshair lives on the original */
    if (!twin && state.crosshair.visible) {
      var p = state.crosshair;
      c.save();
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 7;
      c.beginPath(); c.arc(p.x, p.y, 26, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#0f5f5c'; c.lineWidth = 3.5;
      c.beginPath(); c.arc(p.x, p.y, 26, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(p.x - 38, p.y); c.lineTo(p.x - 14, p.y);
      c.moveTo(p.x + 14, p.y); c.lineTo(p.x + 38, p.y);
      c.moveTo(p.x, p.y - 38); c.lineTo(p.x, p.y - 14);
      c.moveTo(p.x, p.y + 14); c.lineTo(p.x, p.y + 38);
      c.stroke();
      c.restore();
    }
  }

  function render(now) {
    drawBoard(canvasL, false, now || performance.now());
    drawBoard(canvasR, true, now || performance.now());
  }
  /* gentle animation loop only while something is moving */
  var rafId = null;
  function animate() {
    render(performance.now());
    var now = performance.now();
    var busy = (state.hint && now < state.hint.until) ||
      state.misses.some(function (m) { return now < m.until; }) ||
      state.found.some(Boolean);
    if (busy) rafId = requestAnimationFrame(animate);
    else rafId = null;
  }
  function kick() { if (!rafId) rafId = requestAnimationFrame(animate); }

  /* ---------- HUD ---------- */
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function foundCount() { return state.found.filter(Boolean).length; }

  function buildTabs() {
    var nav = $('levelTabs');
    nav.innerHTML = '';
    LEVELS.forEach(function (lv, i) {
      var b = document.createElement('button');
      b.className = 'level-tab' + (i === state.level ? ' active' : '') + (state.completed[i] ? ' done' : '');
      b.textContent = (state.completed[i] ? '✓ ' : '') + (i + 1) + ' · ' + lv.name.split(' at ')[0].split(' — ')[0];
      b.title = lv.name;
      b.addEventListener('click', function () { startLevel(i); });
      nav.appendChild(b);
    });
  }

  function updateHud() {
    var lv = LEVELS[state.level];
    var found = foundCount(), total = lv.diffs.length, remaining = total - found;
    $('postcardNo').textContent = 'Postcard ' + (state.level + 1) + ' of ' + LEVELS.length;
    $('levelTitle').textContent = lv.name;
    $('foundCount').textContent = found + ' / ' + total;
    $('remainingCount').textContent = remaining + (remaining === 1 ? ' remaining' : ' remaining');
    $('timer').textContent = fmtTime(state.seconds);
    $('mistakes').textContent = state.mistakes;
    $('score').textContent = state.score;
    $('progressBar').style.width = (total ? (found / total) * 100 : 0) + '%';
    $('hintsLeft').textContent = '(' + state.hintsLeft + ' left)';
    $('hintBtn').disabled = state.hintsLeft <= 0 || state.finished;
    $('soundBtn').textContent = state.sound ? '♪ Sound on' : '♪ Muted';
    buildTabs();
  }

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2600);
  }

  /* ---------- level flow ---------- */
  function startLevel(idx, preset) {
    state.level = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var total = LEVELS[state.level].diffs.length;
    state.found = [];
    for (var i = 0; i < total; i++) state.found.push(false);
    state.mistakes = 0;
    state.hintsLeft = 3;
    state.hintsUsed = 0;
    state.seconds = 0;
    state.score = 0;
    state.finished = false;
    state.hint = null;
    state.misses = [];
    state.crosshair.visible = false;
    if (preset) {
      for (var k = 0; k < Math.min(preset.found || 0, total); k++) state.found[k] = true;
      state.seconds = preset.time || 0;
      state.mistakes = preset.mistakes || 0;
      state.score = foundCount() * 150 - state.mistakes * 25;
      state.frozen = true;
    } else {
      state.frozen = false;
    }
    hideOverlay();
    updateHud();
    render();
    kick();
  }

  function starsFor() {
    var penalty = state.mistakes * 2 + state.hintsUsed * 2 + Math.floor(state.seconds / 90);
    if (penalty <= 2) return 3;
    if (penalty <= 6) return 2;
    return 1;
  }

  function completeLevel() {
    state.finished = true;
    var timeBonus = Math.max(0, 300 - state.seconds);
    state.score += timeBonus;
    var stars = starsFor();
    if (!isShotState) {
      state.completed[state.level] = true;
      state.stars[state.level] = Math.max(state.stars[state.level], stars);
      state.totalScore += state.score;
      state.totalSeconds += state.seconds;
      store.set({
        completed: state.completed, stars: state.stars,
        totalScore: state.totalScore, totalSeconds: state.totalSeconds,
        sound: state.sound
      });
    }
    updateHud();
    fanfare();
    var isLast = state.level === LEVELS.length - 1;
    var allDone = state.completed.every(Boolean);
    var starStr = '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
    var html = '<h2>' + (isLast && allDone ? 'Album complete!' : 'Postcard complete!') + '</h2>' +
      '<div class="stars">' + starStr + '</div>' +
      '<p>You found every difference in <strong>' + LEVELS[state.level].name + '</strong> — ' +
      LEVELS[state.level].place + '.</p>' +
      '<div class="stats">' +
      '<div><span>Time</span><strong>' + fmtTime(state.seconds) + '</strong></div>' +
      '<div><span>Mistakes</span><strong>' + state.mistakes + '</strong></div>' +
      '<div><span>Score</span><strong>' + state.score + '</strong></div>' +
      (isLast && allDone
        ? '<div><span>Album score</span><strong>' + state.totalScore + '</strong></div>' +
          '<div><span>Album time</span><strong>' + fmtTime(state.totalSeconds) + '</strong></div>'
        : '') +
      '</div>' +
      '<button class="btn primary" id="overlayNext">' +
      (isLast ? (allDone ? 'Play the album again' : 'Back to postcard 1') : 'Next postcard →') +
      '</button> <button class="btn" id="overlayStay">Admire this one</button>';
    showOverlay(html);
    $('overlayNext').addEventListener('click', function () {
      if (isLast && allDone) {
        state.completed = [false, false, false, false];
        state.stars = [0, 0, 0, 0];
        state.totalScore = 0; state.totalSeconds = 0;
        store.set({ completed: state.completed, stars: state.stars, totalScore: 0, totalSeconds: 0, sound: state.sound });
        startLevel(0);
      } else {
        startLevel((state.level + 1) % LEVELS.length);
      }
    });
    $('overlayStay').addEventListener('click', hideOverlay);
  }

  /* ---------- guessing ---------- */
  function guess(x, y, side) {
    if (state.finished) return;
    var diffs = LEVELS[state.level].diffs;
    var best = -1, bestDist = Infinity;
    for (var i = 0; i < diffs.length; i++) {
      if (state.found[i]) continue;
      var dx = x - diffs[i].x, dy = y - diffs[i].y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= diffs[i].r + 14 && dist < bestDist) { best = i; bestDist = dist; }
    }
    if (best >= 0) {
      state.found[best] = true;
      state.score += 150;
      state.hint = null;
      chime();
      var remaining = diffs.length - foundCount();
      toast('Found: ' + diffs[best].label + (remaining ? ' · ' + remaining + ' to go' : ''));
      updateHud();
      render(); kick();
      if (remaining === 0) setTimeout(completeLevel, 650);
    } else {
      /* clicking an already-found ring is not a mistake */
      for (var j = 0; j < diffs.length; j++) {
        if (!state.found[j]) continue;
        var ddx = x - diffs[j].x, ddy = y - diffs[j].y;
        if (Math.sqrt(ddx * ddx + ddy * ddy) <= diffs[j].r + 10) {
          toast('Already found: ' + diffs[j].label);
          return;
        }
      }
      state.mistakes++;
      state.score = Math.max(0, state.score - 25);
      state.seconds += 5;
      state.misses.push({ x: x, y: y, side: side, until: performance.now() + 650 });
      var wrap = side === 'R' ? wrapR : wrapL;
      wrap.classList.remove('shake');
      void wrap.offsetWidth;
      wrap.classList.add('shake');
      thud();
      toast('Not there — that one matches. +5 seconds', true);
      updateHud();
      render(); kick();
    }
  }

  function canvasPoint(canvas, ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * W,
      y: (ev.clientY - rect.top) / rect.height * H
    };
  }
  canvasL.addEventListener('click', function (ev) {
    var p = canvasPoint(canvasL, ev); guess(p.x, p.y, 'L');
  });
  canvasR.addEventListener('click', function (ev) {
    var p = canvasPoint(canvasR, ev); guess(p.x, p.y, 'R');
  });

  function useHint() {
    if (state.finished || state.hintsLeft <= 0) return;
    var open = [];
    state.found.forEach(function (f, i) { if (!f) open.push(i); });
    if (!open.length) return;
    var pick = LEVELS[state.level].diffs[open[Math.floor(Math.random() * open.length)]];
    state.hintsLeft--;
    state.hintsUsed++;
    state.score = Math.max(0, state.score - 40);
    state.hint = { x: pick.x, y: pick.y, r: pick.r, until: performance.now() + 2200 };
    tone(1175, 0, 0.3, 'sine', 0.1);
    toast('Hint: look inside the golden ring…');
    updateHud();
    render(); kick();
  }

  /* ---------- overlay / help ---------- */
  function showOverlay(html) {
    $('dialogBox').innerHTML = html;
    $('overlay').classList.remove('hidden');
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }
  $('overlay').addEventListener('click', function (ev) {
    if (ev.target === $('overlay')) hideOverlay();
  });

  function showHelp() {
    showOverlay(
      '<h2>How to play</h2>' +
      '<p>Each postcard in the album was printed twice — but the twin picked up a few small changes on its way home.</p>' +
      '<ul>' +
      '<li>Compare the <strong>Original</strong> and its <strong>Twin</strong> side by side.</li>' +
      '<li>Click (or tap) either picture where something differs: a colour, a count, a missing gull, a changed sign…</li>' +
      '<li>Found differences are ringed on <strong>both</strong> pictures. The big coral counter shows how many remain.</li>' +
      '<li>A wrong guess adds a mistake and 5 seconds. You get <strong>3 hints</strong> per postcard.</li>' +
      '<li>Finish all four postcards to complete the album and earn stars.</li>' +
      '</ul>' +
      '<p>Keyboard: <kbd>H</kbd> hint · <kbd>R</kbd> restart · <kbd>N</kbd> next · <kbd>1–4</kbd> jump to a postcard · ' +
      '<kbd>←↑↓→</kbd> move the ring on the original, <kbd>Enter</kbd> to guess · <kbd>M</kbd> mute.</p>' +
      '<button class="btn primary" id="helpClose">Start spotting</button>'
    );
    $('helpClose').addEventListener('click', hideOverlay);
  }

  /* ---------- controls ---------- */
  $('hintBtn').addEventListener('click', useHint);
  $('restartBtn').addEventListener('click', function () { startLevel(state.level); toast('Fresh postcard — good hunting!'); });
  $('nextBtn').addEventListener('click', function () { startLevel((state.level + 1) % LEVELS.length); });
  $('helpBtn').addEventListener('click', showHelp);
  $('soundBtn').addEventListener('click', function () {
    state.sound = !state.sound;
    store.set({
      completed: state.completed, stars: state.stars,
      totalScore: state.totalScore, totalSeconds: state.totalSeconds, sound: state.sound
    });
    updateHud();
    if (state.sound) chime();
  });

  document.addEventListener('keydown', function (ev) {
    var key = ev.key;
    if (key === 'Escape') { hideOverlay(); return; }
    if (!$('overlay').classList.contains('hidden')) return;
    var step = ev.shiftKey ? 42 : 18;
    var p = state.crosshair;
    switch (key) {
      case 'h': case 'H': useHint(); break;
      case 'r': case 'R': startLevel(state.level); break;
      case 'n': case 'N': startLevel((state.level + 1) % LEVELS.length); break;
      case 'm': case 'M': $('soundBtn').click(); break;
      case '?': case 'i': case 'I': showHelp(); break;
      case '1': case '2': case '3': case '4':
        startLevel(parseInt(key, 10) - 1); break;
      case 'ArrowLeft': p.visible = true; p.x = Math.max(10, p.x - step); ev.preventDefault(); render(); break;
      case 'ArrowRight': p.visible = true; p.x = Math.min(W - 10, p.x + step); ev.preventDefault(); render(); break;
      case 'ArrowUp': p.visible = true; p.y = Math.max(10, p.y - step); ev.preventDefault(); render(); break;
      case 'ArrowDown': p.visible = true; p.y = Math.min(H - 10, p.y + step); ev.preventDefault(); render(); break;
      case 'Enter': case ' ':
        if (p.visible) { ev.preventDefault(); guess(p.x, p.y, 'L'); }
        break;
    }
  });

  /* ---------- clock ---------- */
  setInterval(function () {
    if (!state.finished && !state.frozen && $('overlay').classList.contains('hidden')) {
      state.seconds++;
      $('timer').textContent = fmtTime(state.seconds);
    }
  }, 1000);

  window.addEventListener('resize', function () { render(); });

  /* ---------- boot ---------- */
  if (isShotState) {
    startLevel(isNaN(shotLevel) ? 0 : shotLevel - 1, {
      found: isNaN(shotFound) ? 0 : shotFound,
      time: isNaN(shotTime) ? 0 : shotTime,
      mistakes: isNaN(shotMistakes) ? 0 : shotMistakes
    });
  } else {
    startLevel(0);
  }
})();
