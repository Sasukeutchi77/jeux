import React, { useState, useEffect, useCallback } from 'react';
import { Heart, Flame, Sparkles, Check, SkipForward } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type Intensity = 'doux' | 'complice' | 'audacieux';
type CardKind = 'verite' | 'action';

interface PromptCard {
  kind: CardKind;
  intensity: Intensity;
  text: string;
}

const PROMPTS: PromptCard[] = [
  // DOUX
  { kind: 'verite', intensity: 'doux', text: 'Quel a été le tout premier moment où tu as su que je te plaisais ?' },
  { kind: 'verite', intensity: 'doux', text: 'Quelle petite habitude chez moi te fait sourire sans que je le sache ?' },
  { kind: 'verite', intensity: 'doux', text: 'Quel est ton plus beau souvenir de nous deux jusqu’ici ?' },
  { kind: 'verite', intensity: 'doux', text: 'Quelle chanson te fait immédiatement penser à moi ?' },
  { kind: 'verite', intensity: 'doux', text: 'Quel voyage ou week-end rêves-tu que l’on fasse ensemble ?' },
  { kind: 'action', intensity: 'doux', text: 'Regarde ton ou ta partenaire dans les yeux pendant 15 secondes en souriant sans parler.' },
  { kind: 'action', intensity: 'doux', text: 'Fais 3 compliments sincères et précis sur sa personnalité et son charme.' },
  { kind: 'action', intensity: 'doux', text: 'Envoie-lui ou dis-lui un mot doux comme si c’était votre premier rendez-vous.' },
  { kind: 'action', intensity: 'doux', text: 'Décris votre soirée idéale à deux de A à Z.' },
  // COMPLICE
  { kind: 'verite', intensity: 'complice', text: 'Qu’est-ce qui t’attire le plus physiquement chez ton ou ta partenaire ?' },
  { kind: 'verite', intensity: 'complice', text: 'As-tu déjà fait semblant d’être fâché(e) juste pour recevoir un câlin ?' },
  { kind: 'verite', intensity: 'complice', text: 'Quel rendez-vous secret ou surprise aimerais-tu que je t’organise ce mois-ci ?' },
  { kind: 'verite', intensity: 'complice', text: 'Quelle tenue de ton ou ta partenaire te fait littéralement craquer ?' },
  { kind: 'action', intensity: 'complice', text: 'Donne un baiser tendre sur la joue, le front ou la main (ou envoie un baiser vocal en direct).' },
  { kind: 'action', intensity: 'complice', text: 'Chuchote à son oreille (ou au micro) ce que tu as le plus envie de faire ensemble ce week-end.' },
  { kind: 'action', intensity: 'complice', text: 'Masse ses épaules et sa nuque pendant 30 secondes (ou promets un massage complet ce soir).' },
  { kind: 'action', intensity: 'complice', text: 'Imite avec tendresse sa manière de rire ou son expression préférée.' },
  // AUDACIEUX
  { kind: 'verite', intensity: 'audacieux', text: 'Quel est notre baiser le plus mémorable selon toi, et pourquoi ?' },
  { kind: 'verite', intensity: 'audacieux', text: 'Y a-t-il un fantasme ou une envie romantique que tu n’as pas encore osé proposer ?' },
  { kind: 'verite', intensity: 'audacieux', text: 'À quel endroit insolite aimerais-tu que l’on s’embrasse un jour ?' },
  { kind: 'verite', intensity: 'audacieux', text: 'Quelle est la chose la plus romantique ou audacieuse que j’aie faite pour toi ?' },
  { kind: 'action', intensity: 'audacieux', text: 'Échange un baiser passionné de 10 secondes (ou fais un vœu romantique que l’autre doit réaliser demain).' },
  { kind: 'action', intensity: 'audacieux', text: 'Tiens-lui la main et raconte en 20 secondes ce que tu aimes le plus dans votre intimité.' },
  { kind: 'action', intensity: 'audacieux', text: 'Accorde un « Bon pour un souhait » que ton ou ta partenaire pourra utiliser quand il/elle veut.' },
];

const TOTAL_CARDS = 10;
const META = GAMES_CATALOG.find((g) => g.id === 'coupletruth')!;

interface CoupleTruthState {
  intensity: Intensity;
  turn: 1 | 2;
  round: number;
  scores: [number, number];
  currentCard: PromptCard | null;
  usedTexts: string[];
}

function createInitialState(intensity: Intensity = 'doux'): CoupleTruthState {
  return {
    intensity,
    turn: 1,
    round: 1,
    scores: [0, 0],
    currentCard: null,
    usedTexts: [],
  };
}

function drawCard(intensity: Intensity, kind: CardKind, used: string[]): PromptCard {
  const pool = PROMPTS.filter(
    (p) => p.intensity === intensity && p.kind === kind && !used.includes(p.text)
  );
  const fallback = PROMPTS.filter((p) => p.intensity === intensity && p.kind === kind);
  const list = pool.length > 0 ? pool : fallback.length > 0 ? fallback : PROMPTS;
  return list[Math.floor(Math.random() * list.length)];
}

export const CoupleTruthGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('local');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<CoupleTruthState>(() => createInitialState());
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback((final: CoupleTruthState) => {
    sound.playWin();
    const total = final.scores[0] + final.scores[1];
    recordGameResult('coupletruth', true, total);
    setResult({
      title: 'Moment complice réussi !',
      subtitle: `Vous avez relevé ${final.scores[0] + final.scores[1]} défis & vérités ensemble.`,
      won: true,
      score: total,
      scoreLabel: 'Cœurs gagnés',
    });
    setPhase('GAME_OVER');
  }, []);

  const resetGame = useCallback(async () => {
    const fresh = createInitialState(state.intensity);
    setState(fresh);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession, state.intensity]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as CoupleTruthState;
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

  const pushNext = async (next: CoupleTruthState, over: boolean = false) => {
    setState(next);
    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, next.turn, over ? 1 : null);
    }
    if (over) finishMatch(next);
  };

  const canAct = phase === 'PLAYING' && (mode === 'local' || state.turn === mySlot);

  const handleChooseKind = (kind: CardKind) => {
    if (!canAct || state.currentCard) return;
    sound.playCard();
    const card = drawCard(state.intensity, kind, state.usedTexts);
    pushNext({
      ...state,
      currentCard: card,
      usedTexts: [...state.usedTexts, card.text],
    });
  };

  const handleResolveCard = (completed: boolean) => {
    if (!canAct || !state.currentCard) return;
    if (completed) sound.playCapture();
    else sound.playClick();

    const scores: [number, number] = [...state.scores] as [number, number];
    if (completed) scores[state.turn - 1] += 1;

    const over = state.round >= TOTAL_CARDS;
    const next: CoupleTruthState = {
      ...state,
      scores,
      round: over ? state.round : state.round + 1,
      turn: state.turn === 1 ? 2 : 1,
      currentCard: null,
    };
    pushNext(next, over);
  };

  const changeIntensity = (lvl: Intensity) => {
    if (mode === 'online' && !canAct) return;
    sound.playClick();
    pushNext({ ...state, intensity: lvl });
  };

  const partnerName = (slot: 1 | 2) => {
    if (mode === 'online' && onlineSession) {
      return onlineSession.room.players.find((p) => p.slot === slot)?.name ?? `Partenaire ${slot}`;
    }
    return `Partenaire ${slot}`;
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
      onlineInitialStateFactory={() => createInitialState()}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitialState());
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-rose-300 font-bold">
            Carte {state.round}/{TOTAL_CARDS}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">
            ♥ {state.scores[0]} - {state.scores[1]}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3.5 w-full max-w-[520px]">
        {/* Intensity Selector */}
        <div className="grid grid-cols-3 gap-1.5 w-full">
          {(
            [
              { id: 'doux', label: 'Doux', Icon: Heart },
              { id: 'complice', label: 'Complices', Icon: Sparkles },
              { id: 'audacieux', label: 'Audacieux', Icon: Flame },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => changeIntensity(id)}
              className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                state.intensity === id
                  ? 'bg-rose-500 text-white border-rose-300'
                  : 'bg-[#171224] text-slate-300 border-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Romantic Velvet Card Table */}
        <div className="w-full rounded-[28px] p-2.5 sm:p-3.5 bg-gradient-to-b from-[#4C1D35] to-[#240D1B] border border-rose-400/25 shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          <div className="rounded-[20px] bg-gradient-to-b from-[#2A1020] to-[#170912] border border-rose-300/15 p-5 sm:p-7 flex flex-col items-center justify-center min-h-[260px] text-center gap-5">
            <div className="text-xs font-mono-num text-rose-200/90">
              Tour de <strong className="text-amber-300">{partnerName(state.turn)}</strong>
            </div>

            {!state.currentCard ? (
              <div className="w-full space-y-4">
                <p className="text-sm sm:text-base text-slate-200">
                  {canAct
                    ? 'Choisissez votre carte pour ce tour :'
                    : `En attente du choix de ${partnerName(state.turn)}...`}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!canAct}
                    onClick={() => handleChooseKind('verite')}
                    className="min-h-[84px] rounded-2xl bg-gradient-to-b from-indigo-600 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 border border-indigo-300/40 text-white font-display font-bold text-base sm:text-lg shadow-lg cursor-pointer disabled:opacity-45"
                  >
                    Vérité
                  </button>
                  <button
                    type="button"
                    disabled={!canAct}
                    onClick={() => handleChooseKind('action')}
                    className="min-h-[84px] rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 border border-rose-300/40 text-white font-display font-bold text-base sm:text-lg shadow-lg cursor-pointer disabled:opacity-45"
                  >
                    Action
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full space-y-5 animate-pop-in">
                <div className="inline-block text-xs font-bold uppercase tracking-wider text-amber-300">
                  {state.currentCard.kind === 'verite' ? 'Vérité' : 'Action'} · {state.currentCard.intensity}
                </div>
                <p className="font-display text-lg sm:text-xl font-bold text-white leading-relaxed px-1">
                  « {state.currentCard.text} »
                </p>

                {canAct ? (
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => handleResolveCard(false)}
                      className="min-h-[46px] px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4 shrink-0" />
                      <span>Passer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveCard(true)}
                      className="min-h-[46px] px-3 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Accompli ! (+1)</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-rose-200/75">
                    En attente de validation par {partnerName(state.turn)}...
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
