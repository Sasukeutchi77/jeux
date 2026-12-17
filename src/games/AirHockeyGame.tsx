import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const W = 380;
const H = 560;
const MALLET_R = 25;
const PUCK_R = 16;
const GOAL_W = 136;
const TARGET_GOALS = 7;

const META = GAMES_CATALOG.find((g) => g.id === 'airhockey')!;

export const AirHockeyGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef({
    p1: { x: W / 2, y: H - 70, vx: 0, vy: 0 },
    p2: { x: W / 2, y: 70, vx: 0, vy: 0 },
    puck: { x: W / 2, y: H / 2, vx: 110, vy: 180 },
    s1: 0,
    s2: 0,
  });

  const resetPuck = (towardP1: boolean) => {
    const s = simRef.current;
    s.puck.x = W / 2;
    s.puck.y = H / 2;
    s.puck.vx = (Math.random() - 0.5) * 160;
    s.puck.vy = (towardP1 ? 1 : -1) * 180;
  };

  const resetMatch = useCallback(() => {
    simRef.current = {
      p1: { x: W / 2, y: H - 70, vx: 0, vy: 0 },
      p2: { x: W / 2, y: 70, vx: 0, vy: 0 },
      puck: { x: W / 2, y: H / 2, vx: (Math.random() - 0.5) * 160, vy: 180 },
      s1: 0,
      s2: 0,
    };
    setScores([0, 0]);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const updatePointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const s = simRef.current;

    if (mode === 'local' && y < H / 2) {
      const nx = Math.max(MALLET_R + 10, Math.min(W - MALLET_R - 10, x));
      const ny = Math.max(MALLET_R + 10, Math.min(H / 2 - MALLET_R - 2, y));
      s.p2.vx = (nx - s.p2.x) * 18;
      s.p2.vy = (ny - s.p2.y) * 18;
      s.p2.x = nx;
      s.p2.y = ny;
    } else {
      const nx = Math.max(MALLET_R + 10, Math.min(W - MALLET_R - 10, x));
      const ny = Math.max(H / 2 + MALLET_R + 2, Math.min(H - MALLET_R - 10, y));
      s.p1.vx = (nx - s.p1.x) * 18;
      s.p1.vy = (ny - s.p1.y) * 18;
      s.p1.x = nx;
      s.p1.y = ny;
    }
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const collideMallet = (mallet: { x: number; y: number; vx: number; vy: number }) => {
      const p = simRef.current.puck;
      const dx = p.x - mallet.x;
      const dy = p.y - mallet.y;
      const dist = Math.hypot(dx, dy);
      const minD = MALLET_R + PUCK_R;
      if (dist > 0 && dist < minD) {
        const nx = dx / dist;
        const ny = dy / dist;
        p.x = mallet.x + nx * (minD + 1);
        p.y = mallet.y + ny * (minD + 1);

        const relVx = p.vx - mallet.vx;
        const relVy = p.vy - mallet.vy;
        const dot = relVx * nx + relVy * ny;
        if (dot < 0) {
          p.vx -= 1.85 * dot * nx;
          p.vy -= 1.85 * dot * ny;
        }
        p.vx += mallet.vx * 0.25;
        p.vy += mallet.vy * 0.25;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > 680) {
          p.vx = (p.vx / spd) * 680;
          p.vy = (p.vy / spd) * 680;
        }
        sound.playMove();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      const s = simRef.current;

      // AI Movement
      if (mode === 'ai') {
        const aiSpeed =
          difficulty === 'easy'
            ? 185
            : difficulty === 'medium'
            ? 295
            : difficulty === 'hard'
            ? 420
            : 560;
        const rawTargetX =
          (difficulty === 'hard' || difficulty === 'extreme') && s.puck.vy < -15
            ? s.puck.x + s.puck.vx * (difficulty === 'extreme' ? 0.18 : 0.1)
            : s.puck.x;
        const targetX =
          s.puck.y < H / 2 + 40
            ? Math.max(MALLET_R + 12, Math.min(W - MALLET_R - 12, rawTargetX))
            : W / 2;
        const targetY =
          s.puck.y < H / 2 - 10 ? Math.max(MALLET_R + 14, Math.min(H / 2 - MALLET_R - 8, s.puck.y - 12)) : 68;
        const dx = targetX - s.p2.x;
        const dy = targetY - s.p2.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const step = Math.min(d, aiSpeed * dt);
          s.p2.vx = (dx / d) * aiSpeed;
          s.p2.vy = (dy / d) * aiSpeed;
          s.p2.x += (dx / d) * step;
          s.p2.y += (dy / d) * step;
        } else {
          s.p2.vx = 0;
          s.p2.vy = 0;
        }
      }

      // Puck motion & damping
      s.puck.x += s.puck.vx * dt;
      s.puck.y += s.puck.vy * dt;
      s.puck.vx *= Math.pow(0.92, dt);
      s.puck.vy *= Math.pow(0.92, dt);

      const goalMin = (W - GOAL_W) / 2;
      const goalMax = (W + GOAL_W) / 2;
      const inGoalX = s.puck.x > goalMin + PUCK_R * 0.4 && s.puck.x < goalMax - PUCK_R * 0.4;

      if (s.puck.x - PUCK_R < 10) {
        s.puck.x = 10 + PUCK_R;
        s.puck.vx = Math.abs(s.puck.vx) * 0.92;
        sound.playClick();
      } else if (s.puck.x + PUCK_R > W - 10) {
        s.puck.x = W - 10 - PUCK_R;
        s.puck.vx = -Math.abs(s.puck.vx) * 0.92;
        sound.playClick();
      }

      if (s.puck.y - PUCK_R < 10) {
        if (inGoalX) {
          s.s1++;
          setScores([s.s1, s.s2]);
          sound.playCapture();
          if (s.s1 >= TARGET_GOALS) {
            recordGameResult('airhockey', true, s.s1);
            sound.playWin();
            setResult({
              title: mode === 'ai' ? 'Victoire à l’Air Hockey !' : 'Joueur 1 remporte le match !',
              subtitle: `Score final : ${s.s1} à ${s.s2}.`,
              won: true,
              score: s.s1,
            });
            setPhase('GAME_OVER');
            return;
          }
          resetPuck(false);
        } else {
          s.puck.y = 10 + PUCK_R;
          s.puck.vy = Math.abs(s.puck.vy) * 0.92;
          sound.playClick();
        }
      } else if (s.puck.y + PUCK_R > H - 10) {
        if (inGoalX) {
          s.s2++;
          setScores([s.s1, s.s2]);
          sound.playCapture();
          if (s.s2 >= TARGET_GOALS) {
            const won = mode === 'local';
            recordGameResult('airhockey', false, s.s1);
            if (won) sound.playWin();
            else sound.playLose();
            setResult({
              title: mode === 'ai' ? "L'IA remporte le duel" : 'Joueur 2 remporte le match !',
              subtitle: `Score final : ${s.s1} à ${s.s2}.`,
              won,
              score: s.s1,
            });
            setPhase('GAME_OVER');
            return;
          }
          resetPuck(true);
        } else {
          s.puck.y = H - 10 - PUCK_R;
          s.puck.vy = -Math.abs(s.puck.vy) * 0.92;
          sound.playClick();
        }
      }

      collideMallet(s.p1);
      collideMallet(s.p2);

      // Decay manual velocities
      s.p1.vx *= 0.8;
      s.p1.vy *= 0.8;
      if (mode === 'local') {
        s.p2.vx *= 0.8;
        s.p2.vy *= 0.8;
      }

      // Draw Realistic Arcade Air-Hockey Rink
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        // Ice-acrylic deck with subtle overhead arena lighting
        const rinkGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 30, W * 0.5, H * 0.5, H * 0.62);
        rinkGrad.addColorStop(0, '#0E243F');
        rinkGrad.addColorStop(0.65, '#09192D');
        rinkGrad.addColorStop(1, '#050F1D');
        ctx.fillStyle = rinkGrad;
        ctx.fillRect(0, 0, W, H);

        // Perforated micro air-jet holes grid across playing surface
        ctx.fillStyle = 'rgba(186, 230, 253, 0.085)';
        for (let hx = 28; hx < W - 20; hx += 22) {
          for (let hy = 28; hy < H - 20; hy += 22) {
            ctx.fillRect(hx, hy, 1.5, 1.5);
          }
        }

        // Painted rink lines: Center Red/Blue line, Face-Off Circles & Goal Creases
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(10, H / 2);
        ctx.lineTo(W - 10, H / 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(10, H * 0.31);
        ctx.lineTo(W - 10, H * 0.31);
        ctx.moveTo(10, H * 0.69);
        ctx.lineTo(W - 10, H * 0.69);
        ctx.stroke();

        // Center Face-Off Circle
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 5, 0, Math.PI * 2);
        ctx.fill();

        // 4 Face-Off Circles
        for (const [fx, fy] of [
          [78, 125],
          [W - 78, 125],
          [78, H - 125],
          [W - 78, H - 125],
        ]) {
          ctx.strokeStyle = 'rgba(225, 29, 72, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(fx, fy, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(225, 29, 72, 0.45)';
          ctx.beginPath();
          ctx.arc(fx, fy, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top & Bottom Semi-Circular Goal Creases
        ctx.fillStyle = 'rgba(225, 29, 72, 0.14)';
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(W / 2, 10, GOAL_W * 0.52, 0, Math.PI);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath();
        ctx.arc(W / 2, H - 10, GOAL_W * 0.52, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Brushed Metallic Perimeter Rail
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, W - 12, H - 12);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(10, 10, W - 20, H - 20);

        // Recessed LED Goal Slots
        ctx.fillStyle = '#090D16';
        ctx.fillRect(goalMin, 1, GOAL_W, 11);
        ctx.fillStyle = '#FB7185';
        ctx.fillRect(goalMin + 3, 3, GOAL_W - 6, 4);

        ctx.fillStyle = '#090D16';
        ctx.fillRect(goalMin, H - 12, GOAL_W, 11);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(goalMin + 3, H - 7, GOAL_W - 6, 4);

        // Helper for 3D Ergonomic Striker Mallet
        const drawMallet = (mx: number, my: number, outer: string, mid: string, dark: string, rim: string) => {
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.beginPath();
          ctx.ellipse(mx + 2, my + 4, MALLET_R, MALLET_R * 0.94, 0, 0, Math.PI * 2);
          ctx.fill();

          const baseGrad = ctx.createRadialGradient(mx - 6, my - 6, 2, mx, my, MALLET_R);
          baseGrad.addColorStop(0, outer);
          baseGrad.addColorStop(0.65, mid);
          baseGrad.addColorStop(1, dark);
          ctx.fillStyle = baseGrad;
          ctx.beginPath();
          ctx.arc(mx, my, MALLET_R, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = rim;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Concentric skirt groove
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, my, MALLET_R * 0.64, 0, Math.PI * 2);
          ctx.stroke();

          // Raised center grip knob
          const knobGrad = ctx.createRadialGradient(mx - 3, my - 3, 1, mx, my, 11);
          knobGrad.addColorStop(0, '#FFFFFF');
          knobGrad.addColorStop(0.35, outer);
          knobGrad.addColorStop(1, dark);
          ctx.fillStyle = knobGrad;
          ctx.beginPath();
          ctx.arc(mx, my, 10.5, 0, Math.PI * 2);
          ctx.fill();
        };

        // P2 Mallet (Top - Crimson) & P1 Mallet (Bottom - Cobalt/Sky)
        drawMallet(s.p2.x, s.p2.y, '#FB7185', '#E11D48', '#881337', '#FECDD3');
        drawMallet(s.p1.x, s.p1.y, '#7DD3FC', '#0284C7', '#0C4A6E', '#BAE6FD');

        // Weighted Chamfered Gold Tournament Puck
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(s.puck.x + 1.5, s.puck.y + 3, PUCK_R, 0, Math.PI * 2);
        ctx.fill();

        const puckGrad = ctx.createRadialGradient(s.puck.x - 4, s.puck.y - 4, 1, s.puck.x, s.puck.y, PUCK_R);
        puckGrad.addColorStop(0, '#FEF08A');
        puckGrad.addColorStop(0.55, '#F59E0B');
        puckGrad.addColorStop(1, '#92400E');
        ctx.fillStyle = puckGrad;
        ctx.beginPath();
        ctx.arc(s.puck.x, s.puck.y, PUCK_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(s.puck.x, s.puck.y, PUCK_R * 0.62, 0, Math.PI * 2);
        ctx.stroke();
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
          <span className="text-sky-300 font-bold">Vous : {scores[0]}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300 font-bold">{mode === 'ai' ? 'IA' : 'J2'} : {scores[1]}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">Obj. {TARGET_GOALS}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2 w-full max-w-[380px]">
        <div className="w-full aspect-[38/56] max-h-[68dvh] rounded-2xl p-1.5 bg-gradient-to-b from-slate-700 to-slate-950 border border-white/15 shadow-2xl touch-none">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onMouseMove={(e) => updatePointer(e.clientX, e.clientY)}
            onTouchStart={(e) => {
              Array.from(e.touches).forEach((t) => updatePointer(t.clientX, t.clientY));
            }}
            onTouchMove={(e) => {
              Array.from(e.touches).forEach((t) => updatePointer(t.clientX, t.clientY));
            }}
            className="w-full h-full rounded-xl block bg-[#091526] cursor-none"
          />
        </div>
      </div>
    </GameShell>
  );
};
