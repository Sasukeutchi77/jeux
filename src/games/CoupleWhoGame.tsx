import React, { useState, useEffect, useCallback } from 'react';
import { Heart, EyeOff } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const WHO_PROMPTS = [
  'Qui dit « Je t’aime » en premier le matin ?',
  'Qui met le plus de temps à se préparer avant de sortir ?',
  'Qui craque en premier pour commander un dessert ?',
  'Qui organise les meilleures surprises romantiques ?',
  'Qui s’endort toujours en premier devant un film ?',
  'Qui est le plus jaloux ou protecteur des deux ?',
  'Qui chante le plus fort (ou le plus faux) sous la douche ?',
  'Qui prend le plus de photos de vous deux en voyage ?',
  'Qui fait le premier pas pour se réconcilier après un désaccord ?',
  'Qui monopolise le plus la couette la nuit ?',
  'Qui est le plus romantique au quotidien ?',
  'Qui perd le plus souvent ses clés ou son téléphone ?',
];

const TOTAL_ROUNDS = 10;
const META = GAMES_CATALOG.find((g) => g.id === 'couplewho')!;

interface CoupleWhoState {
  indices: number[];
  round: number;
  p1Vote: 1 | 2 | null;
  p2Vote: 1 | 2 | null;
  agreements: number;
}

function createInitialState(): CoupleWhoState {
  const all = WHO_PROMPTS.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return {
    indices: all.slice(0, TOTAL_ROUNDS),
    round: 0,
    p1Vote: null,
    p2Vote: null,
    agreements: 0,
  };
}

export const CoupleWhoGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('local');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<CoupleWhoState>(() => createInitialState());
  const [localCurtain, setLocalCurtain] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const prompt = WHO_PROMPTS[state.indices[state.round] ?? 0];

  const finishMatch = useCallback((final: CoupleWhoState) => {
    const pct = Math.round((final.agreements / TOTAL_ROUNDS) * 100);
    const won = pct >= 50;
    if (won) sound.playWin();
    else sound.playLose();
    recordGameResult('couplewho', won, pct);
    setResult({
      title: pct >= 70 ? 'Un duo 100% synchro !' : 'Bilan « Qui de nous deux ? »',
      subtitle: `Vous avez été d’accord sur ${final.agreements} questions sur ${TOTAL_ROUNDS} (${pct}%).`,
      won,
      score: pct,
      scoreLabel: 'Accord %',
    });
    setPhase('GAME_OVER');
  }, []);

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
    setLocalCurtain(false);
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
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as CoupleWhoState;
          setState(parsed);
          if (room.status === 'finished') finishMatch(parsed);
          else if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const partnerName = (slot: 1 | 2) => {
    if (mode === 'online' && onlineSession) {
      return onlineSession.room.players.find((p) => p.slot === slot)?.name ?? `Partenaire ${slot}`;
    }
    return `Partenaire ${slot}`;
  };

  const castVote = async (target: 1 | 2) => {
    if (phase !== 'PLAYING') return;

    if (mode === 'local') {
      if (state.p1Vote === null) {
        sound.playClick();
        setState((prev) => ({ ...prev, p1Vote: target }));
        setLocalCurtain(true);
      } else if (state.p2Vote === null && !localCurtain) {
        const match = state.p1Vote === target;
        if (match) sound.playCapture();
        else sound.playMove();
        setState((prev) => ({
          ...prev,
          p2Vote: target,
          agreements: prev.agreements + (match ? 1 : 0),
        }));
      }
      return;
    }

    const already = mySlot === 1 ? state.p1Vote !== null : state.p2Vote !== null;
    if (already) return;
    sound.playClick();

    const p1Vote = mySlot === 1 ? target : state.p1Vote;
    const p2Vote = mySlot === 2 ? target : state.p2Vote;
    const both = p1Vote !== null && p2Vote !== null;
    const match = both && p1Vote === p2Vote;
    if (both) {
      if (match) sound.playCapture();
      else sound.playMove();
    }

    const next: CoupleWhoState = {
      ...state,
      p1Vote,
      p2Vote,
      agreements: state.agreements + (match ? 1 : 0),
    };
    setState(next);
    if (onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, 1, null);
    }
  };

  const handleNext = async () => {
    if (state.round + 1 >= TOTAL_ROUNDS) {
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(onlineSession.room.code, state, 1, 1);
      }
      finishMatch(state);
      return;
    }
    sound.playClick();
    const next: CoupleWhoState = {
      ...state,
      round: state.round + 1,
      p1Vote: null,
      p2Vote: null,
    };
    setState(next);
    setLocalCurtain(false);
    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, 1, null);
    }
  };

  const bothVoted = state.p1Vote !== null && state.p2Vote !== null;
  const myVote = mySlot === 1 ? state.p1Vote : state.p2Vote;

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
        setLocalCurtain(false);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-rose-300 font-bold">
            {state.round + 1}/{TOTAL_ROUNDS}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">Accords : {state.agreements}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3.5 w-full max-w-[520px]">
        <div className="w-full rounded-[26px] bg-gradient-to-b from-[#31152B] to-[#180B16] border border-rose-400/25 p-5 sm:p-7 shadow-2xl text-center space-y-5">
          {localCurtain ? (
            <div className="py-8 flex flex-col items-center gap-4">
              <EyeOff className="w-10 h-10 text-rose-400" />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-white">Vote secret enregistré !</h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  Passez l’appareil à {partnerName(2)}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setLocalCurtain(false);
                }}
                className="min-h-[46px] px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
              >
                {partnerName(2)} vote →
              </button>
            </div>
          ) : (
            <>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>
                  {mode === 'local'
                    ? state.p1Vote === null
                      ? `Vote secret : ${partnerName(1)}`
                      : state.p2Vote === null
                      ? `Vote secret : ${partnerName(2)}`
                      : 'Verdict du couple'
                    : bothVoted
                    ? 'Verdict en direct'
                    : myVote === null
                    ? 'Désignez l’un de vous deux'
                    : 'En attente de votre moitié...'}
                </span>
              </div>

              <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-snug">
                {prompt}
              </h2>

              <div className="grid grid-cols-2 gap-3 pt-1">
                {([1, 2] as const).map((target) => {
                  const pickedByMe = mode === 'online' && !bothVoted && myVote === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      disabled={bothVoted || (mode === 'online' && myVote !== null)}
                      onClick={() => castVote(target)}
                      className={`min-h-[82px] px-3 py-4 rounded-2xl border font-display font-bold text-sm sm:text-base transition cursor-pointer ${
                        pickedByMe
                          ? 'bg-rose-500/25 border-rose-400 text-white'
                          : target === 1
                          ? 'bg-[#1D1230] hover:bg-[#271840] border-rose-400/35 text-rose-200'
                          : 'bg-[#2A1420] hover:bg-[#3A1B2C] border-amber-400/35 text-amber-200'
                      }`}
                    >
                      <div>{partnerName(target)}</div>
                      {bothVoted && (
                        <div className="text-[11px] font-mono-num font-normal text-slate-300 mt-1">
                          {[
                            state.p1Vote === target ? 'P1' : '',
                            state.p2Vote === target ? 'P2' : '',
                          ]
                            .filter(Boolean)
                            .join(' & ') || '—'}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {bothVoted && (
                <div className="space-y-3 pt-1">
                  <div
                    className={`text-sm font-bold ${
                      state.p1Vote === state.p2Vote ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {state.p1Vote === state.p2Vote
                      ? `Accord parfait : ${partnerName(state.p1Vote!)} à l’unanimité !`
                      : 'Chacun accuse l’autre avec le sourire !'}
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    {state.round + 1 >= TOTAL_ROUNDS ? 'Voir votre score final' : 'Question suivante →'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </GameShell>
  );
};
