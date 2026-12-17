import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Disc = 0 | 1 | 2;
type Board = Disc[][];

interface OthelloSyncState {
  board: Board;
  lastPlaced: [number, number] | null;
  notice: string | null;
}

const META = GAMES_CATALOG.find((g) => g.id === 'othello')!;

const DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const WEIGHTS = [
  [100, -20, 10, 5, 5, 10, -20, 100],
  [-20, -50, -2, -2, -2, -2, -50, -20],
  [10, -2, 5, 1, 1, 5, -2, 10],
  [5, -2, 1, 1, 1, 1, -2, 5],
  [5, -2, 1, 1, 1, 1, -2, 5],
  [10, -2, 5, 1, 1, 5, -2, 10],
  [-20, -50, -2, -2, -2, -2, -50, -20],
  [100, -20, 10, 5, 5, 10, -20, 100],
];

function createBoard(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array<Disc>(8).fill(0));
  b[3][3] = 2;
  b[3][4] = 1;
  b[4][3] = 1;
  b[4][4] = 2;
  return b;
}

function getFlips(board: Board, r: number, c: number, player: 1 | 2): [number, number][] {
  if (board[r][c] !== 0) return [];
  const opp: Disc = player === 1 ? 2 : 1;
  const allFlips: [number, number][] = [];

  for (const [dr, dc] of DIRS) {
    const line: [number, number][] = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === player) {
      allFlips.push(...line);
    }
  }
  return allFlips;
}

function getValidMoves(board: Board, player: 1 | 2) {
  const moves: { r: number; c: number; flips: [number, number][] }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const flips = getFlips(board, r, c, player);
      if (flips.length > 0) moves.push({ r, c, flips });
    }
  }
  return moves;
}

function countDiscs(board: Board) {
  let p1 = 0;
  let p2 = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 1) p1++;
      if (board[r][c] === 2) p2++;
    }
  }
  return { p1, p2 };
}

function simulateOthelloMove(board: Board, r: number, c: number, flips: [number, number][], player: 1 | 2): Board {
  const next = board.map((row) => [...row]);
  next[r][c] = player;
  for (const [fr, fc] of flips) next[fr][fc] = player;
  return next;
}

function evaluateOthello(board: Board): number {
  let score = 0;
  let empty = 0;
  let p1 = 0;
  let p2 = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const d = board[r][c];
      if (d === 0) empty++;
      else if (d === 2) {
        p2++;
        score += WEIGHTS[r][c];
      } else {
        p1++;
        score -= WEIGHTS[r][c];
      }
    }
  }
  if (empty <= 12) {
    score += (p2 - p1) * 8;
  }
  return score;
}

function alphaBetaOthello(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  player: 1 | 2
): number {
  const moves = getValidMoves(board, player);
  const opp: 1 | 2 = player === 1 ? 2 : 1;
  if (moves.length === 0) {
    const oppMoves = getValidMoves(board, opp);
    if (oppMoves.length === 0) {
      const { p1, p2 } = countDiscs(board);
      return p2 > p1 ? 50000 + (p2 - p1) : p1 > p2 ? -50000 - (p1 - p2) : 0;
    }
    if (depth <= 0) return evaluateOthello(board);
    return alphaBetaOthello(board, depth - 1, alpha, beta, opp);
  }
  if (depth <= 0) {
    return evaluateOthello(board) + (player === 2 ? moves.length * 4 : -moves.length * 4);
  }

  const maximizing = player === 2;
  let best = maximizing ? -Infinity : Infinity;
  for (const m of moves) {
    const next = simulateOthelloMove(board, m.r, m.c, m.flips, player);
    const val = alphaBetaOthello(next, depth - 1, alpha, beta, opp);
    if (maximizing) {
      if (val > best) best = val;
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    } else {
      if (val < best) best = val;
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
  }
  return best;
}

export const OthelloGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Board>(() => createBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastPlaced, setLastPlaced] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const validMoves = getValidMoves(board, turn);

  const endGame = useCallback(
    (b: Board) => {
      const { p1, p2 } = countDiscs(b);
      const myScore = mySlot === 1 ? p1 : p2;
      const oppScore = mySlot === 1 ? p2 : p1;
      const won = mode === 'local' ? p1 !== p2 : myScore > oppScore;

      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('othello', myScore > oppScore, myScore);

      setResult({
        title:
          p1 === p2
            ? 'Égalité parfaite !'
            : mode === 'local'
            ? p1 > p2
              ? 'Noir gagne !'
              : 'Blanc gagne !'
            : myScore > oppScore
            ? 'Victoire !'
            : 'Défaite',
        subtitle: `Score final : Noir ${p1} — ${p2} Blanc`,
        won,
        score: myScore,
        scoreLabel: 'Pions capturés',
      });
      setPhase('GAME_OVER');
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createBoard();
    setBoard(fresh);
    setTurn(1);
    setNotice(null);
    setLastPlaced(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { board: fresh, lastPlaced: null, notice: null });
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as OthelloSyncState;
          setBoard(parsed.board);
          setLastPlaced(parsed.lastPlaced);
          setNotice(parsed.notice);
          setTurn(room.turn === 2 ? 2 : 1);
          if (room.status === 'finished') {
            endGame(parsed.board);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, endGame]);

  const playMove = useCallback(
    async (r: number, c: number, flips: [number, number][]) => {
      const next = board.map((row) => [...row]);
      next[r][c] = turn;
      for (const [fr, fc] of flips) {
        next[fr][fc] = turn;
      }
      const placed: [number, number] = [r, c];
      setBoard(next);
      setLastPlaced(placed);
      sound.playCapture();

      const opp: 1 | 2 = turn === 1 ? 2 : 1;
      const oppMoves = getValidMoves(next, opp);
      let nextTurn: 1 | 2 = opp;
      let nextNotice: string | null = null;
      let gameOver = false;

      if (oppMoves.length === 0) {
        const selfMoves = getValidMoves(next, turn);
        if (selfMoves.length > 0) {
          nextNotice = `${opp === 1 ? 'Noir' : 'Blanc'} n'a aucun coup possible et passe son tour.`;
          nextTurn = turn;
        } else {
          gameOver = true;
        }
      }

      setNotice(nextNotice);
      setTurn(nextTurn);

      if (mode === 'online' && onlineSession) {
        const { p1, p2 } = countDiscs(next);
        const winnerSlot = gameOver ? (p1 > p2 ? 1 : p2 > p1 ? 2 : 0) : null;
        await pushOnlineMove(
          onlineSession.room.code,
          { board: next, lastPlaced: placed, notice: nextNotice },
          nextTurn,
          winnerSlot
        );
      }

      if (gameOver) {
        setTimeout(() => endGame(next), 350);
      }
    },
    [board, turn, mode, onlineSession, endGame]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    const moves = getValidMoves(board, 2);
    if (moves.length === 0) return;

    const timer = setTimeout(() => {
      let chosen = moves[0];
      if (difficulty === 'easy') {
        chosen = moves[Math.floor(Math.random() * moves.length)];
      } else if (difficulty === 'medium') {
        let bestScore = -Infinity;
        for (const m of moves) {
          const score = WEIGHTS[m.r][m.c] + m.flips.length * 2 + Math.random() * 6;
          if (score > bestScore) {
            bestScore = score;
            chosen = m;
          }
        }
      } else {
        const depth = difficulty === 'extreme' ? 3 : 1;
        let bestScore = -Infinity;
        for (const m of moves) {
          const sim = simulateOthelloMove(board, m.r, m.c, m.flips, 2);
          const sc = alphaBetaOthello(sim, depth, -Infinity, Infinity, 1);
          if (sc > bestScore) {
            bestScore = sc;
            chosen = m;
          }
        }
      }
      playMove(chosen.r, chosen.c, chosen.flips);
    }, 520);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, difficulty, playMove]);

  const canActNow =
    phase === 'PLAYING' &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const { p1, p2 } = countDiscs(board);
  const total = Math.max(1, p1 + p2);
  const p1Pct = Math.round((p1 / total) * 100);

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
      onlineInitialStateFactory={() => ({ board: createBoard(), lastPlaced: null, notice: null })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setBoard(createBoard());
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 1 ? 'bg-slate-800 border-emerald-400/50 text-white' : 'border-transparent text-slate-400'}`}>
            <span className="w-3 h-3 rounded-full bg-slate-950 border border-slate-500 inline-block" />
            <span>{p1}</span>
          </div>
          <span className="text-slate-600">:</span>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 2 ? 'bg-white/15 border-emerald-400/50 text-white' : 'border-transparent text-slate-400'}`}>
            <span className="w-3 h-3 rounded-full bg-white inline-block" />
            <span>{p2}</span>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[520px]">
        {/* Territory control bar */}
        <div className="w-full space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-slate-400">
            <span className="whitespace-nowrap">Noir {p1Pct}%</span>
            <span className="text-amber-300 font-sans font-medium text-center leading-tight">
              {notice ?? (canActNow ? `${validMoves.length} coup(s) valide(s)` : 'En attente...')}
            </span>
            <span className="whitespace-nowrap">Blanc {100 - p1Pct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/85 overflow-hidden">
            <div
              className="h-full bg-slate-950 transition-all duration-300"
              style={{ width: `${p1Pct}%` }}
            />
          </div>
        </div>

        <div className="frame-mahogany w-full aspect-square rounded-2xl p-2.5 sm:p-3 border border-amber-200/15">
          <div className="table-felt-green relative w-full h-full rounded-xl p-1.5 border border-black/40 shadow-[inset_0_3px_10px_rgba(0,0,0,0.65)]">
            <div className="grid grid-cols-8 grid-rows-8 w-full h-full border border-emerald-950/60">
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const move = canActNow ? validMoves.find((m) => m.r === r && m.c === c) : undefined;
                  const isLast = lastPlaced?.[0] === r && lastPlaced?.[1] === c;
                  const isHoshiTopLeft = (r === 2 || r === 6) && (c === 2 || c === 6);

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => move && playMove(r, c, move.flips)}
                      className={`relative border border-emerald-950/55 flex items-center justify-center transition-colors ${
                        move ? 'hover:bg-emerald-400/15 cursor-pointer' : 'cursor-default'
                      } ${isLast ? 'bg-amber-400/15' : ''}`}
                      aria-label={`Case ${r + 1}-${c + 1}`}
                    >
                      {isHoshiTopLeft && (
                        <span className="pointer-events-none absolute -top-[3px] -left-[3px] w-1.5 h-1.5 rounded-full bg-emerald-200/45 z-0" />
                      )}

                      {move && (
                        <span className="w-5 h-5 rounded-full bg-emerald-200/20 border border-emerald-200/60 flex items-center justify-center text-[10px] font-mono-num font-bold text-emerald-100 shadow-xs">
                          {move.flips.length}
                        </span>
                      )}

                      {cell !== 0 && (
                        <div
                          className={`relative w-[82%] h-[82%] rounded-full flex items-center justify-center transition-all duration-200 animate-pop-in ${
                            cell === 1
                              ? 'bg-gradient-to-br from-slate-600 via-slate-900 to-black border border-slate-400/50 shadow-[0_3.5px_0_#CBD5E1,0_7px_11px_rgba(0,0,0,0.72)]'
                              : 'bg-gradient-to-br from-white via-[#F6F1E7] to-[#CFC7B7] border border-white shadow-[0_3.5px_0_#0F172A,0_7px_11px_rgba(0,0,0,0.68)]'
                          } ${isLast ? 'ring-2 ring-amber-400' : ''}`}
                        >
                          <div className="w-[70%] h-[70%] rounded-full border border-black/15 shadow-inner bg-gradient-to-tl from-black/10 to-white/15" />
                          <span className="pointer-events-none absolute top-[15%] left-[22%] w-[24%] h-[13%] rounded-full bg-white/30 -rotate-25" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
