import React, { useState, useEffect, useCallback } from 'react';
import { Eraser } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'sudoku')!;

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateSudoku(difficulty: Difficulty): { puzzle: number[][]; solution: number[][] } {
  const base = Array.from({ length: 9 }, () => Array<number>(9).fill(0));

  const isSafe = (g: number[][], r: number, c: number, num: number) => {
    for (let i = 0; i < 9; i++) {
      if (g[r][i] === num || g[i][c] === num) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (g[br + i][bc + j] === num) return false;
      }
    }
    return true;
  };

  const solve = (g: number[][]): boolean => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (g[r][c] === 0) {
          for (const num of shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
            if (isSafe(g, r, c, num)) {
              g[r][c] = num;
              if (solve(g)) return true;
              g[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  };

  solve(base);
  const solution = base.map((row) => [...row]);
  const puzzle = base.map((row) => [...row]);
  const toRemove =
    difficulty === 'easy'
      ? 35
      : difficulty === 'medium'
      ? 43
      : difficulty === 'hard'
      ? 51
      : 58;
  const cells = shuffleArr(Array.from({ length: 81 }, (_, i) => i));
  for (let i = 0; i < toRemove; i++) {
    const idx = cells[i];
    puzzle[Math.floor(idx / 9)][idx % 9] = 0;
  }
  return { puzzle, solution };
}

export const SudokuGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  const [fixed, setFixed] = useState<boolean[][]>(() =>
    Array.from({ length: 9 }, () => Array<boolean>(9).fill(false))
  );
  const [grid, setGrid] = useState<number[][]>(() =>
    Array.from({ length: 9 }, () => Array<number>(9).fill(0))
  );
  const [solution, setSolution] = useState<number[][]>(() =>
    Array.from({ length: 9 }, () => Array<number>(9).fill(0))
  );
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [bestTime, setBestTime] = useState<number | undefined>(() => getGameStats('sudoku').bestScore);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    const { puzzle, solution: sol } = generateSudoku(difficulty);
    setGrid(puzzle.map((r) => [...r]));
    setFixed(puzzle.map((r) => r.map((v) => v !== 0)));
    setSolution(sol);
    setSelected(null);
    setMistakes(0);
    setSeconds(0);
    setResult(null);
    setPhase('PLAYING');
  }, [difficulty]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const inputDigit = useCallback(
    (digit: number) => {
      if (phase !== 'PLAYING' || !selected) return;
      const [r, c] = selected;
      if (fixed[r][c]) return;

      const next = grid.map((row) => [...row]);
      next[r][c] = digit;
      setGrid(next);

      if (digit === 0) {
        sound.playClick();
        return;
      }

      if (solution[r][c] !== digit) {
        sound.playError();
        setMistakes((m) => m + 1);
      } else {
        sound.playMove();
      }

      const solved = next.every((row, ri) => row.every((val, ci) => val === solution[ri][ci]));
      if (solved) {
        sound.playWin();
        recordGameResult('sudoku', true, seconds, true);
        if (bestTime === undefined || seconds < bestTime) setBestTime(seconds);
        setResult({
          title: 'Sudoku résolu !',
          subtitle: `Grille complétée en ${seconds}s avec ${mistakes} erreur(s).`,
          won: true,
          score: seconds,
          scoreLabel: 'Temps (sec)',
        });
        setTimeout(() => setPhase('GAME_OVER'), 350);
      }
    },
    [phase, selected, fixed, grid, solution, seconds, mistakes, bestTime]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') inputDigit(Number(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') inputDigit(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, inputDigit]);

  const selVal = selected ? grid[selected[0]][selected[1]] : 0;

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
          <span className="text-sky-300 font-bold">{seconds}s</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">Erreurs : {mistakes}</span>
          {bestTime !== undefined && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-amber-300">Record : {bestTime}s</span>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[440px]">
        <div className="w-full aspect-square frame-walnut rounded-2xl p-2 sm:p-2.5">
          <div className="w-full h-full rounded-lg bg-[#0D1424] border-2 border-slate-500 grid grid-cols-9 grid-rows-9 overflow-hidden">
            {grid.map((row, r) =>
              row.map((val, c) => {
                const isFix = fixed[r][c];
                const isSel = selected?.[0] === r && selected?.[1] === c;
                const sameVal = selVal !== 0 && val === selVal;
                const isWrong = val !== 0 && !isFix && val !== solution[r][c];
                const thickRight = c === 2 || c === 5;
                const thickBottom = r === 2 || r === 5;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSelected([r, c]);
                    }}
                    className={`flex items-center justify-center font-mono-num text-base sm:text-lg font-bold border-r border-b cursor-pointer transition-colors ${
                      thickRight ? 'border-r-2 border-r-amber-400/50' : 'border-r-white/10'
                    } ${thickBottom ? 'border-b-2 border-b-amber-400/50' : 'border-b-white/10'} ${
                      isSel
                        ? 'bg-sky-500/35 text-white'
                        : sameVal
                        ? 'bg-sky-500/15'
                        : isFix
                        ? 'bg-[#172136]'
                        : 'bg-[#0F172A]'
                    } ${
                      isWrong
                        ? 'text-rose-400 bg-rose-500/15'
                        : isFix
                        ? 'text-amber-200'
                        : 'text-sky-300'
                    }`}
                  >
                    {val !== 0 ? val : ''}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* 1-9 Tactile Number Pad */}
        <div className="grid grid-cols-5 gap-2 w-full">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => inputDigit(num)}
              className="h-11 rounded-xl bg-gradient-to-b from-slate-700 to-slate-800 border border-white/15 border-b-[3px] border-b-slate-950 hover:from-slate-600 hover:to-slate-700 font-mono-num font-bold text-white text-base cursor-pointer active:translate-y-0.5"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => inputDigit(0)}
            className="h-11 rounded-xl bg-gradient-to-b from-rose-700 to-rose-900 border border-rose-300/20 border-b-[3px] border-b-rose-950 flex items-center justify-center text-white cursor-pointer active:translate-y-0.5"
            aria-label="Effacer la case"
          >
            <Eraser className="w-5 h-5" />
          </button>
        </div>
      </div>
    </GameShell>
  );
};
