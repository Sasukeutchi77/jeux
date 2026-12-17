import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'hangman')!;

const WORD_BANK: { word: string; theme: string }[] = [
  { word: 'PYRAMIDE', theme: 'Monument antique' },
  { word: 'HORLOGE', theme: 'Mesure du temps' },
  { word: 'BOUSSOLE', theme: 'Navigation' },
  { word: 'CARAVELLE', theme: 'Navire d’exploration' },
  { word: 'LABYRINTHE', theme: 'Architecture & Jeu' },
  { word: 'ARCHIPEL', theme: 'Géographie' },
  { word: 'CITADELLE', theme: 'Forteresse' },
  { word: 'LANTERNE', theme: 'Lumière' },
  { word: 'ECHIQUIER', theme: 'Jeu de plateau' },
  { word: 'METEORITE', theme: 'Astronomie' },
  { word: 'PARCHEMIN', theme: 'Écriture ancienne' },
  { word: 'ORCHESTRE', theme: 'Musique' },
  { word: 'CROISSANT', theme: 'Boulangerie' },
  { word: 'FALAISE', theme: 'Littoral' },
  { word: 'CASCADE', theme: 'Nature' },
  { word: 'TORNADE', theme: 'Météo' },
  { word: 'DIAMANT', theme: 'Pierre précieuse' },
  { word: 'VIOLONCELLE', theme: 'Instrument' },
  { word: 'PAPILLON', theme: 'Insecte' },
  { word: 'COURONNE', theme: 'Royauté' },
];

const KEY_ROWS = ['AZERTYUIOP'.split(''), 'QSDFGHJKLM'.split(''), 'WXCVBN'.split('')];
const MAX_ERRORS = 7;

export const HangmanGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [entry, setEntry] = useState(() => WORD_BANK[0]);
  const [guessed, setGuessed] = useState<string[]>([]);
  const [streak, setStreak] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    const pick = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
    setEntry(pick);
    setGuessed([]);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const wrongCount = guessed.filter((l) => !entry.word.includes(l)).length;
  const wordSolved = entry.word.split('').every((ch) => guessed.includes(ch));

  const tryLetter = useCallback(
    (letter: string) => {
      if (phase !== 'PLAYING' || guessed.includes(letter) || wrongCount >= MAX_ERRORS || wordSolved) return;
      const nextGuessed = [...guessed, letter];
      setGuessed(nextGuessed);

      const hit = entry.word.includes(letter);
      if (hit) sound.playMove();
      else sound.playError();

      const nextWrongs = nextGuessed.filter((l) => !entry.word.includes(l)).length;
      const nextSolved = entry.word.split('').every((ch) => nextGuessed.includes(ch));

      if (nextSolved) {
        sound.playWin();
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        recordGameResult('hangman', true, nextStreak);
        setResult({
          title: 'Mot déchiffré !',
          subtitle: `Le mot était « ${entry.word} » (${nextWrongs} erreur(s)).`,
          won: true,
          score: nextStreak,
          scoreLabel: 'Série en cours',
        });
        setTimeout(() => setPhase('GAME_OVER'), 420);
      } else if (nextWrongs >= MAX_ERRORS) {
        sound.playLose();
        setStreak(0);
        recordGameResult('hangman', false);
        setResult({
          title: 'Pendu !',
          subtitle: `Le mot secret était « ${entry.word} ».`,
          won: false,
        });
        setTimeout(() => setPhase('GAME_OVER'), 420);
      }
    },
    [phase, guessed, wrongCount, wordSolved, entry.word, streak]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (/^[A-Z]$/.test(k)) tryLetter(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, tryLetter]);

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
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-rose-300 font-bold">Erreurs : {wrongCount}/{MAX_ERRORS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Série : {streak}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[460px]">
        <div className="w-full frame-mahogany rounded-2xl p-3">
          <div className="w-full rounded-xl bg-[#0F1B18] border border-white/10 p-5 flex flex-col items-center gap-4 shadow-inner">
            <div className="text-xs font-medium text-emerald-300">
              Indice thème · {entry.theme}
            </div>

            {/* Chalkboard Progressive Gallows SVG */}
            <svg viewBox="0 0 180 140" className="w-44 h-36" fill="none">
              <line x1="20" y1="128" x2="100" y2="128" stroke="#D6C6A5" strokeWidth="4" strokeLinecap="round" />
              <line x1="45" y1="128" x2="45" y2="16" stroke="#D6C6A5" strokeWidth="4" strokeLinecap="round" />
              <line x1="45" y1="16" x2="115" y2="16" stroke="#D6C6A5" strokeWidth="4" strokeLinecap="round" />
              <line x1="45" y1="36" x2="65" y2="16" stroke="#D6C6A5" strokeWidth="3" strokeLinecap="round" />
              {wrongCount >= 1 && <line x1="115" y1="16" x2="115" y2="34" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />}
              {wrongCount >= 2 && <circle cx="115" cy="46" r="12" stroke="#F8FAFC" strokeWidth="3" />}
              {wrongCount >= 3 && <line x1="115" y1="58" x2="115" y2="90" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />}
              {wrongCount >= 4 && <line x1="115" y1="68" x2="96" y2="82" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />}
              {wrongCount >= 5 && <line x1="115" y1="68" x2="134" y2="82" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />}
              {wrongCount >= 6 && <line x1="115" y1="90" x2="100" y2="114" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />}
              {wrongCount >= 7 && <line x1="115" y1="90" x2="130" y2="114" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />}
            </svg>

            {/* Word slots */}
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {entry.word.split('').map((ch, idx) => {
                const revealed = guessed.includes(ch) || wrongCount >= MAX_ERRORS;
                return (
                  <div
                    key={idx}
                    className={`w-8 h-10 rounded-lg border-b-2 flex items-center justify-center font-display font-extrabold text-xl ${
                      revealed
                        ? entry.word.split('').every((c) => guessed.includes(c))
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-slate-800 border-amber-400 text-white'
                        : 'bg-black/30 border-slate-500 text-transparent'
                    }`}
                  >
                    {revealed ? ch : '_'}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* AZERTY Visual Keyboard */}
        <div className="flex flex-col items-center gap-1.5 w-full">
          {KEY_ROWS.map((row, ri) => (
            <div key={ri} className="flex items-center justify-center gap-1 w-full">
              {row.map((letter) => {
                const used = guessed.includes(letter);
                const good = used && entry.word.includes(letter);
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={used}
                    onClick={() => tryLetter(letter)}
                    className={`h-11 min-w-[26px] sm:min-w-[30px] flex-1 max-w-[38px] rounded-lg font-display font-bold text-xs sm:text-sm border-b-2 transition-colors ${
                      used
                        ? good
                          ? 'bg-emerald-600 border-emerald-800 text-white opacity-80'
                          : 'bg-slate-800 border-slate-950 text-slate-500 opacity-45'
                        : 'bg-slate-700 hover:bg-slate-600 border-slate-900 text-white cursor-pointer'
                    }`}
                  >
                    {letter}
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
