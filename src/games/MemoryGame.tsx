import React, { useState, useCallback } from 'react';
import { Anchor, Crown, Diamond, Flame, Leaf, Moon, Sun, Zap } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface CardItem {
  id: number;
  pairId: number;
  flipped: boolean;
  matched: boolean;
}

const META = GAMES_CATALOG.find((g) => g.id === 'memory')!;

const SYMBOLS = [
  { icon: Crown, color: 'text-amber-400', bg: 'bg-amber-500/15' },
  { icon: Diamond, color: 'text-cyan-400', bg: 'bg-cyan-500/15' },
  { icon: Flame, color: 'text-rose-400', bg: 'bg-rose-500/15' },
  { icon: Leaf, color: 'text-emerald-400', bg: 'bg-emerald-500/15' },
  { icon: Moon, color: 'text-indigo-400', bg: 'bg-indigo-500/15' },
  { icon: Sun, color: 'text-yellow-400', bg: 'bg-yellow-500/15' },
  { icon: Anchor, color: 'text-sky-400', bg: 'bg-sky-500/15' },
  { icon: Zap, color: 'text-purple-400', bg: 'bg-purple-500/15' },
];

function buildCards(): CardItem[] {
  const pairs: number[] = [];
  for (let i = 0; i < 8; i++) {
    pairs.push(i, i);
  }
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs.map((pairId, idx) => ({
    id: idx,
    pairId,
    flipped: false,
    matched: false,
  }));
}

export const MemoryGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [cards, setCards] = useState<CardItem[]>(() => buildCards());
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setCards(buildCards());
    setSelectedIds([]);
    setLocked(false);
    setMoves(0);
    setTurn(1);
    setScores([0, 0]);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const handleCardClick = (id: number) => {
    if (phase !== 'PLAYING' || locked) return;
    const card = cards[id];
    if (card.flipped || card.matched) return;

    sound.playCard();
    const nextCards = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    setCards(nextCards);

    const nextSelected = [...selectedIds, id];
    setSelectedIds(nextSelected);

    if (nextSelected.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSelected;
      const first = nextCards[firstId];
      const second = nextCards[secondId];

      if (first.pairId === second.pairId) {
        setTimeout(() => {
          sound.playCapture();
          const matchedCards = nextCards.map((c) =>
            c.id === firstId || c.id === secondId ? { ...c, matched: true } : c
          );
          setCards(matchedCards);
          const nextScores: [number, number] = [
            scores[0] + (turn === 1 ? 1 : 0),
            scores[1] + (turn === 2 ? 1 : 0),
          ];
          setScores(nextScores);
          setSelectedIds([]);
          setLocked(false);

          if (matchedCards.every((c) => c.matched)) {
            sound.playWin();
            if (mode === 'solo') {
              recordGameResult('memory', true, nextMoves, true);
              setResult({
                title: 'Mémoire d’éléphant !',
                subtitle: `Toutes les 8 paires ont été retrouvées en ${nextMoves} essais.`,
                won: true,
                score: nextMoves,
                scoreLabel: 'Nombre d’essais',
              });
            } else {
              const p1 = nextScores[0];
              const p2 = nextScores[1];
              recordGameResult('memory', p1 >= p2, Math.max(p1, p2));
              setResult({
                title:
                  p1 === p2
                    ? 'Égalité parfaite !'
                    : p1 > p2
                    ? 'Joueur 1 gagne !'
                    : 'Joueur 2 gagne !',
                subtitle: `Score final : J1 (${p1} paires) — J2 (${p2} paires)`,
                won: true,
                score: Math.max(p1, p2),
                scoreLabel: 'Paires trouvées',
              });
            }
            setPhase('GAME_OVER');
          }
        }, 280);
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c) => (c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c))
          );
          setSelectedIds([]);
          setLocked(false);
          if (mode === 'local') setTurn((t) => (t === 1 ? 2 : 1));
        }, 680);
      }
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
      hudCenter={
        mode === 'solo' ? (
          <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
            <span className="text-purple-300">Paires : {scores[0]}/8</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">Essais : {moves}</span>
          </div>
        ) : (
          <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
            <span className={turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
              J1 : {scores[0]}
            </span>
            <span className="text-slate-600">vs</span>
            <span className={turn === 2 ? 'text-purple-300 font-bold' : 'text-slate-400'}>
              J2 : {scores[1]}
            </span>
          </div>
        )
      }
    >
      <div className="frame-mahogany w-full max-w-[470px] aspect-square rounded-2xl p-2.5 border border-amber-200/15">
        <div className="table-felt-green w-full h-full rounded-xl p-3 border border-black/45 shadow-[inset_0_3px_12px_rgba(0,0,0,0.65)]">
          <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full h-full">
            {cards.map((card) => {
              const Sym = SYMBOLS[card.pairId];
              const Icon = Sym.icon;
              const faceUp = card.flipped || card.matched;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleCardClick(card.id)}
                  disabled={faceUp || locked}
                  className={`relative rounded-xl border-2 flex items-center justify-center transition-all duration-200 shadow-md ${
                    faceUp
                      ? `bg-gradient-to-br from-[#FFFDF7] to-[#EAE2D0] ${
                          card.matched
                            ? 'border-emerald-400 ring-2 ring-emerald-400/40 scale-[0.97]'
                            : 'border-amber-200'
                        }`
                      : 'bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#1E1B4B] border-amber-300/45 hover:border-amber-300 hover:-translate-y-0.5 cursor-pointer'
                  }`}
                  aria-label="Carte Memory"
                >
                  {faceUp ? (
                    <div className={`w-[78%] h-[78%] rounded-lg ${Sym.bg} flex items-center justify-center animate-pop-in border border-black/10`}>
                      <Icon className={`w-7 h-7 md:w-9 md:h-9 ${Sym.color} drop-shadow-xs`} />
                    </div>
                  ) : (
                    <svg viewBox="0 0 48 48" className="w-[72%] h-[72%] opacity-65" aria-hidden="true">
                      <rect x="4" y="4" width="40" height="40" rx="6" fill="none" stroke="#FCD34D" strokeWidth="1.5" strokeDasharray="3 2" />
                      <polygon points="24,10 34,24 24,38 14,24" fill="none" stroke="#FCD34D" strokeWidth="1.5" />
                      <circle cx="24" cy="24" r="4" fill="#FCD34D" fillOpacity="0.65" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
