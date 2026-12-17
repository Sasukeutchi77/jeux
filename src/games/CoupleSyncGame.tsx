import React, { useState, useEffect, useCallback } from 'react';
import { Heart, EyeOff } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface SyncQuestion {
  prompt: string;
  options: [string, string, string, string];
}

const QUESTIONS: SyncQuestion[] = [
  { prompt: 'Votre escapade romantique idéale pour un week-end ?', options: ['Chalet en montagne', 'Plage au coucher du soleil', 'Capitale européenne', 'Spa & détente à la maison'] },
  { prompt: 'Votre soirée cocooning parfaite à deux ?', options: ['Film sous le plaid', 'Cuisiner un bon plat ensemble', 'Soirée jeux & musique', 'Longue discussion aux bougies'] },
  { prompt: 'Le geste tendre que vous préférez au quotidien ?', options: ['Un long câlin surprise', 'Tenir la main en marchant', 'Un petit message doux', 'Un baiser sur le front'] },
  { prompt: 'Quelle saison incarne le mieux votre histoire ?', options: ['Printemps fleuri', 'Été brûlant', 'Automne doré', 'Hiver douillet'] },
  { prompt: 'Quel cadeau symbolique touche le plus votre cœur ?', options: ['Une lettre écrite à la main', 'Un dîner surprise', 'Une escapade imprévue', 'Un album photo commun'] },
  { prompt: 'Votre petit-déjeuner du dimanche matin rêvé ?', options: ['Croissants & café au lit', 'Crêpes maison ensemble', 'Brunch en terrasse', 'Grasse matinée prolongée'] },
  { prompt: 'Quelle qualité admirez-vous le plus chez l’autre ?', options: ['Son humour & rire', 'Sa bienveillance', 'Sa passion & énergie', 'Son calme rassurant'] },
  { prompt: 'Un rituel à garder pour toute la vie ?', options: ['S’endormir main dans la main', 'Célébrer chaque anniversaire', 'Voyager une fois par an', 'Toujours se dire bonne nuit'] },
  { prompt: 'Votre style de restaurant en amoureux ?', options: ['Bistrot italien intime', 'Cuisine du monde épicée', 'Pique-nique chic au parc', 'Sushi à partager'] },
  { prompt: 'Le premier mot qui résume votre duo ?', options: ['Complicité', 'Passion', 'Douceur', 'Aventure'] },
];

const TOTAL_ROUNDS = 8;
const META = GAMES_CATALOG.find((g) => g.id === 'couplesync')!;

interface CoupleSyncState {
  indices: number[];
  round: number;
  p1Choice: number | null;
  p2Choice: number | null;
  matches: number;
}

function createInitialState(): CoupleSyncState {
  const all = QUESTIONS.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return {
    indices: all.slice(0, TOTAL_ROUNDS),
    round: 0,
    p1Choice: null,
    p2Choice: null,
    matches: 0,
  };
}

export const CoupleSyncGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('local');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<CoupleSyncState>(() => createInitialState());
  const [localCurtain, setLocalCurtain] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const q = QUESTIONS[state.indices[state.round] ?? 0];

  const finishMatch = useCallback((final: CoupleSyncState) => {
    const pct = Math.round((final.matches / TOTAL_ROUNDS) * 100);
    const won = pct >= 50;
    if (won) sound.playWin();
    else sound.playLose();
    recordGameResult('couplesync', won, pct);
    setResult({
      title: pct >= 75 ? 'Télépathie parfaite !' : pct >= 50 ? 'Belle complicité !' : 'À mieux vous découvrir !',
      subtitle: `${final.matches} réponses identiques sur ${TOTAL_ROUNDS} (${pct}% d’osmose).`,
      won,
      score: pct,
      scoreLabel: 'Osmose %',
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
          const parsed = JSON.parse(room.stateJson) as CoupleSyncState;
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

  const handleSelectOption = async (optIdx: number) => {
    if (phase !== 'PLAYING') return;

    if (mode === 'local') {
      if (state.p1Choice === null) {
        sound.playClick();
        setState((prev) => ({ ...prev, p1Choice: optIdx }));
        setLocalCurtain(true);
      } else if (state.p2Choice === null && !localCurtain) {
        const isMatch = state.p1Choice === optIdx;
        if (isMatch) sound.playCapture();
        else sound.playMove();
        setState((prev) => ({
          ...prev,
          p2Choice: optIdx,
          matches: prev.matches + (isMatch ? 1 : 0),
        }));
      }
      return;
    }

    // Online mode
    const already = mySlot === 1 ? state.p1Choice !== null : state.p2Choice !== null;
    if (already) return;
    sound.playClick();

    const p1Choice = mySlot === 1 ? optIdx : state.p1Choice;
    const p2Choice = mySlot === 2 ? optIdx : state.p2Choice;
    const both = p1Choice !== null && p2Choice !== null;
    const isMatch = both && p1Choice === p2Choice;
    if (both) {
      if (isMatch) sound.playCapture();
      else sound.playMove();
    }

    const next: CoupleSyncState = {
      ...state,
      p1Choice,
      p2Choice,
      matches: state.matches + (isMatch ? 1 : 0),
    };
    setState(next);
    if (onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, 1, null);
    }
  };

  const handleNextRound = async () => {
    if (state.round + 1 >= TOTAL_ROUNDS) {
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(onlineSession.room.code, state, 1, 1);
      }
      finishMatch(state);
      return;
    }
    sound.playClick();
    const next: CoupleSyncState = {
      ...state,
      round: state.round + 1,
      p1Choice: null,
      p2Choice: null,
    };
    setState(next);
    setLocalCurtain(false);
    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, 1, null);
    }
  };

  const bothAnswered = state.p1Choice !== null && state.p2Choice !== null;
  const myChoice = mySlot === 1 ? state.p1Choice : state.p2Choice;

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
            Question {state.round + 1}/{TOTAL_ROUNDS}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300 font-bold">Osmose : {state.matches}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3.5 w-full max-w-[540px]">
        <div className="w-full rounded-[26px] bg-gradient-to-b from-[#2A1426] to-[#160B15] border border-rose-400/25 p-4 sm:p-6 shadow-2xl space-y-4">
          {localCurtain ? (
            <div className="py-10 flex flex-col items-center text-center gap-4">
              <EyeOff className="w-10 h-10 text-rose-400" />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-white">
                  Réponse 1 enregistrée en secret !
                </h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  Passez l’appareil à votre partenaire sans montrer l’écran.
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
                Partenaire 2 prêt(e) →
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-rose-300 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {mode === 'local'
                      ? state.p1Choice === null
                        ? 'Tour de Partenaire 1'
                        : state.p2Choice === null
                        ? 'Tour de Partenaire 2'
                        : 'Révélation !'
                      : bothAnswered
                      ? 'Révélation en direct !'
                      : myChoice === null
                      ? 'Choisissez votre réponse'
                      : 'En attente de votre partenaire...'}
                  </span>
                </span>
                <span className="font-mono-num text-amber-300">{state.matches} ♥</span>
              </div>

              <h2 className="font-display text-base sm:text-xl font-bold text-white leading-snug">
                {q.prompt}
              </h2>

              <div className="grid grid-cols-1 gap-2.5">
                {q.options.map((opt, idx) => {
                  const p1Picked = bothAnswered && state.p1Choice === idx;
                  const p2Picked = bothAnswered && state.p2Choice === idx;
                  const isMineBeforeReveal = mode === 'online' && !bothAnswered && myChoice === idx;
                  const matched = p1Picked && p2Picked;

                  let cls =
                    'bg-[#0E0912] border-white/15 text-slate-200 hover:border-rose-400/50';
                  if (matched) {
                    cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold';
                  } else if (p1Picked || p2Picked || isMineBeforeReveal) {
                    cls = 'bg-rose-500/20 border-rose-400 text-rose-100 font-semibold';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={bothAnswered || (mode === 'online' && myChoice !== null)}
                      onClick={() => handleSelectOption(idx)}
                      className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${cls}`}
                    >
                      <span>{opt}</span>
                      {bothAnswered && (
                        <span className="text-[11px] font-mono-num shrink-0">
                          {matched ? 'Accord ♥' : p1Picked ? 'P1' : p2Picked ? 'P2' : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {bothAnswered && (
                <div className="pt-2 space-y-2.5">
                  <div
                    className={`text-center text-sm font-bold ${
                      state.p1Choice === state.p2Choice ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {state.p1Choice === state.p2Choice
                      ? 'Sur la même longueur d’onde ! +1 Osmose'
                      : 'Deux visions complémentaires !'}
                  </div>
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    {state.round + 1 >= TOTAL_ROUNDS ? 'Découvrir votre score d’osmose' : 'Question suivante →'}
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
