import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'flappy')!;
const W = 400;
const H = 500;

interface Pipe {
  x: number;
  gapY: number;
  passed: boolean;
}

export const FlappyGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => getGameStats('flappy').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simRef = useRef({
    birdY: H / 2,
    vy: 0,
    pipes: [] as Pipe[],
    spawnTimer: 0,
    score: 0,
    over: false,
  });

  const resetGame = useCallback(() => {
    simRef.current = {
      birdY: H / 2 - 20,
      vy: -220,
      pipes: [{ x: W + 60, gapY: 220, passed: false }],
      spawnTimer: 0,
      score: 0,
      over: false,
    };
    setScore(0);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const flap = useCallback(() => {
    if (phase !== 'PLAYING' || simRef.current.over) return;
    simRef.current.vy = -295;
    sound.playClick();
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, flap]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();
    const gap = 132;
    const pipeW = 54;
    const birdX = 95;
    const birdR = 13;

    const endRun = (finalScore: number) => {
      simRef.current.over = true;
      sound.playExplosion();
      const prev = getGameStats('flappy').bestScore ?? 0;
      recordGameResult('flappy', finalScore >= 8, finalScore);
      if (finalScore > prev) setBestScore(finalScore);
      setResult({
        title: 'Vol terminé !',
        subtitle: `Vous avez franchi ${finalScore} colonnade(s).`,
        won: finalScore >= 8,
        score: finalScore,
        scoreLabel: 'Score',
      });
      setPhase('GAME_OVER');
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;
      if (s.over) return;

      s.vy += 820 * dt;
      s.birdY += s.vy * dt;

      s.spawnTimer += dt;
      if (s.spawnTimer >= 1.55) {
        s.spawnTimer = 0;
        s.pipes.push({
          x: W + 20,
          gapY: 115 + Math.random() * (H - 250),
          passed: false,
        });
      }

      for (let i = s.pipes.length - 1; i >= 0; i--) {
        const p = s.pipes[i];
        p.x -= 155 * dt;
        if (!p.passed && p.x + pipeW < birdX) {
          p.passed = true;
          s.score++;
          setScore(s.score);
          sound.playMove();
        }
        // Collision
        if (
          birdX + birdR > p.x &&
          birdX - birdR < p.x + pipeW &&
          (s.birdY - birdR < p.gapY - gap / 2 || s.birdY + birdR > p.gapY + gap / 2)
        ) {
          endRun(s.score);
          return;
        }
        if (p.x + pipeW < -20) s.pipes.splice(i, 1);
      }

      if (s.birdY + birdR >= H - 24 || s.birdY - birdR <= 0) {
        endRun(s.score);
        return;
      }

      // Render
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0C2442');
        sky.addColorStop(1, '#1E3A5F');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Distant stars
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let i = 0; i < 18; i++) {
          ctx.fillRect((i * 73) % W, (i * 41) % 240, 2, 2);
        }

        // Pipes
        for (const p of s.pipes) {
          const topH = p.gapY - gap / 2;
          const botY = p.gapY + gap / 2;
          const grad = ctx.createLinearGradient(p.x, 0, p.x + pipeW, 0);
          grad.addColorStop(0, '#047857');
          grad.addColorStop(0.35, '#34D399');
          grad.addColorStop(1, '#064E3B');
          ctx.fillStyle = grad;
          ctx.fillRect(p.x, 0, pipeW, topH);
          ctx.fillRect(p.x - 4, topH - 18, pipeW + 8, 18);
          ctx.fillRect(p.x, botY, pipeW, H - 24 - botY);
          ctx.fillRect(p.x - 4, botY, pipeW + 8, 18);
        }

        // Ground strip
        ctx.fillStyle = '#78350F';
        ctx.fillRect(0, H - 24, W, 24);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(0, H - 24, W, 5);

        // Golden Bird
        ctx.save();
        ctx.translate(birdX, s.birdY);
        ctx.rotate(Math.max(-0.5, Math.min(0.7, s.vy / 420)));
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, birdR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.ellipse(-3, 2, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(5, -4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(6.5, -4, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(11, -1);
        ctx.lineTo(20, 2);
        ctx.lineTo(11, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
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
          <span className="text-amber-300 font-bold">Score : {score}</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300">Record : {Math.max(bestScore, score)}</span>
        </div>
      }
    >
      <div className="w-full max-w-[min(400px,54dvh)] aspect-[4/5] rounded-2xl p-2 bg-gradient-to-b from-slate-700 to-slate-950 border border-white/15 shadow-2xl touch-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={flap}
          className="w-full h-full rounded-xl block cursor-pointer"
        />
      </div>
    </GameShell>
  );
};
