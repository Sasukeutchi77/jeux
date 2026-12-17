import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

// 12 pits: 0..5 = Player 1 (bottom, left->right), 6..11 = Player 2 (top, right->left in counter-clockwise order)
interface AwaleState {
  pits: number[];
  scores: [number, number];
}

const META = GAMES_CATALOG.find((g) => g.id === 'awale')!;

function createInitialState(): AwaleState {
  return {
    pits: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
    scores: [0, 0],
  };
}

function sowAndCapture(state: AwaleState, pitIdx: number, player: 1 | 2): { next: AwaleState; captured: number } | null {
  const seeds = state.pits[pitIdx];
  if (seeds === 0) return null;
  if (player === 1 && (pitIdx < 0 || pitIdx > 5)) return null;
  if (player === 2 && (pitIdx < 6 || pitIdx > 11)) return null;

  const pits = [...state.pits];
  pits[pitIdx] = 0;
  let pos = pitIdx;
  let remaining = seeds;

  while (remaining > 0) {
    pos = (pos + 1) % 12;
    if (pos === pitIdx) continue; // skip starting pit on full lap
    pits[pos]++;
    remaining--;
  }

  let captured = 0;
  const oppStart = player === 1 ? 6 : 0;
  const oppEnd = player === 1 ? 11 : 5;
  let check = pos;
  const capturedPits = [...pits];

  while (check >= oppStart && check <= oppEnd && (capturedPits[check] === 2 || capturedPits[check] === 3)) {
    captured += capturedPits[check];
    capturedPits[check] = 0;
    check = (check - 1 + 12) % 12;
  }

  // Starvation rule: if capture would leave opponent with 0 seeds, do not capture
  let oppTotal = 0;
  for (let i = oppStart; i <= oppEnd; i++) oppTotal += capturedPits[i];
  const finalPits = oppTotal === 0 && captured > 0 ? pits : capturedPits;
  const finalCaptured = oppTotal === 0 && captured > 0 ? 0 : captured;

  const scores: [number, number] = [...state.scores] as [number, number];
  scores[player - 1] += finalCaptured;

  return { next: { pits: finalPits, scores }, captured: finalCaptured };
}

function getValidPits(state: AwaleState, player: 1 | 2): number[] {
  const start = player === 1 ? 0 : 6;
  const list: number[] = [];
  for (let i = start; i < start + 6; i++) {
    if (state.pits[i] > 0) list.push(i);
  }
  return list;
}

function minimaxAwale(st: AwaleState, depth: number, alpha: number, beta: number, player: 1 | 2): number {
  const valid = getValidPits(st, player);
  const totalLeft = st.pits.reduce((a, b) => a + b, 0);
  if (st.scores[1] >= 25) return 10000 + depth * 10;
  if (st.scores[0] >= 25) return -10000 - depth * 10;
  if (totalLeft <= 1 || valid.length === 0) {
    const rem1 = st.pits.slice(0, 6).reduce((a, b) => a + b, 0);
    const rem2 = st.pits.slice(6, 12).reduce((a, b) => a + b, 0);
    const s1 = st.scores[0] + (valid.length === 0 ? rem1 : 0);
    const s2 = st.scores[1] + (valid.length === 0 ? rem2 : 0);
    return (s2 - s1) * 50;
  }
  if (depth <= 0) {
    const seeds2 = st.pits.slice(6, 12).reduce((a, b) => a + b, 0);
    const seeds1 = st.pits.slice(0, 6).reduce((a, b) => a + b, 0);
    return (st.scores[1] - st.scores[0]) * 12 + (seeds2 - seeds1);
  }

  const maximizing = player === 2;
  const opp: 1 | 2 = player === 1 ? 2 : 1;
  let best = maximizing ? -Infinity : Infinity;
  for (const p of valid) {
    const res = sowAndCapture(st, p, player);
    if (!res) continue;
    const val = minimaxAwale(res.next, depth - 1, alpha, beta, opp);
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

export const AwaleGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [state, setState] = useState<AwaleState>(() => createInitialState());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastPit, setLastPit] = useState<number | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const finishMatch = useCallback(
    (finalState: AwaleState) => {
      const [s1, s2] = finalState.scores;
      const myPerspective = mode === 'online' && onlineSession ? onlineSession.mySlot : 1;
      const myScore = myPerspective === 1 ? s1 : s2;
      const oppScore = myPerspective === 1 ? s2 : s1;
      const won = mode === 'local' ? s1 !== s2 : myScore > oppScore;

      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('awale', myScore > oppScore, myScore);

      setResult({
        title:
          s1 === s2
            ? 'Égalité !'
            : mode === 'local'
            ? s1 > s2
              ? 'Joueur 1 gagne !'
              : 'Joueur 2 gagne !'
            : myScore > oppScore
            ? 'Victoire à l’Awalé !'
            : "L'adversaire l'emporte",
        subtitle: `Graines capturées : Sud ${s1} — ${s2} Nord`,
        won,
        score: myScore,
        scoreLabel: 'Graines capturées',
      });
      setPhase('GAME_OVER');
    },
    [mode, onlineSession]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
    setTurn(1);
    setLastPit(null);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase room updates when playing online
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as AwaleState;
          setState(parsed);
          setTurn((room.turn === 2 ? 2 : 1));
          if (room.status === 'finished' || parsed.scores[0] >= 25 || parsed.scores[1] >= 25) {
            finishMatch(parsed);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore malformed state
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const executePit = useCallback(
    async (pitIdx: number) => {
      const res = sowAndCapture(state, pitIdx, turn);
      if (!res) return;

      if (res.captured > 0) sound.playCapture();
      else sound.playMove();

      setLastPit(pitIdx);
      let nextState = res.next;
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      const oppValid = getValidPits(nextState, nextTurn);
      const totalLeft = nextState.pits.reduce((a, b) => a + b, 0);
      const isOver =
        nextState.scores[0] >= 25 ||
        nextState.scores[1] >= 25 ||
        totalLeft <= 1 ||
        oppValid.length === 0;

      if (isOver && oppValid.length === 0) {
        // Remaining seeds go to player who still has seeds
        const rem1 = nextState.pits.slice(0, 6).reduce((a, b) => a + b, 0);
        const rem2 = nextState.pits.slice(6, 12).reduce((a, b) => a + b, 0);
        nextState = {
          pits: Array(12).fill(0),
          scores: [nextState.scores[0] + rem1, nextState.scores[1] + rem2],
        };
      }

      setState(nextState);

      if (mode === 'online' && onlineSession) {
        const winner = isOver
          ? nextState.scores[0] >= nextState.scores[1]
            ? 1
            : 2
          : null;
        await pushOnlineMove(onlineSession.room.code, nextState, nextTurn, winner);
      }

      if (isOver) {
        finishMatch(nextState);
      } else {
        setTurn(nextTurn);
      }
    },
    [state, turn, mode, onlineSession, finishMatch]
  );

  // AI Turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    const valid = getValidPits(state, 2);
    if (valid.length === 0) return;

    const timer = setTimeout(() => {
      let chosen = valid[0];
      if (difficulty === 'easy') {
        chosen = valid[Math.floor(Math.random() * valid.length)];
      } else if (difficulty === 'medium') {
        let bestGain = -1;
        for (const p of valid) {
          const sim = sowAndCapture(state, p, 2);
          const g = (sim?.captured ?? 0) + Math.random() * 0.4;
          if (g > bestGain) {
            bestGain = g;
            chosen = p;
          }
        }
      } else {
        const depth = difficulty === 'extreme' ? 4 : 2;
        let bestScore = -Infinity;
        for (const p of valid) {
          const sim = sowAndCapture(state, p, 2);
          if (!sim) continue;
          const sc = minimaxAwale(sim.next, depth, -Infinity, Infinity, 1);
          if (sc > bestScore) {
            bestScore = sc;
            chosen = p;
          }
        }
      }
      executePit(chosen);
    }, 550);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, state, difficulty, executePit]);

  const mySlot = mode === 'online' && onlineSession ? onlineSession.mySlot : 1;
  const canInteract =
    phase === 'PLAYING' &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const renderSeeds = (count: number) => {
    const shown = Math.min(count, 12);
    return (
      <div className="flex flex-wrap items-center justify-center gap-[3px] max-w-[74%]">
        {Array.from({ length: shown }).map((_, i) => (
          <span
            key={i}
            className="w-2.5 h-2 sm:w-3 sm:h-2.5 rounded-full bg-gradient-to-br from-[#EAE0AC] via-[#B4A05A] to-[#6B5B28] border border-black/35 shadow-[0_1.5px_2px_rgba(0,0,0,0.65)]"
            style={{ transform: `rotate(${(i * 47) % 180}deg)` }}
          />
        ))}
      </div>
    );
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
      onlineInitialStateFactory={createInitialState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitialState());
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            Sud : {state.scores[0]}
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
            Nord : {state.scores[1]}
          </span>
        </div>
      }
    >
      <div className="w-full max-w-4xl flex flex-col items-center gap-4">
        <div className="text-xs md:text-sm font-medium text-slate-300">
          {mode === 'online'
            ? turn === mySlot
              ? 'C’est à votre tour de semer !'
              : 'En attente du coup adverse...'
            : mode === 'ai' && turn === 2
            ? "L'IA sème ses graines..."
            : `Tour du Joueur ${turn === 1 ? 'Sud (Bas)' : 'Nord (Haut)'}`}
        </div>

        {/* Carved Wood Mancala Board with Left & Right Granaries */}
        <div className="wood-carved-board w-full rounded-[32px] border-2 border-amber-200/15 p-3.5 sm:p-6 flex items-stretch gap-3 sm:gap-5">
          {/* Nord Capture Granary (Left) */}
          <div className="hidden sm:flex w-16 md:w-20 rounded-full mancala-pit border border-amber-700/30 flex-col items-center justify-between py-4 px-2 shrink-0">
            <span className="text-[10px] font-semibold text-emerald-300/80">Nord</span>
            {renderSeeds(Math.min(12, state.scores[1]))}
            <span className="font-mono-num text-sm font-bold text-amber-100">{state.scores[1]}</span>
          </div>

          <div className="flex-1 space-y-3 sm:space-y-4">
            {/* Mobile Nord/Sud Score Header */}
            <div className="flex sm:hidden items-center justify-between text-[11px] font-mono-num px-1">
              <span className="text-emerald-300 font-semibold">Nord (Haut) · {state.scores[1]} graines</span>
              <span className="text-amber-300 font-semibold">Sud (Bas) · {state.scores[0]} graines</span>
            </div>

            {/* Top Row (Player 2 pits: 11 down to 6) */}
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3.5">
              {[11, 10, 9, 8, 7, 6].map((idx) => {
                const count = state.pits[idx];
                const playable = canInteract && turn === 2 && count > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!playable}
                    onClick={() => playable && executePit(idx)}
                    className={`mancala-pit aspect-square rounded-full border-2 flex flex-col items-center justify-center gap-1 transition-transform ${
                      playable
                        ? 'border-emerald-400/90 hover:scale-105 cursor-pointer shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                        : lastPit === idx
                        ? 'border-amber-400/75'
                        : 'border-amber-800/35 cursor-default'
                    }`}
                  >
                    {renderSeeds(count)}
                    <span className="font-mono-num text-xs font-bold text-amber-100 drop-shadow">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-[2px] rounded-full bg-gradient-to-r from-transparent via-amber-950/80 to-transparent border-b border-amber-200/10" />

            {/* Bottom Row (Player 1 pits: 0 up to 5) */}
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3.5">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const count = state.pits[idx];
                const playable = canInteract && turn === 1 && count > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!playable}
                    onClick={() => playable && executePit(idx)}
                    className={`mancala-pit aspect-square rounded-full border-2 flex flex-col items-center justify-center gap-1 transition-transform ${
                      playable
                        ? 'border-amber-400/90 hover:scale-105 cursor-pointer shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                        : lastPit === idx
                        ? 'border-emerald-400/75'
                        : 'border-amber-800/35 cursor-default'
                    }`}
                  >
                    {renderSeeds(count)}
                    <span className="font-mono-num text-xs font-bold text-amber-100 drop-shadow">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sud Capture Granary (Right) */}
          <div className="hidden sm:flex w-16 md:w-20 rounded-full mancala-pit border border-amber-700/30 flex-col items-center justify-between py-4 px-2 shrink-0">
            <span className="text-[10px] font-semibold text-amber-300/80">Sud</span>
            {renderSeeds(Math.min(12, state.scores[0]))}
            <span className="font-mono-num text-sm font-bold text-amber-100">{state.scores[0]}</span>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
