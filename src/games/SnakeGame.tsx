import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const GRID_SIZE = 20;
type Point = { x: number; y: number };
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const META = GAMES_CATALOG.find((g) => g.id === 'snake')!;

const OPPOSITE: Record<Dir, Dir> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

function randomFood(snake: Point[], exclude?: Point | null): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  if (exclude) occupied.add(`${exclude.x},${exclude.y}`);
  const free: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  return free.length > 0 ? free[Math.floor(Math.random() * free.length)] : { x: 0, y: 0 };
}

export const SnakeGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => getGameStats('snake').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ] as Point[],
    dir: 'RIGHT' as Dir,
    dirQueue: [] as Dir[],
    food: { x: 15, y: 10 } as Point,
    bonusFood: null as { x: number; y: number; ttl: number } | null,
    eatenCount: 0,
    score: 0,
    acc: 0,
    particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
  });

  const resetGame = useCallback(() => {
    const startSnake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    stateRef.current = {
      snake: startSnake,
      dir: 'RIGHT',
      dirQueue: [],
      food: randomFood(startSnake),
      bonusFood: null,
      eatenCount: 0,
      score: 0,
      acc: 0,
      particles: [],
    };
    setScore(0);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const queueDirection = useCallback((nextDir: Dir) => {
    const st = stateRef.current;
    const lastPlanned = st.dirQueue.length > 0 ? st.dirQueue[st.dirQueue.length - 1] : st.dir;
    if (nextDir !== lastPlanned && OPPOSITE[nextDir] !== lastPlanned && st.dirQueue.length < 2) {
      st.dirQueue.push(nextDir);
    }
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') queueDirection('UP');
      else if (e.key === 'ArrowDown' || e.key === 's') queueDirection('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') queueDirection('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd') queueDirection('RIGHT');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, queueDirection]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let lastTime = performance.now();
    const wrapWalls = difficulty === 'easy';

    const spawnParticles = (gx: number, gy: number, color: string) => {
      const st = stateRef.current;
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10;
        st.particles.push({
          x: (gx + 0.5) / GRID_SIZE,
          y: (gy + 0.5) / GRID_SIZE,
          vx: Math.cos(ang) * 0.65,
          vy: Math.sin(ang) * 0.65,
          life: 0.35,
          color,
        });
      }
    };

    const stepSimulation = () => {
      const st = stateRef.current;
      if (st.dirQueue.length > 0) st.dir = st.dirQueue.shift()!;

      const head = st.snake[0];
      let nx = head.x + (st.dir === 'RIGHT' ? 1 : st.dir === 'LEFT' ? -1 : 0);
      let ny = head.y + (st.dir === 'DOWN' ? 1 : st.dir === 'UP' ? -1 : 0);

      let hitWall = false;
      if (wrapWalls) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else {
        hitWall = nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE;
      }

      const nextHead = { x: nx, y: ny };
      const hitSelf = st.snake.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y);

      if (hitWall || hitSelf) {
        sound.playExplosion();
        const finalScore = st.score;
        const prevBest = getGameStats('snake').bestScore ?? 0;
        recordGameResult('snake', finalScore >= 50, finalScore);
        if (finalScore > prevBest) setBestScore(finalScore);
        setResult({
          title: 'Collision !',
          subtitle: `Votre serpent a atteint une longueur de ${st.snake.length} segments.`,
          won: finalScore > 0 && finalScore >= prevBest,
          score: finalScore,
          scoreLabel: 'Score final',
        });
        setPhase('GAME_OVER');
        return false;
      }

      const ateFood = nextHead.x === st.food.x && nextHead.y === st.food.y;
      const ateBonus = st.bonusFood && nextHead.x === st.bonusFood.x && nextHead.y === st.bonusFood.y;

      const nextSnake = [nextHead, ...st.snake];
      if (!ateFood && !ateBonus) {
        nextSnake.pop();
      }

      if (ateFood) {
        sound.playCapture();
        st.score += 10;
        st.eatenCount += 1;
        setScore(st.score);
        spawnParticles(st.food.x, st.food.y, '251, 191, 36');
        st.food = randomFood(nextSnake, st.bonusFood);
        if (st.eatenCount % 5 === 0 && !st.bonusFood) {
          const bp = randomFood(nextSnake, st.food);
          st.bonusFood = { x: bp.x, y: bp.y, ttl: 6.5 };
        }
      }

      if (ateBonus && st.bonusFood) {
        sound.playWin();
        st.score += 30;
        setScore(st.score);
        spawnParticles(st.bonusFood.x, st.bonusFood.y, '56, 189, 248');
        st.bonusFood = null;
      }

      st.snake = nextSnake;
      return true;
    };

    const renderCanvas = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const st = stateRef.current;
      if (st.bonusFood) {
        st.bonusFood.ttl -= dt;
        if (st.bonusFood.ttl <= 0) st.bonusFood = null;
      }

      const baseInterval =
        difficulty === 'easy'
          ? 0.16
          : difficulty === 'medium'
          ? 0.135
          : difficulty === 'hard'
          ? 0.098
          : 0.074;
      const minInterval = difficulty === 'extreme' ? 0.05 : 0.064;
      const stepInterval = Math.max(minInterval, baseInterval - (st.score / 10) * 0.002);
      st.acc += dt;

      let alive = true;
      while (st.acc >= stepInterval) {
        st.acc -= stepInterval;
        alive = stepSimulation();
        if (!alive) break;
      }

      st.particles = st.particles
        .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt }))
        .filter((p) => p.life > 0);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cell = w / GRID_SIZE;

          // Subtle alternating botanical slate tiles
          for (let gx = 0; gx < GRID_SIZE; gx++) {
            for (let gy = 0; gy < GRID_SIZE; gy++) {
              ctx.fillStyle = (gx + gy) % 2 === 0 ? '#071511' : '#0A1C17';
              ctx.fillRect(gx * cell, gy * cell, cell, cell);
            }
          }

          // Ambient radial vignette
          const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.1, w * 0.5, h * 0.5, w * 0.72);
          bgGrad.addColorStop(0, 'rgba(16, 185, 129, 0.05)');
          bgGrad.addColorStop(1, 'rgba(2, 6, 12, 0.42)');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);

          // Glossy Red Apple
          const fx = (st.food.x + 0.5) * cell;
          const fy = (st.food.y + 0.5) * cell;
          const fr = cell * 0.37;
          const appleGlow = ctx.createRadialGradient(fx, fy, 1, fx, fy, cell * 0.7);
          appleGlow.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
          appleGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = appleGlow;
          ctx.beginPath();
          ctx.arc(fx, fy, cell * 0.7, 0, Math.PI * 2);
          ctx.fill();

          const appleGrad = ctx.createRadialGradient(fx - fr * 0.32, fy - fr * 0.32, fr * 0.12, fx, fy, fr);
          appleGrad.addColorStop(0, '#FCA5A5');
          appleGrad.addColorStop(0.35, '#EF4444');
          appleGrad.addColorStop(1, '#991B1B');
          ctx.fillStyle = appleGrad;
          ctx.beginPath();
          ctx.arc(fx, fy + 1, fr, 0, Math.PI * 2);
          ctx.fill();

          // Apple stem & leaf
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(fx, fy - fr + 2);
          ctx.quadraticCurveTo(fx + 2, fy - fr - 4, fx + 4, fy - fr - 3);
          ctx.stroke();

          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.ellipse(fx + 4.5, fy - fr - 1, 4.2, 2.2, -0.45, 0, Math.PI * 2);
          ctx.fill();

          // Bonus Cyan Plasma Orb (+30)
          if (st.bonusFood) {
            const bx = (st.bonusFood.x + 0.5) * cell;
            const by = (st.bonusFood.y + 0.5) * cell;
            const orbGlow = ctx.createRadialGradient(bx, by, 2, bx, by, cell * 0.85);
            orbGlow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
            orbGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = orbGlow;
            ctx.beginPath();
            ctx.arc(bx, by, cell * 0.85, 0, Math.PI * 2);
            ctx.fill();

            const orbGrad = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, cell * 0.38);
            orbGrad.addColorStop(0, '#FFFFFF');
            orbGrad.addColorStop(0.4, '#7DD3FC');
            orbGrad.addColorStop(1, '#0284C7');
            ctx.fillStyle = orbGrad;
            ctx.beginPath();
            ctx.arc(bx, by, cell * 0.36, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, cell * 0.46, -Math.PI / 2, -Math.PI / 2 + (st.bonusFood.ttl / 6.5) * Math.PI * 2);
            ctx.stroke();
          }

          // Glowing Particles
          for (const p of st.particles) {
            const alpha = Math.max(0, p.life / 0.35);
            ctx.fillStyle = `rgba(${p.color}, ${alpha})`;
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, 4.2 * alpha + 1, 0, Math.PI * 2);
            ctx.fill();
          }

          // Connected articulated serpent body (draw tail to head)
          for (let idx = st.snake.length - 1; idx >= 1; idx--) {
            const seg = st.snake[idx];
            const prev = st.snake[idx - 1];
            const cx = (seg.x + 0.5) * cell;
            const cy = (seg.y + 0.5) * cell;
            const px = (prev.x + 0.5) * cell;
            const py = (prev.y + 0.5) * cell;
            const t = 1 - idx / Math.max(st.snake.length, 4);
            const segRadius = cell * (0.28 + 0.14 * t);

            // Bridge adjacent segments if not wrapping across edges
            if (Math.abs(seg.x - prev.x) <= 1 && Math.abs(seg.y - prev.y) <= 1) {
              ctx.strokeStyle = idx % 2 === 0 ? '#059669' : '#047857';
              ctx.lineWidth = segRadius * 1.9;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(px, py);
              ctx.stroke();
            }

            // Segment body & highlight scale
            const bodyGrad = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, segRadius);
            bodyGrad.addColorStop(0, idx % 2 === 0 ? '#34D399' : '#10B981');
            bodyGrad.addColorStop(1, '#065F46');
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, segRadius, 0, Math.PI * 2);
            ctx.fill();

            if (idx % 2 === 0) {
              ctx.fillStyle = 'rgba(167, 243, 208, 0.25)';
              ctx.beginPath();
              ctx.arc(cx, cy, segRadius * 0.36, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Serpent Head with directional eyes and flickering tongue
          const head = st.snake[0];
          if (head) {
            const hx = (head.x + 0.5) * cell;
            const hy = (head.y + 0.5) * cell;
            const hr = cell * 0.45;
            const dx = st.dir === 'RIGHT' ? 1 : st.dir === 'LEFT' ? -1 : 0;
            const dy = st.dir === 'DOWN' ? 1 : st.dir === 'UP' ? -1 : 0;

            // Flickering forked tongue
            if (Math.floor(now / 180) % 3 !== 0) {
              ctx.strokeStyle = '#FB7185';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(hx + dx * hr * 0.85, hy + dy * hr * 0.85);
              ctx.lineTo(hx + dx * (hr + 5), hy + dy * (hr + 5));
              ctx.moveTo(hx + dx * (hr + 5), hy + dy * (hr + 5));
              ctx.lineTo(hx + dx * (hr + 8) + dy * 2.5, hy + dy * (hr + 8) + dx * 2.5);
              ctx.moveTo(hx + dx * (hr + 5), hy + dy * (hr + 5));
              ctx.lineTo(hx + dx * (hr + 8) - dy * 2.5, hy + dy * (hr + 8) - dx * 2.5);
              ctx.stroke();
            }

            const headGrad = ctx.createRadialGradient(hx - 2, hy - 2, 1, hx, hy, hr);
            headGrad.addColorStop(0, '#6EE7B7');
            headGrad.addColorStop(0.55, '#10B981');
            headGrad.addColorStop(1, '#047857');
            ctx.fillStyle = headGrad;
            ctx.beginPath();
            ctx.arc(hx, hy, hr, 0, Math.PI * 2);
            ctx.fill();

            // Eyes perpendicular to direction
            const perpX = -dy;
            const perpY = dx;
            const eyeOffsetFwd = hr * 0.25;
            const eyeOffsetSide = hr * 0.48;
            for (const side of [-1, 1]) {
              const ex = hx + dx * eyeOffsetFwd + perpX * eyeOffsetSide * side;
              const ey = hy + dy * eyeOffsetFwd + perpY * eyeOffsetSide * side;
              ctx.fillStyle = '#FEF08A';
              ctx.beginPath();
              ctx.arc(ex, ey, 3.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#0F172A';
              ctx.beginPath();
              ctx.arc(ex + dx * 0.9, ey + dy * 0.9, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (alive) rafId = requestAnimationFrame(renderCanvas);
    };

    rafId = requestAnimationFrame(renderCanvas);
    return () => cancelAnimationFrame(rafId);
  }, [phase, difficulty]);

  return (
    <GameShell
      meta={META}
      phase={phase}
      mode={mode}
      difficulty={difficulty}
      onModeChange={setMode}
      onDifficultyChange={setDifficulty}
      onStart={resetGame}
      onRestart={resetGame}
      onBackToHub={onBackToHub}
      result={result}
      hudCenter={
        <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
          <span className="text-emerald-300 font-bold">Score : {score}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Record : {Math.max(bestScore, score)}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[440px]">
        <div
          className={`w-full aspect-square rounded-2xl p-2 bg-gradient-to-b from-slate-800 to-slate-950 border shadow-[0_22px_50px_rgba(0,0,0,0.6)] ${
            difficulty === 'easy' ? 'border-emerald-400/50' : 'border-white/15'
          }`}
        >
          <div
            className={`w-full h-full rounded-xl overflow-hidden border bg-[#071511] ${
              difficulty === 'easy' ? 'border-emerald-400/40 border-dashed' : 'border-emerald-950'
            }`}
          >
            <canvas ref={canvasRef} width={440} height={440} className="w-full h-full block" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 w-40">
          <div />
          <button
            type="button"
            onClick={() => queueDirection('UP')}
            className="h-11 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow-md"
            aria-label="Haut"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => queueDirection('LEFT')}
            className="h-11 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow-md"
            aria-label="Gauche"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection('DOWN')}
            className="h-11 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow-md"
            aria-label="Bas"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDirection('RIGHT')}
            className="h-11 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 hover:from-slate-600 hover:to-slate-700 active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow-md"
            aria-label="Droite"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </GameShell>
  );
};
