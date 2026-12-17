import React, { useState, useEffect, useCallback } from 'react';
import { Crown, Lightbulb } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Player = 1 | 2;
interface Piece {
  player: Player;
  king: boolean;
}
type Board = (Piece | null)[][];

interface Move {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  captured?: { r: number; c: number };
}

interface CheckersSyncState {
  board: Board;
  lockedPos: { r: number; c: number } | null;
  lastMove: { r: number; c: number } | null;
  moveCount: number;
}

const META = GAMES_CATALOG.find((g) => g.id === 'checkers')!;

function createInitialBoard(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r][c] = { player: 2, king: false };
        else if (r > 4) b[r][c] = { player: 1, king: false };
      }
    }
  }
  return b;
}

function getCapturesForPiece(board: Board, r: number, c: number): Move[] {
  const piece = board[r][c];
  if (!piece) return [];
  const captureDirs = piece.king
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : piece.player === 1
    ? [[-1, -1], [-1, 1]]
    : [[1, -1], [1, 1]];

  const moves: Move[] = [];
  for (const [dr, dc] of captureDirs) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + dr * 2;
    const lc = c + dc * 2;
    if (lr >= 0 && lr < 8 && lc >= 0 && lc < 8) {
      const mid = board[mr][mc];
      if (mid && mid.player !== piece.player && !board[lr][lc]) {
        moves.push({ fromR: r, fromC: c, toR: lr, toC: lc, captured: { r: mr, c: mc } });
      }
    }
  }
  return moves;
}

function getStepMovesForPiece(board: Board, r: number, c: number): Move[] {
  const piece = board[r][c];
  if (!piece) return [];
  const dirs = piece.king
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : piece.player === 1
    ? [[-1, -1], [-1, 1]]
    : [[1, -1], [1, 1]];

  const moves: Move[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !board[nr][nc]) {
      moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
    }
  }
  return moves;
}

function getAllValidMoves(board: Board, player: Player, lockedPos: { r: number; c: number } | null): Move[] {
  if (lockedPos) {
    return getCapturesForPiece(board, lockedPos.r, lockedPos.c);
  }
  const captures: Move[] = [];
  const steps: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.player === player) {
        captures.push(...getCapturesForPiece(board, r, c));
        steps.push(...getStepMovesForPiece(board, r, c));
      }
    }
  }
  return captures.length > 0 ? captures : steps;
}

function countPieces(board: Board) {
  let p1 = 0;
  let p2 = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.player === 1) p1++;
      if (board[r][c]?.player === 2) p2++;
    }
  }
  return { p1, p2 };
}

function applyCheckersMoveSim(board: Board, move: Move): { next: Board; promoted: boolean } {
  const next = board.map((r) => r.map((c) => (c ? { ...c } : null)));
  const moving = next[move.fromR][move.fromC]!;
  next[move.fromR][move.fromC] = null;
  if (move.captured) next[move.captured.r][move.captured.c] = null;
  const shouldPromote = !moving.king && ((moving.player === 1 && move.toR === 0) || (moving.player === 2 && move.toR === 7));
  next[move.toR][move.toC] = { player: moving.player, king: moving.king || shouldPromote };
  return { next, promoted: shouldPromote };
}

function evalCheckersBoard(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const base = p.king ? 260 : 100;
      const center = c >= 2 && c <= 5 ? 8 : 0;
      const adv = p.king ? 0 : p.player === 2 ? r * 6 : (7 - r) * 6;
      const val = base + center + adv;
      score += p.player === 2 ? val : -val;
    }
  }
  return score;
}

function minimaxCheckers(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  turnPlayer: Player,
  lockedPos: { r: number; c: number } | null
): number {
  const moves = getAllValidMoves(board, turnPlayer, lockedPos);
  if (moves.length === 0) {
    return turnPlayer === 2 ? -50000 - depth : 50000 + depth;
  }
  if (depth <= 0) {
    return evalCheckersBoard(board);
  }

  const maximizing = turnPlayer === 2;
  let best = maximizing ? -Infinity : Infinity;

  for (const m of moves) {
    const { next, promoted } = applyCheckersMoveSim(board, m);
    const moreCaps = !promoted && m.captured ? getCapturesForPiece(next, m.toR, m.toC) : [];
    const nextPlayer: Player = moreCaps.length > 0 ? turnPlayer : turnPlayer === 1 ? 2 : 1;
    const nextLock = moreCaps.length > 0 ? { r: m.toR, c: m.toC } : null;
    const nextDepth = moreCaps.length > 0 ? depth : depth - 1;
    const val = minimaxCheckers(next, nextDepth, alpha, beta, nextPlayer, nextLock);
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

export const CheckersGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Player>(1);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [lockedPos, setLockedPos] = useState<{ r: number; c: number } | null>(null);
  const [lastMove, setLastMove] = useState<{ r: number; c: number } | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const validMoves = getAllValidMoves(board, turn, lockedPos);
  const mustCapture = validMoves.some((m) => !!m.captured);
  const mySlot: Player = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishGame = useCallback(
    (winner: Player, bSnapshot: Board) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('checkers', winner === mySlot);
      const counts = countPieces(bSnapshot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Victoire !'
              : "L'IA l'emporte"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire en ligne !'
              : 'Votre adversaire l’emporte'
            : `Joueur ${winner} gagne !`,
        subtitle:
          winner === mySlot
            ? 'Tous les pions adverses ont été neutralisés ou bloqués.'
            : 'La partie est terminée sur le damier.',
        won,
        score: winner === 1 ? counts.p1 * 10 : counts.p2 * 10,
        scoreLabel: 'Score final',
      });
      setPhase('GAME_OVER');
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialBoard();
    setBoard(fresh);
    setTurn(1);
    setSelected(null);
    setLockedPos(null);
    setLastMove(null);
    setMoveCount(0);
    setHintMove(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      const payload: CheckersSyncState = { board: fresh, lockedPos: null, lastMove: null, moveCount: 0 };
      await restartOnlineRoom(onlineSession.room.code, payload);
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase online room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as CheckersSyncState;
          setBoard(parsed.board);
          setLockedPos(parsed.lockedPos);
          setLastMove(parsed.lastMove);
          setMoveCount(parsed.moveCount ?? 0);
          setTurn(room.turn === 2 ? 2 : 1);
          setSelected(parsed.lockedPos);
          if (room.status === 'finished' && room.winnerSlot) {
            finishGame(room.winnerSlot === 2 ? 2 : 1, parsed.board);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishGame]);

  const executeMove = useCallback(
    async (move: Move) => {
      const next = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
      const piece = next[move.fromR][move.fromC]!;
      next[move.fromR][move.fromC] = null;

      let promoted = false;
      if (!piece.king && ((piece.player === 1 && move.toR === 0) || (piece.player === 2 && move.toR === 7))) {
        piece.king = true;
        promoted = true;
      }
      next[move.toR][move.toC] = piece;

      if (move.captured) {
        next[move.captured.r][move.captured.c] = null;
        sound.playCapture();
      } else {
        sound.playMove();
      }

      const nextCount = moveCount + 1;
      const nextLast = { r: move.toR, c: move.toC };
      setBoard(next);
      setLastMove(nextLast);
      setMoveCount(nextCount);
      setHintMove(null);

      // Multi-jump chain
      if (move.captured && !promoted) {
        const moreCaptures = getCapturesForPiece(next, move.toR, move.toC);
        if (moreCaptures.length > 0) {
          const lock = { r: move.toR, c: move.toC };
          setLockedPos(lock);
          setSelected(lock);
          if (mode === 'online' && onlineSession) {
            await pushOnlineMove(
              onlineSession.room.code,
              { board: next, lockedPos: lock, lastMove: nextLast, moveCount: nextCount },
              turn,
              null
            );
          }
          return;
        }
      }

      setLockedPos(null);
      setSelected(null);
      const nextPlayer: Player = turn === 1 ? 2 : 1;
      const nextMoves = getAllValidMoves(next, nextPlayer, null);

      if (nextMoves.length === 0) {
        if (mode === 'online' && onlineSession) {
          await pushOnlineMove(
            onlineSession.room.code,
            { board: next, lockedPos: null, lastMove: nextLast, moveCount: nextCount },
            turn,
            turn
          );
        }
        setTimeout(() => finishGame(turn, next), 250);
      } else {
        setTurn(nextPlayer);
        if (mode === 'online' && onlineSession) {
          await pushOnlineMove(
            onlineSession.room.code,
            { board: next, lockedPos: null, lastMove: nextLast, moveCount: nextCount },
            nextPlayer,
            null
          );
        }
      }
    },
    [board, turn, moveCount, mode, onlineSession, finishGame]
  );

  // AI turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    const moves = getAllValidMoves(board, 2, lockedPos);
    if (moves.length === 0) return;

    const timer = setTimeout(() => {
      let chosen: Move;
      if (difficulty === 'easy') {
        chosen = moves[Math.floor(Math.random() * moves.length)];
      } else if (difficulty === 'medium') {
        let bestScore = -9999;
        let bestMoves: Move[] = [];
        for (const m of moves) {
          let score = Math.random() * 10;
          if (m.captured) score += 50;
          if (m.toR === 7 && !board[m.fromR][m.fromC]?.king) score += 35;
          if (m.toC >= 2 && m.toC <= 5) score += 5;
          const { next } = applyCheckersMoveSim(board, m);
          const oppCaps = getAllValidMoves(next, 1, null).filter((om) => om.captured);
          if (oppCaps.length > 0) score -= 30;
          if (score > bestScore) {
            bestScore = score;
            bestMoves = [m];
          }
        }
        chosen = bestMoves[0] ?? moves[0];
      } else {
        const searchDepth = difficulty === 'extreme' ? 4 : 2;
        let bestScore = -Infinity;
        let bestMoves: Move[] = [];
        for (const m of moves) {
          const { next, promoted } = applyCheckersMoveSim(board, m);
          const moreCaps = !promoted && m.captured ? getCapturesForPiece(next, m.toR, m.toC) : [];
          const nextPlayer: Player = moreCaps.length > 0 ? 2 : 1;
          const nextLock = moreCaps.length > 0 ? { r: m.toR, c: m.toC } : null;
          const sc = minimaxCheckers(next, searchDepth - (moreCaps.length > 0 ? 0 : 1), -Infinity, Infinity, nextPlayer, nextLock);
          if (sc > bestScore) {
            bestScore = sc;
            bestMoves = [m];
          } else if (sc === bestScore) {
            bestMoves.push(m);
          }
        }
        chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
      }
      executeMove(chosen);
    }, 520);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, lockedPos, difficulty, executeMove]);

  const canActNow =
    phase === 'PLAYING' &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const handleCellClick = (r: number, c: number) => {
    if (!canActNow) return;

    if (selected) {
      const targetMove = validMoves.find(
        (m) => m.fromR === selected.r && m.fromC === selected.c && m.toR === r && m.toC === c
      );
      if (targetMove) {
        executeMove(targetMove);
        return;
      }
    }

    if (!lockedPos && board[r][c]?.player === turn) {
      const hasMoves = validMoves.some((m) => m.fromR === r && m.fromC === c);
      if (hasMoves) {
        sound.playClick();
        setSelected({ r, c });
      } else {
        sound.playError();
      }
    }
  };

  const handleHint = () => {
    if (!canActNow || validMoves.length === 0) return;
    sound.playClick();
    const cap = validMoves.find((m) => !!m.captured);
    const pick = cap ?? validMoves[0];
    setHintMove(pick);
    setSelected({ r: pick.fromR, c: pick.fromC });
  };

  const counts = countPieces(board);
  const selectedTargets = selected
    ? validMoves.filter((m) => m.fromR === selected.r && m.fromC === selected.c)
    : [];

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
      onlineInitialStateFactory={() => ({
        board: createInitialBoard(),
        lockedPos: null,
        lastMove: null,
        moveCount: 0,
      })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setBoard(createInitialBoard());
        setTurn(1);
        setMoveCount(0);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 1 ? 'bg-amber-500/15 border-amber-400/50 text-amber-300' : 'border-transparent text-slate-400'}`}>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            <span>{mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'} ({counts.p1})</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${turn === 2 ? 'bg-rose-500/15 border-rose-400/50 text-rose-300' : 'border-transparent text-slate-400'}`}>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            <span>{mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'} ({counts.p2})</span>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[540px]">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-300 min-h-7 px-0.5">
          <div>
            {mustCapture && canActNow ? (
              <span className="text-amber-400 font-semibold">Prise obligatoire disponible</span>
            ) : mode === 'ai' && turn === 2 ? (
              <span className="text-rose-300">L&apos;IA réfléchit...</span>
            ) : mode === 'online' && turn !== mySlot ? (
              <span className="text-emerald-300">En attente du coup adverse...</span>
            ) : (
              <span className="font-mono-num text-slate-400">Coup #{moveCount + 1}</span>
            )}
          </div>

          {canActNow && (
            <button
              type="button"
              onClick={handleHint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#161F33] hover:bg-slate-800 border border-white/10 text-amber-300 text-xs cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Indice</span>
            </button>
          )}
        </div>

        <div className="frame-walnut w-full aspect-square rounded-2xl p-2.5 sm:p-3.5 border border-amber-200/15">
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full rounded-lg overflow-hidden ring-1 ring-amber-200/20 shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)]">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const isDark = (r + c) % 2 === 1;
                const isSelected = selected?.r === r && selected?.c === c;
                const moveTarget = selectedTargets.find((m) => m.toR === r && m.toC === c);
                const isHintTarget = hintMove?.toR === r && hintMove?.toC === c;
                const canSelect =
                  canActNow &&
                  !lockedPos &&
                  cell?.player === turn &&
                  validMoves.some((m) => m.fromR === r && m.fromC === c);
                const isLast = lastMove?.r === r && lastMove?.c === c;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    className={`relative flex items-center justify-center transition-colors ${
                      isDark
                        ? 'bg-gradient-to-br from-[#5B3721] to-[#432615]'
                        : 'bg-gradient-to-br from-[#F3E4C9] to-[#DFC8A2]'
                    } ${isSelected ? 'ring-2 ring-inset ring-amber-300 brightness-110' : ''} ${
                      isLast && isDark ? 'shadow-[inset_0_0_0_2px_rgba(16,185,129,0.7)]' : ''
                    } ${isHintTarget ? 'ring-2 ring-inset ring-cyan-400' : ''} ${
                      moveTarget || canSelect ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    aria-label={`Case ${r + 1}-${c + 1}`}
                  >
                    {c === 0 && (
                      <span className={`pointer-events-none absolute top-0.5 left-1 text-[9px] font-mono-num font-bold opacity-55 ${isDark ? 'text-amber-100' : 'text-amber-950'}`}>
                        {8 - r}
                      </span>
                    )}
                    {r === 7 && (
                      <span className={`pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-mono-num font-bold opacity-55 ${isDark ? 'text-amber-100' : 'text-amber-950'}`}>
                        {String.fromCharCode(65 + c)}
                      </span>
                    )}

                    {moveTarget && (
                      <span
                        className={`w-4 h-4 rounded-full transition-transform shadow-md ${
                          moveTarget.captured
                            ? 'bg-rose-500/85 ring-4 ring-rose-400/35 scale-110'
                            : 'bg-emerald-400/80 ring-4 ring-emerald-400/25'
                        }`}
                      />
                    )}

                    {cell && (
                      <div
                        className={`relative w-[78%] h-[78%] rounded-full flex items-center justify-center transition-transform duration-150 ${
                          cell.player === 1
                            ? 'bg-gradient-to-b from-[#FCD34D] via-[#D97706] to-[#92400E] shadow-[0_4px_0_#78350F,0_7px_12px_rgba(0,0,0,0.6)] border border-amber-200/80 text-amber-950'
                            : 'bg-gradient-to-b from-[#FB7185] via-[#E11D48] to-[#881337] shadow-[0_4px_0_#4C0519,0_7px_12px_rgba(0,0,0,0.65)] border border-rose-200/70 text-white'
                        } ${isSelected ? 'scale-110 -translate-y-0.5' : ''} ${
                          canSelect && mustCapture ? 'ring-2 ring-amber-200' : ''
                        }`}
                      >
                        {/* Concentric lathe ridges */}
                        <div className="w-[76%] h-[76%] rounded-full border border-black/25 shadow-inner flex items-center justify-center bg-gradient-to-tl from-black/10 to-white/15">
                          <div className="w-[62%] h-[62%] rounded-full border border-white/25 flex items-center justify-center">
                            {cell.king && <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] drop-shadow" />}
                          </div>
                        </div>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
