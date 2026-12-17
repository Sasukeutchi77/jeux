import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Sign = 'rock' | 'paper' | 'scissors';

interface RpsSyncState {
  picks: [Sign | null, Sign | null];
  lastReveal: [Sign, Sign] | null;
  scores: [number, number];
  banner: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'rps')!;
const TARGET_WINS = 5;

const SIGNS: { id: Sign; label: string; beats: Sign; color: string; svg: React.ReactNode }[] = [
  {
    id: 'rock',
    label: 'Pierre',
    beats: 'scissors',
    color: 'from-slate-500 to-slate-700 border-slate-300/60',
    svg: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <path d="M12 28C10 21 14 13 24 12C33 11 38 18 37 27C36 33 30 37 22 37C16 37 13 33 12 28Z" fill="#CBD5E1" stroke="#334155" strokeWidth="2.2" />
        <path d="M18 19L23 17M28 24L32 22" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'paper',
    label: 'Feuille',
    beats: 'rock',
    color: 'from-emerald-500 to-emerald-700 border-emerald-200/70',
    svg: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <rect x="12" y="9" width="24" height="30" rx="4" fill="#FAF6EC" stroke="#065F46" strokeWidth="2.2" />
        <line x1="17" y1="17" x2="31" y2="17" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="17" y1="24" x2="31" y2="24" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="17" y1="31" x2="26" y2="31" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'scissors',
    label: 'Ciseaux',
    beats: 'paper',
    color: 'from-amber-500 to-orange-600 border-amber-200/70',
    svg: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <circle cx="15" cy="33" r="5" fill="#FDE68A" stroke="#78350F" strokeWidth="2" />
        <circle cx="33" cy="33" r="5" fill="#FDE68A" stroke="#78350F" strokeWidth="2" />
        <line x1="17" y1="29" x2="31" y2="11" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="31" y1="29" x2="17" y2="11" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

function createInitRps(): RpsSyncState {
  return {
    picks: [null, null],
    lastReveal: null,
    scores: [0, 0],
    banner: 'Choisissez Pierre, Feuille ou Ciseaux !',
  };
}

function judgeRound(a: Sign, b: Sign): 0 | 1 | 2 {
  if (a === b) return 0;
  const def = SIGNS.find((s) => s.id === a)!;
  return def.beats === b ? 1 : 2;
}

export const RpsGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<RpsSyncState>(() => createInitRps());
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);
  const playerHistoryRef = useRef<Sign[]>([]);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (scores: [number, number]) => {
      const winner: 1 | 2 = scores[0] >= TARGET_WINS ? 1 : 2;
      const won = winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('rps', won, mySlot === 1 ? scores[0] : scores[1]);
      setResult({
        title: won ? 'Champion de Chifoumi !' : "L'adversaire atteint 5 points",
        subtitle: `Score final : ${scores[0]} à ${scores[1]}.`,
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 500);
    },
    [mySlot]
  );

  const resetGame = useCallback(async () => {
    playerHistoryRef.current = [];
    const fresh = createInitRps();
    setState(fresh);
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
        const parsed = JSON.parse(room.stateJson) as RpsSyncState;
        setState(parsed);
        if (parsed.scores[0] >= TARGET_WINS || parsed.scores[1] >= TARGET_WINS) {
          finishMatch(parsed.scores);
        } else if (room.status === 'playing') {
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const chooseSign = async (sign: Sign) => {
    if (phase !== 'PLAYING') return;

    if (mode === 'ai') {
      const counterOf = (s: Sign): Sign => (s === 'rock' ? 'paper' : s === 'paper' ? 'scissors' : 'rock');
      const hist = playerHistoryRef.current;
      let aiSign: Sign = SIGNS[Math.floor(Math.random() * 3)].id;

      if (difficulty === 'easy' && Math.random() < 0.35) {
        // Slightly favors letting player win
        aiSign = SIGNS.find((s) => s.id === sign)!.beats;
      } else if ((difficulty === 'hard' || difficulty === 'extreme') && hist.length > 0) {
        const readChance = difficulty === 'extreme' ? 0.62 : 0.44;
        if (Math.random() < readChance) {
          const counts: Record<Sign, number> = { rock: 0, paper: 0, scissors: 0 };
          for (const h of hist.slice(-5)) counts[h]++;
          const likely = (['rock', 'paper', 'scissors'] as Sign[]).reduce((a, b) =>
            counts[a] >= counts[b] ? a : b
          );
          aiSign = counterOf(hist.length >= 2 && hist[hist.length - 1] === hist[hist.length - 2] ? hist[hist.length - 1] : likely);
        }
      }

      playerHistoryRef.current = [...hist, sign].slice(-10);
      const outcome = judgeRound(sign, aiSign);
      const nextScores: [number, number] = [...state.scores];
      let banner = 'Égalité sur cette manche !';
      if (outcome === 1) {
        nextScores[0]++;
        banner = 'Point pour vous !';
        sound.playCapture();
      } else if (outcome === 2) {
        nextScores[1]++;
        banner = "Point pour l'IA.";
        sound.playError();
      } else {
        sound.playClick();
      }
      setState({ picks: [null, null], lastReveal: [sign, aiSign], scores: nextScores, banner });
      if (nextScores[0] >= TARGET_WINS || nextScores[1] >= TARGET_WINS) {
        finishMatch(nextScores);
      }
      return;
    }

    const idx = mySlot - 1;
    if (state.picks[idx] !== null) return;
    sound.playClick();
    const nextPicks: [Sign | null, Sign | null] = [...state.picks];
    nextPicks[idx] = sign;

    let nextState: RpsSyncState;
    let ended = false;
    if (nextPicks[0] && nextPicks[1]) {
      const outcome = judgeRound(nextPicks[0], nextPicks[1]);
      const nextScores: [number, number] = [...state.scores];
      let banner = 'Égalité !';
      if (outcome === 1) {
        nextScores[0]++;
        banner = 'Joueur 1 remporte la manche !';
      } else if (outcome === 2) {
        nextScores[1]++;
        banner = 'Joueur 2 remporte la manche !';
      }
      ended = nextScores[0] >= TARGET_WINS || nextScores[1] >= TARGET_WINS;
      nextState = {
        picks: [null, null],
        lastReveal: [nextPicks[0], nextPicks[1]],
        scores: nextScores,
        banner,
      };
    } else {
      nextState = {
        ...state,
        picks: nextPicks,
        banner: 'Signe verrouillé — en attente de votre adversaire...',
      };
    }

    setState(nextState);
    if (onlineSession) {
      const winSlot = ended ? (nextState.scores[0] >= TARGET_WINS ? 1 : 2) : null;
      await pushOnlineMove(onlineSession.room.code, nextState, mySlot === 1 ? 2 : 1, winSlot);
    }
    if (ended) finishMatch(nextState.scores);
  };

  const myIdx = mySlot - 1;
  const oppIdx = mySlot === 1 ? 1 : 0;
  const locked = mode === 'online' && state.picks[myIdx] !== null;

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
      onlineInitialStateFactory={() => createInitRps()}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitRps());
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-emerald-300 font-bold">Vous : {state.scores[myIdx]}/{TARGET_WINS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300 font-bold">Adv. : {state.scores[oppIdx]}/{TARGET_WINS}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-5 w-full max-w-[520px]">
        <div className="w-full frame-mahogany rounded-3xl p-3">
          <div className="w-full rounded-2xl table-felt-green p-5 flex flex-col items-center gap-5">
            <div className="flex items-center justify-center gap-6">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-emerald-100/80 font-mono-num">Vous</span>
                <div className="w-24 h-24 rounded-2xl bg-black/30 border border-white/15 flex items-center justify-center">
                  {state.lastReveal
                    ? SIGNS.find((s) => s.id === state.lastReveal![myIdx])?.svg
                    : <span className="text-xs text-white/35">?</span>}
                </div>
              </div>

              <span className="font-display font-black text-lg text-amber-300">VS</span>

              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-emerald-100/80 font-mono-num">Adv.</span>
                <div className="w-24 h-24 rounded-2xl bg-black/30 border border-white/15 flex items-center justify-center">
                  {state.lastReveal
                    ? SIGNS.find((s) => s.id === state.lastReveal![oppIdx])?.svg
                    : <span className="text-xs text-white/35">?</span>}
                </div>
              </div>
            </div>

            <div className="px-4 py-2 rounded-xl bg-black/30 border border-amber-300/20 text-xs sm:text-sm text-amber-200 font-medium text-center">
              {state.banner}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 w-full">
          {SIGNS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={locked}
              onClick={() => chooseSign(s.id)}
              className={`rounded-2xl bg-gradient-to-b ${s.color} border border-b-4 p-4 flex flex-col items-center gap-2 text-white font-display font-bold text-sm transition-transform hover:-translate-y-1 active:translate-y-0.5 disabled:opacity-45 cursor-pointer shadow-lg`}
            >
              {s.svg}
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
};
