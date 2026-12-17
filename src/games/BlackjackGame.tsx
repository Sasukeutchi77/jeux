import React, { useState, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { PlayingCardBack, PlayingCardVisual, CasinoChipSvg, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

interface Card {
  suit: CardSuit;
  rank: number;
}

const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const META = GAMES_CATALOG.find((g) => g.id === 'blackjack')!;

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handValue(cards: Card[]): number {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 1) {
      aces++;
      total += 11;
    } else {
      total += Math.min(10, c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export const BlackjackGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [deck, setDeck] = useState<Card[]>(() => createDeck());
  const [bankroll, setBankroll] = useState(500);
  const [bet, setBet] = useState(25);
  const [roundStage, setRoundStage] = useState<'betting' | 'player' | 'resolved'>('betting');
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [message, setMessage] = useState('Choisissez votre mise et distribuez la main.');
  const [bestBank, setBestBank] = useState(() => getGameStats('blackjack').bestScore ?? 500);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetSession = useCallback(() => {
    setDeck(createDeck());
    setBankroll(500);
    setBet(25);
    setPlayerHand([]);
    setDealerHand([]);
    setRoundStage('betting');
    setMessage('Placez votre mise pour démarrer.');
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const ensureDeck = (d: Card[]): Card[] => (d.length < 15 ? createDeck() : d);

  const concludeRound = (pHand: Card[], dHand: Card[], activeBet: number, nextBankBase: number) => {
    const pv = handValue(pHand);
    const dv = handValue(dHand);
    const isNaturalBJ = pHand.length === 2 && pv === 21;
    let payout = 0;
    let msg = '';
    let won = false;

    if (pv > 21) {
      msg = `Vous dépassez 21 (${pv}) — Perdu.`;
    } else if (isNaturalBJ && !(dHand.length === 2 && dv === 21)) {
      payout = Math.floor(activeBet * 2.5);
      msg = 'Blackjack naturel ! Paiement 3:2 !';
      won = true;
    } else if (dv > 21) {
      payout = activeBet * 2;
      msg = `Le croupier saute (${dv}) — Gagné !`;
      won = true;
    } else if (pv > dv) {
      payout = activeBet * 2;
      msg = `Vous gagnez ${pv} contre ${dv} !`;
      won = true;
    } else if (pv === dv) {
      payout = activeBet;
      msg = `Égalité à ${pv} — Mise rendue.`;
    } else {
      msg = `Le croupier gagne ${dv} contre ${pv}.`;
    }

    const finalBank = nextBankBase + payout;
    setBankroll(finalBank);
    if (finalBank > bestBank) setBestBank(finalBank);
    setMessage(msg);
    setRoundStage('resolved');
    if (won) sound.playWin();
    else if (payout === activeBet) sound.playClick();
    else sound.playLose();

    if (finalBank <= 0) {
      recordGameResult('blackjack', false, bestBank);
      setResult({
        title: 'Tapis vide',
        subtitle: 'Vous n’avez plus de jetons sur la table.',
        won: false,
        score: bestBank,
        scoreLabel: 'Sommet de banque',
      });
      setTimeout(() => setPhase('GAME_OVER'), 900);
    }
  };

  const dealHand = () => {
    const activeBet = Math.min(bet, bankroll);
    if (activeBet <= 0) return;
    const d = [...ensureDeck(deck)];
    const pHand = [d.pop()!, d.pop()!];
    const dHand = [d.pop()!, d.pop()!];
    const afterBet = bankroll - activeBet;
    setDeck(d);
    setBet(activeBet);
    setBankroll(afterBet);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    sound.playCard();

    if (handValue(pHand) === 21) {
      concludeRound(pHand, dHand, activeBet, afterBet);
    } else {
      setRoundStage('player');
      setMessage('Carte pour tirer ou Rester pour laisser le croupier jouer.');
    }
  };

  const hit = () => {
    if (roundStage !== 'player') return;
    const d = [...ensureDeck(deck)];
    const nextHand = [...playerHand, d.pop()!];
    setDeck(d);
    setPlayerHand(nextHand);
    sound.playCard();
    if (handValue(nextHand) >= 21) {
      if (handValue(nextHand) > 21) {
        concludeRound(nextHand, dealerHand, bet, bankroll);
      } else {
        standWith(nextHand, d, bet, bankroll);
      }
    }
  };

  const standWith = (pHand: Card[], currentDeck: Card[], activeBet: number, bankBase: number) => {
    const d = [...ensureDeck(currentDeck)];
    const dHand = [...dealerHand];
    while (handValue(dHand) < 17) {
      dHand.push(d.pop()!);
    }
    setDeck(d);
    setDealerHand(dHand);
    sound.playCard();
    concludeRound(pHand, dHand, activeBet, bankBase);
  };

  const doubleDown = () => {
    if (roundStage !== 'player' || playerHand.length !== 2 || bankroll < bet) return;
    const d = [...ensureDeck(deck)];
    const nextHand = [...playerHand, d.pop()!];
    const newBank = bankroll - bet;
    const doubleBet = bet * 2;
    setBet(doubleBet);
    setBankroll(newBank);
    setPlayerHand(nextHand);
    sound.playCard();
    if (handValue(nextHand) > 21) {
      setDeck(d);
      concludeRound(nextHand, dealerHand, doubleBet, newBank);
    } else {
      standWith(nextHand, d, doubleBet, newBank);
    }
  };

  const cashOut = () => {
    recordGameResult('blackjack', bankroll > 500, bankroll);
    setResult({
      title: bankroll >= 500 ? 'Jolie sortie !' : 'Session terminée',
      subtitle: `Vous quittez la table avec ${bankroll} jetons.`,
      won: bankroll >= 500,
      score: bankroll,
      scoreLabel: 'Jetons encaissés',
    });
    setPhase('GAME_OVER');
  };

  const playerScore = handValue(playerHand);
  const dealerShown =
    roundStage === 'player' && dealerHand.length > 0
      ? handValue([dealerHand[0]])
      : handValue(dealerHand);

  return (
    <GameShell
      meta={META}
      phase={phase}
      mode={mode}
      difficulty={difficulty}
      onModeChange={setMode}
      onDifficultyChange={setDifficulty}
      onStart={resetSession}
      onRestart={resetSession}
      onBackToHub={onBackToHub}
      result={result}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">Jetons : {bankroll}</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300">Mise : {bet}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[660px]">
        <div className="w-full frame-mahogany rounded-3xl p-3">
          <div className="w-full rounded-2xl table-felt-green p-4 sm:p-6 space-y-6">
            {/* Dealer Area */}
            <div className="flex flex-col items-center gap-2 min-h-[120px]">
              <div className="text-xs font-semibold text-emerald-100/80 font-mono-num">
                Croupier {dealerHand.length > 0 ? `(${dealerShown})` : ''}
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {dealerHand.length === 0 ? (
                  <PlayingCardBack className="w-16 h-24 opacity-40" />
                ) : (
                  dealerHand.map((c, idx) =>
                    roundStage === 'player' && idx === 1 ? (
                      <PlayingCardBack key={idx} className="w-16 h-24" />
                    ) : (
                      <PlayingCardVisual key={idx} suit={c.suit} rank={c.rank} className="w-16 h-24" />
                    )
                  )
                )}
              </div>
            </div>

            {/* Table Felt Betting Circle & Banner */}
            <div className="flex flex-col items-center gap-2">
              <div className="text-[10px] tracking-[0.2em] uppercase text-amber-200/50 font-semibold text-center">
                Blackjack Paie 3 Pour 2 · Le Croupier Tire À 16
              </div>
              <div className="w-full flex items-center justify-center gap-3 py-2 px-4 rounded-xl bg-black/30 border border-amber-300/20 text-xs sm:text-sm text-amber-200 font-medium">
                <div className="shrink-0">
                  <CasinoChipSvg value={bet as 10 | 25 | 50 | 100} className="w-8 h-8" />
                </div>
                <span className="text-center">{message}</span>
              </div>
            </div>

            {/* Player Area */}
            <div className="flex flex-col items-center gap-2 min-h-[120px]">
              <div className="text-xs font-semibold text-white font-mono-num">
                Votre main {playerHand.length > 0 ? `(${playerScore})` : ''}
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {playerHand.length === 0 ? (
                  <div className="w-16 h-24 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center text-xs text-white/30">
                    21
                  </div>
                ) : (
                  playerHand.map((c, idx) => (
                    <PlayingCardVisual key={idx} suit={c.suit} rank={c.rank} className="w-16 h-24" />
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        {roundStage !== 'player' ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
            {([10, 25, 50, 100] as const).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={bankroll < chip}
                onClick={() => {
                  sound.playClick();
                  setBet(chip);
                }}
                className={`rounded-full p-0.5 transition-transform cursor-pointer disabled:opacity-35 ${
                  bet === chip ? 'ring-2 ring-amber-300 scale-110' : 'hover:scale-105'
                }`}
                aria-label={`Miser ${chip} jetons`}
              >
                <CasinoChipSvg value={chip} className="w-11 h-11" />
              </button>
            ))}
            <button
              type="button"
              onClick={dealHand}
              disabled={bankroll <= 0}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              Distribuer ({Math.min(bet, bankroll)})
            </button>
            <button
              type="button"
              onClick={cashOut}
              className="px-4 py-2.5 rounded-xl bg-[#161F33] hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Encaisser
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={hit}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              Carte (+1)
            </button>
            <button
              type="button"
              onClick={() => standWith(playerHand, deck, bet, bankroll)}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              Rester
            </button>
            {playerHand.length === 2 && bankroll >= bet && (
              <button
                type="button"
                onClick={doubleDown}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                Doubler (×2)
              </button>
            )}
          </div>
        )}
      </div>
    </GameShell>
  );
};
