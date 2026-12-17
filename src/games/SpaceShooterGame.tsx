import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'spaceshooter')!;
const W = 440;
const H = 520;

interface Asteroid {
  x: number;
  y: number;
  r: number;
  vy: number;
  hp: number;
}

export const SpaceShooterGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [score, setScore] = useState(0);
  const [shield, setShield] = useState(3);
  const [bestScore, setBestScore] = useState(() => getGameStats('spaceshooter').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  const simRef = useRef({
    shipX: W / 2,
    bullets: [] as { x: number; y: number }[],
    enemies: [] as Asteroid[],
    particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
    fireCooldown: 0,
    spawnTimer: 0,
    score: 0,
    shield: 3,
    over: false,
  });

  const resetGame = useCallback(() => {
    simRef.current = {
      shipX: W / 2,
      bullets: [],
      enemies: [],
      particles: [],
      fireCooldown: 0,
      spawnTimer: 0,
      score: 0,
      shield: 3,
      over: false,
    };
    setScore(0);
    setShield(3);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const moveShip = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    simRef.current.shipX = Math.max(24, Math.min(W - 24, x));
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;
      if (s.over) return;

      if (keysRef.current.left) s.shipX -= 320 * dt;
      if (keysRef.current.right) s.shipX += 320 * dt;
      s.shipX = Math.max(24, Math.min(W - 24, s.shipX));

      s.fireCooldown -= dt;
      if (s.fireCooldown <= 0) {
        s.fireCooldown = 0.22;
        s.bullets.push({ x: s.shipX - 9, y: H - 56 });
        s.bullets.push({ x: s.shipX + 9, y: H - 56 });
      }

      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = Math.max(0.32, 0.88 - s.score * 0.0012);
        const big = Math.random() < 0.28;
        s.enemies.push({
          x: 26 + Math.random() * (W - 52),
          y: -25,
          r: big ? 22 : 14,
          vy: 105 + Math.random() * 95 + Math.min(120, s.score * 0.15),
          hp: big ? 3 : 1,
        });
      }

      for (let i = s.bullets.length - 1; i >= 0; i--) {
        s.bullets[i].y -= 470 * dt;
        if (s.bullets[i].y < -10) s.bullets.splice(i, 1);
      }

      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const e = s.enemies[i];
        e.y += e.vy * dt;

        // Check bullet hits
        let destroyed = false;
        for (let b = s.bullets.length - 1; b >= 0; b--) {
          const bul = s.bullets[b];
          if (Math.hypot(bul.x - e.x, bul.y - e.y) < e.r + 4) {
            s.bullets.splice(b, 1);
            e.hp--;
            if (e.hp <= 0) {
              destroyed = true;
              s.score += e.r > 18 ? 25 : 10;
              setScore(s.score);
              sound.playCapture();
              for (let k = 0; k < 8; k++) {
                const ang = (Math.PI * 2 * k) / 8;
                s.particles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 110,
                  vy: Math.sin(ang) * 110,
                  life: 0.4,
                  color: '#F59E0B',
                });
              }
              break;
            }
          }
        }
        if (destroyed) {
          s.enemies.splice(i, 1);
          continue;
        }

        // Ship or bottom collision
        if (Math.hypot(e.x - s.shipX, e.y - (H - 42)) < e.r + 16 || e.y - e.r > H) {
          s.enemies.splice(i, 1);
          s.shield--;
          setShield(s.shield);
          sound.playExplosion();
          if (s.shield <= 0) {
            s.over = true;
            const prev = getGameStats('spaceshooter').bestScore ?? 0;
            recordGameResult('spaceshooter', s.score >= 200, s.score);
            if (s.score > prev) setBestScore(s.score);
            setResult({
              title: 'Boucliers détruits !',
              subtitle: `Votre chasseur a accumulé ${s.score} points.`,
              won: s.score >= 200,
              score: s.score,
              scoreLabel: 'Score final',
            });
            setPhase('GAME_OVER');
            return;
          }
        }
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#040814';
        ctx.fillRect(0, 0, W, H);

        // Moving starfield
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        for (let i = 0; i < 32; i++) {
          const sx = (i * 59 + 17) % W;
          const sy = ((i * 83 + now * 0.08) % H + H) % H;
          ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
        }

        // Lasers
        ctx.fillStyle = '#38BDF8';
        for (const b of s.bullets) {
          ctx.fillRect(b.x - 1.5, b.y - 8, 3, 12);
        }

        // Asteroids
        for (const e of s.enemies) {
          const g = ctx.createRadialGradient(e.x - 4, e.y - 4, 2, e.x, e.y, e.r);
          g.addColorStop(0, e.hp > 1 ? '#CBD5E1' : '#FDE68A');
          g.addColorStop(1, e.hp > 1 ? '#475569' : '#B45309');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Particles
        for (const pt of s.particles) {
          ctx.globalAlpha = Math.max(0, pt.life / 0.4);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
        }
        ctx.globalAlpha = 1;

        // Player Fighter
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(s.shipX, H - 62);
        ctx.lineTo(s.shipX + 18, H - 30);
        ctx.lineTo(s.shipX, H - 38);
        ctx.lineTo(s.shipX - 18, H - 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(s.shipX, H - 46, 4.5, 0, Math.PI * 2);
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
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-sky-300 font-bold">Score : {score}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">Bouclier : {shield}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Record : {Math.max(bestScore, score)}</span>
        </div>
      }
    >
      <div className="w-full max-w-[min(440px,56dvh)] aspect-[44/52] rounded-2xl p-2 bg-gradient-to-b from-slate-700 to-slate-950 border border-white/15 shadow-2xl touch-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => moveShip(e.clientX)}
          onTouchMove={(e) => e.touches[0] && moveShip(e.touches[0].clientX)}
          className="w-full h-full rounded-xl block cursor-ew-resize bg-[#040814]"
        />
      </div>
    </GameShell>
  );
};
