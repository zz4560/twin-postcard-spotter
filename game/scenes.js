/* Twin Postcards — every scene is drawn from scratch with canvas 2D primitives.
   Each level draws twice: variant=false is the original, variant=true is its twin.
   The difference list for a level is the single source of truth: the twin drawing
   changes exactly those spots, and game.js uses the same {x,y,r,label} entries
   for click testing and for the rings drawn on both pictures. Scene space is
   always 800 x 560, whatever size the canvas is displayed at. */
(function () {
  'use strict';
  var W = 800, H = 560;

  /* ---------- small drawing helpers ---------- */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } }
  function ell(c, x, y, rx, ry, fill, rot) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function poly(c, pts, fill) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function line(c, x1, y1, x2, y2, stroke, w) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = stroke; c.lineWidth = w || 3; c.lineCap = 'round'; c.stroke();
  }
  function txt(c, s, x, y, size, fill, align, weight, font) {
    c.fillStyle = fill; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.font = (weight || '700') + ' ' + size + 'px ' + (font || 'Georgia, serif');
    c.fillText(s, x, y);
  }
  function grad(c, x0, y0, x1, y1, stops) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    return g;
  }
  /* deterministic pseudo-random, so both twins share every speckle */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cloud(c, x, y, s, fill) {
    c.fillStyle = fill || 'rgba(255,255,255,.92)';
    ell(c, x, y, 46 * s, 20 * s, c.fillStyle);
    ell(c, x - 34 * s, y + 6 * s, 32 * s, 15 * s, c.fillStyle);
    ell(c, x + 36 * s, y + 6 * s, 34 * s, 16 * s, c.fillStyle);
    ell(c, x + 4 * s, y - 13 * s, 30 * s, 18 * s, c.fillStyle);
  }
  function gull(c, x, y, s, stroke) {
    c.beginPath();
    c.moveTo(x - 18 * s, y); c.quadraticCurveTo(x - 7 * s, y - 11 * s, x, y);
    c.quadraticCurveTo(x + 7 * s, y - 11 * s, x + 18 * s, y);
    c.strokeStyle = stroke || '#33555e'; c.lineWidth = 3 * s; c.lineCap = 'round'; c.stroke();
    circ(c, x, y + 2 * s, 3.4 * s, stroke || '#33555e');
  }
  function sun(c, x, y, r, core, halo) {
    var g = c.createRadialGradient(x, y, r * 0.3, x, y, r * 3.1);
    g.addColorStop(0, halo || 'rgba(255,205,90,.75)');
    g.addColorStop(1, 'rgba(255,205,90,0)');
    c.fillStyle = g; c.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    circ(c, x, y, r, core || '#ffd35c');
    circ(c, x - r * 0.3, y - r * 0.3, r * 0.55, 'rgba(255,240,180,.8)');
  }
  function bunting(c, x1, y1, x2, y2, sag, n, cols) {
    var i, t, x, y;
    c.beginPath(); c.moveTo(x1, y1);
    c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
    c.strokeStyle = 'rgba(60,50,40,.55)'; c.lineWidth = 2; c.stroke();
    for (i = 0; i < n; i++) {
      t = (i + 0.5) / n;
      x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
      y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + sag * 2) + t * t * y2;
      poly(c, [[x - 11, y], [x + 11, y], [x, y + 24]], cols[i % cols.length]);
    }
  }
  function windowPane(c, x, y, w, h, lit, frame) {
    rr(c, x - 3, y - 3, w + 6, h + 6, 4); c.fillStyle = frame || '#fff8ea'; c.fill();
    rr(c, x, y, w, h, 3); c.fillStyle = lit ? '#ffca55' : '#9fc6cf'; c.fill();
    if (!lit) { poly(c, [[x + 3, y + h - 4], [x + w * 0.55, y + 4], [x + w * 0.8, y + 4], [x + w * 0.35, y + h - 4]], 'rgba(255,255,255,.45)'); }
    line(c, x + w / 2, y, x + w / 2, y + h, frame || '#fff8ea', 3);
    line(c, x, y + h / 2, x + w, y + h / 2, frame || '#fff8ea', 3);
  }
  function cottage(c, x, y, w, h, wall, roof, opts) {
    opts = opts || {};
    rr(c, x, y, w, h, 4); c.fillStyle = wall; c.fill();
    c.fillStyle = 'rgba(0,0,0,.06)';
    for (var i = 1; i < 5; i++) c.fillRect(x, y + (h / 5) * i, w, 2);
    poly(c, [[x - 12, y + 4], [x + w / 2, y - h * 0.52], [x + w + 12, y + 4]], roof);
    c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 2;
    for (var t = 0.25; t < 1; t += 0.25) {
      c.beginPath();
      c.moveTo(x - 12 + (w / 2 + 12) * t, y + 4 - h * 0.52 * t);
      c.lineTo(x + w + 12 - (w / 2 + 12) * t, y + 4 - h * 0.52 * t);
      c.stroke();
    }
    if (opts.chimney) {
      c.fillStyle = '#a9604c'; c.fillRect(x + w * 0.72, y - h * 0.52, 18, 34);
      c.fillStyle = '#8c4c3a'; c.fillRect(x + w * 0.72 - 3, y - h * 0.52 - 6, 24, 8);
    }
    var dw = Math.min(34, w * 0.3);
    rr(c, x + w / 2 - dw / 2, y + h - 58, dw, 58, 14); c.fillStyle = opts.door || '#0f5f5c'; c.fill();
    circ(c, x + w / 2 + dw / 2 - 8, y + h - 28, 3.5, '#f2b63d');
    windowPane(c, x + 14, y + 22, 30, 36, opts.litLeft);
    windowPane(c, x + w - 44, y + 22, 30, 36, opts.litRight);
    /* flower box */
    rr(c, x + 10, y + 62, 38, 10, 4); c.fillStyle = '#7a4a2b'; c.fill();
    ['#f2604c', '#f2b63d', '#ef7fae', '#fff'].forEach(function (col, i) {
      circ(c, x + 17 + i * 9, y + 60, 5, col);
    });
  }
  function tree(c, x, y, s, greens) {
    c.fillStyle = '#7a4a2b';
    poly(c, [[x - 7 * s, y], [x - 3 * s, y - 58 * s], [x + 3 * s, y - 58 * s], [x + 7 * s, y]], '#7a4a2b');
    line(c, x, y - 44 * s, x - 26 * s, y - 72 * s, '#7a4a2b', 6 * s);
    line(c, x, y - 50 * s, x + 24 * s, y - 78 * s, '#7a4a2b', 6 * s);
    var cols = greens || ['#3e8e5a', '#57a866', '#2f7a4c', '#6fbc7c'];
    [[0, -96, 44], [-36, -72, 32], [36, -74, 34], [-14, -116, 30], [18, -112, 28]].forEach(function (b, i) {
      circ(c, x + b[0] * s, y + b[1] * s, b[2] * s, cols[i % cols.length]);
    });
    var r = rng(Math.round(x * 7 + y));
    for (var i = 0; i < 14; i++) {
      circ(c, x + (r() - 0.5) * 86 * s, y - (62 + r() * 66) * s, 3.2 * s,
        ['#f6c453', '#ef7fae', '#ffffff'][i % 3]);
    }
  }
  function lampPost(c, x, y, h, lit, pole) {
    line(c, x, y, x, y - h, pole || '#23424a', 6);
    ell(c, x, y, 16, 5, 'rgba(0,0,0,.18)');
    poly(c, [[x - 15, y - h - 18], [x + 15, y - h - 18], [x + 9, y - h - 34], [x - 9, y - h - 34]], pole || '#23424a');
    rr(c, x - 11, y - h - 18, 22, 26, 5);
    c.fillStyle = lit ? '#ffd35c' : '#c8d6d2'; c.fill();
    if (lit) {
      var g = c.createRadialGradient(x, y - h - 5, 4, x, y - h - 5, 52);
      g.addColorStop(0, 'rgba(255,205,90,.55)'); g.addColorStop(1, 'rgba(255,205,90,0)');
      c.fillStyle = g; c.fillRect(x - 54, y - h - 59, 108, 108);
    }
    circ(c, x, y - h - 38, 4, pole || '#23424a');
  }
  function barrel(c, x, y, s, band) {
    ell(c, x, y, 26 * s, 6 * s, 'rgba(0,0,0,.16)');
    rr(c, x - 23 * s, y - 52 * s, 46 * s, 52 * s, 12 * s);
    c.fillStyle = '#a96f3f'; c.fill();
    c.fillStyle = '#96602f';
    [-13, 0, 13].forEach(function (o) { c.fillRect(x + o * s - 2, y - 50 * s, 4, 48 * s); });
    c.fillStyle = band || '#5b4632';
    c.fillRect(x - 23 * s, y - 42 * s, 46 * s, 7 * s);
    c.fillRect(x - 23 * s, y - 16 * s, 46 * s, 7 * s);
    ell(c, x, y - 52 * s, 23 * s, 7 * s, '#c08a52');
    ell(c, x, y - 52 * s, 15 * s, 4.4 * s, '#a96f3f');
  }
  function crate(c, x, y, w, h, contents) {
    ell(c, x + w / 2, y + h, w / 2, 6, 'rgba(0,0,0,.15)');
    rr(c, x, y, w, h, 4); c.fillStyle = '#c08a52'; c.fill();
    c.strokeStyle = '#8c5a2e'; c.lineWidth = 3;
    c.strokeRect(x + 3, y + 3, w - 6, h - 6);
    line(c, x + 3, y + h / 2, x + w - 3, y + h / 2, '#8c5a2e', 3);
    if (contents) {
      var cols = contents;
      for (var i = 0; i < 7; i++) {
        circ(c, x + 12 + (i % 4) * (w - 24) / 3, y - 2 - Math.floor(i / 4) * 13, 10, cols[i % cols.length]);
        circ(c, x + 9 + (i % 4) * (w - 24) / 3, y - 6 - Math.floor(i / 4) * 13, 3.4, 'rgba(255,255,255,.55)');
      }
    }
  }
  function cat(c, x, y, s, fur, scarf) {
    ell(c, x, y, 34 * s, 7 * s, 'rgba(0,0,0,.16)');
    /* tail */
    c.beginPath(); c.moveTo(x + 24 * s, y - 8 * s);
    c.quadraticCurveTo(x + 48 * s, y - 22 * s, x + 42 * s, y - 48 * s);
    c.strokeStyle = fur; c.lineWidth = 10 * s; c.lineCap = 'round'; c.stroke();
    ell(c, x, y - 24 * s, 28 * s, 25 * s, fur);
    ell(c, x - 4 * s, y - 16 * s, 16 * s, 14 * s, 'rgba(255,255,255,.55)');
    circ(c, x - 4 * s, y - 58 * s, 21 * s, fur);
    poly(c, [[x - 22 * s, y - 70 * s], [x - 18 * s, y - 90 * s], [x - 6 * s, y - 74 * s]], fur);
    poly(c, [[x + 4 * s, y - 75 * s], [x + 14 * s, y - 90 * s], [x + 17 * s, y - 68 * s]], fur);
    poly(c, [[x - 19 * s, y - 73 * s], [x - 17 * s, y - 84 * s], [x - 10 * s, y - 74 * s]], '#f4a7b9');
    poly(c, [[x + 7 * s, y - 74 * s], [x + 13 * s, y - 84 * s], [x + 14 * s, y - 71 * s]], '#f4a7b9');
    /* sleepy closed eyes + nose */
    c.strokeStyle = '#3a3230'; c.lineWidth = 2.6 * s;
    c.beginPath(); c.arc(x - 12 * s, y - 58 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.beginPath(); c.arc(x + 5 * s, y - 58 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    poly(c, [[x - 6 * s, y - 50 * s], [x, y - 50 * s], [x - 3 * s, y - 46 * s]], '#e56b8a');
    line(c, x - 22 * s, y - 50 * s, x - 34 * s, y - 52 * s, 'rgba(58,50,48,.6)', 1.8 * s);
    line(c, x + 12 * s, y - 50 * s, x + 24 * s, y - 52 * s, 'rgba(58,50,48,.6)', 1.8 * s);
    ell(c, x - 18 * s, y - 4 * s, 12 * s, 6 * s, fur);
    ell(c, x + 14 * s, y - 4 * s, 12 * s, 6 * s, fur);
    if (scarf) {
      rr(c, x - 24 * s, y - 44 * s, 42 * s, 13 * s, 6 * s); c.fillStyle = scarf; c.fill();
      poly(c, [[x + 8 * s, y - 34 * s], [x + 22 * s, y - 34 * s], [x + 18 * s, y - 8 * s], [x + 6 * s, y - 10 * s]], scarf);
      line(c, x + 8 * s, y - 13 * s, x + 19 * s, y - 13 * s, 'rgba(255,255,255,.75)', 3 * s);
    }
  }
  function dog(c, x, y, s, fur, bandana) {
    ell(c, x, y, 42 * s, 7 * s, 'rgba(0,0,0,.16)');
    ell(c, x, y - 34 * s, 38 * s, 24 * s, fur);
    circ(c, x + 38 * s, y - 56 * s, 22 * s, fur);
    ell(c, x + 54 * s, y - 48 * s, 15 * s, 10 * s, fur);
    circ(c, x + 66 * s, y - 50 * s, 5 * s, '#3a3230');
    ell(c, x + 30 * s, y - 66 * s, 9 * s, 17 * s, '#8c5a2e', 0.35);
    circ(c, x + 44 * s, y - 60 * s, 3.6 * s, '#2c2422');
    circ(c, x - 12 * s, y - 42 * s, 13 * s, 'rgba(140,90,46,.75)');
    [-26, -8, 18, 32].forEach(function (o) {
      rr(c, x + (o - 6) * s, y - 28 * s, 12 * s, 28 * s, 5 * s); c.fillStyle = fur; c.fill();
    });
    c.beginPath(); c.moveTo(x - 36 * s, y - 46 * s);
    c.quadraticCurveTo(x - 58 * s, y - 62 * s, x - 50 * s, y - 80 * s);
    c.strokeStyle = fur; c.lineWidth = 10 * s; c.lineCap = 'round'; c.stroke();
    if (bandana) {
      poly(c, [[x + 22 * s, y - 46 * s], [x + 46 * s, y - 44 * s], [x + 34 * s, y - 24 * s]], bandana);
      circ(c, x + 34 * s, y - 38 * s, 3 * s, '#fff');
    }
  }
  function person(c, x, y, s, coat, skin, hat) {
    ell(c, x, y, 20 * s, 5 * s, 'rgba(0,0,0,.16)');
    poly(c, [[x - 15 * s, y], [x - 11 * s, y - 56 * s], [x + 11 * s, y - 56 * s], [x + 15 * s, y]], coat);
    circ(c, x, y - 68 * s, 13 * s, skin || '#f2c49b');
    if (hat) {
      ell(c, x, y - 77 * s, 19 * s, 5 * s, hat);
      rr(c, x - 11 * s, y - 92 * s, 22 * s, 16 * s, 6 * s); c.fillStyle = hat; c.fill();
    } else {
      c.beginPath(); c.arc(x, y - 71 * s, 13 * s, Math.PI, Math.PI * 2);
      c.fillStyle = '#5b4632'; c.fill();
    }
    line(c, x - 12 * s, y - 48 * s, x - 24 * s, y - 26 * s, coat, 9 * s);
    line(c, x + 12 * s, y - 48 * s, x + 23 * s, y - 30 * s, coat, 9 * s);
  }
  function waves(c, x0, x1, y0, y1, col, seed, n) {
    var r = rng(seed);
    c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
    for (var i = 0; i < (n || 46); i++) {
      var x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), w = 16 + r() * 30;
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + w / 2, y - 7, x + w, y); c.stroke();
    }
  }
  function sparkles(c, x0, x1, y0, y1, col, seed, n) {
    var r = rng(seed);
    for (var i = 0; i < (n || 40); i++) {
      var x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = 2 + r() * 4;
      line(c, x - s, y, x + s, y, col, 2);
      line(c, x, y - s, x, y + s, col, 2);
    }
  }
  function flowers(c, x0, x1, y, seed, n) {
    var r = rng(seed), cols = ['#f2604c', '#f2b63d', '#ef7fae', '#ffffff', '#8e6cc8'];
    for (var i = 0; i < (n || 26); i++) {
      var x = x0 + r() * (x1 - x0), yy = y + (r() - 0.5) * 16;
      line(c, x, yy + 10, x, yy, '#3e8e5a', 2.5);
      circ(c, x, yy - 3, 4.6, cols[i % cols.length]);
      circ(c, x, yy - 3, 1.8, '#fff3c9');
    }
  }
  function clockFace(c, x, y, r, hour, minute, rim) {
    circ(c, x, y, r + 7, rim || '#0f5f5c');
    circ(c, x, y, r, '#fff8ea');
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2;
      line(c, x + Math.sin(a) * (r - 9), y - Math.cos(a) * (r - 9),
        x + Math.sin(a) * (r - 3), y - Math.cos(a) * (r - 3), '#173f3a', i % 3 === 0 ? 4 : 2);
    }
    var ha = ((hour % 12) + minute / 60) / 12 * Math.PI * 2;
    var ma = (minute / 60) * Math.PI * 2;
    line(c, x, y, x + Math.sin(ha) * r * 0.52, y - Math.cos(ha) * r * 0.52, '#173f3a', 6);
    line(c, x, y, x + Math.sin(ma) * r * 0.78, y - Math.cos(ma) * r * 0.78, '#f2604c', 4);
    circ(c, x, y, 5, '#f2b63d');
  }
  function awning(c, x, y, w, h, colA, colB) {
    var n = Math.max(5, Math.round(w / 26)), sw = w / n, i;
    for (i = 0; i < n; i++) {
      poly(c, [[x + i * sw, y + h], [x + i * sw + 8, y], [x + (i + 1) * sw + 8, y], [x + (i + 1) * sw, y + h]],
        i % 2 ? colB : colA);
      c.beginPath(); c.arc(x + i * sw + sw / 2, y + h, sw / 2, 0, Math.PI);
      c.fillStyle = i % 2 ? colB : colA; c.fill();
    }
  }

  /* ================= Level 1 — Harbour Morning ================= */
  function drawHarbour(c, twin) {
    c.fillStyle = grad(c, 0, 0, 0, 380, [[0, '#8fd0e8'], [0.55, '#cdeef2'], [1, '#fdf0cd']]);
    c.fillRect(0, 0, W, H);
    sun(c, 606, 74, 34);
    cloud(c, 180, 66, 1); cloud(c, 420, 48, 0.75); cloud(c, 740, 150, 0.65, 'rgba(255,255,255,.8)');
    gull(c, 300, 104, 1); gull(c, 356, 132, 0.75); gull(c, 520, 120, 0.85);
    if (!twin) gull(c, 714, 88, 1.1);               /* diff 4: gull gone */
    /* far hills */
    poly(c, [[0, 300], [130, 218], [300, 286], [470, 226], [640, 292], [800, 240], [800, 380], [0, 380]], '#8fc7a8');
    poly(c, [[0, 330], [200, 268], [430, 326], [650, 276], [800, 318], [800, 390], [0, 390]], '#6fb08d');
    /* cottages along the back */
    cottage(c, 168, 252, 104, 96, '#fff3d9', '#c65b45', { chimney: true, door: '#0f5f5c', litLeft: false, litRight: true });
    cottage(c, 286, 240, 112, 108, '#fde3c8', '#8e6cc8', { chimney: true, door: '#f2604c', litLeft: !twin, litRight: false }); /* diff 5 */
    cottage(c, 412, 254, 100, 94, '#dff0e2', '#0f7a72', { door: '#f2b63d', litLeft: true, litRight: false });
    cottage(c, 526, 246, 96, 100, '#ffe9ec', '#b04a63', { chimney: true, door: '#33555e', litLeft: false, litRight: true });
    tree(c, 150, 356, 0.85); tree(c, 640, 352, 0.8);
    bunting(c, 176, 238, 612, 232, 26, 15, ['#f2604c', '#f2b63d', '#17807a', '#ef7fae', '#fff']);
    /* lighthouse on rocks, left */
    poly(c, [[6, 430], [44, 366], [112, 360], [152, 430], [140, 470], [18, 470]], '#7d8a8c');
    poly(c, [[30, 430], [66, 380], [104, 430]], '#95a5a6');
    waves(c, 4, 170, 438, 478, 'rgba(255,255,255,.8)', 11, 12);
    var lx = 80;
    poly(c, [[lx - 30, 378], [lx - 21, 150], [lx + 21, 150], [lx + 30, 378]], '#fff8ea');
    c.save();
    c.beginPath();
    c.moveTo(lx - 30, 378); c.lineTo(lx - 21, 150); c.lineTo(lx + 21, 150); c.lineTo(lx + 30, 378);
    c.closePath(); c.clip();
    c.fillStyle = twin ? '#17807a' : '#f2604c';    /* diff 1: band colour */
    c.fillRect(lx - 32, 196, 64, 34);
    c.fillStyle = '#f2604c'; c.fillRect(lx - 32, 268, 64, 34);
    c.fillStyle = '#f2604c'; c.fillRect(lx - 32, 338, 64, 34);
    c.restore();
    rr(c, lx - 26, 140, 52, 14, 5); c.fillStyle = '#33555e'; c.fill();
    rr(c, lx - 17, 106, 34, 36, 6); c.fillStyle = '#ffd35c'; c.fill();
    line(c, lx, 106, lx, 142, '#33555e', 4);
    poly(c, [[lx - 24, 108], [lx, 78], [lx + 24, 108]], '#c63f2e');
    circ(c, lx, 74, 5, '#33555e');
    rr(c, lx - 11, 322, 22, 34, 10); c.fillStyle = '#0f5f5c'; c.fill();
    windowPane(c, lx - 9, 240, 18, 24, true);
    /* sea */
    c.fillStyle = grad(c, 0, 348, 0, 500, [[0, '#3fa7b8'], [1, '#177e93']]);
    c.fillRect(0, 348, W, 140);
    waves(c, 10, 790, 360, 476, 'rgba(255,255,255,.5)', 23, 52);
    sparkles(c, 480, 740, 356, 440, 'rgba(255,236,170,.85)', 31, 22);
    /* sailboat, centre-right */
    (function () {
      var bx = 498, by = 424;
      ell(c, bx, by + 26, 74, 9, 'rgba(10,70,90,.3)');
      line(c, bx, by - 6, bx, by - 176, '#7a4a2b', 6);
      poly(c, [[bx + 6, by - 168], [bx + 6, by - 22], [bx + 74, by - 22]], '#fff8ea');
      poly(c, [[bx - 6, by - 150], [bx - 6, by - 22], [bx - 58, by - 22]], '#fde9c9');
      poly(c, [[bx + 6, by - 118], [bx + 6, by - 22], [bx + 52, by - 22]], 'rgba(242,182,61,.35)');
      poly(c, [[bx, by - 180], [bx + 46, by - 166], [bx, by - 152]], twin ? '#17807a' : '#f2604c'); /* diff 6 */
      c.beginPath(); c.moveTo(bx, by - 180); c.lineTo(bx + 46, by - 166); c.lineTo(bx, by - 152); c.closePath();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5; c.stroke();
      poly(c, [[bx - 82, by - 14], [bx + 88, by - 14], [bx + 62, by + 24], [bx - 54, by + 24]], '#0f5f5c');
      c.fillStyle = '#f2b63d'; c.fillRect(bx - 82, by - 14, 170, 8);
      circ(c, bx - 30, by + 6, 7, '#fff8ea'); circ(c, bx + 2, by + 6, 7, '#fff8ea'); circ(c, bx + 34, by + 6, 7, '#fff8ea');
      person(c, bx - 34, by - 12, 0.62, '#f2604c', '#f2c49b', '#f2b63d');
    })();
    /* fishing boat, centre-left, with its name on the hull */
    (function () {
      var bx = 330, by = 446;
      ell(c, bx, by + 30, 96, 10, 'rgba(10,70,90,.3)');
      poly(c, [[bx - 104, by - 26], [bx + 108, by - 26], [bx + 78, by + 28], [bx - 72, by + 28]], '#c65b45');
      c.fillStyle = '#fff8ea'; c.fillRect(bx - 104, by - 26, 212, 9);
      txt(c, twin ? 'JUNE' : 'MAY', bx + 34, by + 4, 25, '#fff8ea', 'center', '800'); /* diff 2 */
      rr(c, bx - 78, by - 78, 74, 54, 7); c.fillStyle = '#fff3d9'; c.fill();
      poly(c, [[bx - 84, by - 76], [bx - 41, by - 100], [bx + 2, by - 76]], '#0f5f5c');
      windowPane(c, bx - 66, by - 66, 24, 26, true);
      windowPane(c, bx - 34, by - 66, 24, 26, false);
      line(c, bx + 52, by - 24, bx + 52, by - 118, '#7a4a2b', 6);
      line(c, bx + 52, by - 112, bx - 70, by - 92, 'rgba(60,50,40,.6)', 2);
      line(c, bx + 52, by - 112, bx + 96, by - 26, 'rgba(60,50,40,.6)', 2);
      circ(c, bx + 52, by - 122, 7, '#ffd35c');
      /* stacked fish crates + nets + buoys on deck */
      crate(c, bx + 8, by - 48, 52, 26, ['#bcd9e8', '#8fb8cc', '#d7ecf4']);
      c.strokeStyle = 'rgba(240,230,200,.85)'; c.lineWidth = 2;
      for (var i = 0; i < 4; i++) {
        c.beginPath(); c.arc(bx + 84, by - 8 + i * 3, 16 - i * 2, 0.1, Math.PI * 0.95); c.stroke();
      }
      circ(c, bx - 92, by + 16, 11, '#f2604c'); circ(c, bx - 92, by + 16, 5, '#fff');
      circ(c, bx + 96, by + 14, 11, '#f2b63d'); circ(c, bx + 96, by + 14, 5, '#fff');
      person(c, bx - 96, by - 24, 0.66, '#17807a', '#c98a5e', '#f2604c');
    })();
    /* small rowing boat, far left */
    (function () {
      var bx = 196, by = 470;
      poly(c, [[bx - 52, by - 12], [bx + 54, by - 12], [bx + 36, by + 12], [bx - 34, by + 12]], '#f2b63d');
      c.fillStyle = '#c98a1f'; c.fillRect(bx - 52, by - 12, 106, 6);
      line(c, bx - 10, by - 14, bx - 44, by + 10, '#7a4a2b', 5);
      line(c, bx + 16, by - 14, bx + 48, by + 8, '#7a4a2b', 5);
      person(c, bx + 2, by - 12, 0.55, '#8e6cc8', '#f2c49b', null);
    })();
    /* quay */
    c.fillStyle = grad(c, 0, 486, 0, 560, [[0, '#d9c49c'], [1, '#bfa87e']]);
    c.fillRect(0, 486, W, 74);
    c.strokeStyle = 'rgba(120,95,60,.4)'; c.lineWidth = 2;
    for (var qx = 0; qx < W; qx += 64) { line(c, qx, 486, qx - 18, 560, 'rgba(120,95,60,.35)', 2); }
    line(c, 0, 512, W, 512, 'rgba(120,95,60,.35)', 2);
    line(c, 0, 538, W, 538, 'rgba(120,95,60,.35)', 2);
    c.fillStyle = '#8c7a5c'; c.fillRect(0, 480, W, 9);
    /* bollards + rope */
    [250, 430, 610].forEach(function (x) {
      rr(c, x - 9, 462, 18, 26, 6); c.fillStyle = '#33555e'; c.fill();
      ell(c, x, 462, 13, 5, '#4a6a72');
    });
    c.beginPath(); c.moveTo(259, 468); c.quadraticCurveTo(340, 492, 421, 468);
    c.strokeStyle = '#c9a86a'; c.lineWidth = 5; c.stroke();
    /* barrels + crates, left of quay */
    barrel(c, 66, 540, 1); barrel(c, 122, 544, 1.08, '#c63f2e');
    if (!twin) barrel(c, 178, 540, 0.95);           /* diff 7: third barrel */
    crate(c, 216, 508, 62, 40, ['#f2604c', '#f6a03c', '#f2b63d']);
    crate(c, 286, 516, 54, 34, ['#7dbb7d', '#a8d08d', '#57a866']);
    /* market stall, right */
    (function () {
      var sx = 640, sy = 486;
      ell(c, sx + 72, sy + 6, 86, 9, 'rgba(0,0,0,.16)');
      line(c, sx + 8, sy, sx + 8, sy - 128, '#7a4a2b', 7);
      line(c, sx + 136, sy, sx + 136, sy - 128, '#7a4a2b', 7);
      rr(c, sx, sy - 66, 144, 66, 6); c.fillStyle = '#a96f3f'; c.fill();
      c.fillStyle = '#96602f';
      for (var i = 1; i < 5; i++) c.fillRect(sx + i * 29, sy - 66, 3, 66);
      rr(c, sx - 6, sy - 76, 156, 14, 6); c.fillStyle = '#7a4a2b'; c.fill();
      crate(c, sx + 6, sy - 104, 58, 30, ['#f2604c', '#ef7fae', '#f6a03c']);
      crate(c, sx + 74, sy - 104, 58, 30, ['#f2b63d', '#f6d453', '#f6a03c']);
      awning(c, sx - 14, sy - 168, 172, 38, twin ? '#17807a' : '#f2604c', '#fff6e3'); /* diff 8 */
      txt(c, 'FISH · FRUIT', sx + 72, sy - 30, 17, '#fff3d9', 'center', '800', '"Avenir Next", sans-serif');
      person(c, sx + 72, sy - 74, 0.8, '#f2b63d', '#8c5a3a', '#0f5f5c');
      /* hanging lanterns */
      [sx + 18, sx + 72, sx + 126].forEach(function (x, i) {
        line(c, x, sy - 128, x, sy - 112, '#5b4632', 2);
        ell(c, x, sy - 100, 10, 13, ['#f2604c', '#f2b63d', '#ef7fae'][i]);
        line(c, x - 10, sy - 100, x + 10, sy - 100, 'rgba(255,255,255,.7)', 2);
      });
    })();
    lampPost(c, 392, 540, 104, false);
    lampPost(c, 566, 540, 104, false);
    person(c, 468, 544, 0.92, '#c65b45', '#f2c49b', '#fff3d9');
    person(c, 512, 546, 0.78, '#17807a', '#c98a5e', null);
    cat(c, 612, 544, 0.95, '#f0e6da', twin ? '#f2b63d' : '#f2604c'); /* diff 3 */
    flowers(c, 330, 420, 548, 41, 12);
  }

  /* ================= Level 2 — Market Square at Noon ================= */
  function drawMarket(c, twin) {
    c.fillStyle = grad(c, 0, 0, 0, 340, [[0, '#79c4e8'], [0.6, '#bfe9f2'], [1, '#fdf0cd']]);
    c.fillRect(0, 0, W, H);
    sun(c, 96, 72, 32);
    cloud(c, 300, 58, 0.85); cloud(c, 620, 84, 1); cloud(c, 752, 44, 0.6);
    gull(c, 470, 66, 0.8); gull(c, 520, 96, 0.65);
    /* shopfronts */
    function shop(x, w, wall, roof, sign, signCol, awnA) {
      rr(c, x, 196, w, 150, 5); c.fillStyle = wall; c.fill();
      poly(c, [[x - 8, 200], [x + w / 2, 146], [x + w + 8, 200]], roof);
      rr(c, x + 12, 214, w - 24, 34, 7); c.fillStyle = signCol; c.fill();
      txt(c, sign, x + w / 2, 232, 21, '#fff8ea', 'center', '800');
      windowPane(c, x + 16, 262, 40, 48, false);
      windowPane(c, x + w - 56, 262, 40, 48, true);
      rr(c, x + w / 2 - 19, 278, 38, 68, 16); c.fillStyle = '#5b4632'; c.fill();
      circ(c, x + w / 2 + 11, 314, 3.5, '#f2b63d');
      awning(c, x + 8, 252, w - 16, 20, awnA, '#fff6e3');
      flowers(c, x + 18, x + w - 18, 340, Math.round(x), 8);
    }
    shop(18, 168, '#ffe9ec', '#b04a63', 'BAKERY', '#b04a63', '#ef7fae');
    shop(614, 168, '#dff0e2', '#0f7a72', twin ? 'PIE' : 'TEA', '#0f5f5c', '#17807a'); /* diff 7: sign */
    bunting(c, 60, 190, 392, 150, 30, 13, ['#f2604c', '#f2b63d', '#17807a', '#ef7fae']);
    bunting(c, 408, 150, 744, 190, 30, 13, ['#17807a', '#ef7fae', '#f2b63d', '#f2604c']);
    /* clock tower, centre */
    (function () {
      var tx = 400;
      rr(c, tx - 62, 150, 124, 196, 6); c.fillStyle = '#f3dfba'; c.fill();
      c.strokeStyle = 'rgba(160,120,70,.35)'; c.lineWidth = 2;
      for (var y = 176; y < 346; y += 26) line(c, tx - 62, y, tx + 62, y, 'rgba(160,120,70,.35)', 2);
      poly(c, [[tx - 76, 156], [tx, 62], [tx + 76, 156]], '#0f5f5c');
      circ(c, tx, 56, 8, '#f2b63d');
      line(c, tx, 56, tx, 30, '#33555e', 4);
      poly(c, [[tx, 30], [tx + 34, 38], [tx, 47]], '#f2604c');
      clockFace(c, tx, 118 + 34, 42, twin ? 3 : 12, 0); /* diff 1: clock time (face centre y=152) */
      windowPane(c, tx - 16, 226, 32, 46, true);
      rr(c, tx - 26, 286, 52, 60, 24); c.fillStyle = '#0f5f5c'; c.fill();
      circ(c, tx + 15, 318, 4, '#f2b63d');
      txt(c, 'EST · 1894', tx, 210, 15, '#8a5a22', 'center', '800');
    })();
    /* side buildings behind stalls */
    cottage(c, 196, 238, 96, 104, '#fff3d9', '#c65b45', { chimney: true, door: '#17807a', litLeft: true });
    cottage(c, 508, 238, 96, 104, '#fde3c8', '#8e6cc8', { chimney: true, door: '#f2604c', litRight: true });
    tree(c, 306, 356, 0.95); tree(c, 494, 356, 0.95);
    /* square paving */
    c.fillStyle = grad(c, 0, 346, 0, 560, [[0, '#e8d3a8'], [1, '#cdb183']]);
    c.fillRect(0, 346, W, 214);
    c.strokeStyle = 'rgba(140,110,66,.35)'; c.lineWidth = 2;
    for (var px = -200; px < 1000; px += 72) line(c, px, 346, px - 90, 560, 'rgba(140,110,66,.3)', 2);
    [384, 428, 478, 526].forEach(function (y) { line(c, 0, y, W, y, 'rgba(140,110,66,.3)', 2); });
    ell(c, 400, 452, 190, 44, 'rgba(255,248,225,.35)');
    /* market stalls */
    function stall(sx, awnA, label, goods) {
      ell(c, sx + 78, 452, 92, 10, 'rgba(0,0,0,.15)');
      line(c, sx + 10, 448, sx + 10, 322, '#7a4a2b', 7);
      line(c, sx + 146, 448, sx + 146, 322, '#7a4a2b', 7);
      rr(c, sx, 382, 156, 66, 6); c.fillStyle = '#a96f3f'; c.fill();
      c.fillStyle = '#96602f';
      for (var i = 1; i < 6; i++) c.fillRect(sx + i * 26, 382, 3, 66);
      rr(c, sx - 6, 372, 168, 14, 6); c.fillStyle = '#7a4a2b'; c.fill();
      awning(c, sx - 14, 292, 184, 40, awnA, '#fff6e3');
      txt(c, label, sx + 78, 418, 18, '#fff3d9', 'center', '800', '"Avenir Next", sans-serif');
      goods(sx);
    }
    stall(34, '#f2604c', 'FRUIT', function (sx) {
      crate(c, sx + 8, 340, 62, 34, twin ? ['#8fce62', '#6fbc4c', '#a8d86e'] : ['#e23b2e', '#f2604c', '#c92f22']); /* diff 3 */
      crate(c, sx + 82, 340, 62, 34, ['#f6a03c', '#f2b63d', '#f68b2e']);
      person(c, sx + 78, 372, 0.82, '#17807a', '#c98a5e', '#f2b63d');
    });
    stall(610, '#17807a', 'FLOWERS', function (sx) {
      crate(c, sx + 8, 340, 62, 34, twin ? ['#8e6cc8', '#b49ae0', '#6f4fae'] : ['#f6c453', '#f2b63d', '#ffd35c']); /* diff 4 */
      crate(c, sx + 82, 340, 62, 34, ['#ef7fae', '#f2604c', '#ffffff']);
      person(c, sx + 78, 372, 0.82, '#b04a63', '#f2c49b', null);
    });
    /* fountain, centre */
    (function () {
      var fx = 400, fy = 470;
      ell(c, fx, fy + 18, 128, 16, 'rgba(0,0,0,.16)');
      ell(c, fx, fy, 122, 34, '#9fb8b4');
      ell(c, fx, fy - 8, 112, 29, '#c9dcd6');
      ell(c, fx, fy - 10, 100, 24, '#57b6c9');
      waves(c, fx - 88, fx + 70, fy - 22, fy + 2, 'rgba(255,255,255,.75)', 53, 14);
      rr(c, fx - 13, fy - 78, 26, 66, 8); c.fillStyle = '#9fb8b4'; c.fill();
      ell(c, fx, fy - 80, 52, 15, '#c9dcd6');
      ell(c, fx, fy - 84, 44, 12, '#57b6c9');
      /* water jets */
      c.strokeStyle = 'rgba(150,220,240,.9)'; c.lineWidth = 4; c.lineCap = 'round';
      [-1, 1].forEach(function (s) {
        c.beginPath(); c.moveTo(fx, fy - 116);
        c.quadraticCurveTo(fx + s * 52, fy - 128, fx + s * 78, fy - 62); c.stroke();
        c.beginPath(); c.moveTo(fx, fy - 116);
        c.quadraticCurveTo(fx + s * 30, fy - 138, fx + s * 44, fy - 84); c.stroke();
      });
      line(c, fx, fy - 84, fx, fy - 118, 'rgba(150,220,240,.95)', 6);
      sparkles(c, fx - 70, fx + 60, fy - 130, fy - 70, 'rgba(255,255,255,.9)', 61, 12);
      if (!twin) { /* diff 2: stone bird on top */
        ell(c, fx, fy - 126, 17, 12, '#7d9691');
        circ(c, fx + 15, fy - 136, 9, '#7d9691');
        poly(c, [[fx + 22, fy - 137], [fx + 34, fy - 133], [fx + 22, fy - 130]], '#f2b63d');
        poly(c, [[fx - 14, fy - 130], [fx - 32, fy - 142], [fx - 24, fy - 120]], '#68837e');
        circ(c, fx + 17, fy - 138, 2.4, '#173f3a');
      }
      /* coins + lily pads */
      circ(c, fx - 52, fy - 6, 5, '#f2b63d'); circ(c, fx + 38, fy - 2, 5, '#f2b63d');
      ell(c, fx + 62, fy - 14, 14, 6, '#57a866'); circ(c, fx + 62, fy - 18, 5, '#ef7fae');
    })();
    /* bicycle, lower left */
    (function () {
      var bx = 196, by = 522;
      ell(c, bx, by + 4, 86, 8, 'rgba(0,0,0,.15)');
      [bx - 52, bx + 54].forEach(function (wx) {
        c.beginPath(); c.arc(wx, by - 30, 30, 0, Math.PI * 2);
        c.strokeStyle = '#33555e'; c.lineWidth = 6; c.stroke();
        for (var i = 0; i < 6; i++) {
          var a = i * Math.PI / 3;
          line(c, wx, by - 30, wx + Math.cos(a) * 28, by - 30 + Math.sin(a) * 28, 'rgba(51,85,94,.5)', 2);
        }
        circ(c, wx, by - 30, 5, '#f2b63d');
      });
      line(c, bx - 52, by - 30, bx - 8, by - 72, '#c63f2e', 7);
      line(c, bx - 8, by - 72, bx + 38, by - 76, '#c63f2e', 7);
      line(c, bx + 38, by - 76, bx + 54, by - 30, '#c63f2e', 7);
      line(c, bx - 8, by - 72, bx + 6, by - 34, '#c63f2e', 7);
      line(c, bx + 6, by - 34, bx - 52, by - 30, '#c63f2e', 6);
      line(c, bx + 6, by - 34, bx + 54, by - 30, '#c63f2e', 6);
      rr(c, bx - 26, by - 88, 34, 10, 5); c.fillStyle = '#7a4a2b'; c.fill();
      line(c, bx + 38, by - 76, bx + 46, by - 94, '#33555e', 6);
      c.beginPath(); c.arc(bx + 52, by - 96, 11, Math.PI * 0.9, Math.PI * 1.9);
      c.strokeStyle = '#33555e'; c.lineWidth = 5; c.stroke();
      if (!twin) { /* diff 5: flower basket */
        poly(c, [[bx + 42, by - 88], [bx + 84, by - 88], [bx + 76, by - 58], [bx + 50, by - 58]], '#c08a52');
        line(c, bx + 46, by - 74, bx + 80, by - 74, '#8c5a2e', 3);
        ['#f2604c', '#f2b63d', '#ef7fae', '#fff', '#f2604c'].forEach(function (col, i) {
          circ(c, bx + 50 + i * 8, by - 92 - (i % 2) * 6, 7, col);
        });
      }
    })();
    /* pigeons */
    function pigeon(x, y, s, flip) {
      ell(c, x, y, 16 * s, 6 * s, 'rgba(0,0,0,.14)');
      ell(c, x, y - 12 * s, 17 * s, 12 * s, '#9aa7b4');
      ell(c, x - 4 * s * flip, y - 14 * s, 11 * s, 8 * s, '#7d8b99');
      circ(c, x + 15 * s * flip, y - 22 * s, 8 * s, '#6f7f8f');
      poly(c, [[x + 21 * s * flip, y - 23 * s], [x + 30 * s * flip, y - 20 * s], [x + 21 * s * flip, y - 18 * s]], '#f2b63d');
      circ(c, x + 17 * s * flip, y - 24 * s, 2 * s, '#173f3a');
      poly(c, [[x - 15 * s * flip, y - 14 * s], [x - 30 * s * flip, y - 20 * s], [x - 27 * s * flip, y - 6 * s]], '#7d8b99');
      line(c, x - 4 * s, y - 2 * s, x - 4 * s, y + 3 * s, '#f2604c', 2.5 * s);
      line(c, x + 5 * s, y - 2 * s, x + 5 * s, y + 3 * s, '#f2604c', 2.5 * s);
    }
    pigeon(318, 540, 0.9, 1); pigeon(356, 528, 0.75, -1);
    if (!twin) pigeon(486, 536, 0.95, -1);          /* diff 8: extra pigeon */
    dog(c, 612, 540, 0.95, '#e8d9c3', twin ? '#17807a' : '#f2604c'); /* diff 6 */
    lampPost(c, 262, 470, 118, false);
    lampPost(c, 538, 470, 118, false);
    person(c, 286, 512, 0.95, '#8e6cc8', '#f2c49b', '#f2b63d');
    person(c, 528, 516, 0.88, '#c65b45', '#8c5a3a', null);
    barrel(c, 724, 512, 0.9); crate(c, 44, 478, 56, 38, ['#f6a03c', '#f2b63d', '#f2604c']);
    flowers(c, 640, 780, 548, 71, 14);
  }

  /* ================= Level 3 — Lighthouse Cove at Sunset ================= */
  function drawCove(c, twin) {
    c.fillStyle = grad(c, 0, 0, 0, 420, [[0, '#5b4a8a'], [0.38, '#c65b7a'], [0.68, '#f28a5c'], [1, '#ffd9a0']]);
    c.fillRect(0, 0, W, H);
    sparkles(c, 20, 780, 16, 130, 'rgba(255,255,255,.8)', 83, 26);
    sun(c, 560, 292, 46, '#ffdf8a', 'rgba(255,150,80,.8)');
    cloud(c, 190, 92, 0.95, 'rgba(255,205,190,.9)');
    cloud(c, 660, 70, 0.8, 'rgba(255,190,200,.85)');
    cloud(c, 430, 140, 0.65, 'rgba(255,220,200,.75)');
    gull(c, 330, 190, 0.9, '#4a3560'); gull(c, 386, 216, 0.7, '#4a3560'); gull(c, 700, 180, 0.8, '#4a3560');
    /* kite */
    (function () {
      var kx = 622, ky = 116;
      c.beginPath(); c.moveTo(kx - 6, ky + 44);
      c.quadraticCurveTo(kx - 70, ky + 120, kx - 128, ky + 196);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke();
      poly(c, [[kx, ky - 46], [kx + 36, ky], [kx, ky + 48], [kx - 36, ky]], twin ? '#17807a' : '#f2604c'); /* diff 2 */
      poly(c, [[kx, ky - 46], [kx + 36, ky], [kx, ky]], '#f2b63d');
      poly(c, [[kx, ky + 48], [kx - 36, ky], [kx, ky]], '#ef7fae');
      line(c, kx, ky - 46, kx, ky + 48, 'rgba(255,255,255,.8)', 2.5);
      /* tail bows */
      [[-26, 84], [-52, 124], [-84, 162]].forEach(function (o, i) {
        poly(c, [[kx + o[0], ky + o[1]], [kx + o[0] - 13, ky + o[1] - 8], [kx + o[0] - 11, ky + o[1] + 9]], ['#f2b63d', '#fff', '#17807a'][i]);
        poly(c, [[kx + o[0], ky + o[1]], [kx + o[0] + 13, ky + o[1] - 8], [kx + o[0] + 11, ky + o[1] + 9]], ['#f2b63d', '#fff', '#17807a'][i]);
      });
    })();
    /* sea */
    c.fillStyle = grad(c, 0, 318, 0, 478, [[0, '#e88a6a'], [0.35, '#7a6aa8'], [1, '#3d5a8a']]);
    c.fillRect(0, 318, W, 168);
    /* sun path on water */
    var r = rng(97);
    for (var i = 0; i < 34; i++) {
      var yy = 330 + r() * 130, ww = 18 + r() * 64, xx = 560 + (r() - 0.5) * (60 + (yy - 318) * 0.9);
      line(c, xx - ww / 2, yy, xx + ww / 2, yy, 'rgba(255,205,110,.75)', 4);
    }
    waves(c, 16, 780, 332, 466, 'rgba(255,225,200,.45)', 101, 40);
    /* left cliff + lighthouse */
    poly(c, [[0, 560], [0, 300], [70, 252], [168, 268], [216, 360], [196, 470], [150, 560]], '#6a5570');
    poly(c, [[0, 560], [0, 380], [84, 330], [150, 420], [120, 560]], '#59466a');
    poly(c, [[0, 306], [70, 252], [168, 268], [150, 292], [60, 282], [0, 330]], '#7fae7a');
    flowers(c, 14, 150, 292, 103, 16);
    (function () {
      var lx = 104;
      if (!twin) { /* diff 1: lighthouse beam */
        var g = c.createLinearGradient(lx + 16, 128, 560, 250);
        g.addColorStop(0, 'rgba(255,236,170,.75)'); g.addColorStop(1, 'rgba(255,236,170,0)');
        poly(c, [[lx + 14, 116], [570, 196], [570, 312], [lx + 14, 146]], g);
      }
      poly(c, [[lx - 34, 292], [lx - 23, 150], [lx + 23, 150], [lx + 34, 292]], '#fff3e0');
      c.save();
      c.beginPath();
      c.moveTo(lx - 34, 292); c.lineTo(lx - 23, 150); c.lineTo(lx + 23, 150); c.lineTo(lx + 34, 292);
      c.closePath(); c.clip();
      c.fillStyle = '#c63f2e';
      c.fillRect(lx - 36, 182, 72, 32); c.fillRect(lx - 36, 244, 72, 32);
      c.restore();
      rr(c, lx - 29, 124, 58, 15, 5); c.fillStyle = '#3a2f4a'; c.fill();
      rr(c, lx - 18, 90, 36, 36, 6); c.fillStyle = '#ffe9a0'; c.fill();
      line(c, lx, 90, lx, 126, '#3a2f4a', 4);
      poly(c, [[lx - 26, 92], [lx, 60], [lx + 26, 92]], '#3a2f4a');
      circ(c, lx, 56, 5, '#f2b63d');
      windowPane(c, lx - 9, 222, 18, 24, true, '#3a2f4a');
      rr(c, lx - 12, 256, 24, 36, 11); c.fillStyle = '#3a2f4a'; c.fill();
    })();
    /* right headland + cottages */
    poly(c, [[800, 560], [800, 330], [716, 292], [648, 348], [664, 470], [706, 560]], '#6a5570');
    poly(c, [[800, 338], [716, 292], [648, 348], [676, 366], [740, 330], [800, 366]], '#7fae7a');
    cottage(c, 682, 300, 92, 84, '#fff3d9', '#b04a63', { chimney: true, door: '#0f5f5c', litLeft: true, litRight: true });
    if (!twin) { /* diff 8: chimney smoke */
      ell(c, 758, 246, 13, 10, 'rgba(255,240,230,.9)');
      ell(c, 770, 226, 17, 13, 'rgba(255,240,230,.75)');
      ell(c, 786, 202, 21, 15, 'rgba(255,240,230,.55)');
    }
    tree(c, 668, 392, 0.72, ['#4a7a5a', '#5f9468', '#3d6a4c', '#77aa7d']);
    /* sailboat on the water */
    (function () {
      var bx = 318, by = 448;
      ell(c, bx, by + 24, 70, 8, 'rgba(30,30,70,.35)');
      line(c, bx, by - 4, bx, by - 140, '#4a3560', 6);
      poly(c, [[bx + 6, by - 134], [bx + 6, by - 20], [bx + 66, by - 20]], '#fff3e0');
      poly(c, [[bx - 6, by - 118], [bx - 6, by - 20], [bx - 52, by - 20]], '#f6c9a8');
      /* patch on the big sail: heart vs star */
      if (twin) {
        txt(c, '★', bx + 26, by - 66, 34, '#17807a', 'center', '700', 'sans-serif');
      } else {
        txt(c, '♥', bx + 26, by - 66, 34, '#f2604c', 'center', '700', 'sans-serif');
      } /* diff 7 */
      poly(c, [[bx, by - 142], [bx + 34, by - 131], [bx, by - 120]], '#f2b63d');
      poly(c, [[bx - 76, by - 12], [bx + 82, by - 12], [bx + 58, by + 22], [bx - 50, by + 22]], '#7a3b5e');
      c.fillStyle = '#f2b63d'; c.fillRect(bx - 76, by - 12, 158, 7);
      person(c, bx - 30, by - 10, 0.6, '#f2b63d', '#8c5a3a', '#fff3d9');
      person(c, bx + 34, by - 10, 0.55, '#17807a', '#f2c49b', null);
    })();
    /* rowing boat */
    (function () {
      var bx = 452, by = 456;
      poly(c, [[bx - 54, by - 12], [bx + 56, by - 12], [bx + 38, by + 13], [bx - 36, by + 13]], '#0f7a72');
      c.fillStyle = '#f2b63d'; c.fillRect(bx - 54, by - 12, 110, 6);
      line(c, bx - 8, by - 14, bx - 46, by + 12, '#7a4a2b', 5);
      line(c, bx + 18, by - 14, bx + 52, by + 10, '#7a4a2b', 5);
      circ(c, bx + 30, by - 20, 10, '#f2604c'); circ(c, bx + 30, by - 20, 4.5, '#fff');
    })();
    /* beach */
    c.fillStyle = grad(c, 0, 468, 0, 560, [[0, '#f6d9a8'], [1, '#eec48e']]);
    c.beginPath(); c.moveTo(0, 492);
    c.quadraticCurveTo(400, 452, 800, 492);
    c.lineTo(800, 560); c.lineTo(0, 560); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(0, 492);
    c.quadraticCurveTo(400, 452, 800, 492);
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 7; c.stroke();
    sparkles(c, 30, 770, 500, 550, 'rgba(190,140,80,.6)', 107, 30);
    /* beach huts, left */
    function hut(x, wall, doorCol) {
      rr(c, x, 438, 62, 72, 4); c.fillStyle = wall; c.fill();
      c.fillStyle = 'rgba(0,0,0,.08)';
      for (var i = 1; i < 5; i++) c.fillRect(x + i * 12, 438, 2.5, 72);
      poly(c, [[x - 7, 442], [x + 31, 404], [x + 69, 442]], '#5b4632');
      rr(c, x + 17, 458, 28, 52, 4); c.fillStyle = doorCol; c.fill();
      line(c, x + 31, 458, x + 31, 510, 'rgba(0,0,0,.25)', 3);
      circ(c, x + 38, 486, 3, '#f2b63d');
    }
    hut(28, '#bfe3e2', '#17807a');
    hut(102, '#fde3c8', twin ? '#8e6cc8' : '#f2604c');   /* diff 3: hut door */
    hut(176, '#ffe9ec', '#b04a63');
    /* picnic: umbrella + blanket */
    (function () {
      var ux = 524, uy = 512;
      line(c, ux, uy + 26, ux + 16, uy - 74, '#7a4a2b', 6);
      c.beginPath(); c.arc(ux + 16, uy - 70, 74, Math.PI, Math.PI * 2); c.closePath();
      c.fillStyle = twin ? '#17807a' : '#f2604c'; c.fill();   /* diff 6: umbrella */
      c.save();
      c.beginPath(); c.arc(ux + 16, uy - 70, 74, Math.PI, Math.PI * 2); c.closePath(); c.clip();
      c.fillStyle = '#fff6e3';
      [-52, -18, 18, 52].forEach(function (o) {
        poly(c, [[ux + 16, uy - 70], [ux + 16 + o - 13, uy - 144], [ux + 16 + o + 13, uy - 144]], '#fff6e3');
      });
      c.restore();
      circ(c, ux + 16, uy - 148, 6, '#f2b63d');
      /* blanket */
      poly(c, [[ux - 78, uy + 34], [ux + 66, uy + 34], [ux + 88, uy + 58], [ux - 96, uy + 58]], '#fff6e3');
      c.save();
      c.beginPath();
      c.moveTo(ux - 78, uy + 34); c.lineTo(ux + 66, uy + 34); c.lineTo(ux + 88, uy + 58); c.lineTo(ux - 96, uy + 58);
      c.closePath(); c.clip();
      c.fillStyle = 'rgba(242,96,76,.55)';
      for (var i = 0; i < 6; i++) c.fillRect(ux - 96 + i * 32, uy + 30, 15, 32);
      c.restore();
      crate(c, ux - 52, uy + 22, 44, 26, ['#f2604c', '#f2b63d', '#ef7fae']);
      circ(c, ux + 34, uy + 40, 11, '#fff'); circ(c, ux + 34, uy + 40, 6, '#f6c453');
      person(c, ux - 6, uy + 36, 0.72, '#17807a', '#f2c49b', '#f2b63d');
    })();
    /* tide pool with starfish, right */
    (function () {
      var px = 686, py = 520;
      ell(c, px, py, 86, 30, '#8a7a8c');
      ell(c, px, py - 4, 76, 25, '#5aa7b8');
      waves(c, px - 60, px + 40, py - 16, py + 8, 'rgba(255,255,255,.7)', 109, 8);
      function star(x, y, s, col) {
        c.beginPath();
        for (var i = 0; i < 10; i++) {
          var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? s * 0.45 : s;
          var xx = x + Math.cos(a) * rad, yy = y + Math.sin(a) * rad;
          if (i === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
        }
        c.closePath(); c.fillStyle = col; c.fill();
        circ(c, x, y, s * 0.2, 'rgba(255,255,255,.7)');
      }
      star(px - 38, py - 2, 17, '#f28a3c');
      star(px + 6, py + 8, 14, '#ef7fae');
      if (!twin) star(px + 44, py - 8, 16, '#f6c453');  /* diff 4: third starfish */
      ell(c, px - 70, py + 16, 18, 10, '#77687e');
      ell(c, px + 72, py + 14, 20, 11, '#77687e');
    })();
    /* crab */
    if (!twin) { /* diff 5 */
      (function () {
        var cx = 392, cy = 532;
        ell(c, cx, cy, 24, 15, '#e2543e');
        circ(c, cx - 8, cy - 16, 4.5, '#fff'); circ(c, cx + 8, cy - 16, 4.5, '#fff');
        circ(c, cx - 8, cy - 16, 2.2, '#3a2f4a'); circ(c, cx + 8, cy - 16, 2.2, '#3a2f4a');
        circ(c, cx - 32, cy - 14, 12, '#e2543e'); circ(c, cx + 32, cy - 14, 12, '#e2543e');
        poly(c, [[cx - 32, cy - 14], [cx - 44, cy - 26], [cx - 24, cy - 24]], '#fff3e0');
        poly(c, [[cx + 32, cy - 14], [cx + 44, cy - 26], [cx + 24, cy - 24]], '#fff3e0');
        [-1, 1].forEach(function (s) {
          for (var i = 0; i < 3; i++) {
            line(c, cx + s * 20, cy + 4 + i * 4, cx + s * (38 + i * 4), cy + 14 + i * 3, '#c63f2e', 4);
          }
        });
      })();
    }
    /* shells + bucket + spade */
    [[286, 540], [322, 524], [604, 548]].forEach(function (p, i) {
      c.beginPath(); c.arc(p[0], p[1], 11, Math.PI, Math.PI * 2); c.closePath();
      c.fillStyle = ['#f4a7b9', '#fff3e0', '#f6c453'][i]; c.fill();
      line(c, p[0], p[1], p[0] - 8, p[1] - 9, 'rgba(160,100,80,.6)', 2);
      line(c, p[0], p[1], p[0] + 8, p[1] - 9, 'rgba(160,100,80,.6)', 2);
    });
    poly(c, [[254, 512], [288, 512], [282, 544], [260, 544]], '#17807a');
    ell(c, 271, 512, 17, 5, '#f6d9a8');
    line(c, 300, 544, 318, 516, '#f2b63d', 6);
    poly(c, [[318, 516], [332, 502], [338, 518], [326, 528]], '#f2604c');
    cat(c, 640, 470, 0.7, '#4a3f55', '#f2b63d');
  }

  /* ================= Level 4 — The Night Train Station ================= */
  function drawStation(c, twin) {
    c.fillStyle = grad(c, 0, 0, 0, 400, [[0, '#1d2a52'], [0.55, '#33477a'], [1, '#6a5a8a']]);
    c.fillRect(0, 0, W, H);
    sparkles(c, 16, 784, 14, 170, 'rgba(255,255,255,.9)', 113, 44);
    /* crescent moon */
    circ(c, 716, 66, 30, '#f6e7b8');
    circ(c, 702, 56, 26, '#26355e');
    cloud(c, 150, 70, 0.8, 'rgba(90,105,160,.55)');
    cloud(c, 520, 52, 0.65, 'rgba(90,105,160,.45)');
    /* station building */
    rr(c, 30, 118, 740, 190, 8); c.fillStyle = '#7a4a52'; c.fill();
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2;
    for (var by = 140; by < 308; by += 22) line(c, 30, by, 770, by, 'rgba(0,0,0,.16)', 2);
    poly(c, [[14, 124], [400, 52], [786, 124]], '#2c3550');
    poly(c, [[14, 124], [400, 52], [786, 124], [786, 140], [400, 70], [14, 140]], '#3a4668');
    rr(c, 276, 84, 248, 40, 10); c.fillStyle = '#f6e7b8'; c.fill();
    txt(c, 'MOONVALE STATION', 400, 105, 20, '#33477a', 'center', '800');
    /* arched windows */
    [86, 196, 556, 666].forEach(function (x, i) {
      rr(c, x, 152, 58, 92, 28); c.fillStyle = '#ffd98a'; c.fill();
      line(c, x + 29, 152, x + 29, 244, '#7a4a52', 5);
      line(c, x, 198, x + 58, 198, '#7a4a52', 5);
      if (i === 1) { circ(c, x + 18, 216, 9, 'rgba(90,60,60,.65)'); ell(c, x + 18, 238, 13, 12, 'rgba(90,60,60,.65)'); }
      if (i === 2) { /* plant silhouette */
        line(c, x + 40, 244, x + 40, 214, 'rgba(60,90,60,.8)', 4);
        ell(c, x + 32, 210, 10, 6, 'rgba(60,120,70,.8)', -0.6);
        ell(c, x + 48, 206, 10, 6, 'rgba(60,120,70,.8)', 0.6);
      }
    });
    clockFace(c, 400, 178, 40, twin ? 9 : 7, 5, '#f2b63d'); /* diff 1 */
    /* poster, left */
    (function () {
      rr(c, 52, 248, 76, 66, 5); c.fillStyle = '#fff6e3'; c.fill();
      rr(c, 58, 253, 64, 40, 4);
      c.fillStyle = twin ? '#33477a' : '#8fd0e8'; c.fill();
      if (twin) { circ(c, 104, 266, 10, '#f6e7b8'); circ(c, 99, 262, 8, '#33477a'); }
      else { circ(c, 104, 266, 11, '#ffd35c'); }
      poly(c, [[58, 293], [84, 272], [102, 293]], '#57a866');
      poly(c, [[88, 293], [108, 276], [122, 293]], '#3e8e5a');
      txt(c, twin ? 'VISIT PEAK' : 'VISIT COVE', 90, 305, 13.5, '#c63f2e', 'center', '800', '"Avenir Next", sans-serif'); /* diff 7 */
    })();
    /* departure board, right */
    (function () {
      rr(c, 574, 248, 178, 66, 8); c.fillStyle = '#22304a'; c.fill();
      rr(c, 574, 248, 178, 24, 8); c.fillStyle = '#f2b63d'; c.fill();
      txt(c, 'DEPARTURES', 663, 261, 16, '#22304a', 'center', '800', '"Avenir Next", sans-serif');
      txt(c, twin ? 'MOUNTAIN  9:15' : 'SEASIDE   7:15', 663, 286, 18, '#ffe9a0', 'center', '700', '"Courier New", monospace'); /* diff 2 */
      txt(c, 'HARBOUR   8:40', 663, 305, 15, 'rgba(255,233,160,.75)', 'center', '700', '"Courier New", monospace');
    })();
    /* canopy */
    poly(c, [[0, 316], [800, 316], [800, 340], [0, 340]], '#2c3550');
    c.fillStyle = 'rgba(255,217,138,.16)'; c.fillRect(0, 340, W, 10);
    for (var cx = 24; cx < 800; cx += 48) {
      c.beginPath(); c.arc(cx, 340, 24, 0, Math.PI); c.fillStyle = '#2c3550'; c.fill();
    }
    /* hanging lamps */
    function hangLamp(x, lit) {
      line(c, x, 330, x, 366, '#1d2a52', 4);
      poly(c, [[x - 24, 392], [x + 24, 392], [x + 12, 364], [x - 12, 364]], '#f2b63d');
      circ(c, x, 398, 11, lit ? '#ffe9a0' : '#8a94ad');
      if (lit) {
        var g = c.createRadialGradient(x, 398, 6, x, 398, 74);
        g.addColorStop(0, 'rgba(255,217,138,.5)'); g.addColorStop(1, 'rgba(255,217,138,0)');
        c.fillStyle = g; c.fillRect(x - 76, 322, 152, 152);
      }
    }
    /* platform */
    c.fillStyle = grad(c, 0, 452, 0, 560, [[0, '#8a8296'], [1, '#655e75']]);
    c.fillRect(0, 452, W, 108);
    c.fillStyle = '#f2b63d'; c.fillRect(0, 458, W, 7);
    c.strokeStyle = 'rgba(40,36,60,.35)'; c.lineWidth = 2;
    for (var px2 = 0; px2 < W; px2 += 80) line(c, px2, 470, px2 - 26, 560, 'rgba(40,36,60,.3)', 2);
    line(c, 0, 512, W, 512, 'rgba(40,36,60,.3)', 2);
    /* train */
    (function () {
      var ty = 356;
      /* steam */
      [[664, 322, 16], [696, 300, 21], [732, 276, 26], [766, 252, 30]].forEach(function (p) {
        ell(c, p[0], p[1], p[2], p[2] * 0.62, 'rgba(240,244,255,.75)');
      });
      ell(c, 400, ty + 108, 330, 12, 'rgba(10,14,34,.4)');
      /* carriages */
      rr(c, 64, ty, 470, 88, 16); c.fillStyle = '#0f5f5c'; c.fill();
      rr(c, 64, ty, 470, 22, 11); c.fillStyle = '#17807a'; c.fill();
      c.fillStyle = '#f2b63d'; c.fillRect(64, ty + 66, 470, 8);
      txt(c, 'MOONVALE LINE', 150, ty + 80, 15, '#ffe9a0', 'center', '800', '"Avenir Next", sans-serif');
      /* lit windows, one with a cat passenger */
      for (var i = 0; i < 6; i++) {
        var wx = 92 + i * 72;
        rr(c, wx, ty + 30, 52, 40, 9); c.fillStyle = '#ffd98a'; c.fill();
        line(c, wx + 26, ty + 30, wx + 26, ty + 70, '#0f5f5c', 4);
        if (i === 1) { circ(c, wx + 16, ty + 52, 8, 'rgba(90,60,60,.7)'); ell(c, wx + 16, ty + 68, 11, 9, 'rgba(90,60,60,.7)'); }
        if (i === 4) { circ(c, wx + 38, ty + 52, 8, 'rgba(90,60,60,.7)'); ell(c, wx + 38, ty + 68, 11, 9, 'rgba(90,60,60,.7)'); }
      }
      if (!twin) { /* diff 3: cat in the third window */
        var kx = 92 + 2 * 72 + 26, ky = ty + 58;
        circ(c, kx, ky, 12, '#3a3230');
        poly(c, [[kx - 11, ky - 8], [kx - 9, ky - 20], [kx - 2, ky - 11]], '#3a3230');
        poly(c, [[kx + 2, ky - 11], [kx + 9, ky - 20], [kx + 11, ky - 8]], '#3a3230');
        circ(c, kx - 4.5, ky - 1, 2.2, '#ffd35c'); circ(c, kx + 4.5, ky - 1, 2.2, '#ffd35c');
        ell(c, kx, ky + 14, 15, 8, '#3a3230');
      }
      /* door */
      rr(c, 486, ty + 24, 38, 64, 8); c.fillStyle = '#0b4a47'; c.fill();
      rr(c, 494, ty + 32, 22, 26, 6); c.fillStyle = '#ffd98a'; c.fill();
      circ(c, 516, ty + 62, 3.5, '#f2b63d');
      /* locomotive */
      rr(c, 540, ty + 18, 150, 70, 14); c.fillStyle = '#33477a'; c.fill();
      rr(c, 540, ty + 18, 150, 18, 9); c.fillStyle = '#42588f'; c.fill();
      rr(c, 556, ty - 34, 74, 56, 10); c.fillStyle = '#33477a'; c.fill();
      rr(c, 568, ty - 24, 50, 34, 7); c.fillStyle = '#ffd98a'; c.fill();
      circ(c, 593, ty - 2, 9, 'rgba(90,60,60,.75)');
      poly(c, [[548, ty - 34], [593, ty - 58], [638, ty - 34]], '#22304a');
      rr(c, 656, ty - 18, 26, 40, 7); c.fillStyle = '#22304a'; c.fill();
      ell(c, 669, ty - 18, 19, 7, '#33477a');
      circ(c, 700, ty + 52, 15, '#ffe9a0');
      var hg = c.createRadialGradient(700, ty + 52, 6, 700, ty + 52, 84);
      hg.addColorStop(0, 'rgba(255,233,160,.55)'); hg.addColorStop(1, 'rgba(255,233,160,0)');
      c.fillStyle = hg; c.fillRect(612, ty - 34, 176, 176);
      c.fillStyle = '#f2604c'; c.fillRect(540, ty + 74, 150, 9);
      /* wheels */
      [120, 210, 330, 440, 578, 650].forEach(function (wx) {
        circ(c, wx, ty + 96, 19, '#22304a');
        circ(c, wx, ty + 96, 8, '#8a94ad');
        line(c, wx - 15, ty + 96, wx + 15, ty + 96, '#8a94ad', 4);
        line(c, wx, ty + 81, wx, ty + 111, '#8a94ad', 4);
      });
      line(c, 578, ty + 96, 650, ty + 96, '#c9d2e8', 6);
    })();
    /* signal, right */
    (function () {
      var sx = 742;
      line(c, sx, 470, sx, 372, '#22304a', 8);
      rr(c, sx - 17, 322, 34, 58, 10); c.fillStyle = '#22304a'; c.fill();
      circ(c, sx, 338, 10, twin ? '#f2604c' : '#5a2e2e');   /* diff 8 */
      circ(c, sx, 364, 10, twin ? '#2e4a3a' : '#57d98a');
      if (twin) { var g1 = c.createRadialGradient(sx, 338, 4, sx, 338, 40); g1.addColorStop(0, 'rgba(242,96,76,.6)'); g1.addColorStop(1, 'rgba(242,96,76,0)'); c.fillStyle = g1; c.fillRect(sx - 42, 296, 84, 84); }
      else { var g2 = c.createRadialGradient(sx, 364, 4, sx, 364, 40); g2.addColorStop(0, 'rgba(87,217,138,.55)'); g2.addColorStop(1, 'rgba(87,217,138,0)'); c.fillStyle = g2; c.fillRect(sx - 42, 322, 84, 84); }
    })();
    /* hanging lamps hang in front of the train */
    hangLamp(150, !twin);                            /* diff 4: lamp out */
    hangLamp(400, true);
    hangLamp(650, true);
    /* bench + cat, left foreground */
    (function () {
      var bx = 120, by = 522;
      ell(c, bx + 60, by + 16, 92, 9, 'rgba(10,14,34,.35)');
      [0, 14, 28].forEach(function (o) {
        rr(c, bx, by - 44 + o, 150, 9, 4); c.fillStyle = '#a96f3f'; c.fill();
      });
      rr(c, bx, by - 2, 150, 11, 5); c.fillStyle = '#96602f'; c.fill();
      line(c, bx + 14, by + 8, bx + 14, by + 30, '#22304a', 8);
      line(c, bx + 136, by + 8, bx + 136, by + 30, '#22304a', 8);
      line(c, bx + 8, by - 44, bx + 8, by + 8, '#22304a', 7);
      line(c, bx + 142, by - 44, bx + 142, by + 8, '#22304a', 7);
    })();
    cat(c, 196, 522, 0.92, '#e8d9c3', twin ? '#8e6cc8' : '#f2604c'); /* diff 6 */
    /* suitcases + trolley, right foreground */
    (function () {
      var sx = 566, sy = 540;
      ell(c, sx + 60, sy + 6, 96, 9, 'rgba(10,14,34,.35)');
      rr(c, sx, sy - 62, 92, 62, 10);
      c.fillStyle = twin ? '#17807a' : '#c65b45'; c.fill();  /* diff 5 */
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3;
      c.strokeRect(sx + 6, sy - 56, 80, 50);
      line(c, sx + 30, sy - 62, sx + 30, sy, '#7a4a2b', 8);
      line(c, sx + 62, sy - 62, sx + 62, sy, '#7a4a2b', 8);
      rr(c, sx + 30, sy - 78, 32, 18, 8); c.strokeStyle = '#7a4a2b'; c.lineWidth = 6; c.stroke();
      circ(c, sx + 16, sy - 44, 9, '#f2b63d'); txt(c, '★', sx + 16, sy - 43, 13, '#fff', 'center', '700', 'sans-serif');
      rr(c, sx + 66, sy - 30, 26, 17, 4); c.fillStyle = '#fff6e3'; c.fill();
      txt(c, 'SEA', sx + 79, sy - 21, 11, '#c63f2e', 'center', '800', '"Avenir Next", sans-serif');
      rr(c, sx + 98, sy - 44, 66, 44, 9); c.fillStyle = '#f2b63d'; c.fill();
      line(c, sx + 131, sy - 44, sx + 131, sy, '#b07f1f', 8);
      rr(c, sx + 118, sy - 58, 26, 15, 7); c.strokeStyle = '#7a4a2b'; c.lineWidth = 5; c.stroke();
      circ(c, sx + 112, sy - 28, 8, '#17807a');
      /* hat box on top */
      ell(c, sx + 46, sy - 84, 30, 10, '#ef7fae');
      rr(c, sx + 18, sy - 104, 56, 22, 8); c.fillStyle = '#f4a7b9'; c.fill();
      ell(c, sx + 46, sy - 104, 28, 8, '#ef7fae');
    })();
    /* potted plants + people + newspaper */
    [330, 470].forEach(function (x) {
      poly(c, [[x - 20, 522], [x + 20, 522], [x + 15, 552], [x - 15, 552]], '#c65b45');
      ell(c, x, 522, 21, 6, '#a94e38');
      for (var i = 0; i < 7; i++) {
        var a = -Math.PI / 2 + (i - 3) * 0.42;
        ell(c, x + Math.cos(a) * 26, 514 + Math.sin(a) * 26, 15, 7, i % 2 ? '#3e8e5a' : '#57a866', a);
      }
      circ(c, x - 12, 496, 5, '#ef7fae'); circ(c, x + 14, 490, 5, '#f2b63d');
    });
    person(c, 398, 548, 1.0, '#b04a63', '#f2c49b', '#f6e7b8');
    rr(c, 416, 500, 34, 26, 3); c.fillStyle = '#fff6e3'; c.fill();
    line(c, 421, 508, 445, 508, '#9aa7b4', 3);
    line(c, 421, 515, 445, 515, '#9aa7b4', 3);
    person(c, 700, 550, 0.9, '#17807a', '#8c5a3a', '#22304a');
    lampPost(c, 52, 552, 96, true, '#22304a');
  }

  /* ================= level catalogue ================= */
  var LEVELS = [
    {
      name: 'Harbour Morning', place: 'a fishing harbour at first light', draw: drawHarbour,
      diffs: [
        { x: 80, y: 213, r: 40, label: "the lighthouse band turned teal" },
        { x: 364, y: 450, r: 42, label: "the fishing boat's name changed from MAY to JUNE" },
        { x: 612, y: 502, r: 36, label: "the cat's scarf turned mustard" },
        { x: 714, y: 88, r: 34, label: 'a gull flew away' },
        { x: 315, y: 280, r: 30, label: 'a cottage window went dark' },
        { x: 517, y: 258, r: 34, label: "the sailboat's flag turned teal" },
        { x: 178, y: 512, r: 36, label: 'one barrel is missing from the quay' },
        { x: 712, y: 337, r: 48, label: 'the market awning turned teal' }
      ]
    },
    {
      name: 'Market Square at Noon', place: 'the town square on market day', draw: drawMarket,
      diffs: [
        { x: 400, y: 152, r: 50, label: 'the clock tower jumped from twelve to three' },
        { x: 400, y: 340, r: 42, label: 'the stone bird left the fountain' },
        { x: 73, y: 348, r: 44, label: 'the apples turned green' },
        { x: 649, y: 348, r: 44, label: 'the sunflowers became violets' },
        { x: 259, y: 449, r: 42, label: "the bicycle's flower basket vanished" },
        { x: 646, y: 502, r: 40, label: "the dog's bandana turned teal" },
        { x: 698, y: 232, r: 48, label: 'the tea shop sign now says PIE' },
        { x: 486, y: 524, r: 36, label: 'a pigeon wandered off' }
      ]
    },
    {
      name: 'Lighthouse Cove at Sunset', place: 'the cove as the sun goes down', draw: drawCove,
      diffs: [
        { x: 292, y: 204, r: 52, label: 'the lighthouse beam switched off' },
        { x: 622, y: 116, r: 44, label: 'the kite changed colour' },
        { x: 133, y: 484, r: 40, label: 'a beach-hut door turned purple' },
        { x: 730, y: 512, r: 38, label: 'a starfish slipped out of the tide pool' },
        { x: 392, y: 526, r: 42, label: 'the crab scuttled away' },
        { x: 540, y: 420, r: 52, label: 'the picnic umbrella turned teal' },
        { x: 344, y: 382, r: 40, label: 'the sail patch changed from a heart to a star' },
        { x: 772, y: 228, r: 42, label: 'the chimney smoke cleared' }
      ]
    },
    {
      name: 'The Night Train Station', place: 'Moonvale station after dark', draw: drawStation,
      diffs: [
        { x: 400, y: 178, r: 50, label: 'the station clock jumped from seven to nine' },
        { x: 663, y: 286, r: 50, label: 'the departure board changed its train' },
        { x: 262, y: 412, r: 40, label: 'the cat passenger left the train window' },
        { x: 150, y: 386, r: 42, label: 'a platform lamp went out' },
        { x: 612, y: 510, r: 48, label: 'the big suitcase turned teal' },
        { x: 196, y: 480, r: 40, label: "the station cat's scarf turned purple" },
        { x: 90, y: 282, r: 42, label: 'the poster now invites you to the peak' },
        { x: 742, y: 350, r: 40, label: 'the signal turned red' }
      ]
    }
  ];

  window.TwinScenes = { W: W, H: H, LEVELS: LEVELS };
})();
