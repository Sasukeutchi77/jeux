import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const W = 560;
const H = 310;
const RAIL = 22;
const BALL_R = 10;
const POCKET_R = 17;

type BallGroup = 'solid' | 'stripe';

interface PoolBall {
  id: number; // 0=cue, 1..3=solid(amber), 4..6=stripe(crimson), 8=eight
  x: number;
  y: number;
  vx: number;
  vy: number;
  potted: boolean;
  group: 'cue' | 'solid' | 'stripe' | 'eight';
  color: string;
}

interface PoolSyncState {
  balls: PoolBall[];
  groups: [BallGroup | null, BallGroup | null];
  turn: 1 | 2;
  lastMsg: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'billiards')!;

const POCKETS: [number, number][] = [
  [RAIL + 4, RAIL + 4],
  [W / 2, RAIL - 2],
  [W - RAIL - 4, RAIL + 4],
  [RAIL + 4, H - RAIL - 4],
  [W / 2, H - RAIL + 2],
  [W - RAIL - 4, H - RAIL - 4],
];

function createInitialBalls(): PoolBall[] {
  const rx = 385;
  const ry = H / 2;
  const gap = BALL_R * 2.15;
  const dx = gap * 0.88;

  return [
    { id: 0, x: 150, y: ry, vx: 0, vy: 0, potted: false, group: 'cue', color: '#FFFDF7' },
    { id: 1, x: rx, y: ry, vx: 0, vy: 0, potted: false, group: 'solid', color: '#F59E0B' },
    { id: 4, x: rx + dx, y: ry - gap / 2, vx: 0, vy: 0, potted: false, group: 'stripe', color: '#E11D48' },
    { id: 2, x: rx + dx, y: ry + gap / 2, vx: 0, vy: 0, potted: false, group: 'solid', color: '#EAB308' },
    { id: 5, x: rx + dx * 2, y: ry - gap, vx: 0, vy: 0, potted: false, group: 'stripe', color: '#DC2626' },
    { id: 8, x: rx + dx * 2, y: ry, vx: 0, vy: 0, potted: false, group: 'eight', color: '#0F172A' },
    { id: 3, x: rx + dx * 2, y: ry + gap, vx: 0, vy: 0, potted: false, group: 'solid', color: '#D97706' },
    { id: 6, x: rx + dx * 3, y: ry - gap * 0.5, vx: 0, vy: 0, potted: false, group: 'stripe', color: '#BE123C' },
  ];
}

function createInitialState(): PoolSyncState {
  return {
    balls: createInitialBalls(),
    groups: [null, null],
    turn: 1,
    lastMsg: 'Glissez pour viser et tirez la bille blanche.',
  };
}

export const BilliardsGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<PoolSyncState>(() => createInitialState());
  const [shooting, setShooting] = useState(false);
  const [aimState, setAimState] = useState<{ active: boolean; angle: number; power: number }>({
    active: false,
    angle: 0,
    power: 0,
  });
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<PoolBall[]>(createInitialBalls());
  const stateRef = useRef<PoolSyncState>(state);
  const aimRef = useRef<{ active: boolean; startX: number; startY: number; angle: number; power: number }>({
    active: false,
    startX: 0,
    startY: 0,
    angle: 0,
    power: 0,
  });

  stateRef.current = state;
  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2, reason: string) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('billiards', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Bille 8 empochée — Victoire !'
              : "L'IA remporte la partie"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire au Billard !'
              : 'Votre adversaire gagne'
            : `Joueur ${winner} gagne !`,
        subtitle: reason,
        won,
      });
      setPhase('GAME_OVER');
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    ballsRef.current = fresh.balls.map((b) => ({ ...b }));
    setState(fresh);
    setShooting(false);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as PoolSyncState;
          ballsRef.current = parsed.balls.map((b) => ({ ...b }));
          setState(parsed);
          setShooting(false);
          if (room.status === 'finished' && room.winnerSlot) {
            finishMatch(room.winnerSlot === 2 ? 2 : 1, parsed.lastMsg);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const drawTable = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    // 1. Mahogany wood frame with subtle vertical grain & bevel
    const woodGrad = ctx.createLinearGradient(0, 0, W, H);
    woodGrad.addColorStop(0, '#5E2F16');
    woodGrad.addColorStop(0.5, '#43200E');
    woodGrad.addColorStop(1, '#2D1408');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle wood plank highlight bevel
    ctx.strokeStyle = 'rgba(255, 214, 170, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // 2. Simonis Emerald Baize Felt + overhead lamp illumination
    const feltGrad = ctx.createRadialGradient(W * 0.5, H * 0.48, 25, W * 0.5, H * 0.5, W * 0.62);
    feltGrad.addColorStop(0, '#198754');
    feltGrad.addColorStop(0.6, '#105B38');
    feltGrad.addColorStop(1, '#083621');
    ctx.fillStyle = feltGrad;
    ctx.fillRect(RAIL, RAIL, W - RAIL * 2, H - RAIL * 2);

    // Rubber Cushion Bevels casting subtle table edge shadow
    ctx.save();
    ctx.strokeStyle = 'rgba(3, 22, 13, 0.72)';
    ctx.lineWidth = 5;
    ctx.strokeRect(RAIL + 1.5, RAIL + 1.5, W - RAIL * 2 - 3, H - RAIL * 2 - 3);
    ctx.strokeStyle = '#0F5132';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(RAIL, RAIL, W - RAIL * 2, H - RAIL * 2);
    ctx.restore();

    // Ivory Diamond Sights inlaid along wooden rails
    const sightColor = '#F3E8D2';
    const xSights = [
      RAIL + (W / 2 - RAIL) * 0.25,
      RAIL + (W / 2 - RAIL) * 0.5,
      RAIL + (W / 2 - RAIL) * 0.75,
      W - RAIL - (W / 2 - RAIL) * 0.25,
      W - RAIL - (W / 2 - RAIL) * 0.5,
      W - RAIL - (W / 2 - RAIL) * 0.75,
    ];
    for (const sx of xSights) {
      for (const sy of [RAIL * 0.48, H - RAIL * 0.48]) {
        ctx.fillStyle = sightColor;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3);
        ctx.lineTo(sx + 2.4, sy);
        ctx.lineTo(sx, sy + 3);
        ctx.lineTo(sx - 2.4, sy);
        ctx.closePath();
        ctx.fill();
      }
    }
    const ySights = [
      RAIL + (H - RAIL * 2) * 0.25,
      RAIL + (H - RAIL * 2) * 0.5,
      RAIL + (H - RAIL * 2) * 0.75,
    ];
    for (const sy of ySights) {
      for (const sx of [RAIL * 0.48, W - RAIL * 0.48]) {
        ctx.fillStyle = sightColor;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 2.4);
        ctx.lineTo(sx + 3, sy);
        ctx.lineTo(sx, sy + 2.4);
        ctx.lineTo(sx - 3, sy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Baulk line, D-zone & Foot Spot
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(150, RAIL + 2);
    ctx.lineTo(150, H - RAIL - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(150, H / 2, 36, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(385, H / 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // 3. Brass & Leather Pocket Mouths
    for (const [px, py] of POCKETS) {
      const brassGrad = ctx.createRadialGradient(px - 3, py - 3, 4, px, py, POCKET_R + 4);
      brassGrad.addColorStop(0, '#FBBF24');
      brassGrad.addColorStop(0.65, '#B45309');
      brassGrad.addColorStop(1, '#451A03');
      ctx.fillStyle = brassGrad;
      ctx.beginPath();
      ctx.arc(px, py, POCKET_R + 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#04070D';
      ctx.beginPath();
      ctx.arc(px, py, POCKET_R, 0, Math.PI * 2);
      ctx.fill();

      // Inner leather rim shadow
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, POCKET_R - 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Aiming Ray, Ghost Target Ring & Inlaid Maple/Ebony Cue Stick
    const cue = ballsRef.current.find((b) => b.id === 0);
    if (cue && !cue.potted && aimRef.current.active && aimRef.current.power > 0.05) {
      const { angle, power } = aimRef.current;
      const aimLen = 225;
      const tx = cue.x + Math.cos(angle) * aimLen;
      const ty = cue.y + Math.sin(angle) * aimLen;

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(cue.x, cue.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tapered Wooden Cue Stick behind cue ball
      const pull = 18 + power * 46;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const tipX = cue.x - ux * pull;
      const tipY = cue.y - uy * pull;
      const midX = cue.x - ux * (pull + 68);
      const midY = cue.y - uy * (pull + 68);
      const buttX = cue.x - ux * (pull + 135);
      const buttY = cue.y - uy * (pull + 135);

      // Cue stick cast shadow on felt
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tipX + 2, tipY + 4);
      ctx.lineTo(buttX + 2, buttY + 4);
      ctx.stroke();

      // Ebony butt handle
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      ctx.lineTo(buttX, buttY);
      ctx.stroke();

      // Maple wooden shaft
      ctx.strokeStyle = '#E8C58E';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(midX, midY);
      ctx.stroke();

      // Brass joint ring + Ivory Ferrule + Blue Chalk Tip
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(midX + ux * 2, midY + uy * 2);
      ctx.lineTo(midX - ux * 2, midY - uy * 2);
      ctx.stroke();

      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(tipX - ux * 5, tipY - uy * 5);
      ctx.lineTo(tipX - ux * 1, tipY - uy * 1);
      ctx.stroke();

      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - ux * 1.5, tipY - uy * 1.5);
      ctx.stroke();

      ctx.restore();
    }

    // 5. Realistic 3D Shaded Pool Balls
    for (const b of ballsRef.current) {
      if (b.potted) continue;

      // Directional soft table drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(b.x + 2.2, b.y + 3.2, BALL_R * 1.02, BALL_R * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.clip();

      // Base resin color
      ctx.fillStyle = b.group === 'stripe' ? '#FAF5E8' : b.color;
      ctx.fillRect(b.x - BALL_R, b.y - BALL_R, BALL_R * 2, BALL_R * 2);

      // Curved stripe band clipped cleanly inside ball circle
      if (b.group === 'stripe') {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - BALL_R, b.y - 4.8, BALL_R * 2, 9.6);
      }

      // Number plaque
      if (b.id > 0) {
        ctx.fillStyle = '#FFFDF8';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.id), b.x, b.y + 0.5);
      }

      // 3D Spherical Shading Overlay (rim shadow + top-left lamp specular gloss)
      const sphereGrad = ctx.createRadialGradient(
        b.x - BALL_R * 0.35,
        b.y - BALL_R * 0.35,
        1,
        b.x,
        b.y,
        BALL_R
      );
      sphereGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
      sphereGrad.addColorStop(0.35, 'rgba(255,255,255,0.06)');
      sphereGrad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
      sphereGrad.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      // Sharp lamp reflection glint
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.ellipse(b.x - 3.2, b.y - 3.4, 2.5, 1.5, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }, []);

  const launchShot = useCallback(
    (angle: number, power: number) => {
      if (shooting) return;
      const cue = ballsRef.current.find((b) => b.id === 0);
      if (!cue) return;
      const speed = 260 + power * 680;
      cue.vx = Math.cos(angle) * speed;
      cue.vy = Math.sin(angle) * speed;
      sound.playMove();
      setShooting(true);
    },
    [shooting]
  );

  // Physics loop while shooting (or rendering static frame)
  useEffect(() => {
    drawTable();
    if (!shooting) return;

    let rafId = 0;
    let last = performance.now();
    const pottedThisShot: PoolBall[] = [];

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.03);
      last = now;
      const balls = ballsRef.current;

      const subSteps = 3;
      const subDt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        for (const b of balls) {
          if (b.potted) continue;
          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          // Rail rebounds
          if (b.x - BALL_R < RAIL) {
            b.x = RAIL + BALL_R;
            b.vx = Math.abs(b.vx) * 0.85;
          } else if (b.x + BALL_R > W - RAIL) {
            b.x = W - RAIL - BALL_R;
            b.vx = -Math.abs(b.vx) * 0.85;
          }
          if (b.y - BALL_R < RAIL) {
            b.y = RAIL + BALL_R;
            b.vy = Math.abs(b.vy) * 0.85;
          } else if (b.y + BALL_R > H - RAIL) {
            b.y = H - RAIL - BALL_R;
            b.vy = -Math.abs(b.vy) * 0.85;
          }

          // Pockets
          for (const [px, py] of POCKETS) {
            if (Math.hypot(b.x - px, b.y - py) < POCKET_R) {
              b.potted = true;
              b.vx = 0;
              b.vy = 0;
              pottedThisShot.push({ ...b });
              sound.playCapture();
              break;
            }
          }
        }

        // Elastic ball-to-ball collisions
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (a.potted) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j];
            if (b.potted) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minD = BALL_R * 2;
            if (dist > 0 && dist < minD) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const dvx = a.vx - b.vx;
              const dvy = a.vy - b.vy;
              const dot = dvx * nx + dvy * ny;
              if (dot > 0) {
                a.vx -= dot * nx * 0.96;
                a.vy -= dot * ny * 0.96;
                b.vx += dot * nx * 0.96;
                b.vy += dot * ny * 0.96;
              }
            }
          }
        }
      }

      // Friction
      let moving = false;
      const damp = Math.pow(0.28, dt);
      for (const b of balls) {
        if (b.potted) continue;
        b.vx *= damp;
        b.vy *= damp;
        if (Math.hypot(b.vx, b.vy) < 8) {
          b.vx = 0;
          b.vy = 0;
        } else {
          moving = true;
        }
      }

      drawTable();

      if (moving) {
        rafId = requestAnimationFrame(step);
        return;
      }

      // Shot settled -> Evaluate rules
      const cur = stateRef.current;
      const actor = cur.turn;
      const actorIdx = actor - 1;
      const opp: 1 | 2 = actor === 1 ? 2 : 1;
      const groups: [BallGroup | null, BallGroup | null] = [...cur.groups] as [BallGroup | null, BallGroup | null];

      const cueScratch = pottedThisShot.some((b) => b.id === 0);
      const eightPotted = pottedThisShot.some((b) => b.id === 8);
      const coloredPotted = pottedThisShot.filter((b) => b.group === 'solid' || b.group === 'stripe');

      if (cueScratch) {
        const cue = balls.find((b) => b.id === 0)!;
        cue.potted = false;
        cue.x = 140;
        cue.y = H / 2 + (Math.random() - 0.5) * 20;
      }

      if (!groups[0] && coloredPotted.length > 0) {
        const firstGroup = coloredPotted[0].group as BallGroup;
        groups[actorIdx] = firstGroup;
        groups[actorIdx === 0 ? 1 : 0] = firstGroup === 'solid' ? 'stripe' : 'solid';
      }

      const myGroup = groups[actorIdx];
      const remainingMyBalls = myGroup
        ? balls.filter((b) => !b.potted && b.group === myGroup).length
        : 3;

      let winner: 1 | 2 | null = null;
      let nextTurn: 1 | 2 = opp;
      let msg = `Tour du Joueur ${opp}.`;

      if (eightPotted) {
        if (cueScratch || remainingMyBalls > 0) {
          winner = opp;
          msg = `Faute sur la bille 8 ! Joueur ${opp} gagne.`;
        } else {
          winner = actor;
          msg = `Bille 8 empochée proprement par Joueur ${actor} !`;
        }
      } else if (!cueScratch && coloredPotted.some((b) => b.group === groups[actorIdx])) {
        nextTurn = actor;
        msg = `Joli coup ! Joueur ${actor} rejoue.`;
      } else if (cueScratch) {
        msg = `Faute bille blanche ! Tour de Joueur ${opp}.`;
      }

      const nextSync: PoolSyncState = {
        balls: balls.map((b) => ({ ...b })),
        groups,
        turn: winner ? actor : nextTurn,
        lastMsg: msg,
      };
      setState(nextSync);
      setShooting(false);

      if (mode === 'online' && onlineSession) {
        pushOnlineMove(onlineSession.room.code, nextSync, nextSync.turn, winner);
      }
      if (winner) {
        finishMatch(winner, msg);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [shooting, drawTable, mode, onlineSession, finishMatch]);

  // AI shot
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || state.turn !== 2 || shooting) return;
    const timer = setTimeout(() => {
      const cue = ballsRef.current.find((b) => b.id === 0);
      if (!cue) return;
      const myGroup = state.groups[1];
      let targets = ballsRef.current.filter((b) => !b.potted && myGroup && b.group === myGroup);
      if (targets.length === 0) {
        const hasGroupLeft = myGroup ? ballsRef.current.some((b) => !b.potted && b.group === myGroup) : true;
        targets = hasGroupLeft
          ? ballsRef.current.filter((b) => !b.potted && b.id !== 0 && b.id !== 8)
          : ballsRef.current.filter((b) => !b.potted && b.id === 8);
      }
      if (targets.length === 0) return;

      const jitter =
        difficulty === 'easy'
          ? 0.28
          : difficulty === 'medium'
          ? 0.14
          : difficulty === 'hard'
          ? 0.05
          : 0.012;

      let chosenAngle = Math.atan2(targets[0].y - cue.y, targets[0].x - cue.x);
      let power = 0.65 + Math.random() * 0.25;

      if (difficulty === 'easy' || difficulty === 'medium') {
        const target = targets[Math.floor(Math.random() * targets.length)];
        chosenAngle = Math.atan2(target.y - cue.y, target.x - cue.x);
      } else {
        // Hard & Extreme: compute best ghost-ball pocket alignment
        let bestAlign = -Infinity;
        for (const t of targets) {
          for (const [px, py] of POCKETS) {
            const pDx = px - t.x;
            const pDy = py - t.y;
            const pDist = Math.hypot(pDx, pDy);
            if (pDist < 1) continue;
            const ux = pDx / pDist;
            const uy = pDy / pDist;
            const ghostX = t.x - ux * (BALL_R * 2);
            const ghostY = t.y - uy * (BALL_R * 2);
            const cDx = ghostX - cue.x;
            const cDy = ghostY - cue.y;
            const cDist = Math.hypot(cDx, cDy);
            if (cDist < 1) continue;
            const cutDot = (cDx / cDist) * ux + (cDy / cDist) * uy;
            if (cutDot <= 0.18) continue;
            const score = cutDot * 100 - pDist * 0.08 - cDist * 0.05;
            if (score > bestAlign) {
              bestAlign = score;
              chosenAngle = Math.atan2(cDy, cDx);
              power = Math.min(0.95, Math.max(0.58, (cDist + pDist) / 480));
            }
          }
        }
        if (bestAlign === -Infinity) {
          const fallback = targets[0];
          chosenAngle = Math.atan2(fallback.y - cue.y, fallback.x - cue.x);
        }
      }

      const angle = chosenAngle + (Math.random() - 0.5) * jitter;
      launchShot(angle, power);
    }, 650);
    return () => clearTimeout(timer);
  }, [phase, mode, state.turn, state.groups, shooting, difficulty, launchShot]);

  const canAct =
    phase === 'PLAYING' &&
    !shooting &&
    (mode === 'local' || (mode === 'ai' && state.turn === 1) || (mode === 'online' && state.turn === mySlot));

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerStart = (clientX: number, clientY: number) => {
    if (!canAct || !canvasRef.current) return;
    const pt = toCanvasCoords(clientX, clientY);
    aimRef.current = { active: true, startX: pt.x, startY: pt.y, angle: 0, power: 0 };
    setAimState({ active: true, angle: 0, power: 0 });
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!aimRef.current.active || !canvasRef.current) return;
    const cue = ballsRef.current.find((b) => b.id === 0);
    if (!cue) return;
    const pt = toCanvasCoords(clientX, clientY);
    // Slingshot pull from start OR direct aim toward cue ball
    const dx = pt.x - aimRef.current.startX;
    const dy = pt.y - aimRef.current.startY;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(cue.y - pt.y, cue.x - pt.x);
    const power = Math.min(1, Math.max(dist / 130, Math.hypot(cue.x - pt.x, cue.y - pt.y) / 180));
    aimRef.current.angle = angle;
    aimRef.current.power = power;
    setAimState({ active: true, angle, power });
    drawTable();
  };

  const handlePointerEnd = () => {
    if (!aimRef.current.active) return;
    const { angle, power } = aimRef.current;
    aimRef.current.active = false;
    setAimState({ active: false, angle: 0, power: 0 });
    drawTable();
    if (power >= 0.08 && canAct) {
      launchShot(angle, power);
    }
  };

  const groupLabel = (g: BallGroup | null) =>
    g === 'solid' ? 'Pleines (Or)' : g === 'stripe' ? 'Rayées (Rubis)' : 'Ouvert';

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
      onlineInitialStateFactory={createInitialState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        const fresh = createInitialState();
        ballsRef.current = fresh.balls.map((b) => ({ ...b }));
        setState(fresh);
        setShooting(false);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono-num">
          <span className={state.turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            J1 ({groupLabel(state.groups[0])})
          </span>
          <span className="text-slate-600">·</span>
          <span className={state.turn === 2 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            {mode === 'ai' ? 'IA' : 'J2'} ({groupLabel(state.groups[1])})
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2.5 w-full max-w-[600px]">
        <div className="w-full aspect-[56/31] rounded-2xl p-1.5 sm:p-2 bg-gradient-to-b from-[#5A2D15] to-[#281207] border border-amber-500/30 shadow-2xl touch-none">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onMouseDown={(e) => handlePointerStart(e.clientX, e.clientY)}
            onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
            onMouseUp={handlePointerEnd}
            onMouseLeave={handlePointerEnd}
            onTouchStart={(e) => e.touches[0] && handlePointerStart(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchMove={(e) => e.touches[0] && handlePointerMove(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchEnd={handlePointerEnd}
            className="w-full h-full rounded-xl block cursor-crosshair"
          />
        </div>
        <div className="flex items-center justify-between w-full px-1 text-xs text-slate-300">
          <span>{state.lastMsg}</span>
          {aimState.active && (
            <span className="font-mono-num text-amber-300 font-bold">
              Puissance : {Math.round(aimState.power * 100)}%
            </span>
          )}
        </div>
      </div>
    </GameShell>
  );
};
