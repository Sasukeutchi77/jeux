import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'fifteen')!;
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];

function isSolved(tiles: number[]): boolean {
  return tiles.every((v, i) => v === SOLVED[i]);
}

function generateShuffledBoard(): number[] {
  const arr = [...SOLVED];
  let empty = 15;
  for (let step = 0; step < 160; step++) {
    const r = Math.floor(empty / 4);
    const c = empty % 4;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(empty - 4);
    if (r < 3) neighbors.push(empty + 4);
    if (c > 0) neighbors.push(empty - 1);
    if (c < 3) neighbors.push(empty + 1);
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    [arr[empty], arr[pick]] = [arr[pick], arr[empty]];
    empty = pick;
  }
  return isSolved(arr) ? generateShuffledBoard() : arr;
}

export const FifteenGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [tiles, setTiles] = useState<number[]>(() => generateShuffledBoard());
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState<number | undefined>(() => getGameStats('fifteen').bestScore);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setTiles(generateShuffledBoard());
    setMoves(0);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const moveTile = useCallback(
    (idx: number) => {
      if (phase !== 'PLAYING') return;
      const emptyIdx = tiles.indexOf(0);
      const r1 = Math.floor(idx / 4);
      const c1 = idx % 4;
      const r2 = Math.floor(emptyIdx / 4);
      const c2 = emptyIdx % 4;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      const next = [...tiles];
      [next[idx], next[emptyIdx]] = [next[emptyIdx], next[idx]];
      const nm = moves + 1;
      setTiles(next);
      setMoves(nm);
      sound.playMove();

      if (isSolved(next)) {
        sound.playWin();
        recordGameResult('fifteen', true, nm, true);
        if (bestMoves === undefined || nm < bestMoves) setBestMoves(nm);
        setResult({
          title: 'Taquin reconstitué !',
          subtitle: `Ordre 1–15 complété en ${nm} mouvements.`,
          won: true,
          score: nm,
          scoreLabel: 'Coups',
        });
        setTimeout(() => setPhase('GAME_OVER'), 350);
      }
    },
    [phase, tiles, moves, bestMoves]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      const empty = tiles.indexOf(0);
      const r = Math.floor(empty / 4);
      const c = empty % 4;
      if (e.key === 'ArrowUp' && r < 3) {
        e.preventDefault();
        moveTile(empty + 4);
      } else if (e.key === 'ArrowDown' && r > 0) {
        e.preventDefault();
        moveTile(empty - 4);
      } else if (e.key === 'ArrowLeft' && c < 3) {
        e.preventDefault();
        moveTile(empty + 1);
      } else if (e.key === 'ArrowRight' && c > 0) {
        e.preventDefault();
        moveTile(empty - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, tiles, moveTile]);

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
          <span className="text-amber-300 font-bold">Coups : {moves}</span>
          {bestMoves !== undefined && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-emerald-300">Record : {bestMoves}</span>
            </>
          )}
        </div>
      }
    >
      <div className="w-full max-w-[380px] aspect-square frame-walnut rounded-2xl p-3">
        <div className="w-full h-full rounded-xl bg-[#2A160B] border border-black/50 p-2.5 grid grid-cols-4 grid-rows-4 gap-2 shadow-inner">
          {tiles.map((val, idx) => {
            if (val === 0) {
              return <div key="empty" className="rounded-xl bg-black/35 shadow-inner" />;
            }
            const correctPlace = val === idx + 1;
            return (
              <button
                key={val}
                type="button"
                onClick={() => moveTile(idx)}
                className={`rounded-xl font-display font-extrabold text-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer border border-b-4 shadow-md ${
                  correctPlace
                    ? 'bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#D97706] text-slate-950 border-amber-200 border-b-amber-800'
                    : 'bg-gradient-to-b from-[#F5EBD8] via-[#E5D2B2] to-[#C8AD82] text-[#3B210E] border-amber-100 border-b-[#8A683B]'
                }`}
              >
                {val}
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
};
