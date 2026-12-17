import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const ROWS = 6;
const COLS = 7;
type Cell = 0 | 1 | 2;
type Grid = Cell[][];

interface Connect4SyncState {
  grid: Grid;
  lastDrop: [number, number] | null;
}

const META = GAMES_CATALOG.find((g) => g.id === 'connect4')!;

function createGrid(): Grid {
  return Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0));
}

function getDropRow(grid: Grid, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === 0) return r;
  }
  return -1;
}

function checkWin(grid: Grid): { winner: 1 | 2; line: [number, number][] } | null {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = grid[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === p) {
            line.push([nr, nc]);
          } else break;
        }
        if (line.length === 4) return { winner: p, line };
      }
    }
  }
  return null;
}

function isDraw(grid: Grid): boolean {
  return grid[0].every((c) => c !== 0);
}

function scoreWindow(win: Cell[], player: 1 | 2): number {
  const opp: Cell = player === 1 ? 2 : 1;
  const pCount = win.filter((c) => c === player).length;
  const oCount = win.filter((c) => c === opp).length;
  const empty = win.filter((c) => c === 0).length;
  if (pCount === 4) return 10000;
  if (oCount === 4) return -10000;
  let s = 0;
  if (pCount === 3 && empty === 1) s += 12;
  else if (pCount === 2 && empty === 2) s += 3;
  if (oCount === 3 && empty === 1) s -= 15;
  return s;
}

function evaluateGrid(grid: Grid, player: 1 | 2): number {
  let score = 0;
  for (let r = 0; r < ROWS; r++) if (grid[r][3] === player) score += 4;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow([grid[r][c], grid[r][c + 1], grid[r][c + 2], grid[r][c + 3]], player);
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += scoreWindow([grid[r][c], grid[r + 1][c], grid[r + 2][c], grid[r + 3][c]], player);
    }
  }
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow([grid[r][c], grid[r + 1][c + 1], grid[r + 2][c + 2], grid[r + 3][c + 3]], player);
      score += scoreWindow([grid[r + 3][c], grid[r + 2][c + 1], grid[r + 1][c + 2], grid[r][c + 3]], player);
    }
  }
  return score;
}

function minimax(grid: Grid, depth: number, alpha: number, beta: number, maximizing: boolean): { col: number; score: number } {
  const win = checkWin(grid);
  if (win) return { col: -1, score: win.winner === 2 ? 100000 + depth : -100000 - depth };
  if (isDraw(grid) || depth === 0) return { col: -1, score: evaluateGrid(grid, 2) };

  const order = [3, 2, 4, 1, 5, 0, 6].filter((c) => getDropRow(grid, c) !== -1);
  if (maximizing) {
    let bestScore = -Infinity;
    let bestCol = order[0];
    for (const c of order) {
      const r = getDropRow(grid, c);
      grid[r][c] = 2;
      const res = minimax(grid, depth - 1, alpha, beta, false).score;
      grid[r][c] = 0;
      if (res > bestScore) {
        bestScore = res;
        bestCol = c;
      }
      alpha = Math.max(alpha, bestScore);
      if (alpha >= beta) break;
    }
    return { col: bestCol, score: bestScore };
  } else {
    let bestScore = Infinity;
    let bestCol = order[0];
    for (const c of order) {
      const r = getDropRow(grid, c);
      grid[r][c] = 1;
      const res = minimax(grid, depth - 1, alpha, beta, true).score;
      grid[r][c] = 0;
      if (res < bestScore) {
        bestScore = res;
        bestCol = c;
      }
      beta = Math.min(beta, bestScore);
      if (alpha >= beta) break;
    }
    return { col: bestCol, score: bestScore };
  }
}

export const Connect4Game: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [grid, setGrid] = useState<Grid>(() => createGrid());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [winLine, setWinLine] = useState<[number, number][]>([]);
  const [lastDrop, setLastDrop] = useState<[number, number] | null>(null);
  const [roundWins, setRoundWins] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2 | 'draw', line: [number, number][]) => {
      setWinLine(line);
      if (winner === 'draw') {
        sound.playClick();
        recordGameResult('connect4', false);
        setResult({
          title: 'Grille pleine — Égalité',
          subtitle: 'Aucun alignement de quatre jetons n’a été complété.',
          won: false,
        });
      } else {
        const won = mode === 'local' ? true : winner === mySlot;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('connect4', winner === mySlot);
        setRoundWins((rw) => [
          rw[0] + (winner === 1 ? 1 : 0),
          rw[1] + (winner === 2 ? 1 : 0),
        ]);
        setResult({
          title:
            mode === 'ai'
              ? winner === 1
                ? 'Puissance 4 !'
                : "L'IA l'emporte"
              : mode === 'online'
              ? winner === mySlot
                ? 'Puissance 4 — Victoire !'
                : 'Votre adversaire gagne'
              : `Joueur ${winner} gagne !`,
          subtitle: 'Quatre jetons parfaitement alignés sur la grille.',
          won,
        });
      }
      setTimeout(() => setPhase('GAME_OVER'), 400);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createGrid();
    setGrid(fresh);
    setTurn(1);
    setWinLine([]);
    setLastDrop(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { grid: fresh, lastDrop: null });
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as Connect4SyncState;
          setGrid(parsed.grid);
          setLastDrop(parsed.lastDrop);
          setTurn(room.turn === 2 ? 2 : 1);
          const win = checkWin(parsed.grid);
          if (win) finishMatch(win.winner, win.line);
          else if (isDraw(parsed.grid)) finishMatch('draw', []);
          else if (room.status === 'playing') {
            setWinLine([]);
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const dropToken = useCallback(
    async (col: number) => {
      const row = getDropRow(grid, col);
      if (row === -1) return;

      const next = grid.map((r) => [...r]);
      next[row][col] = turn;
      const dropPos: [number, number] = [row, col];
      setGrid(next);
      setLastDrop(dropPos);
      sound.playMove();

      const win = checkWin(next);
      const draw = !win && isDraw(next);
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        const winnerSlot = win ? win.winner : draw ? 0 : null;
        await pushOnlineMove(
          onlineSession.room.code,
          { grid: next, lastDrop: dropPos },
          win || draw ? turn : nextTurn,
          winnerSlot
        );
      }

      if (win) {
        finishMatch(win.winner, win.line);
        return;
      }
      if (draw) {
        finishMatch('draw', []);
        return;
      }

      setTurn(nextTurn);
    },
    [grid, turn, mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || winLine.length > 0) return;

    const timer = setTimeout(() => {
      const validCols = Array.from({ length: COLS }, (_, i) => i).filter(
        (c) => getDropRow(grid, c) !== -1
      );
      if (validCols.length === 0) return;

      let chosenCol: number;
      if (difficulty === 'easy') {
        if (Math.random() < 0.65) {
          chosenCol = validCols[Math.floor(Math.random() * validCols.length)];
        } else {
          const clone = grid.map((r) => [...r]);
          chosenCol = minimax(clone, 1, -Infinity, Infinity, true).col;
        }
      } else {
        const depth = difficulty === 'medium' ? 2 : difficulty === 'hard' ? 4 : 6;
        const clone = grid.map((r) => [...r]);
        chosenCol = minimax(clone, depth, -Infinity, Infinity, true).col;
      }
      dropToken(chosenCol);
    }, 480);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, grid, difficulty, winLine.length, dropToken]);

  const canActNow =
    phase === 'PLAYING' &&
    winLine.length === 0 &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const handleColClick = (col: number) => {
    if (!canActNow) return;
    if (getDropRow(grid, col) === -1) {
      sound.playError();
      return;
    }
    dropToken(col);
  };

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
      onlineInitialStateFactory={() => ({ grid: createGrid(), lastDrop: null })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setGrid(createGrid());
        setTurn(1);
        setWinLine([]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 1 ? 'bg-rose-500/15 border-rose-400/50 text-rose-300' : 'border-transparent text-slate-400'}`}>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            <span>{mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'} ({roundWins[0]})</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 2 ? 'bg-amber-400/15 border-amber-400/50 text-amber-300' : 'border-transparent text-slate-400'}`}>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            <span>{mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'} ({roundWins[1]})</span>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-2 w-full max-w-[540px]">
        <div className="grid grid-cols-7 gap-2 w-full px-4 h-9 items-center">
          {Array.from({ length: COLS }).map((_, c) => {
            const canDrop = canActNow && getDropRow(grid, c) !== -1 && hoverCol === c;
            return (
              <div key={c} className="flex justify-center">
                {canDrop && (
                  <div
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.6)] ${
                      turn === 1
                        ? 'bg-gradient-to-b from-rose-400 to-rose-600 border border-rose-200'
                        : 'bg-gradient-to-b from-amber-200 to-amber-500 border border-amber-100'
                    }`}
                  >
                    <div className="w-[65%] h-[65%] rounded-full border border-black/15" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative w-full">
          <div className="relative w-full rounded-2xl bg-gradient-to-br from-[#3B82F6] via-[#1D4ED8] to-[#172554] border-t-2 border-t-blue-300/70 border-x-4 border-b-4 border-[#0F1E4A] p-3 sm:p-4 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85),inset_0_2px_6px_rgba(255,255,255,0.28)] overflow-hidden">
            {/* Subtle injection-molded vertical light sheen */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/15" />

            <div className="relative z-10 grid grid-cols-7 gap-2 sm:gap-3">
              {grid.map((row, r) =>
                row.map((cell, c) => {
                  const isWin = winLine.some(([wr, wc]) => wr === r && wc === c);
                  const isJustDropped = lastDrop?.[0] === r && lastDrop?.[1] === c;
                  const isColHover = canActNow && hoverCol === c && getDropRow(grid, c) !== -1;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onMouseEnter={() => setHoverCol(c)}
                      onMouseLeave={() => setHoverCol(null)}
                      onClick={() => handleColClick(c)}
                      className={`aspect-square rounded-full bg-[#070E1A] p-[3px] flex items-center justify-center shadow-[inset_0_6px_11px_rgba(0,0,0,0.95),0_1.5px_0_rgba(147,197,253,0.45)] transition ${
                        canActNow ? 'cursor-pointer' : 'cursor-default'
                      } ${isColHover && cell === 0 ? 'ring-2 ring-blue-200/45 bg-[#0C192E]' : ''}`}
                      aria-label={`Colonne ${c + 1}, ligne ${r + 1}`}
                    >
                      {cell !== 0 && (
                        <div
                          className={`relative w-full h-full rounded-full flex items-center justify-center shadow-[inset_0_3px_4px_rgba(255,255,255,0.5),inset_0_-3px_4px_rgba(0,0,0,0.4),0_2px_5px_rgba(0,0,0,0.65)] ${
                            isJustDropped ? 'animate-token-drop' : ''
                          } ${
                            cell === 1
                              ? 'bg-gradient-to-b from-[#FB7185] via-[#E11D48] to-[#881337] border border-rose-200/75'
                              : 'bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] border border-amber-100/85'
                          } ${isWin ? 'ring-3 ring-white scale-105' : ''}`}
                        >
                          <div className="w-[66%] h-[66%] rounded-full border-2 border-black/20 shadow-[inset_0_2px_4px_rgba(0,0,0,0.35)] bg-gradient-to-tl from-black/10 to-white/20" />
                          <span className="pointer-events-none absolute top-[14%] left-[22%] w-[26%] h-[14%] rounded-full bg-white/40 -rotate-25" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Molded Blue Tray Base & Legs */}
          <div className="mx-1 h-2 rounded-b-lg bg-gradient-to-b from-[#1E3A8A] to-[#0F1E4A] border-x border-b border-blue-400/25 shadow-md" />
          <div className="flex justify-between px-3">
            <div className="w-12 h-3.5 rounded-b-lg bg-gradient-to-b from-[#1E3A8A] to-[#0F1E4A] border-x border-b border-blue-400/20 shadow-lg" />
            <div className="w-12 h-3.5 rounded-b-lg bg-gradient-to-b from-[#1E3A8A] to-[#0F1E4A] border-x border-b border-blue-400/20 shadow-lg" />
          </div>
        </div>
      </div>
    </GameShell>
  );
};
