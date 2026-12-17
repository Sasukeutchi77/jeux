import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'pong')!;
const W = 560;
const H = 360;
const PADDLE_H = 74;
const PADDLE_W = 12;
const TARGET_PTS = 7;

export const PongGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});

  const simRef = useRef({
    p1Y: H / 2 - PADDLE_H / 2,
    p2Y: H / 2 - PADDLE_H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 270,
    vy: 140,
    s1: 0,
    s2: 0,
    trail: [] as { x: number; y: number }[],
  });

  const resetMatch = useCallback(() => {
    simRef.current = {
      p1Y: H / 2 - PADDLE_H / 2,
      p2Y: H / 2 - PADDLE_H / 2,
      bx: W / 2,
      by: H / 2,
      vx: (Math.random() < 0.5 ? 1 : -1) * 265,
      vy: (Math.random() < 0.5 ? 1 : -1) * 145,
      s1: 0,
      s2: 0,
      trail: [],
    };
    setScores([0, 0]);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current[e.key] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const movePointer = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== 'PLAYING' || mode === 'local') return;
    const rect = canvas.getBoundingClientRect();
    const relY = ((clientY - rect.top) / rect.height) * H;
    simRef.current.p1Y = Math.max(8, Math.min(H - PADDLE_H - 8, relY - PADDLE_H / 2));
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;

      const paddleSpd = 350;
      if (keysRef.current['ArrowUp'] || keysRef.current['w'] || keysRef.current['z']) s.p1Y -= paddleSpd * dt;
      if (keysRef.current['ArrowDown'] || keysRef.current['s']) s.p1Y += paddleSpd * dt;
      s.p1Y = Math.max(8, Math.min(H - PADDLE_H - 8, s.p1Y));

      if (mode === 'local') {
        if (keysRef.current['i'] || keysRef.current['I']) s.p2Y -= paddleSpd * dt;
        if (keysRef.current['k'] || keysRef.current['K']) s.p2Y += paddleSpd * dt;
      } else {
        const aiSpeed =
          difficulty === 'easy'
            ? 165
            : difficulty === 'medium'
            ? 255
            : difficulty === 'hard'
            ? 350
            : 470;
        const target = s.by - PADDLE_H / 2;
        const deadband = difficulty === 'hard' || difficulty === 'extreme' ? 3 : 6;
        if (s.p2Y < target - deadband) s.p2Y += aiSpeed * dt;
        else if (s.p2Y > target + deadband) s.p2Y -= aiSpeed * dt;
      }
      s.p2Y = Math.max(8, Math.min(H - PADDLE_H - 8, s.p2Y));

      s.trail.push({ x: s.bx, y: s.by });
      if (s.trail.length > 8) s.trail.shift();

      s.bx += s.vx * dt;
      s.by += s.vy * dt;
      const r = 7;

      if (s.by - r < 8) {
        s.by = 8 + r;
        s.vy = Math.abs(s.vy);
        sound.playClick();
      } else if (s.by + r > H - 8) {
        s.by = H - 8 - r;
        s.vy = -Math.abs(s.vy);
        sound.playClick();
      }

      // Left paddle collision
      if (s.vx < 0 && s.bx - r <= 24 + PADDLE_W && s.bx + r >= 24 && s.by >= s.p1Y - 6 && s.by <= s.p1Y + PADDLE_H + 6) {
        const rel = (s.by - (s.p1Y + PADDLE_H / 2)) / (PADDLE_H / 2);
        const speed = Math.min(540, Math.hypot(s.vx, s.vy) * 1.05);
        const ang = rel * (Math.PI / 3.4);
        s.vx = Math.abs(speed * Math.cos(ang));
        s.vy = speed * Math.sin(ang);
        s.bx = 24 + PADDLE_W + r;
        sound.playMove();
      }

      // Right paddle collision
      if (s.vx > 0 && s.bx + r >= W - 24 - PADDLE_W && s.bx - r <= W - 24 && s.by >= s.p2Y - 6 && s.by <= s.p2Y + PADDLE_H + 6) {
        const rel = (s.by - (s.p2Y + PADDLE_H / 2)) / (PADDLE_H / 2);
        const speed = Math.min(540, Math.hypot(s.vx, s.vy) * 1.05);
        const ang = rel * (Math.PI / 3.4);
        s.vx = -Math.abs(speed * Math.cos(ang));
        s.vy = speed * Math.sin(ang);
        s.bx = W - 24 - PADDLE_W - r;
        sound.playMove();
      }

      // Scoring
      if (s.bx < 0 || s.bx > W) {
        if (s.bx < 0) s.s2++;
        else s.s1++;
        setScores([s.s1, s.s2]);
        sound.playCapture();
        s.trail = [];
        s.bx = W / 2;
        s.by = H / 2;
        s.vx = (s.bx < 0 ? 1 : -1) * 265;
        s.vy = (Math.random() < 0.5 ? 1 : -1) * 150;

        if (s.s1 >= TARGET_PTS || s.s2 >= TARGET_PTS) {
          const won = mode === 'local' ? true : s.s1 >= TARGET_PTS;
          recordGameResult('pong', s.s1 >= TARGET_PTS, s.s1);
          if (won) sound.playWin();
          else sound.playLose();
          setResult({
            title:
              mode === 'ai'
                ? s.s1 >= TARGET_PTS
                  ? 'Victoire au Pong !'
                  : "L'IA remporte le set"
                : `Joueur ${s.s1 >= TARGET_PTS ? 1 : 2} gagne !`,
            subtitle: `Score final : ${s.s1} à ${s.s2}.`,
            won,
          });
          setPhase('GAME_OVER');
          return;
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#07101F';
        ctx.fillRect(0, 0, W, H);

        // Court markings
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, W - 16, H - 16);
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 10);
        ctx.lineTo(W / 2, H - 10);
        ctx.stroke();
        ctx.setLineDash([]);

        // Left & right glowing paddles
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(24, s.p1Y, PADDLE_W, PADDLE_H, 6);
        ctx.fill();

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(W - 24 - PADDLE_W, s.p2Y, PADDLE_W, PADDLE_H, 6);
        ctx.fill();

        // Trail & Ball
        s.trail.forEach((t, i) => {
          ctx.fillStyle = `rgba(248, 250, 252, ${((i + 1) / 9) * 0.25})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(s.bx, s.by, r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, mode, difficulty]);

  return (
    <GameShell
      meta={META}
      phase={phase}
      mode={mode}
      difficulty={difficulty}
      onModeChange={setMode}
      onDifficultyChange={setDifficulty}
      onStart={resetMatch}
      onRestart={resetMatch}
      onBackToHub={onBackToHub}
      result={result}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-sky-300 font-bold">{mode === 'ai' ? 'Vous' : 'J1'} : {scores[0]}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">{mode === 'ai' ? 'IA' : 'J2'} : {scores[1]}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2 w-full max-w-[580px]">
        <div className="w-full aspect-[56/36] rounded-2xl p-2 bg-gradient-to-b from-slate-700 to-slate-950 border border-white/15 shadow-2xl touch-none">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onMouseMove={(e) => movePointer(e.clientY)}
            onTouchMove={(e) => e.touches[0] && movePointer(e.touches[0].clientY)}
            className="w-full h-full rounded-xl block bg-[#07101F] cursor-ns-resize"
          />
        </div>
      </div>
    </GameShell>
  );
};
