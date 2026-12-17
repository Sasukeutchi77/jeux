import React, { useState, useEffect, useCallback } from 'react';
import { Delete, CornerDownLeft } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'motus')!;

const WORDS_FR = [
  'ABORD', 'ACIER', 'ADIEU', 'AIGLE', 'AIMER', 'ALBUM', 'AMOUR', 'ANGLE', 'ARBRE', 'ARENE',
  'ARMES', 'AVION', 'BALAI', 'BALLE', 'BANDE', 'BARBE', 'BARRE', 'BASSE', 'BATON', 'BELLE',
  'BIERE', 'BLANC', 'BOIRE', 'BOITE', 'BONDS', 'BORDS', 'BOULE', 'BRAVE', 'BRUIT', 'BRUME',
  'CABLE', 'CADRE', 'CALME', 'CAMPS', 'CANAL', 'CANON', 'CAPOT', 'CARTE', 'CASSE', 'CAUSE',
  'CHATS', 'CHIEN', 'CHOSE', 'CIBLE', 'CLAIR', 'CLASSE'.slice(0, 5), 'COEUR', 'COLIS', 'COMTE', 'CONTE',
  'CORDE', 'CORPS', 'COURS', 'COURT', 'CRANE', 'CRIME', 'CROIX', 'CUIRS', 'DANSE', 'DATES',
  'DEBUT', 'DENTS', 'DOIGT', 'DONNE', 'DOUTE', 'DOUCE', 'DRAME', 'DROIT', 'ECHEC', 'ECLAT',
  'ECOLE', 'ECRAN', 'EFFET', 'ELANS', 'ENCRE', 'ENFER', 'ENTRE', 'ENVIE', 'EPICE', 'ETAGE',
  'ETANG', 'ETUDE', 'FABLE', 'FEMME', 'FENTE', 'FERME', 'FEUIL'.slice(0, 5), 'FIBRE', 'FICHE', 'FIERS',
  'FILLE', 'FILMS', 'FINAL', 'FLEUR', 'FOIRE', 'FONDS', 'FORCE', 'FORET', 'FORME', 'FORTE',
  'FOSSE', 'FOULE', 'FROID', 'FRUIT', 'FUMEE', 'FUSEE', 'GAMME', 'GARDE', 'GARES', 'GEANT',
  'GENRE', 'GESTE', 'GIVRE', 'GLACE', 'GORGE', 'GOUTS', 'GRADE', 'GRAIN', 'GRAND', 'GRAVE',
  'GRILLE'.slice(0, 5), 'GUIDE', 'HERBE', 'HEURE', 'HIVER', 'HOMME', 'HONTE', 'HOTEL', 'HUILE', 'IDEAL',
  'IMAGE', 'INDEX', 'ISSUE', 'JARDIN'.slice(0, 5), 'JAUNE', 'JETON', 'JEUDI', 'JEUNE', 'JOUER', 'JOUET',
  'JOURS', 'JUGES', 'JUMEL'.slice(0, 5), 'JUSTE', 'LAMPE', 'LANCE', 'LARGE', 'LARME', 'LAVER', 'LEGER',
  'LENTS', 'LETTR'.slice(0, 5), 'LEVRE', 'LIBRE', 'LIENS', 'LIEUX', 'LIGNE', 'LISTE', 'LITRE', 'LIVRE',
  'LOCAL', 'LOGIS', 'LONGS', 'LOURD', 'LUEUR', 'LUNDI', 'LUTTE', 'MAINS', 'MAIRE', 'MALIN',
  'MARDI', 'MAREE', 'MARIE', 'MASSE', 'MATIN', 'MELON', 'MERCI', 'METAL', 'METRE', 'METRO',
  'MIEUX', 'MILLE', 'MINCE', 'MONDE', 'MONTE', 'MOQUE', 'MORAL', 'MORTS', 'MOTIF', 'MOTTE',
  'MOULE', 'MOYEN', 'MURET', 'MUSES', 'NAGER', 'NATTE', 'NEIGE', 'NERFS', 'NEUVE', 'NOBLE',
  'NOEUD', 'NOIRE', 'NOMME', 'NOTES', 'NOTRE', 'NOYER', 'NUAGE', 'NUITS', 'OBJET', 'OCEAN',
  'ODEUR', 'OFFRE', 'OMBRE', 'ONCLE', 'ONDES', 'OPERA', 'ORAGE', 'ORDRE', 'ORGUE', 'OSIER',
  'OUEST', 'OUTIL', 'OVALE', 'PACTE', 'PAGES', 'PAIRE', 'PALAIS'.slice(0, 5), 'PALME', 'PANNE', 'PARCS',
  'PAROI', 'PARTI', 'PASSE', 'PATES', 'PAUSE', 'PAYER', 'PECHE', 'PEINE', 'PELLE', 'PENSE',
  'PENTE', 'PERDU', 'PERLE', 'PERTE', 'PESTE', 'PETIT', 'PHARE', 'PHASE', 'PHOTO', 'PIANO',
  'PIECE', 'PIEDS', 'PIEGE', 'PILOT'.slice(0, 5), 'PINCE', 'PISTE', 'PLACE', 'PLAGE', 'PLAIE', 'PLANE',
  'PLANS', 'PLANT', 'PLATE', 'PLEIN', 'PLOMB', 'PLUIE', 'PLUME', 'POCHE', 'POEME', 'POIDS',
  'POING', 'POINT', 'POIRE', 'POMME', 'PONTS', 'PORTE', 'POSER', 'POSTE', 'POULE', 'POULS',
  'PREND', 'PRIME', 'PRISE', 'PRIVE', 'PROIE', 'PROSE', 'PUITS', 'QUART', 'QUASI', 'QUETE',
  'RADIO', 'RAIDE', 'RAMES', 'RANGE', 'RAYON', 'REINE', 'RENDE', 'RENTE', 'REPAS', 'RESTE',
  'REVES', 'RICHE', 'RIDES', 'RIENS', 'RIRES', 'RIVAL', 'ROBES', 'ROCHE', 'ROMAN', 'RONDE',
  'ROSES', 'ROUES', 'ROUGE', 'ROUTE', 'ROYAL', 'RUBAN', 'RUINE', 'RURAL', 'SABLE', 'SACRE',
  'SAINE', 'SAINT', 'SALLE', 'SALON', 'SALUT', 'SANTE', 'SAPIN', 'SAUCE', 'SAUTS', 'SAVON',
  'SCENE', 'SCORE', 'SEINE', 'SELLE', 'SENAT', 'SENSE', 'SERRE', 'SERVI', 'SEUIL', 'SEULS',
  'SIEGE', 'SIGNE', 'SINGE', 'SIROP', 'SITES', 'SOEUR', 'SOINS', 'SOIRS', 'SOLDE', 'SOLOS',
  'SOMME', 'SONGE', 'SONNE', 'SORTE', 'SOUCI', 'SOUPE', 'SOURD', 'SPORT', 'STADE', 'STAGE',
  'STAND', 'STYLE', 'SUCRE', 'SUEUR', 'SUITE', 'SUJET', 'SUPER', 'TABLE', 'TACHE', 'TAILLE'.slice(0, 5),
  'TALON', 'TANTE', 'TAPIS', 'TARIF', 'TARTE', 'TASSE', 'TEMPS', 'TENDE', 'TENIR', 'TENTE',
  'TERME', 'TERRE', 'TESTE', 'TEXTE', 'THEME', 'TIEDE', 'TIGRE', 'TIMBR'.slice(0, 5), 'TIRER', 'TISSU',
  'TITRE', 'TOILE', 'TOITS', 'TOMBE', 'TONNE', 'TORSE', 'TOTAL', 'TOURS', 'TRACE', 'TRAIN',
  'TRAIT', 'TRAME', 'TRIER', 'TROIS', 'TRONC', 'TRONE', 'TROUE', 'TUBES', 'TUILE', 'TULIP'.slice(0, 5),
  'UNION', 'UNITE', 'USAGE', 'USINE', 'USURE', 'UTILE', 'VAGUE', 'VALET', 'VALSE', 'VANNE',
  'VASTE', 'VEINE', 'VENDU', 'VENIR', 'VENTS', 'VENUE', 'VERBE', 'VERRE', 'VERSO', 'VERTE',
  'VESTE', 'VIDEO', 'VIEUX', 'VIGNE', 'VILLA', 'VILLE', 'VINGT', 'VIRUS', 'VISER', 'VITES',
  'VITRE', 'VIVRE', 'VOEUZ'.slice(0, 5), 'VOILE', 'VOIRE', 'VOIXS'.slice(0, 5), 'VOLER', 'VOLET', 'VOTRE',
  'VOUTE', 'VRAIE', 'WAGON', 'ZEBRE', 'ZEROS', 'ZONES'
].filter((w) => w.length === 5 && /^[A-Z]{5}$/.test(w));

type LetterState = 'correct' | 'present' | 'absent' | 'empty';

const KEYBOARD_ROWS = [
  ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
  ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', 'BACK'],
];

function evaluateGuess(guess: string, target: string): LetterState[] {
  const res: LetterState[] = Array(5).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      res[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] ?? 0) + 1;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] !== 'correct' && remaining[guess[i]] > 0) {
      res[i] = 'present';
      remaining[guess[i]]--;
    }
  }
  return res;
}

export const MotusGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [target, setTarget] = useState(() => WORDS_FR[Math.floor(Math.random() * WORDS_FR.length)]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [streak, setStreak] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setTarget(WORDS_FR[Math.floor(Math.random() * WORDS_FR.length)]);
    setGuesses([]);
    setCurrentGuess('');
    setNotice(null);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const submitGuess = useCallback(() => {
    if (phase !== 'PLAYING') return;
    if (currentGuess.length !== 5) {
      sound.playError();
      setNotice('Entrez 5 lettres avant de valider.');
      return;
    }
    setNotice(null);
    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess('');

    if (currentGuess === target) {
      sound.playWin();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      recordGameResult('motus', true, nextStreak * 100 + (7 - nextGuesses.length) * 20);
      setResult({
        title: 'Mot trouvé !',
        subtitle: `Bravo ! Vous avez trouvé "${target}" en ${nextGuesses.length} essai(s).`,
        won: true,
        score: nextStreak,
        scoreLabel: 'Série en cours',
      });
      setPhase('GAME_OVER');
    } else if (nextGuesses.length >= 6) {
      sound.playLose();
      setStreak(0);
      recordGameResult('motus', false);
      setResult({
        title: 'Essais épuisés',
        subtitle: `Le mot secret était "${target}".`,
        won: false,
      });
      setPhase('GAME_OVER');
    } else {
      sound.playMove();
    }
  }, [phase, currentGuess, guesses, target, streak]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (phase !== 'PLAYING') return;
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK') {
        sound.playClick();
        setCurrentGuess((g) => g.slice(0, -1));
      } else if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
        sound.playClick();
        setCurrentGuess((g) => g + key);
      }
    },
    [phase, currentGuess.length, submitGuess]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') handleKeyInput('ENTER');
      else if (e.key === 'Backspace') handleKeyInput('BACK');
      else {
        const up = e.key.toUpperCase();
        if (/^[A-Z]$/.test(up)) handleKeyInput(up);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleKeyInput]);

  // Compute keyboard letter best states
  const keyStates: Record<string, LetterState> = {};
  guesses.forEach((g) => {
    const evals = evaluateGuess(g, target);
    for (let i = 0; i < 5; i++) {
      const ch = g[i];
      const st = evals[i];
      const prev = keyStates[ch];
      if (st === 'correct' || (st === 'present' && prev !== 'correct') || !prev) {
        keyStates[ch] = st;
      }
    }
  });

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
      hudCenter={
        <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
          <span className="text-emerald-300">Essai {Math.min(6, guesses.length + 1)}/6</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Série : {streak}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-md">
        <div className="min-h-5 text-xs text-amber-300 font-medium text-center leading-snug px-2">
          {notice ?? 'Mot de 5 lettres sans accent'}
        </div>

        {/* 6x5 TV Studio Word Grid */}
        <div className="w-full max-w-[330px] rounded-2xl bg-gradient-to-b from-[#1D2842] to-[#11192B] border-2 border-white/15 p-3 shadow-[0_22px_45px_-12px_rgba(0,0,0,0.85)]">
          <div className="grid grid-rows-6 gap-2">
            {Array.from({ length: 6 }).map((_, r) => {
              const committed = guesses[r];
              const isCurrent = r === guesses.length;
              const evals = committed ? evaluateGuess(committed, target) : null;
              return (
                <div key={r} className="grid grid-cols-5 gap-2">
                  {Array.from({ length: 5 }).map((__, c) => {
                    const char = committed
                      ? committed[c]
                      : isCurrent
                      ? currentGuess[c] ?? ''
                      : '';
                    const st = evals ? evals[c] : 'empty';
                    return (
                      <div
                        key={c}
                        className={`aspect-square rounded-xl border flex items-center justify-center font-display text-2xl font-extrabold transition-all duration-150 ${
                          st === 'correct'
                            ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-300 border-b-4 border-b-emerald-800 text-white shadow-[0_0_12px_rgba(16,185,129,0.35)] animate-pop-in'
                            : st === 'present'
                            ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-200 border-b-4 border-b-amber-700 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.3)] animate-pop-in'
                            : st === 'absent'
                            ? 'bg-gradient-to-b from-slate-600 to-slate-700 border-slate-500/60 border-b-4 border-b-slate-900 text-slate-200'
                            : char
                            ? 'bg-[#1E293B] border-amber-300/70 border-b-4 border-b-slate-950 text-white scale-[1.03]'
                            : 'bg-[#090F1C] border-white/10 shadow-inner text-transparent'
                        }`}
                      >
                        {char}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mechanical AZERTY Visual Keyboard */}
        <div className="w-full space-y-1.5 pt-1">
          {KEYBOARD_ROWS.map((row, idx) => (
            <div key={idx} className="flex justify-center gap-1">
              {row.map((k) => {
                const st = keyStates[k];
                const isAction = k === 'ENTER' || k === 'BACK';
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleKeyInput(k)}
                    className={`h-11 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center transition-all border-b-[3px] active:translate-y-0.5 active:border-b-0 cursor-pointer ${
                      isAction
                        ? 'px-3 sm:px-4 bg-gradient-to-b from-amber-400 to-amber-500 border-b-amber-700 text-slate-950 hover:brightness-105'
                        : 'flex-1 max-w-[38px]'
                    } ${
                      !isAction && st === 'correct'
                        ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 border-b-emerald-800 text-white'
                        : !isAction && st === 'present'
                        ? 'bg-gradient-to-b from-amber-400 to-amber-500 border-b-amber-700 text-slate-950'
                        : !isAction && st === 'absent'
                        ? 'bg-slate-800 border-b-slate-950 text-slate-500'
                        : !isAction
                        ? 'bg-gradient-to-b from-slate-600 to-slate-700 border-b-slate-900 text-white hover:brightness-110'
                        : ''
                    }`}
                  >
                    {k === 'ENTER' ? (
                      <CornerDownLeft className="w-4 h-4" />
                    ) : k === 'BACK' ? (
                      <Delete className="w-4 h-4" />
                    ) : (
                      k
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </GameShell>
  );
};
