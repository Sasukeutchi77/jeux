import React, { useState, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { PlayingCardBack, PlayingCardVisual, SUIT_SYMBOL, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface SolCard {
  id: string;
  suit: CardSuit;
  rank: number;
  faceUp: boolean;
}

type Selection =
  | { source: 'waste' }
  | { source: 'tableau'; col: number; index: number }
  | null;

const SUITS: CardSuit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
const META = GAMES_CATALOG.find((g) => g.id === 'solitaire')!;

function isRed(suit: CardSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

function dealSolitaire() {
  const deck: SolCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau: SolCard[][] = Array.from({ length: 7 }, () => []);
  for (let c = 0; c < 7; c++) {
    for (let r = 0; r <= c; r++) {
      const card = deck.pop()!;
      card.faceUp = r === c;
      tableau[c].push(card);
    }
  }
  const stock = deck.map((c) => ({ ...c, faceUp: false }));
  const foundations: SolCard[][] = [[], [], [], []];
  return { tableau, stock, waste: [] as SolCard[], foundations };
}

export const SolitaireGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [tableau, setTableau] = useState<SolCard[][]>(() => dealSolitaire().tableau);
  const [stock, setStock] = useState<SolCard[]>([]);
  const [waste, setWaste] = useState<SolCard[]>([]);
  const [foundations, setFoundations] = useState<SolCard[][]>([[], [], [], []]);
  const [selected, setSelected] = useState<Selection>(null);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    const dealt = dealSolitaire();
    setTableau(dealt.tableau);
    setStock(dealt.stock);
    setWaste(dealt.waste);
    setFoundations(dealt.foundations);
    setSelected(null);
    setMoves(0);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const checkVictory = (nextFoundations: SolCard[][], nextMoves: number) => {
    const total = nextFoundations.reduce((acc, f) => acc + f.length, 0);
    if (total === 52) {
      sound.playWin();
      recordGameResult('solitaire', true, nextMoves, true);
      setResult({
        title: 'Solitaire réussi !',
        subtitle: `Les 4 couleurs sont triées en ${nextMoves} coups.`,
        won: true,
        score: nextMoves,
        scoreLabel: 'Coups',
      });
      setTimeout(() => setPhase('GAME_OVER'), 350);
    }
  };

  const drawStock = () => {
    setSelected(null);
    if (stock.length > 0) {
      const nextStock = [...stock];
      const top = { ...nextStock.pop()!, faceUp: true };
      setStock(nextStock);
      setWaste([...waste, top]);
      sound.playCard();
    } else if (waste.length > 0) {
      setStock([...waste].reverse().map((c) => ({ ...c, faceUp: false })));
      setWaste([]);
      sound.playClick();
    }
  };

  const tryAutoFoundation = (card: SolCard, from: Selection) => {
    const fIdx = SUITS.indexOf(card.suit);
    const pile = foundations[fIdx];
    const needed = pile.length + 1;
    if (card.rank !== needed) return false;

    const nextFoundations = foundations.map((f, i) => (i === fIdx ? [...f, card] : f));
    if (from?.source === 'waste') {
      setWaste(waste.slice(0, -1));
    } else if (from?.source === 'tableau') {
      const col = tableau[from.col];
      if (from.index !== col.length - 1) return false;
      const nextTab = tableau.map((c, ci) => {
        if (ci !== from.col) return c;
        const trimmed = c.slice(0, -1);
        if (trimmed.length > 0) trimmed[trimmed.length - 1] = { ...trimmed[trimmed.length - 1], faceUp: true };
        return trimmed;
      });
      setTableau(nextTab);
    }
    setFoundations(nextFoundations);
    setSelected(null);
    const nm = moves + 1;
    setMoves(nm);
    sound.playCapture();
    checkVictory(nextFoundations, nm);
    return true;
  };

  const moveSelectedToTableau = (targetCol: number) => {
    if (!selected) return;
    let movingCards: SolCard[] = [];
    if (selected.source === 'waste') {
      if (waste.length === 0) return;
      movingCards = [waste[waste.length - 1]];
    } else {
      if (selected.col === targetCol) {
        setSelected(null);
        return;
      }
      movingCards = tableau[selected.col].slice(selected.index);
    }
    const lead = movingCards[0];
    const destCol = tableau[targetCol];
    const valid =
      destCol.length === 0
        ? lead.rank === 13
        : destCol[destCol.length - 1].faceUp &&
          isRed(destCol[destCol.length - 1].suit) !== isRed(lead.suit) &&
          destCol[destCol.length - 1].rank === lead.rank + 1;

    if (!valid) {
      sound.playError();
      setSelected(null);
      return;
    }

    if (selected.source === 'waste') {
      setWaste(waste.slice(0, -1));
      setTableau(tableau.map((c, i) => (i === targetCol ? [...c, ...movingCards] : c)));
    } else {
      const srcCol = selected.col;
      const srcIdx = selected.index;
      setTableau(
        tableau.map((c, i) => {
          if (i === srcCol) {
            const rem = c.slice(0, srcIdx);
            if (rem.length > 0) rem[rem.length - 1] = { ...rem[rem.length - 1], faceUp: true };
            return rem;
          }
          if (i === targetCol) return [...c, ...movingCards];
          return c;
        })
      );
    }
    setSelected(null);
    setMoves((m) => m + 1);
    sound.playCard();
  };

  const moveSelectedToFoundation = (fIdx: number) => {
    if (!selected) return;
    let card: SolCard | null = null;
    if (selected.source === 'waste') card = waste[waste.length - 1] ?? null;
    else if (selected.index === tableau[selected.col].length - 1) card = tableau[selected.col][selected.index];
    if (!card || SUITS[fIdx] !== card.suit) {
      setSelected(null);
      return;
    }
    tryAutoFoundation(card, selected);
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
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-emerald-300 font-bold">
            Fondations : {foundations.reduce((s, f) => s + f.length, 0)}/52
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">Coups : {moves}</span>
        </div>
      }
    >
      <div className="w-full max-w-[720px] frame-mahogany rounded-2xl p-2.5 sm:p-3">
        <div className="w-full rounded-xl table-felt-green p-3 sm:p-4 space-y-4">
          {/* Top Row: Stock + Waste + 4 Foundations */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-center">
            <button
              type="button"
              onClick={drawStock}
              className="aspect-[2/3] w-full rounded-xl border border-white/25 bg-black/25 flex items-center justify-center cursor-pointer"
              aria-label="Pioche"
            >
              {stock.length > 0 ? (
                <PlayingCardBack className="w-full h-full" />
              ) : (
                <span className="text-xs font-bold text-emerald-100/70">↻</span>
              )}
            </button>

            <div className="aspect-[2/3] w-full">
              {waste.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const top = waste[waste.length - 1];
                    if (selected?.source === 'waste') {
                      if (!tryAutoFoundation(top, { source: 'waste' })) setSelected(null);
                    } else {
                      sound.playClick();
                      setSelected({ source: 'waste' });
                    }
                  }}
                  className="w-full h-full cursor-pointer"
                >
                  <PlayingCardVisual
                    suit={waste[waste.length - 1].suit}
                    rank={waste[waste.length - 1].rank}
                    selected={selected?.source === 'waste'}
                    compact
                    className="w-full h-full"
                  />
                </button>
              ) : (
                <div className="w-full h-full rounded-xl border border-dashed border-white/15" />
              )}
            </div>

            <div />

            {SUITS.map((suit, fIdx) => {
              const pile = foundations[fIdx];
              const top = pile[pile.length - 1];
              return (
                <button
                  key={suit}
                  type="button"
                  onClick={() => moveSelectedToFoundation(fIdx)}
                  className="aspect-[2/3] w-full rounded-xl border border-amber-300/30 bg-black/25 flex items-center justify-center cursor-pointer"
                  aria-label={`Fondation ${suit}`}
                >
                  {top ? (
                    <PlayingCardVisual suit={top.suit} rank={top.rank} compact className="w-full h-full" />
                  ) : (
                    <span className={`text-xl opacity-45 ${isRed(suit) ? 'text-rose-300' : 'text-slate-200'}`}>
                      {SUIT_SYMBOL[suit]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 7 Tableau Columns */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-start min-h-[270px]">
            {tableau.map((col, colIdx) => (
              <div key={colIdx} className="flex flex-col items-center w-full">
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => moveSelectedToTableau(colIdx)}
                    className="aspect-[2/3] w-full rounded-xl border border-dashed border-white/20 text-[10px] text-white/30 flex items-center justify-center cursor-pointer"
                  >
                    R
                  </button>
                ) : (
                  col.map((card, cardIdx) => {
                    const isSel =
                      selected?.source === 'tableau' &&
                      selected.col === colIdx &&
                      cardIdx >= selected.index;
                    return (
                      <div
                        key={card.id}
                        style={{ marginTop: cardIdx === 0 ? 0 : '-72%' }}
                        className="w-full relative"
                      >
                        {card.faceUp ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (selected) {
                                if (
                                  selected.source === 'tableau' &&
                                  selected.col === colIdx &&
                                  selected.index === cardIdx &&
                                  cardIdx === col.length - 1
                                ) {
                                  if (!tryAutoFoundation(card, selected)) setSelected(null);
                                  return;
                                }
                                if (cardIdx === col.length - 1 && selected.source !== 'tableau' || (selected.source === 'tableau' && selected.col !== colIdx)) {
                                  moveSelectedToTableau(colIdx);
                                  return;
                                }
                              }
                              sound.playClick();
                              setSelected({ source: 'tableau', col: colIdx, index: cardIdx });
                            }}
                            className="w-full aspect-[2/3] cursor-pointer block"
                          >
                            <PlayingCardVisual
                              suit={card.suit}
                              rank={card.rank}
                              selected={isSel}
                              compact
                              className="w-full h-full"
                            />
                          </button>
                        ) : (
                          <div className="w-full aspect-[2/3]">
                            <PlayingCardBack className="w-full h-full" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
