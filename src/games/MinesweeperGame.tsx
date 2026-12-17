import React, { useState, useEffect, useCallback } from 'react';
import { Flag, Bomb, Pickaxe } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adj: number;
}

const META = GAMES_CATALOG.find((g) => g.id === 'minesweeper')!;

const NUM_COLORS: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-400',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-purple-400',
  8: 'text-slate-200',
};

function createBlankGrid(size: number): Cell[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ mine: false, revealed: false, flagged: false, adj: 0 }))
  );
}

function populateMines(size: number, mineCount: number, safeR: number, safeC: number): Cell[][] {
  const g = createBlankGrid(size);
  let placed = 0;
  while (placed < mineCount) {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    if (g[r][c].mine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    g[r][c].mine = true;
    placed++;
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (g[r][c].mine) continue;
      let adj = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && g[nr][nc].mine) adj++;
        }
      }
      g[r][c].adj = adj;
    }
  }
  return g;
}

export const MinesweeperGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  const size =
    difficulty === 'easy'
      ? 9
      : difficulty === 'medium'
      ? 10
      : difficulty === 'hard'
      ? 12
      : 14;
  const mineCount =
    difficulty === 'easy'
      ? 10
      : difficulty === 'medium'
      ? 15
      : difficulty === 'hard'
      ? 22
      : 34;

  const [grid, setGrid] = useState<Cell[][]>(() => createBlankGrid(9));
  const [generated, setGenerated] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    const s =
      difficulty === 'easy'
        ? 9
        : difficulty === 'medium'
        ? 10
        : difficulty === 'hard'
        ? 12
        : 14;
    setGrid(createBlankGrid(s));
    setGenerated(false);
    setFlagMode(false);
    setElapsed(0);
    setResult(null);
    setPhase('PLAYING');
  }, [difficulty]);

  useEffect(() => {
    if (phase !== 'PLAYING' || !generated) return;
    const iv = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(iv);
  }, [phase, generated]);

  const revealFlood = (g: Cell[][], startR: number, startC: number, gridSize: number) => {
    const queue: [number, number][] = [[startR, startC]];
    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      if (g[r][c].revealed || g[r][c].flagged) continue;
      g[r][c].revealed = true;
      if (g[r][c].adj === 0 && !g[r][c].mine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && !g[nr][nc].revealed) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (phase !== 'PLAYING' || grid[r][c].revealed) return;
    sound.playClick();
    const next = grid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].flagged = !next[r][c].flagged;
    setGrid(next);
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'PLAYING') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }
    if (grid[r][c].flagged || grid[r][c].revealed) return;

    let current = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (!generated) {
      current = populateMines(size, mineCount, r, c);
      setGenerated(true);
    }

    if (current[r][c].mine) {
      // Reveal all mines
      for (let rr = 0; rr < size; rr++) {
        for (let cc = 0; cc < size; cc++) {
          if (current[rr][cc].mine) current[rr][cc].revealed = true;
        }
      }
      setGrid(current);
      sound.playExplosion();
      recordGameResult('minesweeper', false);
      setResult({
        title: 'Boom ! Mine déclenchée',
        subtitle: 'Une mine a explosé sous votre sonde.',
        won: false,
      });
      setPhase('GAME_OVER');
      return;
    }

    revealFlood(current, r, c, size);
    sound.playMove();
    setGrid(current);

    // Check victory
    let hiddenSafe = 0;
    for (let rr = 0; rr < size; rr++) {
      for (let cc = 0; cc < size; cc++) {
        if (!current[rr][cc].mine && !current[rr][cc].revealed) hiddenSafe++;
      }
    }
    if (hiddenSafe === 0) {
      sound.playWin();
      recordGameResult('minesweeper', true, elapsed, true);
      setResult({
        title: 'Champ déminé !',
        subtitle: `Toutes les cases sûres ont été dégagées en ${elapsed} secondes.`,
        won: true,
        score: elapsed,
        scoreLabel: 'Temps (secondes)',
      });
      setPhase('GAME_OVER');
    }
  };

  const flagsPlaced = grid.flat().filter((c) => c.flagged).length;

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
          <span className="text-rose-300">Mines : {mineCount - flagsPlaced}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">{elapsed}s</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[500px]">
        <div className="w-full flex items-center justify-between gap-2 bg-[#11192A] border border-white/12 rounded-xl px-3 py-2 shadow-inner">
          <div className="px-2.5 py-1 rounded-md bg-black border border-rose-500/30 font-mono-num text-xs sm:text-sm font-bold text-rose-400">
            💣 {String(Math.max(0, mineCount - flagsPlaced)).padStart(2, '0')}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setFlagMode(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                !flagMode
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                  : 'bg-[#1A243B] text-slate-300 border-white/10'
              }`}
            >
              <Pickaxe className="w-3.5 h-3.5" />
              <span>Sonder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setFlagMode(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                flagMode
                  ? 'bg-rose-500 text-white border-rose-300 shadow'
                  : 'bg-[#1A243B] text-slate-300 border-white/10'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Drapeau</span>
            </button>
          </div>

          <div className="px-2.5 py-1 rounded-md bg-black border border-amber-500/30 font-mono-num text-xs sm:text-sm font-bold text-amber-400">
            {String(elapsed).padStart(3, '0')}s
          </div>
        </div>

        <div className="w-full aspect-square rounded-2xl bg-gradient-to-b from-[#2A364F] to-[#1A2336] border-2 border-slate-500/35 p-2 sm:p-2.5 shadow-[0_22px_45px_-12px_rgba(0,0,0,0.85)]">
          <div
            className={`grid w-full h-full ${size >= 12 ? 'gap-0.5 sm:gap-1' : 'gap-1'}`}
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    toggleFlag(r, c);
                  }}
                  className={`rounded-[4px] sm:rounded-[5px] flex items-center justify-center font-mono-num font-extrabold transition-all duration-100 ${
                    size >= 14
                      ? 'text-[10px] sm:text-xs'
                      : size >= 12
                      ? 'text-xs sm:text-sm'
                      : 'text-sm sm:text-base'
                  } ${
                    cell.revealed
                      ? cell.mine
                        ? 'bg-gradient-to-br from-rose-600 to-rose-800 text-white shadow-inner'
                        : 'tile-bevel-recessed border border-white/5'
                      : 'tile-bevel-raised hover:brightness-110 active:scale-95 cursor-pointer'
                  }`}
                >
                  {cell.revealed ? (
                    cell.mine ? (
                      <div className="relative flex items-center justify-center">
                        <Bomb className={size >= 14 ? 'w-3 h-3 sm:w-3.5 sm:h-3.5 drop-shadow' : 'w-4 h-4 drop-shadow'} />
                      </div>
                    ) : cell.adj > 0 ? (
                      <span className={`${NUM_COLORS[cell.adj]} drop-shadow-xs`}>{cell.adj}</span>
                    ) : null
                  ) : cell.flagged ? (
                    <Flag
                      className={`${
                        size >= 14 ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-3.5 h-3.5'
                      } text-rose-400 fill-rose-500 drop-shadow`}
                    />
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
