// ── Piece definitions ──────────────────────────────────────────────
const PIECES = {
  I: { shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color: '#00f0f0' },
  O: { shape: [[1,1],[1,1]], color: '#f0f000' },
  T: { shape: [[0,1,0],[1,1,1],[0,0,0]], color: '#a000f0' },
  S: { shape: [[0,1,1],[1,1,0],[0,0,0]], color: '#00f000' },
  Z: { shape: [[1,1,0],[0,1,1],[0,0,0]], color: '#f00000' },
  J: { shape: [[1,0,0],[1,1,1],[0,0,0]], color: '#0000f0' },
  L: { shape: [[0,0,1],[1,1,1],[0,0,0]], color: '#f0a000' },
};

const PIECE_NAMES = ['I','O','T','S','Z','J','L'];
const COLORS = {
  I: '#00f0f0', O: '#f0f000', T: '#a000f0',
  S: '#00f000', Z: '#f00000', J: '#0000f0', L: '#f0a000',
};
const GHOST_COLORS = {
  I: 'rgba(0,240,240,0.2)', O: 'rgba(240,240,0,0.2)', T: 'rgba(160,0,240,0.2)',
  S: 'rgba(0,240,0,0.2)', Z: 'rgba(240,0,0,0.2)', J: 'rgba(0,0,240,0.2)', L: 'rgba(240,160,0,0.2)',
};

// SRS wall kick data
const KICK_DATA = {
  normal: {
    '0>1': [[0,0],[-1,0],[-1,1],[0,-2],[-2,0]],
    '1>0': [[0,0],[1,0],[1,-1],[0,2],[2,0]],
    '1>2': [[0,0],[1,0],[1,-1],[0,2],[2,0]],
    '2>1': [[0,0],[-1,0],[-1,1],[0,-2],[-2,0]],
    '2>3': [[0,0],[1,0],[1,1],[0,-2],[2,0]],
    '3>2': [[0,0],[-1,0],[-1,-1],[0,2],[-2,0]],
    '3>0': [[0,0],[-1,0],[-1,-1],[0,2],[-2,0]],
    '0>3': [[0,0],[1,0],[1,1],[0,-2],[2,0]],
  },
  I: {
    '0>1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
    '1>0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
    '1>2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
    '2>1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
    '2>3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
    '3>2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
    '3>0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
    '0>3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  },
};

// Speed table (ms per drop) by level
const SPEED_TABLE = [800,720,630,550,470,380,300,220,150,100,80,80,80,70,70,70,70,50,50,50,50];

// ── TetrisGame class ───────────────────────────────────────────────
class TetrisGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = new Array(200).fill(0);
    this.bag = [];
    this.nextQueue = [];
    this.currentPiece = null;
    this.holdPiece = null;
    this.canHold = true;
    this.score = 0;
    this.level = 1;
    this.lines = 0;
    this.gameOver = false;
    this.paused = false;
    this._gravityAccum = 0;
    this.lockDelay = 0;
    this.lockMoves = 0;
    this.lockDelayMax = 500;
    this.lockMoveMax = 15;
    this.linesToClear = [];
    this.clearAnimTimer = 0;
    this.clearAnimDuration = 300;
    this.pendingSpawn = false;
    this.spawnX = 0;
    this.spawnY = 0;
    this.fillBag();
    this.spawnPiece();
  }

  fillBag() {
    const bag = [...PIECE_NAMES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.bag.push(...bag);
  }

  getNextPiece() {
    if (this.bag.length < 7) this.fillBag();
    return this.bag.shift();
  }

  fillNextQueue() {
    while (this.nextQueue.length < 4) {
      this.nextQueue.push(this.getNextPiece());
    }
  }

  spawnPiece() {
    this.fillNextQueue();
    const type = this.nextQueue.shift();
    this.fillNextQueue();
    const def = PIECES[type];
    const shape = def.shape.map(r => [...r]);
    this.currentPiece = { type, shape, rotation: 0, x: 3, y: -1 };
    this.canHold = true;
    this.lockDelay = 0;
    this.lockMoves = 0;
    this.spawnX = 3;
    this.spawnY = -1;

    if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
      this.currentPiece.x = 3;
      this.currentPiece.y = 0;
      if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
        this.currentPiece.x = 4;
        if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
          this.currentPiece.x = 3;
          this.gameOver = true;
          return;
        }
      }
    }
  }

  isValid(shape, px, py) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const bx = px + c, by = py + r;
        if (bx < 0 || bx >= 10 || by >= 20) return false;
        if (by >= 0 && this.board[by * 10 + bx]) return false;
      }
    }
    return true;
  }

  move(dx, dy) {
    if (!this.currentPiece || this.gameOver || this.paused) return false;
    const nx = this.currentPiece.x + dx;
    const ny = this.currentPiece.y + dy;
    if (this.isValid(this.currentPiece.shape, nx, ny)) {
      this.currentPiece.x = nx;
      this.currentPiece.y = ny;
      if (dy >= 0) {
        // Only count lock moves on downward movement
        if (this.lockY() === this.currentPiece.y) {
          // Just landed, lock delay starts
        }
      }
      return true;
    }
    return false;
  }

  lockY() {
    return this.currentPiece.y;
  }

  rotate(dir) {
    if (!this.currentPiece || this.gameOver || this.paused) return false;
    if (this.currentPiece.type === 'O') return false;
    const cp = this.currentPiece;
    const shape = cp.shape;
    const n = shape.length;
    const rotated = Array.from({length: n}, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (dir === 1) rotated[c][n - 1 - r] = shape[r][c];
        else rotated[n - 1 - c][r] = shape[r][c];
      }
    }

    const key = `${cp.rotation}>${(cp.rotation + dir + 4) % 4}`;
    const kicks = cp.type === 'I' ? KICK_DATA.I[key] : KICK_DATA.normal[key];

    for (const [kx, ky] of kicks) {
      if (this.isValid(rotated, cp.x + kx, cp.y - ky)) {
        cp.shape = rotated;
        cp.x += kx;
        cp.y -= ky;
        cp.rotation = (cp.rotation + dir + 4) % 4;
        return true;
      }
    }
    return false;
  }

  hardDrop() {
    if (!this.currentPiece || this.gameOver || this.paused) return;
    let dropped = 0;
    while (this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y + 1)) {
      this.currentPiece.y++;
      dropped++;
    }
    this.score += dropped * 2;
    this.lockPiece();
  }

  getGhostY() {
    if (!this.currentPiece) return 0;
    let gy = this.currentPiece.y;
    while (this.isValid(this.currentPiece.shape, this.currentPiece.x, gy + 1)) gy++;
    return gy;
  }

  hold() {
    if (!this.currentPiece || !this.canHold || this.gameOver || this.paused) return;
    const type = this.currentPiece.type;
    if (this.holdPiece) {
      const tmp = this.holdPiece;
      this.holdPiece = type;
      this.spawnHeld(tmp);
    } else {
      this.holdPiece = type;
      this.spawnPiece();
    }
    this.canHold = false;
  }

  spawnHeld(type) {
    const def = PIECES[type];
    const shape = def.shape.map(r => [...r]);
    this.currentPiece = { type, shape, rotation: 0, x: 3, y: -1 };
    this.canHold = true;
    this.lockDelay = 0;
    this.lockMoves = 0;

    if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
      this.currentPiece.x = 3; this.currentPiece.y = 0;
      if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
        this.currentPiece.x = 4;
        if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y)) {
          this.currentPiece.x = 3;
          this.gameOver = true;
        }
      }
    }
  }

  lockPiece() {
    if (!this.currentPiece) return;
    const { shape, x, y, type } = this.currentPiece;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const bx = x + c, by = y + r;
        if (by >= 0 && by < 20 && bx >= 0 && bx < 10) {
          this.board[by * 10 + bx] = type;
        }
      }
    }
    this.currentPiece = null;
    this.checkLines();
    if (!this.gameOver) this.pendingSpawn = true;
  }

  spawnNext() {
    if (!this.pendingSpawn) return;
    this.pendingSpawn = false;
    this.spawnPiece();
  }

  checkLines() {
    this.linesToClear = [];
    for (let r = 0; r < 20; r++) {
      if (this.board.slice(r*10, r*10+10).every(c => c !== 0)) {
        this.linesToClear.push(r);
      }
    }
    if (this.linesToClear.length > 0) {
      this.clearAnimTimer = this.clearAnimDuration;
      // Don't clear yet — animation handles it
    }
  }

  finishLineClear() {
    const count = this.linesToClear.length;
    if (count === 0) { this.linesToClear = []; return; }
    const cleared = new Set(this.linesToClear);
    const kept = [];
    for (let r = 0; r < 20; r++) {
      if (!cleared.has(r)) {
        kept.push(this.board.slice(r * 10, r * 10 + 10));
      }
    }
    while (kept.length < 20) kept.unshift(Array(10).fill(0));
    this.board = kept.flat();
    const lineScores = [0, 100, 300, 500, 800];
    this.score += (lineScores[count] || 0) * this.level;
    this.lines += count;
    this.level = Math.floor(this.lines / 10) + 1;
    this.linesToClear = [];
  }

  tick(dt) {
    if (this.gameOver || this.paused) return;

    if (this.currentPiece) {
      this._tickPiece(dt);
      return;
    }

    if (this.clearAnimTimer > 0) {
      this.clearAnimTimer -= dt;
      if (this.clearAnimTimer <= 0) {
        this.finishLineClear();
        this.spawnNext();
      }
      return;
    }

    if (this.pendingSpawn) {
      this.spawnNext();
      return;
    }
  }

  _tickPiece(dt) {
    if (!this.currentPiece) return;
    const speed = SPEED_TABLE[Math.min(this.level - 1, SPEED_TABLE.length - 1)];
    this._gravityAccum += dt;

    if (this._gravityAccum >= speed) {
      this._gravityAccum -= speed;
      if (!this.move(0, 1)) {
        // Can't move down — start or reset lock delay
        this.lockDelay += dt;
        if (this.lockDelay >= this.lockDelayMax) {
          this.lockPiece();
        }
      } else {
        // Moved down successfully — check if we just landed
        if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y + 1)) {
          this.lockDelay += dt;
          if (this.lockDelay >= this.lockDelayMax) {
            this.lockPiece();
          }
        } else {
          this.lockDelay = 0;
        }
      }
    } else {
      // Check if piece is on ground (lock delay)
      if (!this.isValid(this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y + 1)) {
        this.lockDelay += dt;
        if (this.lockDelay >= this.lockDelayMax) {
          this.lockPiece();
        }
      } else {
        this.lockDelay = 0;
      }
    }
  }

  getScore() { return this.score; }
  getLevel() { return this.level; }
  getLines() { return this.lines; }
  isGameOver() { return this.gameOver; }
}

// ── Renderer class ─────────────────────────────────────────────────
class Renderer {
  constructor() {
    this.boardCanvas = document.getElementById('board-canvas');
    this.boardCtx = this.boardCanvas.getContext('2d');
    this.holdCanvas = document.getElementById('hold-canvas');
    this.holdCtx = this.holdCanvas.getContext('2d');
    this.nextCanvas = document.getElementById('next-canvas');
    this.nextCtx = this.nextCanvas.getContext('2d');
    this.hudScore = document.getElementById('hud-score');
    this.hudLevel = document.getElementById('hud-level');
    this.hudLines = document.getElementById('hud-lines');
    this.overlay = document.getElementById('overlay');
    this.overlayMsg = document.getElementById('overlay-msg');
    this.overlayBtn = document.getElementById('overlay-btn');
    this.flash = document.getElementById('line-clear-flash');

    this.cellSize = 24;
    this.boardOffsetX = 0;
    this.boardOffsetY = 0;
    this.boardW = 0;
    this.boardH = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const mainArea = document.getElementById('main-area');
    const hudHeight = document.getElementById('hud').offsetHeight;
    const controlsHeight = document.getElementById('controls').offsetHeight;
    const availW = mainArea.clientWidth;
    const availH = mainArea.clientHeight;

    const sidePanelW = 70;
    const maxCellW = (availW - sidePanelW * 2) / 10;
    const maxCellH = (availH - hudHeight - controlsHeight) / 20;
    this.cellSize = Math.max(16, Math.min(48, Math.floor(Math.min(maxCellW, maxCellH))));

    this.boardW = this.cellSize * 10;
    this.boardH = this.cellSize * 20;

    this.boardCanvas.width = this.boardW;
    this.boardCanvas.height = this.boardH;

    const wrapper = document.getElementById('board-wrapper');
    wrapper.style.width = this.boardW + 'px';
    wrapper.style.height = this.boardH + 'px';

    // Side panels
    this._drawSidePanels();
  }

  _drawSidePanels() {
    // Hold
    this.holdCanvas.width = this.cellSize * 4;
    this.holdCanvas.height = this.cellSize * 4;
    // Next
    this.nextCanvas.width = this.cellSize * 4;
    this.nextCanvas.height = this.cellSize * 12;
  }

  draw(game) {
    const ctx = this.boardCtx;
    const cs = this.cellSize;

    // Background
    ctx.fillStyle = '#0d0d14';
    ctx.fillRect(0, 0, this.boardW, this.boardH);

    // Grid
    ctx.strokeStyle = '#1a1a24';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cs, 0);
      ctx.lineTo(i * cs, this.boardH);
      ctx.stroke();
    }
    for (let i = 0; i <= 20; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * cs);
      ctx.lineTo(this.boardW, i * cs);
      ctx.stroke();
    }

    // Locked cells
    for (let r = 0; r < 20; r++) {
      for (let c = 0; c < 10; c++) {
        const cell = game.board[r * 10 + c];
        if (!cell) continue;
        const isClearing = game.linesToClear.includes(r);
        this._drawCell(ctx, c, r, isClearing ? '#ffffff' : COLORS[cell], cs);
      }
    }

    // Ghost piece
    if (game.currentPiece && !game.gameOver) {
      const ghostY = game.getGhostY();
      const { shape, x, type } = game.currentPiece;
      ctx.globalAlpha = 0.25;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          this._drawCell(ctx, x + c, ghostY + r, GHOST_COLORS[type], cs);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Current piece
    if (game.currentPiece && !game.gameOver) {
      const { shape, x, y, type } = game.currentPiece;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          this._drawCell(ctx, x + c, y + r, COLORS[type], cs);
        }
      }
    }

    // Line clear flash
    if (game.linesToClear.length > 0) {
      const progress = 1 - (game.clearAnimTimer / game.clearAnimDuration);
      ctx.fillStyle = `rgba(255,255,255,${Math.sin(progress * Math.PI) * 0.8})`;
      for (const row of game.linesToClear) {
        ctx.fillRect(0, row * cs, this.boardW, cs);
      }
    }

    // Game over overlay
    if (game.gameOver) {
      ctx.fillStyle = 'rgba(5,5,10,0.7)';
      ctx.fillRect(0, 0, this.boardW, this.boardH);
      ctx.fillStyle = '#f44';
      ctx.font = `bold ${cs * 1.5}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('GAME OVER', this.boardW / 2, this.boardH / 2 - cs);
      ctx.fillStyle = '#888';
      ctx.font = `${cs * 0.8}px system-ui`;
      ctx.fillText(`Score: ${game.getScore()}`, this.boardW / 2, this.boardH / 2 + cs * 0.5);
    }

    this.hudScore.textContent = game.getScore().toLocaleString();
    this.hudLevel.textContent = game.getLevel();
    this.hudLines.textContent = game.getLines();

    this._drawHold(game);
    this._drawNext(game);
  }

  _drawCell(ctx, x, y, color, cs) {
    const pad = 1;
    ctx.fillStyle = color;
    ctx.fillRect(x * cs + pad, y * cs + pad, cs - pad * 2, cs - pad * 2);

    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x * cs + pad, y * cs + pad, cs - pad * 2, 3);
    ctx.fillRect(x * cs + pad, y * cs + pad, 3, cs - pad * 2);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x * cs + pad, y * cs + cs - pad - 3, cs - pad * 2, 3);
    ctx.fillRect(x * cs + cs - pad - 3, y * cs + pad, 3, cs - pad * 2);
  }

  _drawHold(game) {
    const ctx = this.holdCtx;
    const cs = this.cellSize;
    ctx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);

    if (!game.holdPiece) return;
    const def = PIECES[game.holdPiece];
    const shape = def.shape;
    const w = shape[0].reduce((a, b) => a + b, 0);
    const h = shape.length;
    const ox = (4 - w) / 2;
    const oy = (4 - h) / 2;

    for (let r = 0; r < h; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        this._drawMiniCell(ctx, ox + c, oy + r, COLORS[game.holdPiece], cs * 0.8);
      }
    }
  }

  _drawNext(game) {
    const ctx = this.nextCtx;
    const cs = this.cellSize;
    ctx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

    for (let i = 0; i < Math.min(game.nextQueue.length, 4); i++) {
      const type = game.nextQueue[i];
      const def = PIECES[type];
      const shape = def.shape;
      const w = shape[0].reduce((a, b) => a + b, 0);
      const h = shape.length;
      const ox = (4 - w) / 2;
      const oy = (4 - h) / 2;

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          this._drawMiniCell(ctx, ox + c, oy + r + i * 4, COLORS[type], cs * 0.8);
        }
      }
    }
  }

  _drawMiniCell(ctx, x, y, color, cs) {
    const pad = 1;
    ctx.fillStyle = color;
    ctx.fillRect(x * cs + pad, y * cs + pad, cs - pad * 2, cs - pad * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x * cs + pad, y * cs + pad, cs - pad * 2, 2);
  }

  showOverlay(msg, btnText) {
    this.overlayMsg.textContent = msg;
    this.overlayBtn.textContent = btnText;
    this.overlay.classList.remove('hidden');
  }

  hideOverlay() {
    this.overlay.classList.add('hidden');
  }
}

// ── InputHandler class ─────────────────────────────────────────────
class InputHandler {
  constructor(onMove, onRotateCW, onRotateCCW, onHardDrop, onHold) {
    this.onMove = onMove;
    this.onRotateCW = onRotateCW;
    this.onRotateCCW = onRotateCCW;
    this.onHardDrop = onHardDrop;
    this.onHold = onHold;

    this.keys = {};
    this.dasTimer = {};
    this.dasDelay = 170;
    this.dasRepeat = 50;
    this.arrDelay = 50;
    this._lastMove = 0;

    this._bindKeyboard();
    this._bindTouch();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (this.keys[e.code]) return;
      this.keys[e.code] = true;
      this.dasTimer[e.code] = { phase: 'delay', timer: 0 };
      this._handleKey(e.code, true);
    });
    window.addEventListener('keyup', (e) => {
      delete this.keys[e.code];
      delete this.dasTimer[e.code];
      this._handleKey(e.code, false);
    });
  }

  _handleKey(code, down) {
    if (!down) return;
    switch (code) {
      case 'ArrowLeft': this.onMove(-1, 0); break;
      case 'ArrowRight': this.onMove(1, 0); break;
      case 'ArrowDown': this.onHardDrop(); break;
      case 'Space': this.onHardDrop(); break;
      case 'ShiftLeft': case 'ShiftRight': this.onMove(0, 1); break;
      case 'KeyC': this.onHold(); break;
      case 'KeyQ': this.onRotateCCW(); break;
      case 'KeyE': this.onRotateCW(); break;
      case 'KeyR': this.onRotateCW(); break;
    }
  }

  _bindTouch() {
    const dpadBtns = document.querySelectorAll('.dpad-btn[data-dir]');
    const rotateBtn = document.getElementById('rotate-btn');

    dpadBtns.forEach(btn => {
      const dir = btn.dataset.dir;
      const handlers = {
        left: () => this.onMove(-1, 0),
        right: () => this.onMove(1, 0),
        down: () => this.onHardDrop(),
        up: () => this.onRotateCCW(),
      };
      const action = handlers[dir];

      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        btn.classList.add('active');
        action();
      }, { passive: false });

      btn.addEventListener('touchend', (e) => { e.preventDefault(); btn.classList.remove('active'); }, { passive: false });
      btn.addEventListener('touchcancel', (e) => { btn.classList.remove('active'); });
    });

    rotateBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      rotateBtn.classList.add('active');
      this.onRotateCW();
    }, { passive: false });
    rotateBtn.addEventListener('touchend', (e) => { e.preventDefault(); rotateBtn.classList.remove('active'); }, { passive: false });
    rotateBtn.addEventListener('touchcancel', () => rotateBtn.classList.remove('active'));

    // Mouse fallback for testing
    dpadBtns.forEach(btn => {
      const dir = btn.dataset.dir;
      const handlers = {
        left: () => this.onMove(-1, 0),
        right: () => this.onMove(1, 0),
        down: () => this.onHardDrop(),
        up: () => this.onRotateCCW(),
      };
      btn.addEventListener('mousedown', (e) => { e.preventDefault(); btn.classList.add('active'); handlers[dir](); });
      btn.addEventListener('mouseup', () => btn.classList.remove('active'));
      btn.addEventListener('mouseleave', () => btn.classList.remove('active'));
    });
    rotateBtn.addEventListener('mousedown', (e) => { e.preventDefault(); rotateBtn.classList.add('active'); this.onRotateCW(); });
    rotateBtn.addEventListener('mouseup', () => rotateBtn.classList.remove('active'));
    rotateBtn.addEventListener('mouseleave', () => rotateBtn.classList.remove('active'));
  }

  update(dt) {
    // DAS for arrow keys
    for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowDown']) {
      if (!this.keys[code]) continue;
      const t = this.dasTimer[code];
      if (!t) continue;
      t.timer += dt;
      if (t.phase === 'delay') {
        if (t.timer >= this.dasDelay) {
          t.phase = 'repeat';
          t.timer = 0;
          this._handleKey(code, true);
        }
      } else {
        if (t.timer >= this.dasRepeat) {
          t.timer = 0;
          this._handleKey(code, true);
        }
      }
    }
  }
}

// ── Main game setup ────────────────────────────────────────────────
const game = new TetrisGame();
const renderer = new Renderer();
let running = false;
let lastTime = 0;

function showOverlay() {
  if (game.gameOver) {
    renderer.showOverlay(`Final Score: ${game.getScore().toLocaleString()}`, 'Restart');
  } else if (!running) {
    renderer.showOverlay('One-handed Tetris', 'Start');
  }
}

function startGame() {
  game.reset();
  running = true;
  renderer.hideOverlay();
  renderer.resize();
}

function handleMove(dx, dy) {
  if (game.gameOver || game.paused) return;
  game.move(dx, dy);
}

function handleRotateCW() {
  if (game.gameOver || game.paused) return;
  game.rotate(1);
}

function handleRotateCCW() {
  if (game.gameOver || game.paused) return;
  game.rotate(-1);
}

function handleHardDrop() {
  if (game.gameOver || game.paused) return;
  game.hardDrop();
}

function handleHold() {
  if (game.gameOver || game.paused) return;
  game.hold();
}

const input = new InputHandler(handleMove, handleRotateCW, handleRotateCCW, handleHardDrop, handleHold);

renderer.overlayBtn.addEventListener('click', startGame);
renderer.overlayBtn.addEventListener('touchend', (e) => { e.preventDefault(); startGame(); });

function loop(timestamp) {
  requestAnimationFrame(loop);

  if (!lastTime) { lastTime = timestamp; return; }
  const dt = Math.min(timestamp - lastTime, 100);
  lastTime = timestamp;

  if (running && !game.gameOver) {
    input.update(dt);
    game.tick(dt);
  }

  renderer.draw(game);

  if (game.gameOver && running) {
    running = false;
    showOverlay();
  }
}

showOverlay();
requestAnimationFrame(loop);
