import React, { useState, useEffect, useCallback } from 'react';
import { Check, Clock } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const CATEGORIES = [
  { key: 'prenom', label: 'Prénom', placeholder: 'Ex : Lucas' },
  { key: 'pays', label: 'Pays / Ville', placeholder: 'Ex : Lyon' },
  { key: 'animal', label: 'Animal', placeholder: 'Ex : Lion' },
  { key: 'fruit', label: 'Fruit / Légume', placeholder: 'Ex : Litchi' },
  { key: 'metier', label: 'Métier / Objet', placeholder: 'Ex : Lampe' },
] as const;

type CategoryKey = (typeof CATEGORIES)[number]['key'];
type RoundAnswers = Record<CategoryKey, string>;

const BOT_BANK: Record<string, Record<CategoryKey, string[]>> = {
  A: { prenom: ['Alice', 'Arthur', 'Amine'], pays: ['Alger', 'Autriche', 'Annecy'], animal: ['Aigle', 'Antilope', 'Alpaga'], fruit: ['Abricot', 'Ananas', 'Avocat'], metier: ['Architecte', 'Armoire', 'Avion'] },
  B: { prenom: ['Bastien', 'Béatrice', 'Bruno'], pays: ['Belgique', 'Bordeaux', 'Brésil'], animal: ['Baleine', 'Bison', 'Blaireau'], fruit: ['Banane', 'Brocoli', 'Brugnon'], metier: ['Boulanger', 'Ballon', 'Boussole'] },
  C: { prenom: ['Camille', 'Chloé', 'Cédric'], pays: ['Canada', 'Cannes', 'Croatie'], animal: ['Castor', 'Chameau', 'Corbeau'], fruit: ['Cerise', 'Citron', 'Carotte'], metier: ['Coiffeur', 'Clavier', 'Cahier'] },
  D: { prenom: ['Damien', 'Diane', 'David'], pays: ['Danemark', 'Dijon', 'Dakar'], animal: ['Dauphin', 'Dromadaire', 'Dinde'], fruit: ['Datte', 'Durian'], metier: ['Dentiste', 'Drapeau', 'Disque'] },
  E: { prenom: ['Emma', 'Éric', 'Élise'], pays: ['Espagne', 'Égypte', 'Évreux'], animal: ['Éléphant', 'Écureuil', 'Escargot'], fruit: ['Épinard', 'Endive'], metier: ['Électricien', 'Échelle', 'Enveloppe'] },
  F: { prenom: ['Fanny', 'Fabien', 'Flore'], pays: ['France', 'Finlande', 'Florence'], animal: ['Faucon', 'Furet', 'Flamant'], fruit: ['Fraise', 'Framboise', 'Fenouil'], metier: ['Fleuriste', 'Fourchette', 'Fauteuil'] },
  G: { prenom: ['Gabriel', 'Gaëlle', 'Gilles'], pays: ['Grèce', 'Genève', 'Grenoble'], animal: ['Girafe', 'Gorille', 'Gazelle'], fruit: ['Goyave', 'Grenade', 'Groseille'], metier: ['Garagiste', 'Guitare', 'Gomme'] },
  L: { prenom: ['Lucas', 'Léa', 'Laurent'], pays: ['Lyon', 'Lisbonne', 'Luxembourg'], animal: ['Lion', 'Loup', 'Loutre'], fruit: ['Litchi', 'Laitue'], metier: ['Libraire', 'Lampe', 'Lunettes'] },
  M: { prenom: ['Manon', 'Mathieu', 'Maya'], pays: ['Maroc', 'Madrid', 'Marseille'], animal: ['Marmotte', 'Morse', 'Mouette'], fruit: ['Mangue', 'Melon', 'Mandarine'], metier: ['Médecin', 'Marteau', 'Miroir'] },
  N: { prenom: ['Nathan', 'Noémie', 'Nadia'], pays: ['Norvège', 'Nantes', 'Nice'], animal: ['Narval', 'Nénuphar'], fruit: ['Nectarine', 'Noisette', 'Navet'], metier: ['Notaire', 'Nappe', 'Navire'] },
  P: { prenom: ['Paul', 'Pauline', 'Pierre'], pays: ['Paris', 'Portugal', 'Pérou'], animal: ['Panthère', 'Perroquet', 'Pingouin'], fruit: ['Pomme', 'Poire', 'Poivron'], metier: ['Pompier', 'Parapluie', 'Piano'] },
  R: { prenom: ['Raphaël', 'Romane', 'Rémi'], pays: ['Rome', 'Rennes', 'Roumanie'], animal: ['Renard', 'Rhinocéros', 'Requin'], fruit: ['Raisin', 'Radis', 'Rhubarbe'], metier: ['Rédacteur', 'Raquette', 'Radio'] },
  S: { prenom: ['Sarah', 'Samuel', 'Sophie'], pays: ['Suisse', 'Sénégal', 'Strasbourg'], animal: ['Serpent', 'Singe', 'Souris'], fruit: ['Salade', 'Salsifis'], metier: ['Serveur', 'Stylo', 'Sablier'] },
  T: { prenom: ['Thomas', 'Théo', 'Tatiana'], pays: ['Tunisie', 'Toulouse', 'Tokyo'], animal: ['Tigre', 'Tortue', 'Toucan'], fruit: ['Tomate', 'Topinambour'], metier: ['Tailleur', 'Téléphone', 'Table'] },
  V: { prenom: ['Victor', 'Valentin', 'Valérie'], pays: ['Venise', 'Vietnam', 'Valence'], animal: ['Vautour', 'Vipère', 'Vache'], fruit: ['Vanille'], metier: ['Vétérinaire', 'Violon', 'Valise'] },
};

const LETTERS = Object.keys(BOT_BANK);
const ROUNDS_COUNT = 3;
const ROUND_SECONDS = 45;
const META = GAMES_CATALOG.find((g) => g.id === 'petitbac')!;

function emptyAnswers(): RoundAnswers {
  return { prenom: '', pays: '', animal: '', fruit: '', metier: '' };
}

function normalizeStr(s: string): string {
  return s
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isValidWord(raw: string, letter: string): boolean {
  const norm = normalizeStr(raw);
  if (norm.length < 2) return false;
  if (!norm.startsWith(letter)) return false;
  return /^[A-Z][A-Z\s'-]{1,28}$/.test(norm);
}

interface SyncRound {
  p1?: RoundAnswers;
  p2?: RoundAnswers;
}

interface PetitBacSyncState {
  letters: string[];
  roundIdx: number;
  submissions: SyncRound[];
}

function createSyncState(): PetitBacSyncState {
  const pool = [...LETTERS];
  const letters: string[] = [];
  for (let i = 0; i < ROUNDS_COUNT; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    letters.push(pool.splice(idx, 1)[0]);
  }
  return {
    letters,
    roundIdx: 0,
    submissions: Array.from({ length: ROUNDS_COUNT }, () => ({})),
  };
}

function generateBotAnswers(letter: string, difficulty: Difficulty): RoundAnswers {
  const bank = BOT_BANK[letter];
  const ans = emptyAnswers();
  const skipCount =
    difficulty === 'easy'
      ? Math.random() < 0.45
        ? 3
        : 2
      : difficulty === 'medium'
      ? 1
      : 0;
  const skipIdx = new Set<number>();
  while (skipIdx.size < skipCount) skipIdx.add(Math.floor(Math.random() * CATEGORIES.length));

  CATEGORIES.forEach((cat, idx) => {
    if (!skipIdx.has(idx)) {
      const opts = bank[cat.key];
      if (difficulty === 'extreme') {
        ans[cat.key] = opts[opts.length - 1] ?? '';
      } else {
        ans[cat.key] = opts[Math.floor(Math.random() * opts.length)] ?? '';
      }
    }
  });
  return ans;
}

function scoreRoundPair(
  letter: string,
  a1: RoundAnswers,
  a2: RoundAnswers | null
): { s1: number; s2: number; breakdown: { key: CategoryKey; p1Pts: number; p2Pts: number }[] } {
  let s1 = 0;
  let s2 = 0;
  const breakdown: { key: CategoryKey; p1Pts: number; p2Pts: number }[] = [];

  for (const cat of CATEGORIES) {
    const v1 = a1[cat.key];
    const ok1 = isValidWord(v1, letter);
    const v2 = a2 ? a2[cat.key] : '';
    const ok2 = a2 ? isValidWord(v2, letter) : false;

    let p1Pts = 0;
    let p2Pts = 0;
    if (ok1 && ok2) {
      if (normalizeStr(v1) === normalizeStr(v2)) {
        p1Pts = 5;
        p2Pts = 5;
      } else {
        p1Pts = 10;
        p2Pts = 10;
      }
    } else {
      if (ok1) p1Pts = a2 ? 15 : 10;
      if (ok2) p2Pts = 15;
    }
    s1 += p1Pts;
    s2 += p2Pts;
    breakdown.push({ key: cat.key, p1Pts, p2Pts });
  }
  return { s1, s2, breakdown };
}

export const PetitBacGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [syncState, setSyncState] = useState<PetitBacSyncState>(() => createSyncState());
  const [inputs, setInputs] = useState<RoundAnswers>(() => emptyAnswers());
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SECONDS);
  const [roundSubmitted, setRoundSubmitted] = useState(false);
  const [oppAnswers, setOppAnswers] = useState<RoundAnswers | null>(null);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const currentLetter = syncState.letters[syncState.roundIdx] ?? 'A';

  const finishMatch = useCallback(
    (finalScores: [number, number]) => {
      const won = mode === 'solo' ? finalScores[0] >= 75 : finalScores[0] >= finalScores[1];
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('petitbac', won, finalScores[0]);
      setResult({
        title:
          mode === 'solo'
            ? `Score final : ${finalScores[0]} pts`
            : finalScores[0] > finalScores[1]
            ? 'Victoire au Petit Bac !'
            : finalScores[0] < finalScores[1]
            ? "L'adversaire marque plus de points"
            : 'Égalité parfaite !',
        subtitle:
          mode === 'solo'
            ? `${ROUNDS_COUNT} manches complétées avec brio.`
            : `Score : Vous ${finalScores[0]} pts — Adversaire ${finalScores[1]} pts.`,
        won,
        score: finalScores[0],
        scoreLabel: 'Points',
      });
      setPhase('GAME_OVER');
    },
    [mode]
  );

  const resetGame = useCallback(async () => {
    const fresh = createSyncState();
    setSyncState(fresh);
    setInputs(emptyAnswers());
    setTimeLeft(ROUND_SECONDS);
    setRoundSubmitted(false);
    setOppAnswers(null);
    setScores([0, 0]);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  // Compute total scores cleanly for online sync
  const computeOnlineTotals = useCallback(
    (st: PetitBacSyncState): [number, number] => {
      let mine = 0;
      let opp = 0;
      for (let i = 0; i < ROUNDS_COUNT; i++) {
        const sub = st.submissions[i];
        if (sub?.p1 && sub?.p2) {
          const aMine = mySlot === 1 ? sub.p1 : sub.p2;
          const aOpp = mySlot === 1 ? sub.p2 : sub.p1;
          const res = scoreRoundPair(st.letters[i], aMine, aOpp);
          mine += res.s1;
          opp += res.s2;
        }
      }
      return [mine, opp];
    },
    [mySlot]
  );

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as PetitBacSyncState;
          setSyncState((prev) => {
            if (parsed.roundIdx !== prev.roundIdx) {
              setInputs(emptyAnswers());
              setTimeLeft(ROUND_SECONDS);
              setRoundSubmitted(false);
              setOppAnswers(null);
            }
            return parsed;
          });
          const curSub = parsed.submissions[parsed.roundIdx];
          if (curSub?.p1 && curSub?.p2) {
            const totals = computeOnlineTotals(parsed);
            setScores(totals);
            setOppAnswers(mySlot === 1 ? curSub.p2 : curSub.p1);
            if (parsed.roundIdx >= ROUNDS_COUNT - 1 && room.status === 'finished') {
              finishMatch(totals);
            }
          }
          if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, mySlot, computeOnlineTotals, finishMatch]);

  const handleSubmitRound = useCallback(async () => {
    if (roundSubmitted || phase !== 'PLAYING') return;
    sound.playClick();
    setRoundSubmitted(true);

    if (mode === 'online' && onlineSession) {
      const nextSubs = syncState.submissions.map((s, idx) =>
        idx === syncState.roundIdx
          ? { ...s, [mySlot === 1 ? 'p1' : 'p2']: inputs }
          : s
      );
      const nextSync: PetitBacSyncState = { ...syncState, submissions: nextSubs };
      setSyncState(nextSync);
      const bothReady = Boolean(nextSubs[syncState.roundIdx].p1 && nextSubs[syncState.roundIdx].p2);
      const isLast = syncState.roundIdx >= ROUNDS_COUNT - 1 && bothReady;
      const totals = computeOnlineTotals(nextSync);
      const winnerSlot = isLast ? (totals[0] >= totals[1] ? mySlot : mySlot === 1 ? 2 : 1) : null;
      await pushOnlineMove(onlineSession.room.code, nextSync, 1, winnerSlot);
      if (isLast) finishMatch(totals);
      return;
    }

    const bot = mode === 'ai' ? generateBotAnswers(currentLetter, difficulty) : null;
    setOppAnswers(bot);
    const { s1, s2 } = scoreRoundPair(currentLetter, inputs, bot);
    setScores((prev) => [prev[0] + s1, prev[1] + s2]);
  }, [
    roundSubmitted,
    phase,
    mode,
    onlineSession,
    syncState,
    mySlot,
    inputs,
    computeOnlineTotals,
    finishMatch,
    currentLetter,
    difficulty,
  ]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING' || roundSubmitted) return;
    if (timeLeft <= 0) {
      handleSubmitRound();
      return;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, roundSubmitted, timeLeft, handleSubmitRound]);

  const handleNextRound = async () => {
    if (syncState.roundIdx + 1 >= ROUNDS_COUNT) {
      finishMatch(scores);
      return;
    }
    sound.playClick();
    const nextIdx = syncState.roundIdx + 1;
    const nextSync: PetitBacSyncState = { ...syncState, roundIdx: nextIdx };
    setSyncState(nextSync);
    setInputs(emptyAnswers());
    setTimeLeft(ROUND_SECONDS);
    setRoundSubmitted(false);
    setOppAnswers(null);

    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, nextSync, 1, null);
    }
  };

  const curOnlineSub = syncState.submissions[syncState.roundIdx];
  const onlineWaitingOther =
    mode === 'online' && roundSubmitted && !(curOnlineSub?.p1 && curOnlineSub?.p2);
  const showSummary =
    roundSubmitted && (mode !== 'online' || Boolean(curOnlineSub?.p1 && curOnlineSub?.p2));

  const roundBreakdown = showSummary
    ? scoreRoundPair(currentLetter, inputs, oppAnswers)
    : null;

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
        setSyncState(createSyncState());
        setInputs(emptyAnswers());
        setTimeLeft(ROUND_SECONDS);
        setRoundSubmitted(false);
        setOppAnswers(null);
        setScores([0, 0]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">
            Manche {syncState.roundIdx + 1}/{ROUNDS_COUNT} · Lettre {currentLetter}
          </span>
          <span className="text-slate-600">·</span>
          <span className={timeLeft <= 10 ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
            {timeLeft}s
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-200">
            {mode === 'solo' ? `${scores[0]} pts` : `${scores[0]} - ${scores[1]}`}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[540px]">
        {/* Big Letter Banner */}
        <div className="w-full rounded-2xl bg-[#141D2F] border border-white/10 p-3.5 sm:p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-display font-black text-3xl flex items-center justify-center shadow-lg">
              {currentLetter}
            </div>
            <div>
              <div className="text-xs text-slate-400">Trouvez 5 mots commençant par</div>
              <div className="font-display font-bold text-white text-base sm:text-lg">
                La lettre « {currentLetter} »
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 font-mono-num text-sm sm:text-base font-bold px-3 py-1.5 rounded-xl bg-[#0B111E] border border-white/10">
            <Clock className={`w-4 h-4 ${timeLeft <= 10 ? 'text-rose-400' : 'text-amber-400'}`} />
            <span className={timeLeft <= 10 ? 'text-rose-400' : 'text-white'}>{timeLeft}s</span>
          </div>
        </div>

        {/* Inputs or Round Review */}
        {!showSummary ? (
          <div className="w-full rounded-2xl bg-[#141D2F] border border-white/10 p-4 space-y-3">
            {CATEGORIES.map((cat) => {
              const val = inputs[cat.key];
              const ok = val.trim().length > 0 && isValidWord(val, currentLetter);
              return (
                <div key={cat.key}>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{cat.label}</span>
                    {val.trim().length > 0 && (
                      <span className={ok ? 'text-emerald-400' : 'text-rose-400'}>
                        {ok ? 'Valide' : `Doit débuter par ${currentLetter}`}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    disabled={roundSubmitted}
                    value={val}
                    onChange={(e) =>
                      setInputs((prev) => ({ ...prev, [cat.key]: e.target.value }))
                    }
                    placeholder={cat.placeholder}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B111E] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />
                </div>
              );
            })}

            {onlineWaitingOther ? (
              <div className="py-3 text-center text-xs text-emerald-300 font-medium">
                Vos réponses sont envoyées — en attente de votre adversaire...
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubmitRound}
                className="w-full min-h-[46px] mt-1 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Valider ma manche</span>
              </button>
            )}
          </div>
        ) : (
          <div className="w-full rounded-2xl bg-[#141D2F] border border-white/10 p-4 space-y-3">
            <div className="text-sm font-bold text-white text-center">
              Bilan Manche {syncState.roundIdx + 1} (Lettre {currentLetter})
            </div>
            <div className="space-y-2">
              {CATEGORIES.map((cat, idx) => {
                const row = roundBreakdown?.breakdown[idx];
                return (
                  <div
                    key={cat.key}
                    className="rounded-xl bg-[#0B111E] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-slate-400 text-[11px]">{cat.label}</div>
                      <div className="font-semibold text-white truncate">
                        {inputs[cat.key].trim() || '—'}{' '}
                        <span className="text-emerald-400 font-mono-num">(+{row?.p1Pts ?? 0})</span>
                      </div>
                    </div>
                    {oppAnswers && (
                      <div className="min-w-0 flex-1 text-right">
                        <div className="text-slate-400 text-[11px]">Adversaire</div>
                        <div className="font-semibold text-slate-200 truncate">
                          {oppAnswers[cat.key].trim() || '—'}{' '}
                          <span className="text-amber-300 font-mono-num">(+{row?.p2Pts ?? 0})</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleNextRound}
              className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              {syncState.roundIdx + 1 >= ROUNDS_COUNT ? 'Voir le classement final' : 'Manche suivante →'}
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
};
