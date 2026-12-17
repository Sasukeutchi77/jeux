import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Cell = 0 | 1 | 2;
interface TicSyncState {
  board: Cell[];
  lastIdx: number | null;
}

const META = GAMES_CATALOG.find((g) => g.id === 'tictactoe')!;
const LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Cell[]): { winner: 1 | 2; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] !== 0 && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

function minimax(board: Cell[], depth: number, isMax: boolean): number {
  const win = checkWinner(board);
  if (win) return win.winner === 2 ? 10 - depth : depth - 10;
  if (board.every((c) => c !== 0)) return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === 0) {
        board[i] = 2;
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = 0;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === 0) {
        board[i] = 1;
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = 0;
      }
    }
    return best;
  }
}

function pickAiMove(board: Cell[], difficulty: Difficulty): number {
  const empty = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;
  const blunderRate =
    difficulty === 'easy' ? 0.7 : difficulty === 'medium' ? 0.35 : difficulty === 'hard' ? 0.12 : 0;
  if (Math.random() < blunderRate) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  let bestScore = -Infinity;
  let bestMove = empty[0];
  for (const idx of empty) {
    board[idx] = 2;
    const score = minimax(board, 0, false);
    board[idx] = 0;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

export const TicTacToeGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Cell[]>(() => Array<Cell>(9).fill(0));
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastIdx, setLastIdx] = useState<number | null>(null);
  const [winLine, setWinLine] = useState<number[]>([]);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishGame = useCallback(
    (winner: 1 | 2 | 'draw', line: number[]) => {
      setWinLine(line);
      if (winner === 'draw') {
        sound.playClick();
        recordGameResult('tictactoe', false);
        setResult({
          title: 'Match nul',
          subtitle: 'La grille 3×3 est complète sans vainqueur.',
          won: false,
        });
      } else {
        const won = mode === 'local' ? true : winner === mySlot;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('tictactoe', winner === mySlot);
        setScores((prev) => [prev[0] + (winner === 1 ? 1 : 0), prev[1] + (winner === 2 ? 1 : 0)]);
        setResult({
          title:
            mode === 'ai'
              ? winner === 1
                ? 'Victoire !'
                : "L'IA gagne la manche"
              : mode === 'online'
              ? winner === mySlot
                ? 'Victoire en ligne !'
                : 'Votre adversaire gagne'
              : `Joueur ${winner} (${winner === 1 ? 'X' : 'O'}) gagne !`,
          subtitle: 'Trois symboles alignés sur le damier.',
          won,
        });
      }
      setTimeout(() => setPhase('GAME_OVER'), 380);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const empty = Array<Cell>(9).fill(0);
    setBoard(empty);
    setTurn(1);
    setLastIdx(null);
    setWinLine([]);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { board: empty, lastIdx: null });
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as TicSyncState;
        setBoard(parsed.board);
        setLastIdx(parsed.lastIdx);
        setTurn(room.turn === 2 ? 2 : 1);
        const win = checkWinner(parsed.board);
        if (win) finishGame(win.winner, win.line);
        else if (parsed.board.every((c) => c !== 0)) finishGame('draw', []);
        else if (room.status === 'playing') {
          setWinLine([]);
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishGame]);

  const makeMove = useCallback(
    async (idx: number) => {
      if (board[idx] !== 0) return;
      const next = [...board];
      next[idx] = turn;
      setBoard(next);
      setLastIdx(idx);
      sound.playMove();

      const win = checkWinner(next);
      const draw = !win && next.every((c) => c !== 0);
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { board: next, lastIdx: idx },
          win || draw ? turn : nextTurn,
          win ? win.winner : draw ? 0 : null
        );
      }

      if (win) {
        finishGame(win.winner, win.line);
        return;
      }
      if (draw) {
        finishGame('draw', []);
        return;
      }
      setTurn(nextTurn);
    },
    [board, turn, mode, onlineSession, finishGame]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || winLine.length > 0) return;
    const timer = setTimeout(() => {
      const idx = pickAiMove([...board], difficulty);
      if (idx !== -1) makeMove(idx);
    }, 420);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, difficulty, winLine.length, makeMove]);

  const canPlay =
    phase === 'PLAYING' &&
    winLine.length === 0 &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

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
      onlineInitialStateFactory={() => ({ board: Array<Cell>(9).fill(0), lastIdx: null })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setBoard(Array<Cell>(9).fill(0));
        setTurn(1);
        setLastIdx(null);
        setWinLine([]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-sky-300 font-bold' : 'text-slate-400'}>
            X · {mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'} ({scores[0]})
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            O · {mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'} ({scores[1]})
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[380px]">
        <div className="w-full aspect-square frame-mahogany rounded-2xl p-3">
          <div className="w-full h-full rounded-xl bg-[#0D1626] border border-white/10 p-3 grid grid-cols-3 grid-rows-3 gap-3 shadow-inner">
            {board.map((cell, idx) => {
              const isWinCell = winLine.includes(idx);
              const isLast = lastIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => canPlay && cell === 0 && makeMove(idx)}
                  disabled={!canPlay || cell !== 0}
                  className={`rounded-xl flex items-center justify-center transition-all border ${
                    isWinCell
                      ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                      : isLast
                      ? 'bg-[#1B2A44] border-amber-400/50'
                      : 'bg-[#141F35] border-white/10 hover:bg-[#1B2945]'
                  } ${canPlay && cell === 0 ? 'cursor-pointer' : 'cursor-default'}`}
                  aria-label={`Case ${idx + 1}`}
                >
                  {cell === 1 && (
                    <svg viewBox="0 0 64 64" className="w-[62%] h-[62%] animate-token-drop drop-shadow-[0_3px_6px_rgba(56,189,248,0.45)]">
                      <line x1="14" y1="14" x2="50" y2="50" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
                      <line x1="50" y1="14" x2="14" y2="50" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
                    </svg>
                  )}
                  {cell === 2 && (
                    <svg viewBox="0 0 64 64" className="w-[62%] h-[62%] animate-token-drop drop-shadow-[0_3px_6px_rgba(245,158,11,0.45)]">
                      <circle cx="32" cy="32" r="19" fill="none" stroke="#F59E0B" strokeWidth="10" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          {canPlay ? `À vous de jouer (${turn === 1 ? 'X' : 'O'})` : 'En attente du coup adverse...'}
        </div>
      </div>
    </GameShell>
  );
};
