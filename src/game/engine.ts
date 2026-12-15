import { DifficultyMode, GameSnapshot, GameState } from '../types/game';
import { SoundEngine } from './sound';

export const GAME_HEIGHT = 640;
export const GROUND_Y = 570;

const CHARACTER_VISUAL_RADIUS = 21;

interface DifficultyConfig {
  gravity: number;
  flapVelocity: number;
  holdUpAccel: number;
  holdDownAccel: number;
  maxUpSpeed: number;
  maxFallSpeed: number;
  baseSpeed: number;
  maxSpeed: number;
  speedPerPoint: number;
  baseGap: number;
  minGap: number;
  gapShrinkPerPoint: number;
  baseSpacing: number;
  minSpacing: number;
  spacingShrinkPerPoint: number;
  maxStepDelta: number;
  movingStartScore: number;
  maxMoveAmp: number;
  hitRadius: number;
}

const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  easy: {
    gravity: 860,
    flapVelocity: -300,
    holdUpAccel: -1450,
    holdDownAccel: 820,
    maxUpSpeed: -285,
    maxFallSpeed: 350,
    baseSpeed: 110,
    maxSpeed: 154,
    speedPerPoint: 1.0,
    baseGap: 230,
    minGap: 188,
    gapShrinkPerPoint: 0.6,
    baseSpacing: 290,
    minSpacing: 248,
    spacingShrinkPerPoint: 0.35,
    maxStepDelta: 110,
    movingStartScore: 25,
    maxMoveAmp: 10,
    hitRadius: 13,
  },
  normal: {
    gravity: 1040,
    flapVelocity: -332,
    holdUpAccel: -1680,
    holdDownAccel: 960,
    maxUpSpeed: -315,
    maxFallSpeed: 430,
    baseSpeed: 128,
    maxSpeed: 192,
    speedPerPoint: 1.5,
    baseGap: 196,
    minGap: 152,
    gapShrinkPerPoint: 0.85,
    baseSpacing: 254,
    minSpacing: 212,
    spacingShrinkPerPoint: 0.5,
    maxStepDelta: 145,
    movingStartScore: 15,
    maxMoveAmp: 16,
    hitRadius: 14,
  },
  hard: {
    gravity: 1220,
    flapVelocity: -358,
    holdUpAccel: -1880,
    holdDownAccel: 1100,
    maxUpSpeed: -340,
    maxFallSpeed: 520,
    baseSpeed: 148,
    maxSpeed: 236,
    speedPerPoint: 2.2,
    baseGap: 168,
    minGap: 126,
    gapShrinkPerPoint: 1.0,
    baseSpacing: 222,
    minSpacing: 184,
    spacingShrinkPerPoint: 0.65,
    maxStepDelta: 185,
    movingStartScore: 8,
    maxMoveAmp: 22,
    hitRadius: 15,
  },
};

interface Star {
  x: number;
  y: number;
  r: number;
  p: number;
}

interface Tree {
  x: number;
  w: number;
  h: number;
}

interface Windmill {
  x: number;
  h: number;
  bladeLen: number;
  speed: number;
  phase: number;
}

interface GrassBlade {
  x: number;
  h: number;
  lean: number;
}

interface Pebble {
  x: number;
  y: number;
  r: number;
}

interface Bamboo {
  x: number;
  w: number;
  baseTop: number;
  top: number;
  gap: number;
  phase: number;
  passed: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  warm: boolean;
}

interface PlayerBody {
  x: number;
  y: number;
  v: number;
  r: number;
  angle: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const many = <T,>(n: number, make: (_: unknown, i: number) => T): T[] =>
  Array.from({ length: n }, make);
const wrapSpan = (x: number, pad: number, span: number) =>
  (((x % (span + pad * 2)) + span + pad * 2) % (span + pad * 2)) - pad;

export class JugnuGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private onSnapshot: (snapshot: GameSnapshot) => void;

  private worldWidth = 360;
  private scenerySpan = 1600;
  private difficulty: DifficultyMode = 'easy';

  private stars: Star[] = [];
  private farTrees: Tree[] = [];
  private nearTrees: Tree[] = [];
  private windmills: Windmill[] = [];
  private grass: GrassBlade[] = [];
  private pebbles: Pebble[] = [];

  private player!: PlayerBody;
  private bamboos: Bamboo[] = [];
  private sparks: Spark[] = [];
  private input: InputState = { up: false, down: false };

  private score = 0;
  private best = 0;
  private isNewBest = false;
  private state: GameState = 'ambient';
  private shake = 0;
  private flash = 0;
  private scroll = 0;
  private flapAt = -1000;
  private nextCricket = 0;
  private rafId: number | null = null;
  private previousTime = 0;

  private charImage: HTMLImageElement | null = null;
  private charImageLoaded = false;
  private charImageError = false;
  private charName = 'Player';
  private charPhotoUrl = '';

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    initialBest: number,
    initialDifficulty: DifficultyMode,
    onSnapshot: (snapshot: GameSnapshot) => void,
  ) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.canvas = canvas;
    this.ctx = context;
    this.sound = sound;
    this.best = initialBest;
    this.difficulty = initialDifficulty;
    this.onSnapshot = onSnapshot;

    this.buildScenery(this.scenerySpan);
    this.resize(canvas.clientWidth || 360, canvas.clientHeight || 640);
    this.setMode('ambient');
  }

  private getConfig(): DifficultyConfig {
    return DIFFICULTY_CONFIGS[this.difficulty];
  }

  public setDifficulty(mode: DifficultyMode): void {
    this.difficulty = mode;
    if (this.player) {
      this.player.r = this.getConfig().hitRadius;
    }
    this.emitSnapshot();
  }

  public getDifficulty(): DifficultyMode {
    return this.difficulty;
  }

  public setCharacter(photoUrl: string, name: string): void {
    this.charName = name || 'Player';
    if (!photoUrl) {
      this.charPhotoUrl = '';
      this.charImage = null;
      this.charImageLoaded = false;
      this.charImageError = true;
      return;
    }

    if (photoUrl === this.charPhotoUrl && this.charImage) {
      return;
    }

    this.charPhotoUrl = photoUrl;
    this.charImageLoaded = false;
    this.charImageError = false;

    const img = new Image();
    img.onload = () => {
      if (this.charPhotoUrl === photoUrl) {
        this.charImage = img;
        this.charImageLoaded = true;
        this.charImageError = false;
      }
    };
    img.onerror = () => {
      if (this.charPhotoUrl === photoUrl) {
        this.charImage = null;
        this.charImageLoaded = false;
        this.charImageError = true;
      }
    };
    img.src = photoUrl;
  }

  public setInputState(partial: Partial<InputState>): void {
    this.input = { ...this.input, ...partial };
  }

  private getDifficultyLevel(): number {
    return 1 + Math.floor(this.score / 5);
  }

  private getCurrentSpeed(): number {
    const cfg = this.getConfig();
    return Math.min(cfg.maxSpeed, cfg.baseSpeed + this.score * cfg.speedPerPoint);
  }

  private getCurrentGap(): number {
    const cfg = this.getConfig();
    return Math.max(cfg.minGap, cfg.baseGap - this.score * cfg.gapShrinkPerPoint);
  }

  private getCurrentSpacing(): number {
    const cfg = this.getConfig();
    return Math.max(cfg.minSpacing, cfg.baseSpacing - this.score * cfg.spacingShrinkPerPoint);
  }

  private getPlayerX(): number {
    return Math.min(240, Math.max(88, Math.round(this.worldWidth * 0.23)));
  }

  private buildScenery(span: number): void {
    this.scenerySpan = span;
    const scaleRatio = span / 360;

    this.stars = many(Math.round(80 * scaleRatio), () => ({
      x: rand(0, span),
      y: rand(0, 360),
      r: rand(0.4, 1.4),
      p: rand(0, 6),
    }));

    const farCount = Math.ceil((span + 90) / 28);
    this.farTrees = many(farCount, (_, i) => ({
      x: i * 28 + rand(-8, 8),
      w: rand(5, 9),
      h: rand(120, 260),
    }));

    const nearCount = Math.ceil((span + 90) / 50);
    this.nearTrees = many(nearCount, (_, i) => ({
      x: i * 50 + rand(-12, 12),
      w: rand(9, 14),
      h: rand(80, 190),
    }));

    const windmillCount = Math.max(3, Math.round(span / 420));
    this.windmills = many(windmillCount, (_, i) => ({
      x: i * (span / windmillCount) + rand(60, 240),
      h: rand(115, 165),
      bladeLen: rand(34, 48),
      speed: rand(0.45, 0.75),
      phase: rand(0, Math.PI * 2),
    }));

    this.grass = many(Math.round(110 * scaleRatio), () => ({
      x: rand(0, span + 40),
      h: rand(6, 20),
      lean: rand(-7, 7),
    }));

    this.pebbles = many(Math.round(30 * scaleRatio), () => ({
      x: rand(0, span + 40),
      y: rand(GROUND_Y + 14, GAME_HEIGHT),
      r: rand(2, 6),
    }));
  }

  public resize(cssWidth: number, cssHeight: number): void {
    if (cssWidth <= 0 || cssHeight <= 0) return;

    const scale = cssHeight / GAME_HEIGHT;
    this.worldWidth = Math.max(300, cssWidth / scale);

    if (this.worldWidth > this.scenerySpan - 120) {
      this.buildScenery(Math.ceil(this.worldWidth + 400));
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(cssHeight * dpr));
    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);

    if (this.player) {
      this.player.x = this.getPlayerX();
    }
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.previousTime = performance.now();
    const tick = (t: number) => {
      const dt = Math.max(0, Math.min((t - this.previousTime) / 1000, 0.033));
      this.previousTime = t;
      this.update(dt, t);
      this.render(t);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setMode(mode: 'ambient' | 'start'): void {
    this.sound.resetRunAudio();
    this.player = {
      x: this.getPlayerX(),
      y: 285,
      v: 0,
      r: this.getConfig().hitRadius,
      angle: 0,
    };
    this.bamboos = [];
    this.sparks = [];
    this.input = { up: false, down: false };
    this.score = 0;
    this.isNewBest = false;
    this.shake = 0;
    this.flash = 0;
    this.state = mode;
    this.emitSnapshot();
  }

  public reset(): void {
    this.setMode('start');
  }

  public pauseIfPlaying(): void {
    if (this.state === 'play') {
      this.state = 'paused';
      this.input = { up: false, down: false };
      this.sound.pauseMusic();
      this.emitSnapshot();
    }
  }

  public togglePause(): void {
    if (this.state === 'play') {
      this.state = 'paused';
      this.input = { up: false, down: false };
      this.sound.pauseMusic();
      this.emitSnapshot();
    } else if (this.state === 'paused') {
      this.state = 'play';
      this.previousTime = performance.now();
      this.sound.resumeMusic();
      this.emitSnapshot();
    }
  }

  public tap(): void {
    if (this.state === 'ambient' || this.state === 'over') return;

    const cfg = this.getConfig();
    this.sound.init();
    if (this.state === 'paused') {
      this.state = 'play';
      this.previousTime = performance.now();
      this.player.v = cfg.flapVelocity;
      this.flapAt = performance.now();
      this.sound.resumeMusic();
      this.sound.playFlap();
      this.emitSnapshot();
      return;
    }

    const prevState = this.state;
    this.state = 'play';
    this.player.v = cfg.flapVelocity;
    this.flapAt = performance.now();
    this.sound.startMusic();
    this.sound.playFlap();
    if (prevState !== this.state) {
      this.emitSnapshot();
    }
  }

  private emitSnapshot(): void {
    this.onSnapshot({
      state: this.state,
      score: this.score,
      best: this.best,
      isNewBest: this.isNewBest,
      difficulty: this.difficulty,
      difficultyLevel: this.getDifficultyLevel(),
    });
  }

  private triggerGameOver(hitObstacle: boolean): void {
    if (this.state === 'over') return;

    this.state = 'over';
    this.input = { up: false, down: false };
    this.player.v = 0;
    this.shake = 0.9;
    this.flash = 0.85;

    for (let i = 0; i < 32; i++) {
      this.sparks.push({
        x: this.player.x,
        y: this.player.y,
        vx: rand(-190, 190),
        vy: rand(-190, 190),
        life: 1,
        warm: i % 3 === 0,
      });
    }

    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
    }

    this.sound.triggerGameOverSequence(hitObstacle);
    this.emitSnapshot();
  }

  private computeNextTop(gap: number, prevTop?: number): number {
    const minTop = 64;
    const maxTop = Math.max(minTop + 20, GROUND_Y - gap - 64);

    if (prevTop === undefined) {
      const center = (minTop + maxTop) / 2;
      return Math.max(minTop, Math.min(maxTop, rand(center - 65, center + 65)));
    }

    const delta = this.getConfig().maxStepDelta;
    const low = Math.max(minTop, prevTop - delta);
    const high = Math.min(maxTop, prevTop + delta);
    return rand(low, high);
  }

  private update(dt: number, t: number): void {
    if (this.state === 'paused') return;

    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flash = Math.max(0, this.flash - dt * 4.2);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 1.4;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);

    const cfg = this.getConfig();
    const speed = this.state === 'play' ? this.getCurrentSpeed() : cfg.baseSpeed;

    if (this.state === 'ambient' || this.state === 'start' || this.state === 'play') {
      this.scroll += speed * dt;
      if (Math.random() < dt * 22) {
        this.sparks.push({
          x: this.player.x - 16,
          y: this.player.y + rand(-6, 8),
          vx: -95 - rand(0, 40),
          vy: rand(-18, 18),
          life: 0.65,
          warm: Math.random() < 0.28,
        });
      }
    }

    if (this.sound.isReady() && t > this.nextCricket) {
      this.sound.cricket();
      this.nextCricket = t + rand(1800, 3800);
    }

    if (this.state === 'ambient' || this.state === 'start') {
      this.player.y = 285 + Math.sin(t / 320) * 8;
      this.player.angle = Math.sin(t / 460) * 0.05;
      return;
    }

    if (this.state === 'over') return;

    let netAccel = cfg.gravity;
    if (this.input.up) {
      netAccel += cfg.holdUpAccel;
      if (Math.random() < dt * 14) {
        this.flapAt = t;
      }
    }
    if (this.input.down) {
      netAccel += cfg.holdDownAccel;
    }

    this.player.v = Math.max(
      cfg.maxUpSpeed,
      Math.min(this.player.v + netAccel * dt, cfg.maxFallSpeed),
    );
    this.player.y += this.player.v * dt;

    const tilt = Math.max(-0.38, Math.min(0.75, this.player.v / 520));
    this.player.angle += (tilt - this.player.angle) * Math.min(1, dt * 10);
    if (this.player.y < this.player.r + 6) {
      this.player.y = this.player.r + 6;
      this.player.v = 0;
    }

    const gap = this.getCurrentGap();
    const spacing = this.getCurrentSpacing();
    let last = this.bamboos[this.bamboos.length - 1];
    while (!last || last.x < this.worldWidth - spacing) {
      const nextX = last
        ? Math.max(this.worldWidth + 30, last.x + spacing)
        : Math.min(this.worldWidth + 30, this.getPlayerX() + 380);
      const baseTop = this.computeNextTop(gap, last?.baseTop);
      last = {
        x: nextX,
        w: 48,
        baseTop,
        top: baseTop,
        gap,
        phase: rand(0, Math.PI * 2),
        passed: false,
      };
      this.bamboos.push(last);
    }

    const moveAmp =
      this.score >= cfg.movingStartScore
        ? Math.min(cfg.maxMoveAmp, (this.score - cfg.movingStartScore + 1) * 1.2)
        : 0;

    for (const b of this.bamboos) {
      b.x -= speed * dt;
      if (moveAmp > 0) {
        const offset = Math.sin(t / 1000 + b.phase) * moveAmp;
        b.top = Math.max(58, Math.min(GROUND_Y - b.gap - 58, b.baseTop + offset));
      }

      if (!b.passed && b.x + b.w < this.player.x) {
        b.passed = true;
        this.score++;
        if (this.score % 5 === 0) {
          this.sound.milestoneChime();
          for (let i = 0; i < 16; i++) {
            this.sparks.push({
              x: this.player.x,
              y: this.player.y,
              vx: rand(-140, 140),
              vy: rand(-140, 140),
              life: 0.85,
              warm: true,
            });
          }
        } else {
          this.sound.scoreChime();
        }
        this.emitSnapshot();
      }

      const hit =
        this.circleIntersectsRect(this.player.x, this.player.y, this.player.r, b.x, 0, b.w, b.top) ||
        this.circleIntersectsRect(
          this.player.x,
          this.player.y,
          this.player.r,
          b.x,
          b.top + b.gap,
          b.w,
          GROUND_Y - (b.top + b.gap),
        );

      if (hit) {
        this.triggerGameOver(true);
        return;
      }
    }

    this.bamboos = this.bamboos.filter((b) => b.x + b.w > -50);

    if (this.player.y + this.player.r > GROUND_Y) {
      this.player.y = GROUND_Y - this.player.r;
      this.triggerGameOver(false);
    }
  }

  private circleIntersectsRect(
    cx: number,
    cy: number,
    cr: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
  ): boolean {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  private oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    angle: number,
    color: string | CanvasGradient,
  ): void {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private circle(x: number, y: number, r: number, color: string | CanvasGradient): void {
    this.oval(x, y, r, r, 0, color);
  }

  private glow(x: number, y: number, r: number, rgb: string, alpha: number): void {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${alpha})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    this.circle(x, y, r, g);
  }

  private shade(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ...colors: string[]
  ): CanvasGradient {
    const g = this.ctx.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }

  private leaf(x: number, y: number, len: number, angle: number, color: string): void {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(angle);
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.quadraticCurveTo(len * 0.4, -len * 0.22, len, 0);
    this.ctx.quadraticCurveTo(len * 0.4, len * 0.22, 0, 0);
    this.ctx.fill();
    this.ctx.restore();
  }

  private drawWindmills(t: number): void {
    const color = '#1b244b';
    for (const wm of this.windmills) {
      const x = wrapSpan(wm.x - this.scroll * 0.12, 70, this.scenerySpan);
      if (x > this.worldWidth + 80) continue;
      const topY = GROUND_Y - wm.h;

      this.ctx.fillStyle = color;
      this.ctx.beginPath();
      this.ctx.moveTo(x - 16, GROUND_Y);
      this.ctx.lineTo(x - 6, topY + 12);
      this.ctx.lineTo(x + 6, topY + 12);
      this.ctx.lineTo(x + 16, GROUND_Y);
      this.ctx.closePath();
      this.ctx.fill();

      this.circle(x, topY + 12, 8, color);

      this.ctx.save();
      this.ctx.translate(x, topY + 12);
      this.ctx.rotate(wm.phase + (t / 1000) * wm.speed);
      this.ctx.fillStyle = '#253162';
      for (let i = 0; i < 4; i++) {
        this.ctx.rotate(Math.PI / 2);
        this.ctx.fillRect(-1.5, 0, 3, wm.bladeLen);
        this.ctx.fillRect(1.5, 9, 8, wm.bladeLen - 12);
      }
      this.ctx.restore();
    }
  }

  private drawForest(trees: Tree[], factor: number, color: string): void {
    for (const tr of trees) {
      const x = wrapSpan(tr.x - this.scroll * factor, 45, this.scenerySpan);
      if (x > this.worldWidth + 50) continue;
      const y = GROUND_Y - tr.h;
      this.ctx.fillStyle = color;
      this.ctx.fillRect(x, y, tr.w, tr.h);
      this.leaf(x + tr.w / 2, y + 4, 34, -0.5, color);
      this.leaf(x + tr.w / 2, y + 6, 30, 3.6, color);
      this.leaf(x + tr.w / 2, y + 45, 32, 0.3, color);
    }
  }

  private drawBackground(t: number): void {
    this.ctx.fillStyle = this.shade(0, 0, 0, GROUND_Y, '#050816', '#151d47', '#4d4f80');
    this.ctx.fillRect(0, 0, this.worldWidth, GAME_HEIGHT);

    for (const s of this.stars) {
      if (s.x > this.worldWidth + 2) continue;
      this.ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 600 + s.p);
      this.circle(s.x, s.y, s.r, '#dfe4ff');
    }
    this.ctx.globalAlpha = 1;

    const moonX = Math.min(this.worldWidth - 72, Math.max(250, this.worldWidth * 0.78));
    const moonY = 128;
    this.glow(moonX, moonY, 100, '244,239,201', 0.36);
    this.circle(moonX, moonY, 30, '#f4efc9');
    this.circle(moonX - 10, moonY - 8, 6, 'rgba(150,140,110,0.3)');
    this.circle(moonX + 10, moonY + 11, 9, 'rgba(150,140,110,0.25)');
    this.circle(moonX + 8, moonY - 15, 4, 'rgba(150,140,110,0.3)');

    this.drawWindmills(t);
    this.drawForest(this.farTrees, 0.18, '#222c55');

    this.ctx.fillStyle = this.shade(
      0,
      400,
      0,
      GROUND_Y,
      'rgba(140,160,210,0)',
      'rgba(140,160,210,0.22)',
    );
    this.ctx.fillRect(0, 400, this.worldWidth, GROUND_Y - 400);
    this.drawForest(this.nearTrees, 0.4, '#101c32');
  }

  private drawBamboo(x: number, y: number, h: number, w: number, fromBottom: boolean): void {
    this.ctx.fillStyle = this.shade(x, 0, x + w, 0, '#1e3d24', '#9cc864', '#5d8f3f', '#132a19');
    this.ctx.fillRect(x, y, w, h);

    for (let d = 2; d < h - 8; d += 56) {
      const ny = fromBottom ? y + d : y + h - d - 7;
      this.ctx.fillStyle = '#263f1d';
      this.ctx.fillRect(x - 3, ny, w + 6, 5);
      this.ctx.fillStyle = '#c9dc90';
      this.ctx.fillRect(x - 3, ny + 5, w + 6, 2);
    }

    const capY = fromBottom ? y : y + h - 8;
    this.ctx.fillStyle = '#2e4f23';
    this.ctx.fillRect(x - 4, capY, w + 8, 8);
    this.ctx.fillStyle = '#d4e89c';
    this.ctx.fillRect(x - 3, fromBottom ? capY + 6 : capY, w + 6, 2);
  }

  private drawCharacter(t: number): void {
    const pulse = 0.78 + 0.22 * Math.sin(t / 160);
    const flutter = t - this.flapAt < 250 || this.input.up ? 0.92 : 0.42;
    const r = CHARACTER_VISUAL_RADIUS;

    this.ctx.save();
    this.ctx.translate(this.player.x, this.player.y);
    this.ctx.rotate(this.player.angle);

    this.glow(-4, 2, 62, '214,255,107', 0.48 * pulse);
    this.glow(0, 0, 36, '255,207,74', 0.35 * pulse);

    for (const [dx, dy, lean, alpha] of [
      [-10, -10, -0.45, 0.42],
      [-13, -7, -0.85, 0.72],
    ] as const) {
      this.ctx.save();
      this.ctx.translate(dx, dy);
      this.ctx.rotate(lean + Math.sin(t / 24) * flutter);
      this.oval(0, -12, 6.5, 14.5, 0, `rgba(220,236,255,${alpha})`);
      this.ctx.strokeStyle = 'rgba(140,165,215,0.72)';
      this.ctx.lineWidth = 0.8;
      this.ctx.beginPath();
      this.ctx.moveTo(0, 0);
      this.ctx.lineTo(0, -23);
      this.ctx.moveTo(0, -9);
      this.ctx.lineTo(4.5, -18);
      this.ctx.stroke();
      this.ctx.restore();
    }

    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r, 0, Math.PI * 2);
    this.ctx.clip();

    if (this.charImageLoaded && this.charImage && !this.charImageError) {
      const iw = this.charImage.naturalWidth || this.charImage.width;
      const ih = this.charImage.naturalHeight || this.charImage.height;
      const minSide = Math.min(iw, ih);
      const sx = (iw - minSide) / 2;
      const sy = (ih - minSide) / 2;
      this.ctx.drawImage(this.charImage, sx, sy, minSide, minSide, -r, -r, r * 2, r * 2);
    } else {
      this.ctx.fillStyle = this.shade(-r, -r, r, r, '#24346b', '#131d47');
      this.ctx.fillRect(-r, -r, r * 2, r * 2);
      const initial = (this.charName.trim()[0] || 'J').toUpperCase();
      this.ctx.font = '800 20px "Baloo 2", system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillStyle = '#f4efc9';
      this.ctx.fillText(initial, 0, 1);
    }
    this.ctx.restore();

    this.ctx.lineWidth = 2.6;
    this.ctx.strokeStyle = '#e7ff7a';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.lineWidth = 1.2;
    this.ctx.strokeStyle = 'rgba(255,207,74,0.85)';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.restore();
  }

  private drawGround(): void {
    this.ctx.fillStyle = this.shade(
      0,
      GROUND_Y,
      0,
      GAME_HEIGHT,
      '#31452a',
      '#241d14',
      '#0d0b08',
    );
    this.ctx.fillRect(0, GROUND_Y, this.worldWidth, GAME_HEIGHT - GROUND_Y);

    for (const p of this.pebbles) {
      const x = wrapSpan(p.x - this.scroll, 20, this.scenerySpan);
      if (x > this.worldWidth + 20) continue;
      this.oval(x, p.y, p.r, p.r * 0.6, 0, '#3d352a');
    }

    this.ctx.strokeStyle = '#5f8a45';
    this.ctx.lineWidth = 1.6;
    this.ctx.beginPath();
    for (const g of this.grass) {
      const x = wrapSpan(g.x - this.scroll, 20, this.scenerySpan);
      if (x > this.worldWidth + 20) continue;
      this.ctx.moveTo(x, GROUND_Y + 4);
      this.ctx.quadraticCurveTo(x, GROUND_Y - g.h * 0.5, x + g.lean, GROUND_Y - g.h);
    }
    this.ctx.stroke();
  }

  private drawText(
    str: string,
    x: number,
    y: number,
    size: number,
    color = '#f4efc9',
    maxWidth = this.worldWidth - 32,
  ): void {
    this.ctx.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = size / 6;
    this.ctx.strokeStyle = 'rgba(5,8,20,0.85)';
    this.ctx.strokeText(str, x, y, maxWidth);
    this.ctx.fillStyle = color;
    this.ctx.fillText(str, x, y, maxWidth);
  }

  private render(t: number): void {
    this.ctx.fillStyle = '#050816';
    this.ctx.fillRect(0, 0, this.worldWidth, GAME_HEIGHT);

    this.ctx.save();
    this.ctx.translate(rand(-9, 9) * this.shake, rand(-9, 9) * this.shake);
    this.drawBackground(t);

    for (const b of this.bamboos) {
      const bottom = b.top + b.gap;
      const sway = Math.sin(t / 700 + b.x / 60) * 0.12;
      this.drawBamboo(b.x, 0, b.top, b.w, false);
      this.drawBamboo(b.x, bottom, GROUND_Y - bottom, b.w, true);
      this.leaf(b.x + b.w, b.top - 58, 32, -0.4 + sway, '#6da84c');
      this.leaf(b.x, b.top - 58, 26, 3.5 + sway, '#4b8040');
      this.leaf(b.x + b.w, bottom + 60, 32, -0.5 + sway, '#6da84c');
      this.leaf(b.x, bottom + 60, 26, 3.6 + sway, '#4b8040');
    }

    this.drawGround();
    for (const s of this.sparks) {
      this.glow(
        s.x,
        s.y,
        7,
        s.warm ? '255,207,74' : '214,255,107',
        Math.max(0, s.life),
      );
    }

    if (this.state !== 'ambient' || this.charPhotoUrl) {
      this.drawCharacter(t);
    }
    this.ctx.restore();

    if (this.flash > 0) {
      this.ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.7})`;
      this.ctx.fillRect(0, 0, this.worldWidth, GAME_HEIGHT);
    }

    const cx = this.worldWidth / 2;

    if (this.state === 'start') {
      this.drawText(`${this.charName} ready hai!`, cx, 190, 34, '#ffcf4a');
      this.drawText('Tap karo ya Space / Arrow Up dabao', cx, 405, 19);
      this.drawText('Arrow Down se neeche jao', cx, 438, 15, '#c5d0f5');
    } else if (this.state === 'play') {
      this.drawText(String(this.score), cx, 84, 54);
    } else if (this.state === 'paused') {
      this.ctx.fillStyle = 'rgba(4,6,18,0.52)';
      this.ctx.fillRect(0, 0, this.worldWidth, GAME_HEIGHT);
    }
  }
}
