// Keyboard + mouse, mapped onto the game's verbs. One button does the
// fishing (hold to charge / reel, tap to strike); the rest is navigation.
export class Input {
  constructor(canvas, game, sound) {
    this.game = game;
    this.sound = sound;
    this.keys = {};
    this.mouse = { x: 800, y: 300, down: false };
    this.reel = false;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.press(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'Space' || e.code === 'Enter') this.release();
    });
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) / rect.width * 1280;
      this.mouse.y = (e.clientY - rect.top) / rect.height * 720;
      if (game.state === 'aim') {
        // Mouse height steers the cast arc.
        const frac = Math.max(0, Math.min(1, (this.mouse.y - 120) / 340));
        game.aimAngle = -1.08 + frac * 0.82;
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * 1280;
      const y = (e.clientY - rect.top) / rect.height * 720;
      this.click(x, y);
    });
    window.addEventListener('mouseup', () => {
      if (this.mouse.down) { this.mouse.down = false; this.release(); }
    });
  }

  get up() { return this.keys.ArrowUp || this.keys.KeyW; }
  get down() { return this.keys.ArrowDown || this.keys.KeyS; }
  get left() { return this.keys.ArrowLeft || this.keys.KeyA; }
  get right() { return this.keys.ArrowRight || this.keys.KeyD; }

  press(code) {
    const g = this.game, s = this.sound;
    s.ensure(); s.startAmbient();
    if (code === 'KeyM') { s.setMuted(!s.muted); g.say(s.muted ? 'Sound off' : 'Sound on', 1.4); return; }
    if (code === 'KeyP') { if (g.state !== 'title') g.paused = !g.paused; return; }
    if (g.paused) return;
    if (code === 'KeyL' || code === 'KeyB' || code === 'Tab') {
      if (g.state === 'ledger') g.closeLedger(); else g.openLedger();
      return;
    }
    if (code === 'Escape' && g.state === 'ledger') { g.closeLedger(); return; }
    if (g.state === 'ledger' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) {
      g.buy(Number(code.slice(-1)) - 1, s);
      return;
    }
    if (code === 'Space' || code === 'Enter') this.actionDown();
  }

  actionDown() {
    const g = this.game, s = this.sound;
    switch (g.state) {
      case 'title': case 'dayend': g.startDay(); break;
      case 'aim': g.beginCharge(); break;
      case 'wait': case 'bite':
        g.pressHook(s);
        // Keeping the button held after the strike flows straight into reeling.
        if (g.state === 'fight') this.reel = true;
        break;
      case 'fight': this.reel = true; break;
      case 'caught': g.state = 'aim'; break;
      default: break;
    }
  }

  release() {
    const g = this.game;
    this.reel = false;
    if (g.state === 'charge') g.releaseCast(this.sound);
  }

  click(x, y) {
    const g = this.game, s = this.sound;
    s.ensure(); s.startAmbient();
    if (g.paused) return;
    if (g.state === 'ledger') {
      // Shop cards: same geometry as render.drawLedger.
      const sy = 74 + 410 + 16;
      for (let i = 0; i < 4; i++) {
        const gx = 92 + 34 + i * 262;
        if (x >= gx && x <= gx + 246 && y >= sy && y <= sy + 92) { g.buy(i, s); return; }
      }
      g.closeLedger();
      return;
    }
    this.actionDown();
  }

  frame() {
    return {
      up: this.up, down: this.down, left: this.left, right: this.right,
      reel: this.reel || (this.mouse.down && this.game.state === 'fight'),
    };
  }
}
