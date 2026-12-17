import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'tetris')!;
const COLS = 10;
const ROWS = 20;
const CELL = 22;

const SHAPES: { shape: number[][]; color: string }[] = [
  { shape: [[1, 1, 1, 1]], color: '#38BDF8' },
  { shape: [[1, 1], [1, 1]], color: '#FACC15' },
  { shape: [[0, 1, 0], [1, 1, 1]], color: '#A855F7' },
  { shape: [[1, 0, 0], [1, 1, 1]], color: '#3B82F6' },
  { shape: [[0, 0, 1], [1, 1, 1]], color: '#F97316' },
  { shape: [[0, 1, 1], [1, 1, 0]], color: '#10B981' },
  { shape: [[1, 1, 0], [0, 1, 1]], color: '#EF4444' },
];

type Piece = { shape: number[][]; color: string; x: number; y: number };

function randomPiece(): Piece {
  const def = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return {
    shape: def.shape.map((r) => [...r]),
    color: def.color,
    x: Math.floor((COLS - def.shape[0].length) / 2),
    y: 0,
  };
}

function rotateMatrix(m: number[][]): number[][] {
  return m[0].map((_, c) => m.map((row) => row[c]).reverse());
}

function collides(board: (string | null)[][], piece: Piece, dx = 0, dy = 0, mat = piece.shape): boolean {
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat[r].length; c++) {
      if (!mat[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== null) return true;
    }
  }
  return false;
}

export const TetrisGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [bestScore, setBestScore] = useState(() => getGameStats('tetris').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef({
    board: Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null)),
    current: randomPiece(),
    next: randomPiece(),
    score: 0,
    lines: 0,
    acc: 0,
    over: false,
  });

  const resetGame = useCallback(() => {
    simRef.current = {
      board: Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null)),
      current: randomPiece(),
      next: randomPiece(),
      score: 0,
      lines: 0,
      acc: 0,
      over: false,
    };
    setScore(0);
    setLines(0);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const lockAndSpawn = useCallback(() => {
    const s = simRef.current;
    for (let r = 0; r < s.current.shape.length; r++) {
      for (let c = 0; c < s.current.shape[r].length; c++) {
        if (s.current.shape[r][c]) {
          const by = s.current.y + r;
          const bx = s.current.x + c;
          if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
            s.board[by][bx] = s.current.color;
          }
        }
      }
    }

    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (s.board[r].every((cell) => cell !== null)) {
        s.board.splice(r, 1);
        s.board.unshift(Array<string | null>(COLS).fill(null));
        cleared++;
        r++;
      }
    }

    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] ?? cleared * 200;
      s.score += pts;
      s.lines += cleared;
      setScore(s.score);
      setLines(s.lines);
      sound.playCapture();
    } else {
      s.score += 10;
      setScore(s.score);
      sound.playMove();
    }

    s.current = s.next;
    s.next = randomPiece();
    if (collides(s.board, s.current)) {
      s.over = true;
      sound.playExplosion();
      const prev = getGameStats('tetris').bestScore ?? 0;
      recordGameResult('tetris', s.score >= 400, s.score);
      if (s.score > prev) setBestScore(s.score);
      setResult({
        title: 'Empilement complet !',
        subtitle: `Vous avez effacé ${s.lines} ligne(s).`,
        won: s.score >= 400,
        score: s.score,
        scoreLabel: 'Score final',
      });
      setPhase('GAME_OVER');
    }
  }, []);

  const tryMove = useCallback(
    (dx: number, dy: number) => {
      const s = simRef.current;
      if (phase !== 'PLAYING' || s.over) return false;
      if (!collides(s.board, s.current, dx, dy)) {
        s.current.x += dx;
        s.current.y += dy;
        return true;
      }
      if (dy > 0) lockAndSpawn();
      return false;
    },
    [phase, lockAndSpawn]
  );

  const tryRotate = useCallback(() => {
    const s = simRef.current;
    if (phase !== 'PLAYING' || s.over) return;
    const rot = rotateMatrix(s.current.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(s.board, s.current, kick, 0, rot)) {
        s.current.shape = rot;
        s.current.x += kick;
        sound.playClick();
        return;
      }
    }
  }, [phase]);

  const hardDrop = useCallback(() => {
    const s = simRef.current;
    if (phase !== 'PLAYING' || s.over) return;
    while (!collides(s.board, s.current, 0, 1)) {
      s.current.y += 1;
    }
    lockAndSpawn();
  }, [phase, lockAndSpawn]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') tryMove(-1, 0);
      else if (e.key === 'ArrowRight' || e.key === 'd') tryMove(1, 0);
      else if (e.key === 'ArrowDown' || e.key === 's') tryMove(0, 1);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') tryRotate();
      else if (e.key === ' ') hardDrop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, tryMove, tryRotate, hardDrop]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const drawCell = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x * CELL + 2, y * CELL + 2, CELL - 4, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x * CELL + 2, y * CELL + CELL - 5, CELL - 4, 3);
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = simRef.current;
      if (s.over) return;

      const interval = Math.max(0.14, 0.58 - Math.floor(s.lines / 5) * 0.05);
      s.acc += dt;
      if (s.acc >= interval) {
        s.acc = 0;
        tryMove(0, 1);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070E1A';
        ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);

        // Subtle grid
        ctx.strokeStyle = 'rgba(148,163,184,0.07)';
        ctx.lineWidth = 1;
        for (let c = 1; c < COLS; c++) {
          ctx.beginPath();
          ctx.moveTo(c * CELL, 0);
          ctx.lineTo(c * CELL, ROWS * CELL);
          ctx.stroke();
        }
        for (let r = 1; r < ROWS; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * CELL);
          ctx.lineTo(COLS * CELL, r * CELL);
          ctx.stroke();
        }

        // Settled blocks
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const col = s.board[r][c];
            if (col) drawCell(ctx, c, r, col);
          }
        }

        // Ghost shadow
        let ghostY = s.current.y;
        while (!collides(s.board, { ...s.current, y: ghostY }, 0, 1)) ghostY++;
        for (let r = 0; r < s.current.shape.length; r++) {
          for (let c = 0; c < s.current.shape[r].length; c++) {
            if (s.current.shape[r][c]) {
              drawCell(ctx, s.current.x + c, ghostY + r, s.current.color, 0.2);
            }
          }
        }

        // Active piece
        for (let r = 0; r < s.current.shape.length; r++) {
          for (let c = 0; c < s.current.shape[r].length; c++) {
            if (s.current.shape[r][c] && s.current.y + r >= 0) {
              drawCell(ctx, s.current.x + c, s.current.y + r, s.current.color);
            }
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, tryMove]);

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
          <span className="text-emerald-300">Lignes : {lines}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Record : {Math.max(bestScore, score)}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2.5 sm:gap-3 w-full max-w-[340px]">
        <div className="rounded-2xl p-2 bg-gradient-to-b from-slate-700 to-slate-950 border border-white/15 shadow-2xl touch-none">
          <canvas
            ref={canvasRef}
            width={COLS * CELL}
            height={ROWS * CELL}
            className="rounded-xl block bg-[#070E1A] h-[56dvh] max-h-[560px] w-auto aspect-[1/2]"
          />
        </div>

        <div className="flex items-center justify-center gap-2.5 w-full">
          <button
            type="button"
            onClick={() => tryMove(-1, 0)}
            className="flex-1 max-w-[68px] h-12 rounded-xl bg-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 flex items-center justify-center cursor-pointer active:translate-y-0.5"
            aria-label="Gauche"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={tryRotate}
            className="flex-1 max-w-[68px] h-12 rounded-xl bg-amber-500 text-slate-950 border border-amber-300 border-b-[3px] border-b-amber-700 flex items-center justify-center cursor-pointer active:translate-y-0.5"
            aria-label="Pivoter"
          >
            <RotateCw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={hardDrop}
            className="flex-1 max-w-[68px] h-12 rounded-xl bg-sky-500 text-slate-950 border border-sky-300 border-b-[3px] border-b-sky-700 flex items-center justify-center cursor-pointer active:translate-y-0.5"
            aria-label="Chute rapide"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => tryMove(1, 0)}
            className="flex-1 max-w-[68px] h-12 rounded-xl bg-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 flex items-center justify-center cursor-pointer active:translate-y-0.5"
            aria-label="Droite"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </GameShell>
  );
};
