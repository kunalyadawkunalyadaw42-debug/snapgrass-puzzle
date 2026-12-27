/* ==========================================================================
   SnapGrass — Grass Ball Slide Puzzle Engine
   - Smooth rounded-union maze & seamless grass turf painting
   - Live circular front/rear selfie camera bubble (getUserMedia + fallback)
   - BFS hint solver, Web Audio SFX, confetti celebration, Snap card export
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'snapgrass_puzzle_v1';
  const DIRS = [
    { name: 'U', dr: -1, dc: 0 },
    { name: 'D', dr: 1, dc: 0 },
    { name: 'L', dr: 0, dc: -1 },
    { name: 'R', dr: 0, dc: 1 },
  ];

  // ------------------------------------------------------------------------
  // DOM References
  // ------------------------------------------------------------------------
  const bgCanvas = document.getElementById('bgCanvas');
  const bgCtx = bgCanvas.getContext('2d');
  const gameCanvas = document.getElementById('gameCanvas');
  const ctx = gameCanvas.getContext('2d');
  const confettiCanvas = document.getElementById('confettiCanvas');
  const confettiCtx = confettiCanvas.getContext('2d');
  const boardSection = document.querySelector('.board-section');

  const levelHeading = document.getElementById('levelHeading');
  const movesText = document.getElementById('movesText');
  const parText = document.getElementById('parText');
  const progressText = document.getElementById('progressText');
  const swipeHint = document.getElementById('swipeHint');

  const cameraBubble = document.getElementById('cameraBubble');
  const camVideo = document.getElementById('camVideo');
  const statusDot = document.getElementById('statusDot');
  const statusMessage = document.getElementById('statusMessage');

  const winControls = document.getElementById('winControls');
  const winStars = document.getElementById('winStars');
  const winTrophyBtn = document.getElementById('winTrophyBtn');
  const winNextBtn = document.getElementById('winNextBtn');
  const winSnapBtn = document.getElementById('winSnapBtn');

  const btnFlipCam = document.getElementById('btnFlipCam');
  const btnCamToggle = document.getElementById('btnCamToggle');
  const camOnIcon = document.getElementById('camOnIcon');
  const camOffIcon = document.getElementById('camOffIcon');
  const btnSound = document.getElementById('btnSound');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');
  const btnHint = document.getElementById('btnHint');
  const btnRestart = document.getElementById('btnRestart');
  const btnLevels = document.getElementById('btnLevels');

  const levelsModal = document.getElementById('levelsModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const levelGrid = document.getElementById('levelGrid');
  const totalStatsText = document.getElementById('totalStatsText');
  const jumpVideo16Btn = document.getElementById('jumpVideo16Btn');
  const resetProgressBtn = document.getElementById('resetProgressBtn');
  const toastEl = document.getElementById('toast');

  // ------------------------------------------------------------------------
  // Persistent Progress
  // ------------------------------------------------------------------------
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          currentLevel: Math.max(0, Math.min(window.PUZZLE_LEVELS.length - 1, parsed.currentLevel || 0)),
          cleared: parsed.cleared || {},
          muted: Boolean(parsed.muted),
        };
      }
    } catch (_) { /* ignore */ }
    return { currentLevel: 0, cleared: {}, muted: false };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) { /* ignore */ }
  }

  let progress = loadProgress();

  // ------------------------------------------------------------------------
  // Toast helper
  // ------------------------------------------------------------------------
  let toastTimer = null;
  function showToast(msg, ms = 2100) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
  }

  // ------------------------------------------------------------------------
  // Web Audio Synthesizer (zero external audio assets!)
  // ------------------------------------------------------------------------
  const SoundFX = {
    ctx: null,
    muted: progress.muted,

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    playSlide() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    },

    playThump(streak = 0, newlyPainted = 0) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const baseFreq = newlyPainted > 0 ? Math.min(360, 155 + streak * 16) : 115;
      osc.type = newlyPainted > 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, baseFreq * 0.45), now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(newlyPainted > 0 ? 0.14 : 0.09, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    },

    playTilePop(count) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const freq = notes[count % notes.length];
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    },

    playWin() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.085;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain).connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    },

    playHint() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    },
  };

  function syncSoundIcons() {
    soundOnIcon.classList.toggle('hidden', SoundFX.muted);
    soundOffIcon.classList.toggle('hidden', !SoundFX.muted);
  }
  syncSoundIcons();

  // ------------------------------------------------------------------------
  // Live Circular Selfie Camera Controller (Snapchat-style top bubble)
  // ------------------------------------------------------------------------
  const CameraCtrl = {
    stream: null,
    facingMode: 'user',
    active: false,
    userDisabled: false,

    async start(isUserInitiated = false) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.setStatus(false, 'Camera unavailable on this browser');
        if (isUserInitiated) showToast('Camera not supported in this browser');
        return;
      }
      this.stopStreamOnly();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: this.facingMode },
            width: { ideal: 480 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        this.stream = stream;
        this.active = true;
        this.userDisabled = false;
        camVideo.srcObject = stream;
        camVideo.classList.toggle('mirrored', this.facingMode === 'user');
        await camVideo.play().catch(() => {});
        cameraBubble.classList.add('camera-live');
        cameraBubble.classList.remove('camera-off');
        camOnIcon.classList.remove('hidden');
        camOffIcon.classList.add('hidden');
        this.setStatus(true, this.facingMode === 'user' ? 'Selfie camera live' : 'Rear camera live');
      } catch (err) {
        this.active = false;
        cameraBubble.classList.remove('camera-live');
        cameraBubble.classList.add('camera-off');
        camOnIcon.classList.add('hidden');
        camOffIcon.classList.remove('hidden');
        if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
          this.setStatus(false, 'Allow camera or tap circle anytime');
          if (isUserInitiated) showToast('Camera permission blocked in browser settings');
        } else {
          this.setStatus(false, 'Tap camera circle to enable cam');
          if (isUserInitiated) showToast('No camera detected on this device');
        }
      }
    },

    stopStreamOnly() {
      if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
      }
      camVideo.srcObject = null;
    },

    stopByUser() {
      this.stopStreamOnly();
      this.active = false;
      this.userDisabled = true;
      cameraBubble.classList.remove('camera-live');
      cameraBubble.classList.add('camera-off');
      camOnIcon.classList.add('hidden');
      camOffIcon.classList.remove('hidden');
      this.setStatus(false, 'Camera paused — tap to turn on');
    },

    toggle() {
      if (this.active) {
        this.stopByUser();
      } else {
        this.start(true);
      }
    },

    flip() {
      this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
      showToast(this.facingMode === 'user' ? 'Front selfie camera' : 'Rear camera');
      if (this.active || !this.userDisabled) {
        this.start(true);
      }
    },

    setStatus(isLive, msg) {
      statusDot.classList.toggle('live', isLive);
      statusMessage.textContent = msg;
    },
  };

  // Attempt auto-start camera (gracefully falls back if blocked or absent)
  CameraCtrl.start(false);

  // ------------------------------------------------------------------------
  // Procedural Textures: Lush Sparkly Grass & Classic Soccer Ball
  // ------------------------------------------------------------------------
  function createGrassCanvas() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');

    // Vibrant emerald base (matches video grass!)
    g.fillStyle = '#2bd400';
    g.fillRect(0, 0, size, size);

    // Deterministic pseudo-random for rich uniform turf texture
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Soft organic turf blobs
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 14;
      g.fillStyle = rand() < 0.5 ? 'rgba(84, 245, 16, 0.34)' : 'rgba(18, 152, 0, 0.28)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    // Crisp grass tufts & speckles
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1.5 + rand() * 2.5;
      const h = 3 + rand() * 6;
      const palette = ['#148f00', '#1fb500', '#4cf20b', '#7aff24', '#0e7300'];
      g.fillStyle = palette[Math.floor(rand() * palette.length)];
      g.globalAlpha = 0.45 + rand() * 0.45;
      g.save();
      g.translate(x, y);
      g.rotate((rand() - 0.5) * 0.65);
      g.fillRect(-w * 0.5, -h * 0.5, w, h);
      g.restore();
    }

    // Tiny sunlit dew sparkles baked into the turf
    g.globalAlpha = 0.72;
    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 1.5;
      g.fillStyle = rand() < 0.7 ? '#c8ff82' : '#ffffff';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    return c;
  }

  function createSoccerBallSprite() {
    const s = 180;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const g = c.getContext('2d');
    const cx = s / 2;
    const cy = s / 2;
    const r = s * 0.44;

    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();

    // Base sphere shading
    const base = g.createRadialGradient(cx - r * 0.3, cy - r * 0.32, r * 0.1, cx, cy, r * 1.08);
    base.addColorStop(0, '#ffffff');
    base.addColorStop(0.68, '#eef3f9');
    base.addColorStop(1, '#bcc7d6');
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);

    // Helper for pentagon
    function drawPoly(px, py, rad, sides, rot, fill) {
      g.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = rot + (i * Math.PI * 2) / sides;
        const vx = px + Math.cos(a) * rad;
        const vy = py + Math.sin(a) * rad;
        if (i === 0) g.moveTo(vx, vy);
        else g.lineTo(vx, vy);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }

    // Subtle grey seams from center pentagon
    g.strokeStyle = '#606d80';
    g.lineWidth = 2.6;
    const innerR = r * 0.34;
    const outerDist = r * 0.88;
    const rotBase = -Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const a = rotBase + (i * Math.PI * 2) / 5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * innerR * 0.9, cy + Math.sin(a) * innerR * 0.9);
      g.lineTo(cx + Math.cos(a) * outerDist, cy + Math.sin(a) * outerDist);
      g.stroke();

      // Outer clipped black pentagons
      const ox = cx + Math.cos(a) * (r * 0.92);
      const oy = cy + Math.sin(a) * (r * 0.92);
      drawPoly(ox, oy, r * 0.31, 5, a + Math.PI / 5, '#19202e');
    }

    // Center black pentagon
    drawPoly(cx, cy, innerR, 5, rotBase, '#141a26');

    // Glossy specular highlight on top-left
    const spec = g.createRadialGradient(cx - r * 0.36, cy - r * 0.36, 2, cx - r * 0.32, cy - r * 0.32, r * 0.5);
    spec.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = spec;
    g.beginPath();
    g.arc(cx - r * 0.25, cy - r * 0.25, r * 0.5, 0, Math.PI * 2);
    g.fill();

    // Subtle rim shading
    g.strokeStyle = 'rgba(18, 28, 48, 0.35)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, r - 1, 0, Math.PI * 2);
    g.stroke();

    g.restore();

    // Crisp outer rim
    g.strokeStyle = '#141a26';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();

    return c;
  }

  const grassSource = createGrassCanvas();
  let grassPattern = null;
  const ballSprite = createSoccerBallSprite();

  // Offscreen compositing canvases for silky-smooth rounded shapes
  const floorLayer = document.createElement('canvas');
  const floorCtx = floorLayer.getContext('2d');
  const grassMaskLayer = document.createElement('canvas');
  const grassMaskCtx = grassMaskLayer.getContext('2d');
  const grassFillLayer = document.createElement('canvas');
  const grassFillCtx = grassFillLayer.getContext('2d');

  // ------------------------------------------------------------------------
  // Background Floating Dust / Sparkles (subtle depth like video!)
  // ------------------------------------------------------------------------
  const bgDots = [];
  function resizeBgAndConfetti() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = Math.floor(window.innerWidth * dpr);
    bgCanvas.height = Math.floor(window.innerHeight * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    confettiCanvas.width = Math.floor(window.innerWidth * dpr);
    confettiCanvas.height = Math.floor(window.innerHeight * dpr);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    bgDots.length = 0;
    for (let i = 0; i < 42; i++) {
      bgDots.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 1.2 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9,
        alpha: 0.08 + Math.random() * 0.16,
      });
    }
  }

  // ------------------------------------------------------------------------
  // Game State
  // ------------------------------------------------------------------------
  let levelIdx = progress.currentLevel;
  let level = null;
  let rows = 0;
  let cols = 0;
  let grid = []; // 1 = wall, 0 = walkable
  let painted = []; // 0 = unpainted, 1 = painted
  let totalWalkable = 0;
  let paintedCount = 0;
  let ballR = 0;
  let ballC = 0;
  let ballX = 0; // visual grid coords (float)
  let ballY = 0;
  let ballAngle = 0;
  let squashX = 1;
  let squashY = 1;
  let moves = 0;
  let streak = 0;
  let won = false;
  let winTime = 0;
  let activeSlide = null; // { fromR, fromC, toR, toC, dirIdx, t, duration, dist, pathTiles }
  let queuedDir = -1;
  let hintDir = -1;
  let hintTimer = 0;

  // Board layout metrics (CSS px)
  let boardW = 360;
  let boardH = 360;
  let cellSize = 48;
  let boardOX = 0;
  let boardOY = 0;
  let dprScale = 1;

  // Ambient sparkles & particles
  const grassSparkles = [];
  const particles = [];
  const confetti = [];

  // ------------------------------------------------------------------------
  // Smooth Rounded Union Helper (Draws crisp pill-merged tiles!)
  // ------------------------------------------------------------------------
  function drawConnectedTilesPath(c, checkFn, cs, ox, oy, rad) {
    c.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (!checkFn(r, col)) continue;
        const x = ox + col * cs;
        const y = oy + r * cs;
        const hasU = r > 0 && checkFn(r - 1, col);
        const hasD = r < rows - 1 && checkFn(r + 1, col);
        const hasL = col > 0 && checkFn(r, col - 1);
        const hasR = col < cols - 1 && checkFn(r, col + 1);

        const tl = (!hasU && !hasL) ? rad : 0;
        const tr = (!hasU && !hasR) ? rad : 0;
        const br = (!hasD && !hasR) ? rad : 0;
        const bl = (!hasD && !hasL) ? rad : 0;

        // Slight +0.8px bleed prevents hairlines between adjacent tiles
        const pad = 0.7;
        const rx = x - (hasL ? pad : 0);
        const ry = y - (hasU ? pad : 0);
        const rw = cs + (hasL ? pad : 0) + (hasR ? pad : 0);
        const rh = cs + (hasU ? pad : 0) + (hasD ? pad : 0);

        c.moveTo(rx + tl, ry);
        c.lineTo(rx + rw - tr, ry);
        if (tr) c.quadraticCurveTo(rx + rw, ry, rx + rw, ry + tr);
        c.lineTo(rx + rw, ry + rh - br);
        if (br) c.quadraticCurveTo(rx + rw, ry + rh, rx + rw - br, ry + rh);
        c.lineTo(rx + bl, ry + rh);
        if (bl) c.quadraticCurveTo(rx, ry + rh, rx, ry + rh - bl);
        c.lineTo(rx, ry + tl);
        if (tl) c.quadraticCurveTo(rx, ry, rx + tl, ry);
        c.closePath();
      }
    }
  }

  // Pre-render recessed dark-navy maze cavity onto floorLayer
  function bakeFloorLayer() {
    const w = gameCanvas.width;
    const h = gameCanvas.height;
    floorLayer.width = w;
    floorLayer.height = h;
    grassMaskLayer.width = w;
    grassMaskLayer.height = h;
    grassFillLayer.width = w;
    grassFillLayer.height = h;

    floorCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
    floorCtx.clearRect(0, 0, boardW, boardH);

    const rad = cellSize * 0.25;
    const isOpen = (r, c) => grid[r][c] === 0;

    // 1. Soft bottom lip highlight under carved opening (gives sunken 3D depth)
    floorCtx.save();
    floorCtx.translate(0, Math.max(2, cellSize * 0.055));
    drawConnectedTilesPath(floorCtx, isOpen, cellSize, boardOX, boardOY, rad);
    floorCtx.fillStyle = 'rgba(72, 138, 255, 0.24)';
    floorCtx.fill();
    floorCtx.restore();

    // 2. Deep royal-navy carved base (completely seamless silhouette!)
    floorCtx.save();
    drawConnectedTilesPath(floorCtx, isOpen, cellSize, boardOX, boardOY, rad);
    floorCtx.fillStyle = '#061957';
    floorCtx.fill();
    floorCtx.restore();

    // 3. True seamless inner recessed shadow along outer & island wall boundaries ONLY
    // Build an inverted wall mask on grassMaskLayer, then cast its blurred shadow inside the open pit!
    grassMaskCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
    grassMaskCtx.globalCompositeOperation = 'source-over';
    grassMaskCtx.clearRect(0, 0, boardW, boardH);
    grassMaskCtx.fillStyle = '#020a29';
    grassMaskCtx.fillRect(0, 0, boardW, boardH);
    grassMaskCtx.globalCompositeOperation = 'destination-out';
    drawConnectedTilesPath(grassMaskCtx, isOpen, cellSize, boardOX, boardOY, rad);
    grassMaskCtx.fillStyle = '#000';
    grassMaskCtx.fill();
    grassMaskCtx.globalCompositeOperation = 'source-over';

    // Clip to floor silhouette and draw inverted wall mask with soft downward/inner shadow
    floorCtx.save();
    drawConnectedTilesPath(floorCtx, isOpen, cellSize, boardOX, boardOY, rad);
    floorCtx.clip();
    floorCtx.shadowColor = 'rgba(0, 4, 22, 0.88)';
    floorCtx.shadowBlur = Math.max(10, cellSize * 0.26);
    floorCtx.shadowOffsetX = 0;
    floorCtx.shadowOffsetY = Math.max(4, cellSize * 0.12);
    floorCtx.drawImage(grassMaskLayer, 0, 0, boardW, boardH);
    // Repeat lightly centered for even 360-degree recessed pocket depth
    floorCtx.shadowBlur = Math.max(6, cellSize * 0.14);
    floorCtx.shadowOffsetY = 0;
    floorCtx.drawImage(grassMaskLayer, 0, 0, boardW, boardH);
    floorCtx.restore();

    grassPattern = grassFillCtx.createPattern(grassSource, 'repeat');
  }

  function resizeGameCanvas() {
    if (!level) return;
    const rect = boardSection.getBoundingClientRect();
    const maxW = Math.max(200, rect.width - 12);
    const maxH = Math.max(200, rect.height - 12);

    const padCells = 0.24;
    const fitCS = Math.min(maxW / (cols + padCells), maxH / (rows + padCells));
    cellSize = Math.floor(Math.max(28, Math.min(68, fitCS)));

    const padPx = Math.ceil(cellSize * 0.22);
    boardW = cols * cellSize + padPx * 2;
    boardH = rows * cellSize + padPx * 2;
    boardOX = padPx;
    boardOY = padPx;

    dprScale = Math.min(window.devicePixelRatio || 1, 2);
    gameCanvas.width = Math.floor(boardW * dprScale);
    gameCanvas.height = Math.floor(boardH * dprScale);
    gameCanvas.style.width = `${boardW}px`;
    gameCanvas.style.height = `${boardH}px`;
    ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);

    bakeFloorLayer();
  }

  // ------------------------------------------------------------------------
  // Level Loading
  // ------------------------------------------------------------------------
  function loadLevel(idx, announce = false) {
    levelIdx = (idx + window.PUZZLE_LEVELS.length) % window.PUZZLE_LEVELS.length;
    progress.currentLevel = levelIdx;
    saveProgress();

    level = window.PUZZLE_LEVELS[levelIdx];
    rows = level.grid.length;
    cols = level.grid[0].length;
    grid = Array.from({ length: rows }, () => Array(cols).fill(1));
    painted = Array.from({ length: rows }, () => Array(cols).fill(0));
    totalWalkable = 0;
    paintedCount = 0;
    ballR = 0;
    ballC = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = level.grid[r][c];
        if (ch === '.' || ch === 'S') {
          grid[r][c] = 0;
          totalWalkable++;
          if (ch === 'S') {
            ballR = r;
            ballC = c;
          }
        }
      }
    }

    // Paint starting tile immediately (just like the video shows grass under ball once moving/ready)
    // Wait: in video 00:00 start tile is dark navy until ball moves, then turns green. Painting start tile
    // right away makes progress unmistakably clear and prevents confusion on 1-tile corners!
    painted[ballR][ballC] = 1;
    paintedCount = 1;

    ballX = ballC;
    ballY = ballR;
    ballAngle = 0;
    squashX = 1;
    squashY = 1;
    moves = 0;
    streak = 0;
    won = false;
    winTime = 0;
    activeSlide = null;
    queuedDir = -1;
    hintDir = -1;
    hintTimer = 0;
    particles.length = 0;
    confetti.length = 0;
    grassSparkles.length = 0;

    cameraBubble.classList.remove('camera-win');
    winControls.classList.add('hidden');
    levelHeading.classList.remove('win-pop');
    levelHeading.textContent = `LEVEL ${level.id}`;
    parText.textContent = `Goal ${level.par}`;
    swipeHint.classList.toggle('visible', level.id === 1 && moves === 0);

    updateHUD();
    resizeGameCanvas();
    if (announce) {
      showToast(`Level ${level.id}: ${level.name}`, 1400);
    }
  }

  function updateHUD() {
    movesText.textContent = `${moves} ${moves === 1 ? 'move' : 'moves'}`;
    const pct = totalWalkable > 0 ? Math.round((paintedCount / totalWalkable) * 100) : 0;
    progressText.textContent = `${pct}%`;
  }

  // ------------------------------------------------------------------------
  // Movement & Slide Physics
  // ------------------------------------------------------------------------
  function computeSlideEnd(r, c, dirIdx) {
    const { dr, dc } = DIRS[dirIdx];
    let nr = r;
    let nc = c;
    const path = [];
    while (true) {
      const tr = nr + dr;
      const tc = nc + dc;
      if (tr < 0 || tr >= rows || tc < 0 || tc >= cols || grid[tr][tc] === 1) break;
      nr = tr;
      nc = tc;
      path.push({ r: nr, c: nc });
    }
    return { r: nr, c: nc, path };
  }

  function triggerSlide(dirIdx) {
    if (won) return;
    if (activeSlide) {
      queuedDir = dirIdx;
      return;
    }
    const res = computeSlideEnd(ballR, ballC, dirIdx);
    if (res.path.length === 0) {
      // Tiny bump feedback when trying to push directly into a wall
      const horiz = DIRS[dirIdx].dc !== 0;
      squashX = horiz ? 0.86 : 1.1;
      squashY = horiz ? 1.1 : 0.86;
      SoundFX.playThump(0, 0);
      return;
    }

    swipeHint.classList.remove('visible');
    hintDir = -1;
    moves++;
    updateHUD();
    SoundFX.playSlide();

    const dist = res.path.length;
    activeSlide = {
      fromR: ballR,
      fromC: ballC,
      toR: res.r,
      toC: res.c,
      dirIdx,
      dist,
      path: res.path,
      paintedSoFar: 0,
      newTiles: 0,
      t: 0,
      duration: Math.max(0.095, Math.min(0.28, dist * 0.048)),
    };
  }

  function spawnGrassBurst(gx, gy, count = 8, includeSparkle = true) {
    const cx = boardOX + (gx + 0.5) * cellSize;
    const cy = boardOY + (gy + 0.5) * cellSize;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = cellSize * (1.2 + Math.random() * 2.4);
      const isSpark = includeSparkle && i % 3 === 0;
      particles.push({
        x: cx + (Math.random() - 0.5) * cellSize * 0.45,
        y: cy + (Math.random() - 0.5) * cellSize * 0.45,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - cellSize * 0.5,
        life: 0,
        maxLife: isSpark ? 0.42 + Math.random() * 0.2 : 0.28 + Math.random() * 0.22,
        size: isSpark ? 5 + Math.random() * 4 : 3 + Math.random() * 3.5,
        color: isSpark ? '#ffffff' : (Math.random() < 0.5 ? '#58ff16' : '#23ba00'),
        spark: isSpark,
      });
    }
  }

  function spawnConfetti() {
    confetti.length = 0;
    const colors = ['#ffdd33', '#ff3b7f', '#24d9ff', '#58ff24', '#ff7b00', '#ffffff', '#b86bff'];
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.44;
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 220 + Math.random() * 520;
      confetti.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 60,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 260,
        w: 7 + Math.random() * 8,
        h: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 14,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 2.3 + Math.random() * 1.4,
      });
    }
  }

  function triggerWin() {
    won = true;
    winTime = performance.now();
    const par = level.par;
    const stars = moves <= par ? 3 : moves <= par + 5 ? 2 : 1;

    const prev = progress.cleared[level.id];
    if (!prev || stars > prev.stars || moves < prev.bestMoves) {
      progress.cleared[level.id] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestMoves: Math.min(moves, prev ? prev.bestMoves : moves),
      };
      saveProgress();
    }

    levelHeading.textContent = 'Level Complete!';
    levelHeading.classList.add('win-pop');
    cameraBubble.classList.add('camera-win');

    // Light up stars with staggered animation
    const starEls = winStars.querySelectorAll('.star');
    starEls.forEach((el, idx) => {
      el.classList.remove('lit');
      if (idx < stars) {
        setTimeout(() => el.classList.add('lit'), 120 + idx * 140);
      }
    });

    winControls.classList.remove('hidden');
    SoundFX.playWin();
    spawnConfetti();
  }

  // ------------------------------------------------------------------------
  // Built-in BFS Hint Solver (BigInt mask, instant response!)
  // ------------------------------------------------------------------------
  function findHintDirection() {
    const idxMap = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const walk = [];
    let total = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === 0) {
          idxMap[r][c] = total++;
          walk.push([r, c]);
        }
      }
    }
    const startIdx = idxMap[ballR][ballC];
    let curMask = 0n;
    for (let i = 0; i < total; i++) {
      const [r, c] = walk[i];
      if (painted[r][c]) curMask |= (1n << BigInt(i));
    }
    const fullMask = (1n << BigInt(total)) - 1n;
    if (curMask === fullMask) return -1;

    // Precompute slides
    const slides = Array.from({ length: total }, () => Array(4));
    for (let i = 0; i < total; i++) {
      const [r, c] = walk[i];
      for (let d = 0; d < 4; d++) {
        let nr = r, nc = c;
        let m = 0n;
        while (true) {
          const tr = nr + DIRS[d].dr;
          const tc = nc + DIRS[d].dc;
          if (tr < 0 || tr >= rows || tc < 0 || tc >= cols || idxMap[tr][tc] === -1) break;
          nr = tr; nc = tc;
          m |= (1n << BigInt(idxMap[nr][nc]));
        }
        slides[i][d] = { end: idxMap[nr][nc], mask: m };
      }
    }

    // Bounded BFS from current state
    const visited = new Set([`${startIdx}:${curMask}`]);
    const qPos = [startIdx];
    const qMask = [curMask];
    const qFirst = [-1];
    let head = 0;
    const maxNodes = 45000;

    while (head < qPos.length && visited.size < maxNodes) {
      const pos = qPos[head];
      const mask = qMask[head];
      const first = qFirst[head];
      for (let d = 0; d < 4; d++) {
        const { end, mask: pm } = slides[pos][d];
        if (end === pos) continue;
        const nm = mask | pm;
        const fd = first === -1 ? d : first;
        if (nm === fullMask) return fd;
        const k = `${end}:${nm}`;
        if (!visited.has(k)) {
          visited.add(k);
          qPos.push(end);
          qMask.push(nm);
          qFirst.push(fd);
        }
      }
      head++;
    }

    // Fallback heuristic: pick slide that paints the most unpainted tiles
    let bestDir = -1;
    let bestGain = -1;
    for (let d = 0; d < 4; d++) {
      const { end, mask: pm } = slides[startIdx][d];
      if (end === startIdx) continue;
      let diff = pm & (~curMask);
      let gain = 0;
      while (diff > 0n) {
        gain += Number(diff & 1n);
        diff >>= 1n;
      }
      if (gain > bestGain) {
        bestGain = gain;
        bestDir = d;
      }
    }
    return bestDir;
  }

  // ------------------------------------------------------------------------
  // Rendering Helpers
  // ------------------------------------------------------------------------
  function drawFourPointStar(c, x, y, r, alpha, color = '#ffffff') {
    c.save();
    c.translate(x, y);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    const inner = r * 0.28;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function renderBackground(timeSec) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    bgCtx.clearRect(0, 0, w, h);
    for (const d of bgDots) {
      const a = d.alpha * (0.55 + 0.45 * Math.sin(timeSec * d.speed + d.phase));
      bgCtx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  function renderConfetti(dt) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCtx.clearRect(0, 0, w, h);
    if (!confetti.length) return;

    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.y > h + 40) {
        confetti.splice(i, 1);
        continue;
      }
      p.vy += 640 * dt;
      p.vx *= 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      const fade = p.life > p.maxLife - 0.5 ? (p.maxLife - p.life) / 0.5 : 1;
      confettiCtx.save();
      confettiCtx.globalAlpha = Math.max(0, fade);
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      confettiCtx.restore();
    }
  }

  function buildGrassMask() {
    grassMaskCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
    grassMaskCtx.clearRect(0, 0, boardW, boardH);
    grassMaskCtx.fillStyle = '#000';

    const rad = cellSize * 0.25;
    drawConnectedTilesPath(
      grassMaskCtx,
      (r, c) => painted[r][c] === 1,
      cellSize,
      boardOX,
      boardOY,
      rad
    );
    grassMaskCtx.fill();

    // Smooth continuous rolling ribbon between slide origin & live ball center!
    if (activeSlide) {
      const fx = boardOX + (activeSlide.fromC + 0.5) * cellSize;
      const fy = boardOY + (activeSlide.fromR + 0.5) * cellSize;
      const bx = boardOX + (ballX + 0.5) * cellSize;
      const by = boardOY + (ballY + 0.5) * cellSize;
      grassMaskCtx.save();
      grassMaskCtx.strokeStyle = '#000';
      grassMaskCtx.lineWidth = cellSize * 0.96;
      grassMaskCtx.lineCap = 'round';
      grassMaskCtx.beginPath();
      grassMaskCtx.moveTo(fx, fy);
      grassMaskCtx.lineTo(bx, by);
      grassMaskCtx.stroke();
      grassMaskCtx.restore();
    }
  }

  function renderBoard(dt, timeSec) {
    ctx.clearRect(0, 0, boardW, boardH);

    // 1. Draw cached sunken navy maze pit
    ctx.drawImage(floorLayer, 0, 0, boardW, boardH);

    // 2. Build seamless green grass mask (including live rolling trail)
    buildGrassMask();

    // 3. Draw grass shadow lip slightly downward inside the cavity (tactile turf thickness!)
    grassFillCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
    grassFillCtx.clearRect(0, 0, boardW, boardH);
    grassFillCtx.globalCompositeOperation = 'source-over';
    grassFillCtx.drawImage(grassMaskLayer, 0, Math.max(2, cellSize * 0.055), boardW, boardH);
    grassFillCtx.globalCompositeOperation = 'source-in';
    grassFillCtx.fillStyle = '#0d6f00';
    grassFillCtx.fillRect(0, 0, boardW, boardH);
    ctx.drawImage(grassFillLayer, 0, 0, boardW, boardH);

    // 4. Fill main lush green turf texture
    grassFillCtx.globalCompositeOperation = 'source-over';
    grassFillCtx.clearRect(0, 0, boardW, boardH);
    grassFillCtx.drawImage(grassMaskLayer, 0, 0, boardW, boardH);
    grassFillCtx.globalCompositeOperation = 'source-in';
    if (grassPattern) {
      grassFillCtx.fillStyle = grassPattern;
      grassFillCtx.fillRect(0, 0, boardW, boardH);
    } else {
      grassFillCtx.fillStyle = '#2bd400';
      grassFillCtx.fillRect(0, 0, boardW, boardH);
    }

    // Subtle top sunlit bevel on painted grass
    grassFillCtx.globalCompositeOperation = 'source-atop';
    const shine = grassFillCtx.createLinearGradient(0, boardOY, 0, boardOY + rows * cellSize);
    shine.addColorStop(0, 'rgba(175, 255, 110, 0.22)');
    shine.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shine.addColorStop(1, 'rgba(0, 50, 0, 0.16)');
    grassFillCtx.fillStyle = shine;
    grassFillCtx.fillRect(0, 0, boardW, boardH);
    grassFillCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(grassFillLayer, 0, 0, boardW, boardH);

    // 5. Ambient twinkling white 4-point star sparkles on painted grass (like the video!)
    if (paintedCount > 0 && Math.random() < dt * (2.5 + paintedCount * 0.16)) {
      const tries = 4;
      for (let i = 0; i < tries; i++) {
        const rr = Math.floor(Math.random() * rows);
        const cc = Math.floor(Math.random() * cols);
        if (painted[rr][cc] === 1) {
          grassSparkles.push({
            x: boardOX + (cc + 0.18 + Math.random() * 0.64) * cellSize,
            y: boardOY + (rr + 0.18 + Math.random() * 0.64) * cellSize,
            size: cellSize * (0.14 + Math.random() * 0.14),
            life: 0,
            maxLife: 0.6 + Math.random() * 0.45,
          });
          break;
        }
      }
    }

    for (let i = grassSparkles.length - 1; i >= 0; i--) {
      const s = grassSparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        grassSparkles.splice(i, 1);
        continue;
      }
      const p = Math.sin((s.life / s.maxLife) * Math.PI);
      drawFourPointStar(ctx, s.x, s.y, s.size * (0.4 + 0.8 * p), p * 0.95);
    }

    // 6. Hint arrow overlay (when Hint button pressed)
    if (hintDir !== -1 && !won && !activeSlide) {
      hintTimer += dt;
      const d = DIRS[hintDir];
      const pulse = 0.5 + 0.5 * Math.sin(hintTimer * 8);
      const bx = boardOX + (ballX + 0.5) * cellSize;
      const by = boardOY + (ballY + 0.5) * cellSize;
      const dist = cellSize * (0.72 + pulse * 0.2);
      const ax = bx + d.dc * dist;
      const ay = by + d.dr * dist;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.atan2(d.dr, d.dc));
      ctx.fillStyle = `rgba(255, 224, 68, ${0.75 + pulse * 0.25})`;
      ctx.strokeStyle = '#061a57';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cellSize * 0.28, 0);
      ctx.lineTo(-cellSize * 0.14, -cellSize * 0.2);
      ctx.lineTo(-cellSize * 0.06, 0);
      ctx.lineTo(-cellSize * 0.14, cellSize * 0.2);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    // 7. Rolling trail / wall-impact particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      const alpha = 1 - p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += cellSize * 4.5 * dt;
      if (p.spark) {
        drawFourPointStar(ctx, p.x, p.y, p.size * alpha, alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 8. Soccer ball + grounded shadow + squash & stretch
    const bx = boardOX + (ballX + 0.5) * cellSize;
    const by = boardOY + (ballY + 0.5) * cellSize;
    const drawSize = cellSize * 0.94;
    const winBounce = won ? Math.abs(Math.sin((performance.now() - winTime) * 0.006)) * cellSize * 0.14 : 0;

    // Ground contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(2, 18, 6, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      bx,
      by + cellSize * 0.34,
      drawSize * 0.36 * (1 - winBounce / (cellSize * 0.6)),
      drawSize * 0.14,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // Rolling soccer ball sprite
    ctx.save();
    ctx.translate(bx, by - winBounce);
    ctx.scale(squashX, squashY);
    ctx.rotate(ballAngle);
    ctx.drawImage(ballSprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  // ------------------------------------------------------------------------
  // Main Animation Loop
  // ------------------------------------------------------------------------
  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const timeSec = now / 1000;

    // Relax squash & stretch smoothly
    squashX += (1 - squashX) * Math.min(1, dt * 18);
    squashY += (1 - squashY) * Math.min(1, dt * 18);

    // Advance active slide animation
    if (activeSlide) {
      activeSlide.t += dt;
      const raw = Math.min(1, activeSlide.t / activeSlide.duration);
      // Fast crisp ease-out slide
      const eased = 1 - Math.pow(1 - raw, 2.2);

      const prevX = ballX;
      const prevY = ballY;
      ballX = activeSlide.fromC + (activeSlide.toC - activeSlide.fromC) * eased;
      ballY = activeSlide.fromR + (activeSlide.toR - activeSlide.fromR) * eased;

      // Natural spin while rolling
      const deltaMove = (ballX - prevX) + (ballY - prevY) * 0.7;
      ballAngle += deltaMove * 2.1;

      // Paint passed cells as soon as ball reaches them
      const targetIdx = Math.min(activeSlide.path.length, Math.floor(eased * activeSlide.path.length + 0.05));
      while (activeSlide.paintedSoFar < targetIdx) {
        const cell = activeSlide.path[activeSlide.paintedSoFar++];
        if (painted[cell.r][cell.c] === 0) {
          painted[cell.r][cell.c] = 1;
          paintedCount++;
          activeSlide.newTiles++;
          spawnGrassBurst(cell.c, cell.r, 5, true);
          SoundFX.playTilePop(paintedCount);
          updateHUD();
        }
      }

      if (raw >= 1) {
        // Ensure final tile painted
        const fin = activeSlide.path[activeSlide.path.length - 1];
        if (painted[fin.r][fin.c] === 0) {
          painted[fin.r][fin.c] = 1;
          paintedCount++;
          activeSlide.newTiles++;
          updateHUD();
        }

        ballR = activeSlide.toR;
        ballC = activeSlide.toC;
        ballX = ballC;
        ballY = ballR;

        // Juicy wall-hit squash & stretch
        const horiz = DIRS[activeSlide.dirIdx].dc !== 0;
        squashX = horiz ? 0.8 : 1.18;
        squashY = horiz ? 1.18 : 0.8;

        if (activeSlide.newTiles > 0) streak++;
        else streak = 0;

        SoundFX.playThump(streak, activeSlide.newTiles);
        spawnGrassBurst(ballC, ballR, activeSlide.newTiles > 0 ? 10 : 4, activeSlide.newTiles > 0);
        activeSlide = null;

        if (paintedCount >= totalWalkable) {
          triggerWin();
        } else if (queuedDir !== -1) {
          const next = queuedDir;
          queuedDir = -1;
          triggerSlide(next);
        }
      }
    }

    renderBackground(timeSec);
    renderBoard(dt, timeSec);
    renderConfetti(dt);

    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------------
  // Snap Card Export (Camera Selfie + Completed Grass Puzzle!)
  // ------------------------------------------------------------------------
  function exportSnapCard() {
    const out = document.createElement('canvas');
    out.width = 720;
    out.height = 1280;
    const g = out.getContext('2d');

    // Cobalt blue gradient background
    const bg = g.createLinearGradient(0, 0, 0, out.height);
    bg.addColorStop(0, '#1453f0');
    bg.addColorStop(0.5, '#0a3bd6');
    bg.addColorStop(1, '#062592');
    g.fillStyle = bg;
    g.fillRect(0, 0, out.width, out.height);

    // Subtle sparkles
    for (let i = 0; i < 24; i++) {
      drawFourPointStar(
        g,
        40 + Math.random() * 640,
        60 + Math.random() * 1160,
        8 + Math.random() * 14,
        0.16 + Math.random() * 0.25
      );
    }

    // Circular selfie photo at top center (matches live game!)
    const camR = 112;
    const camCX = out.width / 2;
    const camCY = 195;
    g.save();
    g.beginPath();
    g.arc(camCX, camCY, camR, 0, Math.PI * 2);
    g.closePath();
    g.fillStyle = '#09184a';
    g.fill();
    g.clip();
    if (CameraCtrl.active && camVideo.readyState >= 2) {
      const vw = camVideo.videoWidth;
      const vh = camVideo.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;
      g.save();
      if (CameraCtrl.facingMode === 'user') {
        g.translate(camCX, camCY);
        g.scale(-1, 1);
        g.drawImage(camVideo, sx, sy, side, side, -camR, -camR, camR * 2, camR * 2);
      } else {
        g.drawImage(camVideo, sx, sy, side, side, camCX - camR, camCY - camR, camR * 2, camR * 2);
      }
      g.restore();
    } else {
      g.fillStyle = '#2bd400';
      g.font = 'bold 54px Fredoka, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('GOAL!', camCX, camCY);
    }
    g.restore();

    g.strokeStyle = '#ffffff';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(camCX, camCY, camR, 0, Math.PI * 2);
    g.stroke();

    // Headline
    g.fillStyle = '#ffffff';
    g.font = '700 62px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.fillText(won ? 'Level Complete!' : `LEVEL ${level.id}`, out.width / 2, 385);
    g.fillStyle = 'rgba(225,240,255,0.9)';
    g.font = '600 30px Fredoka, sans-serif';
    g.fillText(`Level ${level.id}  •  ${moves} moves  •  Goal ${level.par}`, out.width / 2, 435);

    // Draw board snapshot centered
    const maxSnapW = 580;
    const maxSnapH = 600;
    const scale = Math.min(maxSnapW / gameCanvas.width, maxSnapH / gameCanvas.height);
    const dw = gameCanvas.width * scale;
    const dh = gameCanvas.height * scale;
    g.drawImage(gameCanvas, (out.width - dw) / 2, 480 + (maxSnapH - dh) / 2, dw, dh);

    // Footer watermark
    g.fillStyle = 'rgba(255,255,255,0.72)';
    g.font = '600 26px Fredoka, sans-serif';
    g.fillText('SnapGrass Puzzle', out.width / 2, 1185);

    out.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `snapgrass-level-${level.id}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `SnapGrass Level ${level.id}`,
            text: `Cleared Level ${level.id} in ${moves} moves!`,
          });
          return;
        } catch (_) { /* fall back to download */ }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `snapgrass-level-${level.id}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Snap image saved!');
    }, 'image/png');
  }

  // ------------------------------------------------------------------------
  // Levels & Trophy Modal
  // ------------------------------------------------------------------------
  function renderLevelsModal() {
    levelGrid.innerHTML = '';
    let clearedCount = 0;
    let totalStars = 0;

    window.PUZZLE_LEVELS.forEach((lvl, idx) => {
      const info = progress.cleared[lvl.id];
      if (info) {
        clearedCount++;
        totalStars += info.stars;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-tile';
      if (info) btn.classList.add('cleared');
      if (idx === levelIdx) btn.classList.add('current');

      const starsHtml = [1, 2, 3]
        .map(s => `<span class="${info && info.stars >= s ? 'lit' : ''}">&#9733;</span>`)
        .join('');

      btn.innerHTML = `
        ${lvl.featured ? '<span class="lvl-tag">HOT</span>' : ''}
        <span class="lvl-num">${lvl.id}</span>
        <span class="lvl-stars">${starsHtml}</span>
      `;
      btn.title = `Level ${lvl.id}: ${lvl.name} (Goal ${lvl.par})`;
      btn.addEventListener('click', () => {
        levelsModal.classList.add('hidden');
        loadLevel(idx, true);
      });
      levelGrid.appendChild(btn);
    });

    totalStatsText.textContent = `${clearedCount} / ${window.PUZZLE_LEVELS.length} cleared · ${totalStars} ★`;
  }

  // ------------------------------------------------------------------------
  // Input Handling: Touch Swipe, Mouse Drag, Keyboard Arrows / WASD
  // ------------------------------------------------------------------------
  let pointerStart = null;
  let pointerHandled = false;

  function onPointerDown(e) {
    if (!levelsModal.classList.contains('hidden')) return;
    SoundFX.ensure();
    pointerStart = { x: e.clientX, y: e.clientY };
    pointerHandled = false;
  }

  function onPointerMove(e) {
    if (!pointerStart || pointerHandled) return;
    const dx = e.clientX - pointerStart.x;
    const dy = e.clientY - pointerStart.y;
    const thresh = 22;
    if (Math.abs(dx) >= thresh || Math.abs(dy) >= thresh) {
      pointerHandled = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        triggerSlide(dx > 0 ? 3 : 2); // R : L
      } else {
        triggerSlide(dy > 0 ? 1 : 0); // D : U
      }
      // Allow chaining continuous drags without lifting finger!
      pointerStart = { x: e.clientX, y: e.clientY };
      pointerHandled = false;
    }
  }

  function onPointerUp() {
    pointerStart = null;
    pointerHandled = false;
  }

  gameCanvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  // Prevent pull-to-refresh / bounce scrolling on mobile webviews
  boardSection.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!levelsModal.classList.contains('hidden')) {
      if (e.key === 'Escape') levelsModal.classList.add('hidden');
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { e.preventDefault(); triggerSlide(0); }
    else if (key === 'arrowdown' || key === 's') { e.preventDefault(); triggerSlide(1); }
    else if (key === 'arrowleft' || key === 'a') { e.preventDefault(); triggerSlide(2); }
    else if (key === 'arrowright' || key === 'd') { e.preventDefault(); triggerSlide(3); }
    else if (key === 'r') { loadLevel(levelIdx); showToast('Level restarted', 900); }
    else if (key === 'h') { btnHint.click(); }
    else if ((key === ' ' || key === 'enter') && won) {
      e.preventDefault();
      loadLevel(levelIdx + 1, true);
    }
  });

  // UI Button Listeners
  cameraBubble.addEventListener('click', () => CameraCtrl.toggle());
  btnCamToggle.addEventListener('click', () => CameraCtrl.toggle());
  btnFlipCam.addEventListener('click', () => CameraCtrl.flip());

  btnSound.addEventListener('click', () => {
    SoundFX.muted = !SoundFX.muted;
    progress.muted = SoundFX.muted;
    saveProgress();
    syncSoundIcons();
    showToast(SoundFX.muted ? 'Sound muted' : 'Sound on', 1000);
  });

  btnHint.addEventListener('click', () => {
    if (won) return;
    const d = findHintDirection();
    if (d !== -1) {
      hintDir = d;
      hintTimer = 0;
      SoundFX.playHint();
      const labels = { U: 'UP ↑', D: 'DOWN ↓', L: 'LEFT ←', R: 'RIGHT →' };
      showToast(`Try swiping ${labels[DIRS[d].name]}`, 1500);
    }
  });

  btnRestart.addEventListener('click', () => {
    loadLevel(levelIdx);
    showToast('Level restarted', 900);
  });

  btnLevels.addEventListener('click', () => {
    renderLevelsModal();
    levelsModal.classList.remove('hidden');
  });

  winTrophyBtn.addEventListener('click', () => {
    renderLevelsModal();
    levelsModal.classList.remove('hidden');
  });

  winNextBtn.addEventListener('click', () => {
    loadLevel(levelIdx + 1, true);
  });

  winSnapBtn.addEventListener('click', () => {
    exportSnapCard();
  });

  closeModalBtn.addEventListener('click', () => levelsModal.classList.add('hidden'));
  levelsModal.addEventListener('click', (e) => {
    if (e.target === levelsModal) levelsModal.classList.add('hidden');
  });

  jumpVideo16Btn.addEventListener('click', () => {
    levelsModal.classList.add('hidden');
    loadLevel(15, true);
  });

  resetProgressBtn.addEventListener('click', () => {
    progress = { currentLevel: 0, cleared: {}, muted: SoundFX.muted };
    saveProgress();
    renderLevelsModal();
    loadLevel(0);
    showToast('Progress reset', 1200);
  });

  // Resize observer
  window.addEventListener('resize', () => {
    resizeBgAndConfetti();
    resizeGameCanvas();
  });

  // Expose light hook for automated testing / debugging
  window.__SNAPGRASS__ = {
    getState: () => ({
      levelId: level.id,
      moves,
      paintedCount,
      totalWalkable,
      ballR,
      ballC,
      won,
      cameraActive: CameraCtrl.active,
    }),
    loadLevel: (idx) => loadLevel(idx),
    slide: (dirIdx) => triggerSlide(dirIdx),
    getHint: () => findHintDirection(),
  };

  // Boot!
  resizeBgAndConfetti();
  loadLevel(levelIdx);
  requestAnimationFrame(tick);
})();
