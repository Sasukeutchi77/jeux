import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'breakout')!;

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  color: string;
}

interface PowerUp {
  x: number;
  y: number;
  type: 'wide' | 'bonus';
}

const WIDTH = 460;
const HEIGHT = 500;
const ROW_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'];

function createBricks(level: number): Brick[] {
  const rows = Math.min(6, 4 + level);
  const cols = 8;
  const pad = 6;
  const marginX = 16;
  const bw = (WIDTH - marginX * 2 - pad * (cols - 1)) / cols;
  const bh = 18;
  const bricks: Brick[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      bricks.push({
        x: marginX + c * (bw + pad),
        y: 44 + r * (bh + pad),
        w: bw,
        h: bh,
        hp: r === 0 && level >= 2 ? 2 : 1,
        color: ROW_COLORS[r % ROW_COLORS.length],
      });
    }
  }
  return bricks;
}

export const BreakoutGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [bestScore, setBestScore] = useState(() => getGameStats('breakout').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const simRef = useRef({
    paddleX: WIDTH / 2 - 44,
    paddleW: 88,
    wideTimer: 0,
    ballX: WIDTH / 2,
    ballY: HEIGHT - 50,
    vx: 190,
    vy: -240,
    bricks: createBricks(1),
    powerUps: [] as PowerUp[],
    particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
    trail: [] as { x: number; y: number }[],
    score: 0,
    lives: 3,
    level: 1,
  });

  const resetGame = useCallback(() => {
    simRef.current = {
      paddleX: WIDTH / 2 - 44,
      paddleW: 88,
      wideTimer: 0,
      ballX: WIDTH / 2,
      ballY: HEIGHT - 50,
      vx: (Math.random() < 0.5 ? 1 : -1) * 185,
      vy: -245,
      bricks: createBricks(1),
      powerUps: [],
      particles: [],
      trail: [],
      score: 0,
      lives: 3,
      level: 1,
    };
    setScore(0);
    setLives(3);
    setLevel(1);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = false;
    };
    const onBlur = () => {
      keysRef.current = { left: false, right: false };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const movePaddleToClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * WIDTH;
    const s = simRef.current;
    s.paddleX = Math.max(8, Math.min(WIDTH - s.paddleW - 8, relX - s.paddleW / 2));
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const s = simRef.current;

      // Keyboard paddle movement
      const speed = 390;
      if (keysRef.current.left) s.paddleX -= speed * dt;
      if (keysRef.current.right) s.paddleX += speed * dt;
      s.paddleX = Math.max(8, Math.min(WIDTH - s.paddleW - 8, s.paddleX));

      if (s.wideTimer > 0) {
        s.wideTimer -= dt;
        if (s.wideTimer <= 0) s.paddleW = 88;
      }

      // Track ball trail
      s.trail.push({ x: s.ballX, y: s.ballY });
      if (s.trail.length > 9) s.trail.shift();

      // Move ball
      s.ballX += s.vx * dt;
      s.ballY += s.vy * dt;
      const r = 7;

      // Wall bounce
      if (s.ballX - r < 0) {
        s.ballX = r;
        s.vx = Math.abs(s.vx);
        sound.playClick();
      } else if (s.ballX + r > WIDTH) {
        s.ballX = WIDTH - r;
        s.vx = -Math.abs(s.vx);
        sound.playClick();
      }
      if (s.ballY - r < 0) {
        s.ballY = r;
        s.vy = Math.abs(s.vy);
        sound.playClick();
      }

      // Paddle bounce
      const paddleY = HEIGHT - 28;
      if (
        s.vy > 0 &&
        s.ballY + r >= paddleY &&
        s.ballY - r <= paddleY + 12 &&
        s.ballX >= s.paddleX - r &&
        s.ballX <= s.paddleX + s.paddleW + r
      ) {
        const hitOffset = (s.ballX - (s.paddleX + s.paddleW / 2)) / (s.paddleW / 2);
        const currentSpeed = Math.hypot(s.vx, s.vy);
        const angle = hitOffset * (Math.PI / 3);
        s.vx = currentSpeed * Math.sin(angle);
        s.vy = -Math.abs(currentSpeed * Math.cos(angle));
        s.ballY = paddleY - r - 1;
        sound.playMove();
      }

      // Brick collisions
      for (let i = 0; i < s.bricks.length; i++) {
        const b = s.bricks[i];
        if (b.hp <= 0) continue;
        if (s.ballX + r > b.x && s.ballX - r < b.x + b.w && s.ballY + r > b.y && s.ballY - r < b.y + b.h) {
          b.hp--;
          s.vy = -s.vy;
          s.score += b.hp === 0 ? 15 : 5;
          setScore(s.score);
          sound.playCapture();

          // Spawn shatter debris
          for (let k = 0; k < 8; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 140;
            s.particles.push({
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0.45,
              color: b.color,
            });
          }

          if (b.hp === 0 && Math.random() < 0.18) {
            s.powerUps.push({
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              type: Math.random() < 0.5 ? 'wide' : 'bonus',
            });
          }
          break;
        }
      }

      // Update debris particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 280 * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      // PowerUps
      for (let i = s.powerUps.length - 1; i >= 0; i--) {
        const p = s.powerUps[i];
        p.y += 140 * dt;
        if (p.y >= paddleY - 6 && p.y <= paddleY + 14 && p.x >= s.paddleX && p.x <= s.paddleX + s.paddleW) {
          sound.playWin();
          if (p.type === 'wide') {
            s.paddleW = 132;
            s.wideTimer = 8;
          } else {
            s.score += 50;
            setScore(s.score);
          }
          s.powerUps.splice(i, 1);
        } else if (p.y > HEIGHT) {
          s.powerUps.splice(i, 1);
        }
      }

      // Level cleared
      if (s.bricks.every((b) => b.hp <= 0)) {
        sound.playWin();
        s.level++;
        setLevel(s.level);
        s.bricks = createBricks(s.level);
        s.trail = [];
        s.ballX = WIDTH / 2;
        s.ballY = HEIGHT - 50;
        s.vx = (Math.random() < 0.5 ? 1 : -1) * (190 + s.level * 15);
        s.vy = -(250 + s.level * 15);
      }

      // Bottom out
      if (s.ballY - r > HEIGHT) {
        s.lives--;
        setLives(s.lives);
        if (s.lives <= 0) {
          sound.playExplosion();
          const prevBest = getGameStats('breakout').bestScore ?? 0;
          recordGameResult('breakout', s.score >= 200, s.score);
          if (s.score > prevBest) setBestScore(s.score);
          setResult({
            title: 'Partie terminée',
            subtitle: `Vous avez atteint le niveau ${s.level} !`,
            won: s.score >= 200,
            score: s.score,
            scoreLabel: 'Score final',
          });
          setPhase('GAME_OVER');
          return;
        } else {
          sound.playError();
          s.trail = [];
          s.ballX = WIDTH / 2;
          s.ballY = HEIGHT - 50;
          s.vx = (Math.random() < 0.5 ? 1 : -1) * 190;
          s.vy = -245;
        }
      }

      // Render
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        // Deep arcade cabinet backdrop with ambient glow
        const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        bgGrad.addColorStop(0, '#091426');
        bgGrad.addColorStop(1, '#050A14');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Subtle engineering grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
        ctx.lineWidth = 1;
        for (let gx = 24; gx < WIDTH; gx += 24) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, HEIGHT);
          ctx.stroke();
        }
        for (let gy = 24; gy < HEIGHT; gy += 24) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(WIDTH, gy);
          ctx.stroke();
        }

        // Bricks with metallic bevel & armor finish
        for (const b of s.bricks) {
          if (b.hp <= 0) continue;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, b.w, b.h, 4);
          ctx.fill();

          // Top specular sheen
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.beginPath();
          ctx.roundRect(b.x + 1.5, b.y + 1.5, b.w - 3, 4.5, 2);
          ctx.fill();

          // Bottom bevel shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.fillRect(b.x + 1, b.y + b.h - 4, b.w - 2, 3);

          // Armored metallic frame for HP >= 2
          if (b.hp > 1) {
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 4);
            ctx.stroke();
            ctx.fillStyle = '#E2E8F0';
            ctx.beginPath();
            ctx.arc(b.x + 6, b.y + b.h / 2, 1.8, 0, Math.PI * 2);
            ctx.arc(b.x + b.w - 6, b.y + b.h / 2, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Debris particles
        for (const pt of s.particles) {
          ctx.globalAlpha = Math.max(0, pt.life / 0.45);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;

        // Labeled Capsule PowerUps
        for (const p of s.powerUps) {
          const isWide = p.type === 'wide';
          const pw = 30;
          const ph = 15;
          ctx.fillStyle = isWide ? '#0284C7' : '#D97706';
          ctx.beginPath();
          ctx.roundRect(p.x - pw / 2, p.y - ph / 2, pw, ph, 7.5);
          ctx.fill();
          ctx.strokeStyle = isWide ? '#BAE6FD' : '#FDE68A';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isWide ? '+L' : '+50', p.x, p.y + 0.5);
        }

        // Brushed-titanium Paddle with side thrusters
        const pGrad = ctx.createLinearGradient(0, paddleY, 0, paddleY + 13);
        if (s.wideTimer > 0) {
          pGrad.addColorStop(0, '#BAE6FD');
          pGrad.addColorStop(0.5, '#38BDF8');
          pGrad.addColorStop(1, '#0369A1');
        } else {
          pGrad.addColorStop(0, '#FFFFFF');
          pGrad.addColorStop(0.5, '#CBD5E1');
          pGrad.addColorStop(1, '#64748B');
        }
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.roundRect(s.paddleX, paddleY, s.paddleW, 13, 6.5);
        ctx.fill();

        // Glowing side caps
        ctx.fillStyle = s.wideTimer > 0 ? '#E0F2FE' : '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(s.paddleX + 2, paddleY + 2, 7, 9, 3);
        ctx.roundRect(s.paddleX + s.paddleW - 9, paddleY + 2, 7, 9, 3);
        ctx.fill();

        // Ball motion trail
        s.trail.forEach((pt, idx) => {
          const ratio = (idx + 1) / (s.trail.length + 1);
          ctx.fillStyle = `rgba(251, 191, 36, ${ratio * 0.28})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r * (0.45 + ratio * 0.45), 0, Math.PI * 2);
          ctx.fill();
        });

        // Glowing Plasma Ball
        const ballGlow = ctx.createRadialGradient(s.ballX, s.ballY, 1, s.ballX, s.ballY, r * 2.2);
        ballGlow.addColorStop(0, 'rgba(251, 191, 36, 0.5)');
        ballGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = ballGlow;
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        const ballGrad = ctx.createRadialGradient(s.ballX - 2.5, s.ballY - 2.5, 1, s.ballX, s.ballY, r);
        ballGrad.addColorStop(0, '#FEF9C3');
        ballGrad.addColorStop(0.45, '#FBBF24');
        ballGrad.addColorStop(1, '#D97706');
        ctx.fillStyle = ballGrad;
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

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
          <span className="text-amber-300 font-bold">Score : {score}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300">Niv. {level}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">Vies : {lives}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2.5 sm:gap-3 w-full max-w-[460px]">
        <div className="text-[11px] sm:text-xs text-slate-400 font-mono-num text-center leading-snug px-1">
          Record : {Math.max(bestScore, score)} pts · Glissez le doigt pour diriger
        </div>
        <div className="w-full max-w-[min(460px,60dvh)] aspect-[46/50] rounded-2xl p-2 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 border border-white/15 shadow-[0_22px_50px_rgba(0,0,0,0.65)] touch-none">
          <div className="w-full h-full rounded-xl overflow-hidden border border-sky-400/20 bg-[#050A14]">
            <canvas
              ref={canvasRef}
              width={WIDTH}
              height={HEIGHT}
              onMouseMove={(e) => movePaddleToClientX(e.clientX)}
              onTouchMove={(e) => {
                if (e.touches[0]) movePaddleToClientX(e.touches[0].clientX);
              }}
              className="w-full h-full block cursor-ew-resize"
            />
          </div>
        </div>
      </div>
    </GameShell>
  );
};
