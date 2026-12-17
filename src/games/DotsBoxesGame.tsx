import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const N = 4; // 4x4 boxes -> 5x5 dots
type Owner = 0 | 1 | 2;
interface DotsState {
  hLines: Owner[][]; // (N+1) x N
  vLines: Owner[][]; // N x (N+1)
  boxes: Owner[][]; // N x N
}

const META = GAMES_CATALOG.find((g) => g.id === 'dotsboxes')!;

function createEmptyState(): DotsState {
  return {
    hLines: Array.from({ length: N + 1 }, () => Array<Owner>(N).fill(0)),
    vLines: Array.from({ length: N }, () => Array<Owner>(N + 1).fill(0)),
    boxes: Array.from({ length: N }, () => Array<Owner>(N).fill(0)),
  };
}

function countBoxSides(st: DotsState, r: number, c: number): number {
  let s = 0;
  if (st.hLines[r][c] !== 0) s++;
  if (st.hLines[r + 1][c] !== 0) s++;
  if (st.vLines[r][c] !== 0) s++;
  if (st.vLines[r][c + 1] !== 0) s++;
  return s;
}

function applyEdge(
  st: DotsState,
  type: 'h' | 'v',
  r: number,
  c: number,
  player: 1 | 2
): { next: DotsState; claimed: number } {
  const next: DotsState = {
    hLines: st.hLines.map((row) => [...row]),
    vLines: st.vLines.map((row) => [...row]),
    boxes: st.boxes.map((row) => [...row]),
  };
  if (type === 'h') next.hLines[r][c] = player;
  else next.vLines[r][c] = player;

  let claimed = 0;
  for (let br = 0; br < N; br++) {
    for (let bc = 0; bc < N; bc++) {
      if (next.boxes[br][bc] === 0 && countBoxSides(next, br, bc) === 4) {
        next.boxes[br][bc] = player;
        claimed++;
      }
    }
  }
  return { next, claimed };
}

function simulateChainCount(st: DotsState): number {
  const cur: DotsState = {
    hLines: st.hLines.map((row) => [...row]),
    vLines: st.vLines.map((row) => [...row]),
    boxes: st.boxes.map((row) => [...row]),
  };
  let count = 0;
  let progress = true;
  while (progress) {
    progress = false;
    for (let br = 0; br < N; br++) {
      for (let bc = 0; bc < N; bc++) {
        if (cur.boxes[br][bc] === 0 && countBoxSides(cur, br, bc) === 3) {
          if (cur.hLines[br][bc] === 0) cur.hLines[br][bc] = 1;
          else if (cur.hLines[br + 1][bc] === 0) cur.hLines[br + 1][bc] = 1;
          else if (cur.vLines[br][bc] === 0) cur.vLines[br][bc] = 1;
          else if (cur.vLines[br][bc + 1] === 0) cur.vLines[br][bc + 1] = 1;
          cur.boxes[br][bc] = 1;
          count++;
          progress = true;
        }
      }
    }
  }
  return count;
}

function pickAiEdge(st: DotsState, difficulty: Difficulty): { type: 'h' | 'v'; r: number; c: number } | null {
  const moves: {
    type: 'h' | 'v';
    r: number;
    c: number;
    claimed: number;
    createsThird: boolean;
    nextState: DotsState;
  }[] = [];
  for (let r = 0; r <= N; r++) {
    for (let c = 0; c < N; c++) {
      if (st.hLines[r][c] === 0) {
        const { next, claimed } = applyEdge(st, 'h', r, c, 2);
        let createsThird = false;
        for (let br = 0; br < N; br++) {
          for (let bc = 0; bc < N; bc++) {
            if (next.boxes[br][bc] === 0 && countBoxSides(next, br, bc) === 3) createsThird = true;
          }
        }
        moves.push({ type: 'h', r, c, claimed, createsThird, nextState: next });
      }
    }
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c <= N; c++) {
      if (st.vLines[r][c] === 0) {
        const { next, claimed } = applyEdge(st, 'v', r, c, 2);
        let createsThird = false;
        for (let br = 0; br < N; br++) {
          for (let bc = 0; bc < N; bc++) {
            if (next.boxes[br][bc] === 0 && countBoxSides(next, br, bc) === 3) createsThird = true;
          }
        }
        moves.push({ type: 'v', r, c, claimed, createsThird, nextState: next });
      }
    }
  }
  if (moves.length === 0) return null;
  const scoring = moves.filter((m) => m.claimed > 0);

  if (difficulty === 'easy') {
    if (scoring.length > 0 && Math.random() < 0.45) return scoring[0];
    return moves[Math.floor(Math.random() * moves.length)];
  }
  if (scoring.length > 0) {
    scoring.sort((a, b) => b.claimed - a.claimed);
    return scoring[0];
  }

  const safe = moves.filter((m) => !m.createsThird);
  if (safe.length > 0) {
    if (difficulty === 'extreme') {
      safe.sort((a, b) => {
        const da = Math.abs(a.r - N / 2) + Math.abs(a.c - N / 2);
        const db = Math.abs(b.r - N / 2) + Math.abs(b.c - N / 2);
        return da - db;
      });
      return safe[0];
    }
    return safe[Math.floor(Math.random() * safe.length)];
  }

  if (difficulty === 'medium') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Hard & Extreme: minimize chain length handed to opponent
  let best = moves[0];
  let minGive = Infinity;
  for (const m of moves) {
    const oppChain = simulateChainCount(m.nextState);
    if (oppChain < minGive) {
      minGive = oppChain;
      best = m;
    }
  }
  return best;
}

export const DotsBoxesGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<DotsState>(() => createEmptyState());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const p1Score = board.boxes.flat().filter((b) => b === 1).length;
  const p2Score = board.boxes.flat().filter((b) => b === 2).length;

  const checkFinished = useCallback(
    (st: DotsState) => {
      const b1 = st.boxes.flat().filter((b) => b === 1).length;
      const b2 = st.boxes.flat().filter((b) => b === 2).length;
      if (b1 + b2 < N * N) return false;
      const winner: 1 | 2 | 'draw' = b1 > b2 ? 1 : b2 > b1 ? 2 : 'draw';
      if (winner === 'draw') {
        sound.playClick();
        recordGameResult('dotsboxes', false);
        setResult({ title: 'Égalité parfaite', subtitle: `${b1} carrés chacun.`, won: false });
      } else {
        const won = mode === 'local' ? true : winner === mySlot;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('dotsboxes', winner === mySlot);
        setResult({
          title:
            mode === 'ai'
              ? winner === 1
                ? 'Territoire conquis !'
                : "L'IA remporte plus de carrés"
              : mode === 'online'
              ? winner === mySlot
                ? 'Victoire à la Pipopipette !'
                : 'Votre adversaire l’emporte'
              : `Joueur ${winner} gagne !`,
          subtitle: `Score final : ${b1} à ${b2}.`,
          won,
        });
      }
      setTimeout(() => setPhase('GAME_OVER'), 420);
      return true;
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createEmptyState();
    setBoard(fresh);
    setTurn(1);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as DotsState;
        setBoard(parsed);
        setTurn(room.turn === 2 ? 2 : 1);
        const done = checkFinished(parsed);
        if (!done && room.status === 'playing') setPhase('PLAYING');
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, checkFinished]);

  const handleEdge = useCallback(
    async (type: 'h' | 'v', r: number, c: number) => {
      if ((type === 'h' && board.hLines[r][c] !== 0) || (type === 'v' && board.vLines[r][c] !== 0)) return;
      const { next, claimed } = applyEdge(board, type, r, c, turn);
      setBoard(next);
      if (claimed > 0) sound.playCapture();
      else sound.playMove();

      const nextTurn: 1 | 2 = claimed > 0 ? turn : turn === 1 ? 2 : 1;
      const b1 = next.boxes.flat().filter((b) => b === 1).length;
      const b2 = next.boxes.flat().filter((b) => b === 2).length;
      const allDone = b1 + b2 === N * N;

      if (mode === 'online' && onlineSession) {
        const winSlot = allDone ? (b1 > b2 ? 1 : b2 > b1 ? 2 : 0) : null;
        await pushOnlineMove(onlineSession.room.code, next, nextTurn, winSlot);
      }

      if (!checkFinished(next)) {
        setTurn(nextTurn);
      }
    },
    [board, turn, mode, onlineSession, checkFinished]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    if (p1Score + p2Score >= N * N) return;
    const timer = setTimeout(() => {
      const mv = pickAiEdge(board, difficulty);
      if (mv) handleEdge(mv.type, mv.r, mv.c);
    }, 440);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, difficulty, p1Score, p2Score, handleEdge]);

  const canAct =
    phase === 'PLAYING' &&
    p1Score + p2Score < N * N &&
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
      onlineInitialStateFactory={() => createEmptyState()}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setBoard(createEmptyState());
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            {mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'} : {p1Score}
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-sky-300 font-bold' : 'text-slate-400'}>
            {mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'} : {p2Score}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[400px]">
        <div className="w-full aspect-square frame-mahogany rounded-2xl p-3">
          <div className="w-full h-full rounded-xl bg-[#0C1728] border border-white/10 p-4 flex flex-col justify-between shadow-inner">
            {Array.from({ length: N * 2 + 1 }).map((_, rowIdx) => {
              const isDotRow = rowIdx % 2 === 0;
              const r = Math.floor(rowIdx / 2);
              return (
                <div
                  key={rowIdx}
                  className={`flex items-center justify-between ${isDotRow ? 'h-4' : 'flex-1'}`}
                >
                  {Array.from({ length: N * 2 + 1 }).map((__, colIdx) => {
                    const isDotCol = colIdx % 2 === 0;
                    const c = Math.floor(colIdx / 2);

                    if (isDotRow && isDotCol) {
                      return (
                        <div
                          key={colIdx}
                          className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-amber-100 to-amber-500 border border-amber-800/50 shadow shrink-0 z-10"
                        />
                      );
                    }
                    if (isDotRow && !isDotCol) {
                      const owner = board.hLines[r][c];
                      return (
                        <button
                          key={colIdx}
                          type="button"
                          onClick={() => canAct && owner === 0 && handleEdge('h', r, c)}
                          disabled={!canAct || owner !== 0}
                          className={`flex-1 h-5 mx-0.5 flex items-center justify-center ${
                            canAct && owner === 0 ? 'cursor-pointer group' : 'cursor-default'
                          }`}
                          aria-label={`Trait horizontal ${r},${c}`}
                        >
                          <span
                            className={`w-full h-2 rounded-full transition-all ${
                              owner === 1
                                ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                                : owner === 2
                                ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]'
                                : 'bg-white/10 group-hover:bg-amber-300/65'
                            }`}
                          />
                        </button>
                      );
                    }
                    if (!isDotRow && isDotCol) {
                      const owner = board.vLines[r][c];
                      return (
                        <button
                          key={colIdx}
                          type="button"
                          onClick={() => canAct && owner === 0 && handleEdge('v', r, c)}
                          disabled={!canAct || owner !== 0}
                          className={`w-3.5 h-full py-0.5 flex items-center justify-center shrink-0 ${
                            canAct && owner === 0 ? 'cursor-pointer group' : 'cursor-default'
                          }`}
                          aria-label={`Trait vertical ${r},${c}`}
                        >
                          <span
                            className={`h-full w-2 rounded-full transition-all ${
                              owner === 1
                                ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                                : owner === 2
                                ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]'
                                : 'bg-white/10 group-hover:bg-amber-300/65'
                            }`}
                          />
                        </button>
                      );
                    }
                    const boxOwner = board.boxes[r][c];
                    return (
                      <div
                        key={colIdx}
                        className={`flex-1 h-full m-1 rounded-lg flex items-center justify-center font-display font-black text-lg transition-all ${
                          boxOwner === 1
                            ? 'bg-rose-500/25 border border-rose-400/50 text-rose-300'
                            : boxOwner === 2
                            ? 'bg-sky-500/25 border border-sky-400/50 text-sky-300'
                            : 'bg-transparent'
                        }`}
                      >
                        {boxOwner === 1 ? 'J1' : boxOwner === 2 ? (mode === 'ai' ? 'IA' : 'J2') : ''}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          {canAct ? 'Tracez un segment · Fermer un carré offre un tour bonus' : 'Tour de votre adversaire...'}
        </div>
      </div>
    </GameShell>
  );
};
