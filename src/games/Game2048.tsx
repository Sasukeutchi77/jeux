import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

type Grid = number[][];
const META = GAMES_CATALOG.find((g) => g.id === '2048')!;

function createEmpty(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: Grid): Grid {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRowLeft(row: number[]): { nextRow: number[]; gained: number; moved: boolean } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { nextRow: merged, gained, moved };
}

function rotateGrid(grid: Grid): Grid {
  const next = createEmpty();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = grid[r][c];
    }
  }
  return next;
}

function moveGrid(grid: Grid, dir: 'left' | 'right' | 'up' | 'down'): { next: Grid; gained: number; moved: boolean } {
  const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
  let g = grid.map((r) => [...r]);
  for (let i = 0; i < rotations; i++) g = rotateGrid(g);

  let totalGained = 0;
  let anyMoved = false;
  const slid = g.map((row) => {
    const res = slideRowLeft(row);
    totalGained += res.gained;
    if (res.moved) anyMoved = true;
    return res.nextRow;
  });

  let out = slid;
  for (let i = 0; i < (4 - rotations) % 4; i++) out = rotateGrid(out);
  return { next: out, gained: totalGained, moved: anyMoved };
}

function canAnyMove(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

const TILE_STYLES: Record<number, string> = {
  0: 'bg-[#090F1C] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] text-transparent',
  2: 'bg-gradient-to-b from-[#FAF7F0] to-[#E5DEC9] text-slate-900 border-b-4 border-[#C7BDA6] shadow-md',
  4: 'bg-gradient-to-b from-[#FEF3C7] to-[#FCD34D] text-amber-950 border-b-4 border-[#D97706] shadow-md',
  8: 'bg-gradient-to-b from-[#FB923C] to-[#EA580C] text-white border-b-4 border-[#9A3412] shadow-md',
  16: 'bg-gradient-to-b from-[#F97316] to-[#DC2626] text-white border-b-4 border-[#991B1B] shadow-md',
  32: 'bg-gradient-to-b from-[#FB7185] to-[#E11D48] text-white border-b-4 border-[#9F1239] shadow-md',
  64: 'bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-white border-b-4 border-[#7F1D1D] shadow-md',
  128: 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950 border-b-4 border-[#A16207] shadow-[0_0_16px_rgba(234,179,8,0.35)]',
  256: 'bg-gradient-to-b from-[#FACC15] to-[#D97706] text-slate-950 border-b-4 border-[#92400E] shadow-[0_0_20px_rgba(245,158,11,0.45)]',
  512: 'bg-gradient-to-b from-[#FBBF24] to-[#B45309] text-white border-b-4 border-[#78350F] shadow-[0_0_22px_rgba(245,158,11,0.5)]',
  1024: 'bg-gradient-to-b from-[#34D399] to-[#059669] text-white border-b-4 border-[#065F46] shadow-[0_0_24px_rgba(16,185,129,0.5)]',
  2048: 'bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#047857] text-slate-950 border-b-4 border-[#064E3B] ring-2 ring-white/80 shadow-[0_0_28px_rgba(52,211,153,0.7)]',
};

export const Game2048: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [grid, setGrid] = useState<Grid>(() => addRandomTile(addRandomTile(createEmpty())));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => getGameStats('2048').bestScore ?? 0);
  const [won2048, setWon2048] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const resetGame = useCallback(() => {
    setGrid(addRandomTile(addRandomTile(createEmpty())));
    setScore(0);
    setWon2048(false);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const handleMove = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (phase !== 'PLAYING') return;
      const res = moveGrid(grid, dir);
      if (!res.moved) return;

      const withNew = addRandomTile(res.next);
      const nextScore = score + res.gained;
      setGrid(withNew);
      setScore(nextScore);
      if (nextScore > bestScore) setBestScore(nextScore);

      if (res.gained > 0) sound.playCapture();
      else sound.playMove();

      const reached2048 = !won2048 && withNew.some((row) => row.some((v) => v >= 2048));
      if (reached2048) {
        setWon2048(true);
        sound.playWin();
      }

      if (!canAnyMove(withNew)) {
        const won = won2048 || reached2048;
        if (!won) sound.playLose();
        recordGameResult('2048', won, nextScore);
        setResult({
          title: won ? '2048 atteint !' : 'Plus aucun coup possible',
          subtitle: won
            ? 'Bravo ! Vous avez atteint la tuile 2048.'
            : 'La grille est saturée. Tentez de battre votre record !',
          won,
          score: nextScore,
          scoreLabel: 'Score final',
        });
        setPhase('GAME_OVER');
      }
    },
    [phase, grid, score, bestScore, won2048]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') handleMove('left');
      else if (e.key === 'ArrowRight' || e.key === 'd') handleMove('right');
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') handleMove('up');
      else if (e.key === 'ArrowDown' || e.key === 's') handleMove('down');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleMove]);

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
          <span className="text-slate-300">Record : {bestScore}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[420px]">
        <div
          onTouchStart={(e) => {
            touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            if (!touchStart.current) return;
            const dx = e.changedTouches[0].clientX - touchStart.current.x;
            const dy = e.changedTouches[0].clientY - touchStart.current.y;
            if (Math.abs(dx) > 25 || Math.abs(dy) > 25) {
              if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
              else handleMove(dy > 0 ? 'down' : 'up');
            }
            touchStart.current = null;
          }}
          className="w-full aspect-square rounded-2xl bg-gradient-to-b from-[#232F46] to-[#161F31] border-2 border-white/15 p-3 shadow-[0_22px_45px_-12px_rgba(0,0,0,0.85)] touch-none"
        >
          <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full h-full">
            {grid.map((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`rounded-xl flex items-center justify-center font-display font-extrabold transition-all duration-150 ${
                    val >= 1000 ? 'text-xl sm:text-2xl' : val >= 100 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
                  } ${TILE_STYLES[val] ?? 'bg-gradient-to-b from-purple-400 to-purple-700 text-white border-b-4 border-purple-950 shadow-lg'}`}
                >
                  {val !== 0 ? val : ''}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Touch/Click D-pad controls */}
        <div className="grid grid-cols-3 gap-2 w-40">
          <div />
          <button
            type="button"
            onClick={() => handleMove('up')}
            className="h-11 rounded-xl bg-[#161F33] border border-white/10 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            aria-label="Haut"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            onClick={() => handleMove('left')}
            className="h-11 rounded-xl bg-[#161F33] border border-white/10 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            aria-label="Gauche"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleMove('down')}
            className="h-11 rounded-xl bg-[#161F33] border border-white/10 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            aria-label="Bas"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleMove('right')}
            className="h-11 rounded-xl bg-[#161F33] border border-white/10 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            aria-label="Droite"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </GameShell>
  );
};
