import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const SIZE = 13;
type Cell = 0 | 1 | 2;
interface GomokuSyncState {
  board: Cell[][];
  lastMove: [number, number] | null;
}

const META = GAMES_CATALOG.find((g) => g.id === 'gomoku')!;
const STAR_POINTS = [
  [3, 3],
  [3, 9],
  [6, 6],
  [9, 3],
  [9, 9],
];

function createBoard(): Cell[][] {
  return Array.from({ length: SIZE }, () => Array<Cell>(SIZE).fill(0));
}

function checkWin(board: Cell[][]): { winner: 1 | 2; line: [number, number][] } | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 5; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === p) {
            line.push([nr, nc]);
          } else break;
        }
        if (line.length === 5) return { winner: p, line };
      }
    }
  }
  return null;
}

function isFull(board: Cell[][]): boolean {
  return board.every((row) => row.every((c) => c !== 0));
}

function evaluatePoint(board: Cell[][], r: number, c: number, player: 1 | 2): number {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  let score = 0;
  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [1, -1]) {
      for (let k = 1; k < 5; k++) {
        const nr = r + dr * k * sign;
        const nc = c + dc * k * sign;
        if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break;
        if (board[nr][nc] === player) count++;
        else {
          if (board[nr][nc] === 0) openEnds++;
          break;
        }
      }
    }
    if (count >= 5) score += 100000;
    else if (count === 4 && openEnds === 2) score += 12000;
    else if (count === 4 && openEnds === 1) score += 2500;
    else if (count === 3 && openEnds === 2) score += 1500;
    else if (count === 3 && openEnds === 1) score += 250;
    else if (count === 2 && openEnds === 2) score += 120;
    else score += count * 12;
  }
  const centerDist = Math.abs(r - 6) + Math.abs(c - 6);
  return score + (12 - centerDist);
}

function pickAiMove(board: Cell[][], difficulty: Difficulty): [number, number] | null {
  const candidates: { r: number; c: number; s: number; off: number; def: number }[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] !== 0) continue;
      const off = evaluatePoint(board, r, c, 2);
      const def = evaluatePoint(board, r, c, 1);
      const combined =
        difficulty === 'easy'
          ? off * 0.65 + def * 0.45 + Math.random() * 160
          : difficulty === 'medium'
          ? off * 0.95 + def * 0.85 + Math.random() * 32
          : off * 1.12 + def * 1.05;
      candidates.push({ r, c, s: combined, off, def });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.s - a.s);
  if (difficulty !== 'extreme') {
    return [candidates[0].r, candidates[0].c];
  }

  // Extreme: 2-ply lookahead on top 10 threat candidates
  const top = candidates.slice(0, 10);
  if (top[0].off >= 100000) return [top[0].r, top[0].c];
  let bestNet = -Infinity;
  let bestPos: [number, number] = [top[0].r, top[0].c];
  const sim = board.map((row) => [...row]);

  for (const cand of top) {
    sim[cand.r][cand.c] = 2;
    let maxOppReply = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (sim[r][c] !== 0) continue;
        const oppOff = evaluatePoint(sim, r, c, 1);
        const oppDef = evaluatePoint(sim, r, c, 2);
        const val = oppOff * 1.1 + oppDef * 0.55;
        if (val > maxOppReply) maxOppReply = val;
      }
    }
    const netScore = cand.s - maxOppReply * 0.72;
    sim[cand.r][cand.c] = 0;
    if (netScore > bestNet) {
      bestNet = netScore;
      bestPos = [cand.r, cand.c];
    }
  }
  return bestPos;
}

export const GomokuGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Cell[][]>(() => createBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastMove, setLastMove] = useState<[number, number] | null>(null);
  const [winLine, setWinLine] = useState<[number, number][]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2 | 'draw', line: [number, number][]) => {
      setWinLine(line);
      if (winner === 'draw') {
        sound.playClick();
        recordGameResult('gomoku', false);
        setResult({ title: 'Goban plein', subtitle: 'Match nul sur le plateau 13×13.', won: false });
      } else {
        const won = mode === 'local' ? true : winner === mySlot;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('gomoku', winner === mySlot);
        setResult({
          title:
            mode === 'ai'
              ? winner === 1
                ? 'Cinq en ligne !'
                : "L'IA aligne cinq pierres"
              : mode === 'online'
              ? winner === mySlot
                ? 'Victoire au Gomoku !'
                : 'Votre adversaire gagne'
              : `Pierres ${winner === 1 ? 'Noires' : 'Blanches'} gagnent !`,
          subtitle: 'Superbe alignement stratégique sur le goban.',
          won,
        });
      }
      setTimeout(() => setPhase('GAME_OVER'), 450);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createBoard();
    setBoard(fresh);
    setTurn(1);
    setLastMove(null);
    setWinLine([]);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { board: fresh, lastMove: null });
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as GomokuSyncState;
        setBoard(parsed.board);
        setLastMove(parsed.lastMove);
        setTurn(room.turn === 2 ? 2 : 1);
        const win = checkWin(parsed.board);
        if (win) finishMatch(win.winner, win.line);
        else if (isFull(parsed.board)) finishMatch('draw', []);
        else if (room.status === 'playing') {
          setWinLine([]);
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const placeStone = useCallback(
    async (r: number, c: number) => {
      if (board[r][c] !== 0) return;
      const next = board.map((row) => [...row]);
      next[r][c] = turn;
      setBoard(next);
      setLastMove([r, c]);
      sound.playMove();

      const win = checkWin(next);
      const full = !win && isFull(next);
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { board: next, lastMove: [r, c] },
          win || full ? turn : nextTurn,
          win ? win.winner : full ? 0 : null
        );
      }

      if (win) {
        finishMatch(win.winner, win.line);
        return;
      }
      if (full) {
        finishMatch('draw', []);
        return;
      }
      setTurn(nextTurn);
    },
    [board, turn, mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || winLine.length > 0) return;
    const timer = setTimeout(() => {
      const mv = pickAiMove(board, difficulty);
      if (mv) placeStone(mv[0], mv[1]);
    }, 450);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, difficulty, winLine.length, placeStone]);

  const canAct =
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
      onlineInitialStateFactory={() => ({ board: createBoard(), lastMove: null })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setBoard(createBoard());
        setTurn(1);
        setLastMove(null);
        setWinLine([]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            Noirs · {mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'}
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-white font-bold' : 'text-slate-400'}>
            Blancs · {mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[490px]">
        <div className="w-full aspect-square frame-walnut rounded-2xl p-2.5 sm:p-3">
          <div className="w-full h-full rounded-lg bg-gradient-to-br from-[#DFB777] via-[#CFA05C] to-[#BA8745] border border-[#6C461B] p-1.5 sm:p-2 shadow-inner">
            <div className="grid grid-cols-13 grid-rows-13 w-full h-full">
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isWin = winLine.some(([wr, wc]) => wr === r && wc === c);
                  const isLast = lastMove?.[0] === r && lastMove?.[1] === c;
                  const isStar = STAR_POINTS.some(([sr, sc]) => sr === r && sc === c);
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => canAct && cell === 0 && placeStone(r, c)}
                      className={`relative flex items-center justify-center ${
                        canAct && cell === 0 ? 'cursor-pointer group' : 'cursor-default'
                      }`}
                      aria-label={`Intersection ${r + 1},${c + 1}`}
                    >
                      {/* Goban grid crosshairs */}
                      <span
                        className="absolute bg-[#3B230B]/70 pointer-events-none"
                        style={{
                          height: '1px',
                          left: c === 0 ? '50%' : '0',
                          right: c === SIZE - 1 ? '50%' : '0',
                          top: '50%',
                        }}
                      />
                      <span
                        className="absolute bg-[#3B230B]/70 pointer-events-none"
                        style={{
                          width: '1px',
                          top: r === 0 ? '50%' : '0',
                          bottom: r === SIZE - 1 ? '50%' : '0',
                          left: '50%',
                        }}
                      />
                      {isStar && cell === 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3B230B] relative z-0 pointer-events-none" />
                      )}
                      {canAct && cell === 0 && (
                        <span
                          className={`hidden group-hover:block w-[74%] h-[74%] rounded-full opacity-40 relative z-10 ${
                            turn === 1 ? 'bg-slate-950' : 'bg-white'
                          }`}
                        />
                      )}
                      {cell !== 0 && (
                        <div
                          className={`relative z-10 w-[84%] h-[84%] rounded-full shadow-[0_3px_5px_rgba(0,0,0,0.55)] flex items-center justify-center ${
                            cell === 1
                              ? 'bg-gradient-to-br from-slate-600 via-slate-900 to-black border border-slate-700'
                              : 'bg-gradient-to-br from-white via-[#F5F2EA] to-[#D4CCBA] border border-stone-400'
                          } ${isWin ? 'ring-2 ring-emerald-400 scale-105' : ''}`}
                        >
                          {isLast && (
                            <span
                              className={`w-2 h-2 rounded-full ${
                                cell === 1 ? 'bg-amber-400' : 'bg-rose-600'
                              }`}
                            />
                          )}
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
