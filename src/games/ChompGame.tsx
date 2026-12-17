import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const ROWS = 5;
const COLS = 7;

interface ChompState {
  grid: boolean[][]; // true = chocolate square still intact
}

const META = GAMES_CATALOG.find((g) => g.id === 'chomp')!;

function createTablet(): boolean[][] {
  return Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(true));
}

function biteTablet(grid: boolean[][], r: number, c: number): boolean[][] {
  return grid.map((row, ri) => row.map((alive, ci) => (ri >= r && ci >= c ? false : alive)));
}

const chompMemo = new Map<string, [number, number] | null>();

function getColHeightsKey(grid: boolean[][]): string {
  const heights: number[] = [];
  for (let c = 0; c < COLS; c++) {
    let h = 0;
    for (let r = 0; r < ROWS; r++) {
      if (grid[r][c]) h++;
    }
    heights.push(h);
  }
  return heights.join(',');
}

function solveChompWinningMove(grid: boolean[][]): [number, number] | null {
  const key = getColHeightsKey(grid);
  if (chompMemo.has(key)) return chompMemo.get(key) ?? null;

  const safeMoves: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] && !(r === 0 && c === 0)) safeMoves.push([r, c]);
    }
  }
  if (safeMoves.length === 0) {
    chompMemo.set(key, null);
    return null;
  }

  for (let i = safeMoves.length - 1; i >= 0; i--) {
    const [r, c] = safeMoves[i];
    const next = biteTablet(grid, r, c);
    if (solveChompWinningMove(next) === null) {
      chompMemo.set(key, [r, c]);
      return [r, c];
    }
  }

  chompMemo.set(key, null);
  return null;
}

function pickAiChomp(grid: boolean[][], difficulty: Difficulty): [number, number] {
  const safeMoves: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] && !(r === 0 && c === 0)) safeMoves.push([r, c]);
    }
  }
  if (safeMoves.length === 0) return [0, 0];

  if (difficulty === 'easy') {
    if (Math.random() < 0.75) return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  } else if (difficulty === 'hard' || difficulty === 'extreme') {
    const useExact = difficulty === 'extreme' || Math.random() < 0.75;
    if (useExact) {
      const winMove = solveChompWinningMove(grid);
      if (winMove) return winMove;
      // Losing position: pick a move leaving the most squares to complicate
      return safeMoves[safeMoves.length - 1];
    }
  } else if (Math.random() < 0.4) {
    return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  }

  const row0Count = grid[0].filter(Boolean).length;
  const col0Count = grid.map((r) => r[0]).filter(Boolean).length;
  if (row0Count === 1 && col0Count > 1) return [1, 0];
  if (col0Count === 1 && row0Count > 1) return [0, 1];
  for (const [r, c] of safeMoves) {
    const next = biteTablet(grid, r, c);
    const remaining = next.flat().filter(Boolean).length;
    if (remaining === 1) return [r, c];
    if (!next[1]?.[1]) {
      const r0 = next[0].filter(Boolean).length;
      const c0 = next.map((row) => row[0]).filter(Boolean).length;
      if (r0 === c0) return [r, c];
    }
  }
  return safeMoves[Math.floor(Math.random() * safeMoves.length)];
}

export const ChompGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [grid, setGrid] = useState<boolean[][]>(() => createTablet());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [hoverPos, setHoverPos] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('chomp', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Délicieuse victoire !'
              : 'Vous avez croqué le carré pimenté'
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire à Chomp !'
              : 'Le piment vous a eu !'
            : `Joueur ${winner} l'emporte !`,
        subtitle: 'Le carré pimenté rouge met immédiatement fin à la partie.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 420);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createTablet();
    setGrid(fresh);
    setTurn(1);
    setHoverPos(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { grid: fresh });
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as ChompState;
        setGrid(parsed.grid);
        setTurn(room.turn === 2 ? 2 : 1);
        if (!parsed.grid[0][0]) {
          const winner: 1 | 2 = room.winnerSlot === 2 ? 2 : 1;
          finishMatch(winner);
        } else if (room.status === 'playing') {
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const handleChomp = useCallback(
    async (r: number, c: number) => {
      if (!grid[r][c]) return;
      const next = biteTablet(grid, r, c);
      setGrid(next);
      setHoverPos(null);
      const ateChili = r === 0 && c === 0;
      if (ateChili) sound.playExplosion();
      else sound.playCapture();

      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { grid: next },
          ateChili ? turn : nextTurn,
          ateChili ? nextTurn : null
        );
      }

      if (ateChili) {
        finishMatch(nextTurn);
        return;
      }
      setTurn(nextTurn);
    },
    [grid, turn, mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || !grid[0][0]) return;
    const timer = setTimeout(() => {
      const [r, c] = pickAiChomp(grid, difficulty);
      handleChomp(r, c);
    }, 520);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, grid, difficulty, handleChomp]);

  const canAct =
    phase === 'PLAYING' &&
    grid[0][0] &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const remaining = grid.flat().filter(Boolean).length;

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
      onlineInitialStateFactory={() => ({ grid: createTablet() })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setGrid(createTablet());
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">Carrés : {remaining}/{ROWS * COLS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">
            Tour : {mode === 'online' ? (turn === mySlot ? 'Vous' : 'Adv.') : mode === 'ai' ? (turn === 1 ? 'Vous' : 'IA') : `J${turn}`}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[500px]">
        <div className="w-full rounded-2xl bg-gradient-to-b from-[#2A1B14] to-[#170E09] border border-amber-500/25 p-4 sm:p-5 shadow-2xl">
          <div className="grid grid-cols-7 gap-2">
            {grid.map((row, r) =>
              row.map((alive, c) => {
                const isChili = r === 0 && c === 0;
                const willBite =
                  canAct && hoverPos !== null && r >= hoverPos[0] && c >= hoverPos[1];
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!canAct || !alive}
                    onMouseEnter={() => canAct && alive && setHoverPos([r, c])}
                    onMouseLeave={() => setHoverPos(null)}
                    onClick={() => canAct && alive && handleChomp(r, c)}
                    className={`aspect-square rounded-lg transition-all flex items-center justify-center ${
                      !alive
                        ? 'opacity-0 pointer-events-none'
                        : isChili
                        ? 'bg-gradient-to-br from-rose-500 via-red-600 to-rose-900 border-2 border-rose-300 shadow-[inset_0_2px_3px_rgba(255,255,255,0.45),0_4px_10px_rgba(225,29,72,0.5)]'
                        : 'bg-gradient-to-br from-[#6B3F26] via-[#4D2A17] to-[#32190C] border border-[#8E5739] shadow-[inset_0_2px_2px_rgba(255,220,180,0.22),0_4px_6px_rgba(0,0,0,0.5)]'
                    } ${willBite && alive ? 'opacity-45 scale-95 ring-2 ring-amber-400' : ''} ${
                      canAct && alive ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    aria-label={isChili ? 'Carré pimenté toxique' : `Carré de chocolat ${r + 1},${c + 1}`}
                  >
                    {alive && (
                      <div
                        className={`w-[68%] h-[68%] rounded border ${
                          isChili
                            ? 'border-rose-200/50 bg-rose-950/30 flex items-center justify-center'
                            : 'border-amber-200/15 bg-black/15'
                        }`}
                      >
                        {isChili && (
                          <span className="text-[11px] font-display font-black text-rose-100">!</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
        <div className="text-xs text-slate-400 text-center">
          Chaque clic croque le carré choisi et tous ceux situés en bas à droite.
        </div>
      </div>
    </GameShell>
  );
};
