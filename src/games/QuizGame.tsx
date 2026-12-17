import React, { useState, useEffect, useCallback } from 'react';
import { Clock, CheckCircle2, XCircle } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface QuizQuestion {
  topic: string;
  q: string;
  options: [string, string, string, string];
  answer: number;
}

const QUESTION_BANK: QuizQuestion[] = [
  { topic: 'Géographie', q: 'Quelle est la capitale de l’Australie ?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], answer: 2 },
  { topic: 'Sciences', q: 'Quel élément chimique possède le symbole Au ?', options: ['Argent', 'Or', 'Aluminium', 'Argon'], answer: 1 },
  { topic: 'Histoire', q: 'En quelle année l’homme a-t-il marché sur la Lune pour la première fois ?', options: ['1965', '1969', '1972', '1959'], answer: 1 },
  { topic: 'Culture', q: 'Qui a peint « La Nuit étoilée » ?', options: ['Claude Monet', 'Pablo Picasso', 'Vincent van Gogh', 'Salvador Dalí'], answer: 2 },
  { topic: 'Sport', q: 'Combien de joueurs composent une équipe de rugby à XV sur le terrain ?', options: ['11', '13', '15', '17'], answer: 2 },
  { topic: 'Géographie', q: 'Quel fleuve traverse la ville du Caire ?', options: ['Le Tigre', 'Le Nil', 'Le Zambèze', 'L’Euphrate'], answer: 1 },
  { topic: 'Sciences', q: 'Quelle planète est surnommée la planète rouge ?', options: ['Vénus', 'Jupiter', 'Mars', 'Mercure'], answer: 2 },
  { topic: 'Cinéma', q: 'Quel studio d’animation japonais a réalisé « Le Voyage de Chihiro » ?', options: ['Toei', 'Kyoto Animation', 'Studio Ghibli', 'Madhouse'], answer: 2 },
  { topic: 'Histoire', q: 'Quel roi de France était surnommé le Roi-Soleil ?', options: ['Louis XIII', 'Louis XIV', 'Louis XVI', 'François Ier'], answer: 1 },
  { topic: 'Sciences', q: 'Combien de cœurs possède une pieuvre ?', options: ['1', '2', '3', '4'], answer: 2 },
  { topic: 'Géographie', q: 'Dans quel pays se trouve la région de la Patagonie ?', options: ['Pérou', 'Argentine', 'Mexique', 'Bolivie'], answer: 1 },
  { topic: 'Musique', q: 'Combien de cordes possède un violon classique ?', options: ['4', '5', '6', '8'], answer: 0 },
  { topic: 'Sciences', q: 'Quelle est la vitesse approximative de la lumière dans le vide ?', options: ['30 000 km/s', '300 000 km/s', '3 000 km/s', '150 000 km/s'], answer: 1 },
  { topic: 'Histoire', q: 'Quelle civilisation a construit la cité du Machu Picchu ?', options: ['Les Mayas', 'Les Aztèques', 'Les Incas', 'Les Olmèques'], answer: 2 },
  { topic: 'Culture', q: 'Qui a écrit « Les Misérables » ?', options: ['Émile Zola', 'Honoré de Balzac', 'Victor Hugo', 'Alexandre Dumas'], answer: 2 },
  { topic: 'Sport', q: 'Sur quel type de surface se joue le tournoi de Roland-Garros ?', options: ['Gazon', 'Terre battue', 'Dur', 'Parquet'], answer: 1 },
  { topic: 'Sciences', q: 'Quel gaz représente environ 78 % de l’atmosphère terrestre ?', options: ['Oxygène', 'Dioxyde de carbone', 'Azote', 'Argon'], answer: 2 },
  { topic: 'Géographie', q: 'Quel est le plus grand océan de la Terre ?', options: ['Atlantique', 'Indien', 'Pacifique', 'Arctique'], answer: 2 },
  { topic: 'Tech', q: 'Que signifie l’acronyme CPU en informatique ?', options: ['Central Processing Unit', 'Core Power Utility', 'Computer Program User', 'Control Panel Unit'], answer: 0 },
  { topic: 'Culture', q: 'Quelle ville italienne est célèbre pour ses gondoles et ses canaux ?', options: ['Naples', 'Florence', 'Venise', 'Milan'], answer: 2 },
  { topic: 'Sciences', q: 'Quel organe du corps humain produit l’insuline ?', options: ['Le foie', 'Le pancréas', 'La rate', 'Les reins'], answer: 1 },
  { topic: 'Histoire', q: 'En quelle année est tombé le mur de Berlin ?', options: ['1985', '1989', '1991', '1993'], answer: 1 },
  { topic: 'Sport', q: 'Combien de points vaut un lancer franc réussi au basket-ball ?', options: ['1', '2', '3', '4'], answer: 0 },
  { topic: 'Géographie', q: 'Quel détroit sépare l’Espagne du Maroc ?', options: ['Bosphore', 'Ormuz', 'Gibraltar', 'Béring'], answer: 2 },
  { topic: 'Sciences', q: 'Quel est le métal liquide à température ambiante ?', options: ['Plomb', 'Mercure', 'Zinc', 'Étain'], answer: 1 },
  { topic: 'Culture', q: 'Combien de touches noires et blanches compte un piano standard ?', options: ['76', '84', '88', '92'], answer: 2 },
  { topic: 'Histoire', q: 'Quel inventeur a mis au point l’imprimerie à caractères mobiles en Europe ?', options: ['Gutenberg', 'Galilée', 'Léonard de Vinci', 'Watt'], answer: 0 },
  { topic: 'Géographie', q: 'Quel pays possède le plus long littoral du monde ?', options: ['Russie', 'Indonésie', 'Canada', 'Australie'], answer: 2 },
  { topic: 'Sciences', q: 'Quelle vitamine est principalement synthétisée grâce au soleil ?', options: ['Vitamine A', 'Vitamine C', 'Vitamine D', 'Vitamine K'], answer: 2 },
  { topic: 'Sport', q: 'Quelle couleur de maillot porte le leader du classement général du Tour de France ?', options: ['Vert', 'À pois', 'Jaune', 'Blanc'], answer: 2 },
];

const TOTAL_QUESTIONS = 10;
const TIME_PER_Q = 15;
const META = GAMES_CATALOG.find((g) => g.id === 'quiz')!;

interface QuizSyncState {
  indices: number[];
  qIdx: number;
  p1Score: number;
  p2Score: number;
  p1Picked: number | null;
  p2Picked: number | null;
}

function createSyncState(): QuizSyncState {
  const all = QUESTION_BANK.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return {
    indices: all.slice(0, TOTAL_QUESTIONS),
    qIdx: 0,
    p1Score: 0,
    p2Score: 0,
    p1Picked: null,
    p2Picked: null,
  };
}

export const QuizGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [state, setState] = useState<QuizSyncState>(() => createSyncState());
  const [timeLeft, setTimeLeft] = useState<number>(TIME_PER_Q);
  const [streak, setStreak] = useState<number>(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const currentQ = QUESTION_BANK[state.indices[state.qIdx] ?? 0];
  const myPicked = mySlot === 1 ? state.p1Picked : state.p2Picked;
  const oppPicked = mySlot === 1 ? state.p2Picked : state.p1Picked;

  const finishMatch = useCallback(
    (final: QuizSyncState) => {
      const myScore = mySlot === 1 ? final.p1Score : final.p2Score;
      const oppScore = mySlot === 1 ? final.p2Score : final.p1Score;
      const won = mode === 'solo' ? myScore >= 600 : myScore >= oppScore;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('quiz', won, myScore);
      setResult({
        title:
          mode === 'solo'
            ? `Score final : ${myScore} pts`
            : myScore > oppScore
            ? 'Victoire au Quiz Chrono !'
            : myScore < oppScore
            ? "L'adversaire l'emporte"
            : 'Égalité parfaite !',
        subtitle:
          mode === 'solo'
            ? `Vous avez complété les ${TOTAL_QUESTIONS} questions chronométrées.`
            : `Score : Vous ${myScore} pts — Adversaire ${oppScore} pts.`,
        won,
        score: myScore,
        scoreLabel: 'Score',
      });
      setPhase('GAME_OVER');
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createSyncState();
    setState(fresh);
    setTimeLeft(TIME_PER_Q);
    setStreak(0);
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
          const parsed = JSON.parse(room.stateJson) as QuizSyncState;
          setState((prev) => {
            if (parsed.qIdx !== prev.qIdx) setTimeLeft(TIME_PER_Q);
            return parsed;
          });
          if (room.status === 'finished') {
            finishMatch(parsed);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const selectOption = useCallback(
    async (optIdx: number) => {
      if (phase !== 'PLAYING' || myPicked !== null) return;
      const correct = optIdx === currentQ.answer;
      const pts = correct ? 100 + timeLeft * 10 : 0;
      if (correct) {
        sound.playCard();
        setStreak((s) => s + 1);
      } else {
        sound.playError();
        setStreak(0);
      }

      let nextState: QuizSyncState = {
        ...state,
        p1Picked: mySlot === 1 ? optIdx : state.p1Picked,
        p2Picked: mySlot === 2 ? optIdx : state.p2Picked,
        p1Score: mySlot === 1 ? state.p1Score + pts : state.p1Score,
        p2Score: mySlot === 2 ? state.p2Score + pts : state.p2Score,
      };

      if (mode === 'ai') {
        const acc =
          difficulty === 'easy'
            ? 0.45
            : difficulty === 'medium'
            ? 0.7
            : difficulty === 'hard'
            ? 0.85
            : 0.95;
        const speedBonus =
          difficulty === 'easy'
            ? 2 + Math.floor(Math.random() * 5)
            : difficulty === 'medium'
            ? 5 + Math.floor(Math.random() * 6)
            : difficulty === 'hard'
            ? 8 + Math.floor(Math.random() * 6)
            : 11 + Math.floor(Math.random() * 5);
        const botAccurate = Math.random() < acc;
        const botOpt = botAccurate
          ? currentQ.answer
          : (currentQ.answer + 1 + Math.floor(Math.random() * 3)) % 4;
        const botPts = botOpt === currentQ.answer ? 100 + speedBonus * 10 : 0;
        nextState = {
          ...nextState,
          p2Picked: botOpt,
          p2Score: nextState.p2Score + botPts,
        };
      } else if (mode === 'solo') {
        nextState = { ...nextState, p2Picked: 0 };
      }

      setState(nextState);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(onlineSession.room.code, nextState, 1, null);
      }
    },
    [phase, myPicked, currentQ.answer, timeLeft, state, mySlot, mode, difficulty, onlineSession]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || myPicked !== null) return;
    if (timeLeft <= 0) {
      selectOption(-1);
      return;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, myPicked, timeLeft, selectOption]);

  const bothAnswered =
    myPicked !== null && (mode !== 'online' || (state.p1Picked !== null && state.p2Picked !== null));

  const handleNext = async () => {
    if (state.qIdx + 1 >= TOTAL_QUESTIONS) {
      if (mode === 'online' && onlineSession) {
        const winSlot = state.p1Score >= state.p2Score ? 1 : 2;
        await pushOnlineMove(onlineSession.room.code, state, 1, winSlot);
      }
      finishMatch(state);
      return;
    }

    sound.playClick();
    const next: QuizSyncState = {
      ...state,
      qIdx: state.qIdx + 1,
      p1Picked: null,
      p2Picked: null,
    };
    setState(next);
    setTimeLeft(TIME_PER_Q);
    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, 1, null);
    }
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
      onlineInitialStateFactory={createSyncState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createSyncState());
        setTimeLeft(TIME_PER_Q);
        setStreak(0);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">
            Q{state.qIdx + 1}/{TOTAL_QUESTIONS}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300 font-bold">
            Vous : {mySlot === 1 ? state.p1Score : state.p2Score}
          </span>
          {mode !== 'solo' && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">Adv. : {mySlot === 1 ? state.p2Score : state.p1Score}</span>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3.5 w-full max-w-[540px]">
        <div className="w-full rounded-2xl bg-[#141D2F] border border-white/10 p-4 sm:p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-400">
              {currentQ.topic} {streak >= 2 ? `· Série ${streak}` : ''}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono-num font-bold ${
                timeLeft <= 5 ? 'text-rose-400' : 'text-emerald-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {timeLeft}s
            </span>
          </div>

          <h2 className="font-display text-base sm:text-xl font-bold text-white leading-snug">
            {currentQ.q}
          </h2>

          <div className="grid grid-cols-1 gap-2.5">
            {currentQ.options.map((opt, i) => {
              const isSelected = myPicked === i;
              const isCorrect = i === currentQ.answer;
              let cls =
                'bg-[#0B111E] border-white/12 text-slate-200 hover:border-amber-400/50 hover:text-white';
              if (myPicked !== null) {
                if (isCorrect) {
                  cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold';
                } else if (isSelected) {
                  cls = 'bg-rose-500/20 border-rose-400 text-rose-200';
                } else {
                  cls = 'bg-[#0B111E]/60 border-white/5 text-slate-500';
                }
              }

              return (
                <button
                  key={i}
                  type="button"
                  disabled={myPicked !== null}
                  onClick={() => selectOption(i)}
                  className={`min-h-[48px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer ${cls}`}
                >
                  <span>{opt}</span>
                  {myPicked !== null && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  {myPicked !== null && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {myPicked !== null && !bothAnswered && (
            <div className="text-center text-xs text-emerald-300 pt-1">
              Réponse enregistrée — en attente de votre adversaire...
            </div>
          )}

          {bothAnswered && (
            <div className="pt-1 flex flex-col gap-2">
              {mode !== 'solo' && oppPicked !== null && (
                <div className="text-xs text-slate-400 text-center">
                  Votre adversaire a {oppPicked === currentQ.answer ? 'trouvé la bonne réponse' : 'manqué la question'}.
                </div>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                {state.qIdx + 1 >= TOTAL_QUESTIONS ? 'Voir les résultats' : 'Question suivante →'}
              </button>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
};
