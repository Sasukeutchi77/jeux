import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { PlayingCardVisual, SUIT_SYMBOL, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface Card {
  suit: CardSuit;
  rank: number; // 1=Ace (strongest), 2..13
}

interface TrickEntry {
  seat: number; // 0..3
  card: Card;
}

interface HeartsState {
  hands: Card[][];
  trick: TrickEntry[];
  turn: number; // 0..3
  roundPts: [number, number, number, number];
  totalPts: [number, number, number, number];
  heartsBroken: boolean;
  trickNumber: number;
  roundNumber: number;
  lastInfo: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'hearts')!;
const SUITS: CardSuit[] = ['clubs', 'diamonds', 'spades', 'hearts'];
const TARGET_LIMIT = 50;

function cardPower(r: number): number {
  return r === 1 ? 14 : r;
}

function cardKey(c: Card): string {
  return `${c.suit}-${c.rank}`;
}

function cardPoints(c: Card): number {
  if (c.suit === 'hearts') return 1;
  if (c.suit === 'spades' && c.rank === 12) return 13;
  return 0;
}

function sortHand(hand: Card[]): Card[] {
  const suitOrder: Record<CardSuit, number> = { clubs: 0, diamonds: 1, spades: 2, hearts: 3 };
  return [...hand].sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit] || cardPower(a.rank) - cardPower(b.rank));
}

function dealRound(prevTotals: [number, number, number, number], roundNumber: number): HeartsState {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ suit, rank });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands: Card[][] = [
    sortHand(deck.slice(0, 13)),
    sortHand(deck.slice(13, 26)),
    sortHand(deck.slice(26, 39)),
    sortHand(deck.slice(39, 52)),
  ];

  let starter = 0;
  for (let s = 0; s < 4; s++) {
    if (hands[s].some((c) => c.suit === 'clubs' && c.rank === 2)) {
      starter = s;
      break;
    }
  }

  return {
    hands,
    trick: [],
    turn: starter,
    roundPts: [0, 0, 0, 0],
    totalPts: prevTotals,
    heartsBroken: false,
    trickNumber: 1,
    roundNumber,
    lastInfo: `Manche ${roundNumber} — Le 2♣ ouvre le premier pli.`,
  };
}

function createInitialState(): HeartsState {
  return dealRound([0, 0, 0, 0], 1);
}

function getLegalCards(state: HeartsState, seat: number): Card[] {
  const hand = state.hands[seat];
  if (state.trick.length === 0) {
    if (state.trickNumber === 1) {
      const twoClubs = hand.find((c) => c.suit === 'clubs' && c.rank === 2);
      if (twoClubs) return [twoClubs];
    }
    if (!state.heartsBroken) {
      const nonHearts = hand.filter((c) => c.suit !== 'hearts');
      if (nonHearts.length > 0) return nonHearts;
    }
    return hand;
  }

  const leadSuit = state.trick[0].card.suit;
  const matching = hand.filter((c) => c.suit === leadSuit);
  if (matching.length > 0) return matching;

  if (state.trickNumber === 1) {
    const safe = hand.filter((c) => cardPoints(c) === 0);
    if (safe.length > 0) return safe;
  }
  return hand;
}

function chooseBotCard(state: HeartsState, seat: number, difficulty: Difficulty): Card {
  const legal = getLegalCards(state, seat);
  if (legal.length === 1) return legal[0];
  if (difficulty === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  // Void in lead suit: dump Q♠, K♠/A♠ (extreme), or highest ♥
  if (state.trick.length > 0 && legal[0].suit !== state.trick[0].card.suit) {
    const queenSpades = legal.find((c) => c.suit === 'spades' && c.rank === 12);
    if (queenSpades) return queenSpades;
    const hearts = legal.filter((c) => c.suit === 'hearts').sort((a, b) => cardPower(b.rank) - cardPower(a.rank));
    if (hearts.length > 0) return hearts[0];
    if (difficulty === 'extreme') {
      const highSpades = legal.filter((c) => c.suit === 'spades' && (c.rank === 1 || c.rank === 13));
      if (highSpades.length > 0) return highSpades[0];
    }
    if (difficulty === 'hard' || difficulty === 'extreme') {
      const desc = [...legal].sort((a, b) => cardPower(b.rank) - cardPower(a.rank));
      return desc[0];
    }
  }

  // Following suit on hard/extreme: duck with the highest card still strictly under the trick leader
  if ((difficulty === 'hard' || difficulty === 'extreme') && state.trick.length > 0) {
    const leadSuit = state.trick[0].card.suit;
    const highestLeadPower = Math.max(
      ...state.trick.filter((t) => t.card.suit === leadSuit).map((t) => cardPower(t.card.rank))
    );
    const under = legal
      .filter((c) => c.suit === leadSuit && cardPower(c.rank) < highestLeadPower)
      .sort((a, b) => cardPower(b.rank) - cardPower(a.rank));
    if (under.length > 0) return under[0];
    // Last to play on a penalty-free trick can safely shed highest non-Q♠ card
    if (difficulty === 'extreme' && state.trick.length === 3) {
      const trickHasPoints = state.trick.some((t) => cardPoints(t.card) > 0);
      if (!trickHasPoints) {
        const safeHigh = [...legal]
          .filter((c) => !(c.suit === 'spades' && c.rank === 12))
          .sort((a, b) => cardPower(b.rank) - cardPower(a.rank));
        if (safeHigh.length > 0) return safeHigh[0];
      }
    }
  }

  // Leading on extreme: avoid spades when holding high spades without Q♠, lead lowest safe card
  const sorted = [...legal].sort((a, b) => cardPower(a.rank) - cardPower(b.rank));
  if (difficulty === 'extreme' && state.trick.length === 0) {
    const safeLeads = sorted.filter((c) => c.suit !== 'spades' && c.suit !== 'hearts');
    if (safeLeads.length > 0) return safeLeads[0];
  }
  return sorted[0];
}

export const HeartsGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<HeartsState>(() => createInitialState());
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySeat = mode === 'online' && onlineSession ? onlineSession.mySlot - 1 : 0;

  const finishMatch = useCallback(
    (finalState: HeartsState) => {
      const minScore = Math.min(...finalState.totalPts);
      const myPts = finalState.totalPts[mySeat];
      const won = myPts === minScore;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('hearts', won, myPts, true);
      setResult({
        title: won ? 'Vous évitez les Cœurs !' : 'Fin de partie — Dame de Pique',
        subtitle: `Scores finaux : ${finalState.totalPts.join(' / ')} pts (objectif < ${TARGET_LIMIT}).`,
        won,
        score: myPts,
        scoreLabel: 'Vos points',
      });
      setTimeout(() => setPhase('GAME_OVER'), 420);
    },
    [mySeat]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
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
          const parsed = JSON.parse(room.stateJson) as HeartsState;
          setState(parsed);
          if (parsed.totalPts.some((p) => p >= TARGET_LIMIT)) {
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

  const playCard = useCallback(
    async (seat: number, card: Card) => {
      const hands = state.hands.map((h, i) => (i === seat ? h.filter((c) => cardKey(c) !== cardKey(card)) : h));
      const trick = [...state.trick, { seat, card }];
      const heartsBroken = state.heartsBroken || card.suit === 'hearts';
      sound.playCard();

      let nextState: HeartsState = {
        ...state,
        hands,
        trick,
        heartsBroken,
        turn: (seat + 1) % 4,
        lastInfo: `Place ${seat + 1} joue ${card.rank === 1 ? 'A' : card.rank}${SUIT_SYMBOL[card.suit]}.`,
      };

      if (trick.length === 4) {
        const leadSuit = trick[0].card.suit;
        let winnerEntry = trick[0];
        let trickPts = 0;
        for (const e of trick) {
          trickPts += cardPoints(e.card);
          if (e.card.suit === leadSuit && cardPower(e.card.rank) > cardPower(winnerEntry.card.rank)) {
            winnerEntry = e;
          }
        }

        const roundPts: [number, number, number, number] = [...state.roundPts] as [number, number, number, number];
        roundPts[winnerEntry.seat] += trickPts;

        if (hands[0].length === 0) {
          // End of round! Check shooting the moon
          const moonSeat = roundPts.findIndex((p) => p === 26);
          const totalPts: [number, number, number, number] = [...state.totalPts] as [number, number, number, number];
          if (moonSeat !== -1) {
            for (let i = 0; i < 4; i++) {
              if (i !== moonSeat) totalPts[i] += 26;
            }
          } else {
            for (let i = 0; i < 4; i++) totalPts[i] += roundPts[i];
          }

          if (totalPts.some((p) => p >= TARGET_LIMIT)) {
            nextState = {
              ...nextState,
              trick: [],
              roundPts,
              totalPts,
              lastInfo: 'Fin de partie !',
            };
            setState(nextState);
            if (mode === 'online' && onlineSession) {
              await pushOnlineMove(onlineSession.room.code, nextState, 1, 1);
            }
            finishMatch(nextState);
            return;
          } else {
            const nextRound = dealRound(totalPts, state.roundNumber + 1);
            setState(nextRound);
            if (mode === 'online' && onlineSession) {
              await pushOnlineMove(onlineSession.room.code, nextRound, nextRound.turn + 1, null);
            }
            return;
          }
        }

        nextState = {
          ...nextState,
          trick: [],
          roundPts,
          turn: winnerEntry.seat,
          trickNumber: state.trickNumber + 1,
          lastInfo: `Pli remporté par J${winnerEntry.seat + 1}${trickPts > 0 ? ` (+${trickPts} pts)` : ''}.`,
        };
      }

      setState(nextState);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(onlineSession.room.code, nextState, nextState.turn + 1, null);
      }
    },
    [state, mode, onlineSession, finishMatch]
  );

  // Bot turns (in AI mode seats 1..3; in Online mode any seat > players.length controlled by Host)
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    if (state.totalPts.some((p) => p >= TARGET_LIMIT)) return;

    const seat = state.turn;
    const isBotSeat =
      mode === 'ai'
        ? seat !== 0
        : mode === 'online' && onlineSession
        ? onlineSession.mySlot === 1 && !onlineSession.room.players.some((p) => p.slot === seat + 1)
        : false;

    if (!isBotSeat) return;

    const timer = setTimeout(() => {
      const card = chooseBotCard(state, seat, difficulty);
      playCard(seat, card);
    }, 520);

    return () => clearTimeout(timer);
  }, [phase, mode, state, difficulty, onlineSession, playCard]);

  const legalMyCards = phase === 'PLAYING' && state.turn === mySeat ? getLegalCards(state, mySeat) : [];
  const seatName = (s: number) => {
    if (s === mySeat) return 'Vous';
    if (mode === 'online' && onlineSession) {
      const p = onlineSession.room.players.find((pl) => pl.slot === s + 1);
      if (p) return p.name;
    }
    return ['Sud', 'Ouest', 'Nord', 'Est'][s];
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
      onlineInitialStateFactory={createInitialState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitialState());
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 text-xs font-mono-num">
          <span className="text-amber-300 font-bold">Vous : {state.totalPts[mySeat] + state.roundPts[mySeat]} pts</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">Manche {state.roundNumber}</span>
          {state.heartsBroken && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-rose-400">♥ ouverts</span>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[620px]">
        {/* Felt Card Table */}
        <div className="w-full rounded-[28px] p-2.5 sm:p-3.5 bg-gradient-to-b from-[#5A2D15] to-[#2A1308] border-2 border-[#7C4724] shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          <div className="felt-table rounded-[20px] border border-emerald-300/20 p-3 sm:p-5 flex flex-col items-center gap-3">
            {/* Scoreboard strip for all 4 seats */}
            <div className="grid grid-cols-4 gap-1.5 w-full">
              {[0, 1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`rounded-xl px-2 py-1.5 text-center border text-[11px] font-mono-num ${
                    state.turn === s
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                      : 'bg-black/25 border-white/10 text-slate-300'
                  }`}
                >
                  <div className="truncate">{seatName(s)}</div>
                  <div>{state.totalPts[s]} (+{state.roundPts[s]})</div>
                </div>
              ))}
            </div>

            {/* Center Trick Zone */}
            <div className="w-full min-h-[140px] rounded-2xl bg-black/25 border border-white/10 p-3 flex flex-col items-center justify-center gap-2">
              <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
                {state.trick.length === 0 ? (
                  <span className="text-xs text-slate-400">En attente de la première carte du pli...</span>
                ) : (
                  state.trick.map((entry) => (
                    <div key={entry.seat} className="flex flex-col items-center gap-1">
                      <PlayingCardVisual
                        suit={entry.card.suit}
                        rank={entry.card.rank}
                        compact
                        className="w-12 h-17 sm:w-14 sm:h-20"
                      />
                      <span className="text-[10px] font-mono-num text-slate-300">{seatName(entry.seat)}</span>
                    </div>
                  ))
                )}
              </div>
              <p className="text-xs text-emerald-200/90 text-center">{state.lastInfo}</p>
            </div>

            {/* Player Hand */}
            <div className="w-full pt-1">
              <div className="text-xs text-slate-300 mb-2 text-center">
                {state.turn === mySeat ? 'À vous de jouer — touchez une carte éclairée' : `Tour de ${seatName(state.turn)}...`}
              </div>
              <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2">
                {state.hands[mySeat].map((c) => {
                  const isLegal = legalMyCards.some((lc) => cardKey(lc) === cardKey(c));
                  return (
                    <button
                      key={cardKey(c)}
                      type="button"
                      disabled={!isLegal}
                      onClick={() => isLegal && playCard(mySeat, c)}
                      className={`transition-transform ${
                        isLegal
                          ? 'hover:-translate-y-1.5 active:scale-95 cursor-pointer ring-2 ring-amber-400/70 rounded-xl'
                          : 'opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <PlayingCardVisual suit={c.suit} rank={c.rank} compact className="w-11 h-16 sm:w-13 sm:h-19" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
