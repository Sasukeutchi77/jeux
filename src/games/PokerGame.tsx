import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { PlayingCardVisual, PlayingCardBack, CasinoChipSvg, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface Card {
  suit: CardSuit;
  rank: number; // 1=Ace, 2..13
}

type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

interface PokerState {
  handNumber: number;
  dealer: 1 | 2;
  street: Street;
  deck: Card[];
  hole1: Card[];
  hole2: Card[];
  community: Card[];
  stacks: [number, number];
  bets: [number, number];
  pot: number;
  turn: 1 | 2;
  acted: [boolean, boolean];
  lastAction: string;
  showdownTitle: string;
  handWinner: 1 | 2 | 0 | null; // 0 = split
}

const META = GAMES_CATALOG.find((g) => g.id === 'poker')!;
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const MAX_HANDS = 8;

function buildShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ suit, rank });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function rankVal(r: number): number {
  return r === 1 ? 14 : r;
}

function eval5(cards: Card[]): { score: number[]; label: string } {
  const vals = cards.map((c) => rankVal(c.rank)).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  const uniq = Array.from(new Set(vals));
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0];
    else if (uniq[0] === 14 && uniq[1] === 5 && uniq[2] === 4 && uniq[3] === 3 && uniq[4] === 2) straightHigh = 5;
  }

  const counts = new Map<number, number>();
  for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
  const groups = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  if (isFlush && straightHigh > 0) {
    return {
      score: [8, straightHigh],
      label: straightHigh === 14 ? 'Quinte Flush Royale' : 'Quinte Flush',
    };
  }
  if (groups[0][1] === 4) {
    return { score: [7, groups[0][0], groups[1][0]], label: 'Carré' };
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return { score: [6, groups[0][0], groups[1][0]], label: 'Full' };
  }
  if (isFlush) {
    return { score: [5, ...vals], label: 'Couleur' };
  }
  if (straightHigh > 0) {
    return { score: [4, straightHigh], label: 'Suite' };
  }
  if (groups[0][1] === 3) {
    return { score: [3, groups[0][0], groups[1][0], groups[2][0]], label: 'Brelan' };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return { score: [2, groups[0][0], groups[1][0], groups[2][0]], label: 'Double Paire' };
  }
  if (groups[0][1] === 2) {
    return { score: [1, groups[0][0], groups[1][0], groups[2][0], groups[3][0]], label: 'Paire' };
  }
  return { score: [0, ...vals], label: 'Carte Haute' };
}

function compareScores(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evalBest7(cards: Card[]): { score: number[]; label: string } {
  if (cards.length < 5) {
    const vals = cards.map((c) => rankVal(c.rank)).sort((a, b) => b - a);
    const hasPair = vals.length >= 2 && vals[0] === vals[1];
    return { score: [hasPair ? 1 : 0, ...vals], label: hasPair ? 'Paire' : 'Carte Haute' };
  }
  let best: { score: number[]; label: string } | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const res = eval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareScores(res.score, best.score) > 0) best = res;
          }
        }
      }
    }
  }
  return best!;
}

function dealNewHand(stacks: [number, number], handNumber: number, dealer: 1 | 2): PokerState {
  const deck = buildShuffledDeck();
  const hole1 = [deck.pop()!, deck.pop()!];
  const hole2 = [deck.pop()!, deck.pop()!];
  const community = [deck.pop()!, deck.pop()!, deck.pop()!, deck.pop()!, deck.pop()!];

  const sbIdx = dealer === 1 ? 0 : 1;
  const bbIdx = dealer === 1 ? 1 : 0;
  const sb = Math.min(10, stacks[sbIdx]);
  const bb = Math.min(20, stacks[bbIdx]);
  const nextStacks: [number, number] = [...stacks] as [number, number];
  nextStacks[sbIdx] -= sb;
  nextStacks[bbIdx] -= bb;

  const bets: [number, number] = [0, 0];
  bets[sbIdx] = sb;
  bets[bbIdx] = bb;

  return {
    handNumber,
    dealer,
    street: 'preflop',
    deck,
    hole1,
    hole2,
    community,
    stacks: nextStacks,
    bets,
    pot: sb + bb,
    turn: dealer, // SB (dealer in heads-up) acts first preflop
    acted: [false, false],
    lastAction: `Main ${handNumber}/${MAX_HANDS} — Blindes 10/20 posées.`,
    showdownTitle: '',
    handWinner: null,
  };
}

function createInitialState(): PokerState {
  return dealNewHand([1000, 1000], 1, 1);
}

export const PokerGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<PokerState>(() => createInitialState());
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishSession = useCallback(
    (finalState: PokerState) => {
      const winner = finalState.stacks[0] > finalState.stacks[1] ? 1 : finalState.stacks[1] > finalState.stacks[0] ? 2 : 0;
      const won = winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('poker', won, finalState.stacks[mySlot - 1]);
      setResult({
        title:
          winner === 0
            ? 'Égalité parfaite à la table'
            : won
            ? 'Victoire au Texas Hold’em !'
            : mode === 'ai'
            ? "L'adversaire rafle les jetons"
            : 'Votre adversaire remporte la table',
        subtitle: `Tapis final : ${finalState.stacks[0]} vs ${finalState.stacks[1]} jetons.`,
        won,
        score: finalState.stacks[mySlot - 1],
        scoreLabel: 'Jetons',
      });
      setTimeout(() => setPhase('GAME_OVER'), 350);
    },
    [mode, mySlot]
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
          const parsed = JSON.parse(room.stateJson) as PokerState;
          setState(parsed);
          if (room.status === 'finished' && room.winnerSlot !== null) {
            finishSession(parsed);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishSession]);

  const pushState = useCallback(
    async (next: PokerState, matchOver: boolean = false) => {
      setState(next);
      if (mode === 'online' && onlineSession) {
        const winSlot = matchOver
          ? next.stacks[0] >= next.stacks[1]
            ? 1
            : 2
          : null;
        await pushOnlineMove(onlineSession.room.code, next, next.turn, winSlot);
      }
      if (matchOver) finishSession(next);
    },
    [mode, onlineSession, finishSession]
  );

  const visibleBoardCount =
    state.street === 'preflop'
      ? 0
      : state.street === 'flop'
      ? 3
      : state.street === 'turn'
      ? 4
      : 5;

  const resolveShowdown = (curr: PokerState): PokerState => {
    const h1 = evalBest7([...curr.hole1, ...curr.community]);
    const h2 = evalBest7([...curr.hole2, ...curr.community]);
    const cmp = compareScores(h1.score, h2.score);
    const stacks: [number, number] = [...curr.stacks] as [number, number];
    let handWinner: 1 | 2 | 0 = 0;
    let showdownTitle = '';

    if (cmp > 0) {
      handWinner = 1;
      stacks[0] += curr.pot;
      showdownTitle = `J1 gagne (${h1.label})`;
    } else if (cmp < 0) {
      handWinner = 2;
      stacks[1] += curr.pot;
      showdownTitle = `J2 gagne (${h2.label})`;
    } else {
      handWinner = 0;
      stacks[0] += Math.floor(curr.pot / 2);
      stacks[1] += curr.pot - Math.floor(curr.pot / 2);
      showdownTitle = `Partage du pot (${h1.label})`;
    }

    return {
      ...curr,
      street: 'showdown',
      stacks,
      bets: [0, 0],
      handWinner,
      showdownTitle,
      lastAction: showdownTitle,
    };
  };

  const applyAction = useCallback(
    (action: 'fold' | 'call' | 'raise' | 'allin') => {
      if (state.street === 'showdown') return;
      const pIdx = state.turn === 1 ? 0 : 1;
      const oIdx = state.turn === 1 ? 1 : 0;
      const toCall = Math.max(0, state.bets[oIdx] - state.bets[pIdx]);

      if (action === 'fold') {
        sound.playCard();
        const stacks: [number, number] = [...state.stacks] as [number, number];
        stacks[oIdx] += state.pot;
        const next: PokerState = {
          ...state,
          street: 'showdown',
          stacks,
          bets: [0, 0],
          handWinner: state.turn === 1 ? 2 : 1,
          showdownTitle: `Joueur ${state.turn} se couche`,
          lastAction: `Joueur ${state.turn} se couche. Pot remporté !`,
        };
        const over = stacks[0] <= 0 || stacks[1] <= 0 || state.handNumber >= MAX_HANDS;
        pushState(next, over);
        return;
      }

      const stacks: [number, number] = [...state.stacks] as [number, number];
      const bets: [number, number] = [...state.bets] as [number, number];
      const acted: [boolean, boolean] = [...state.acted] as [boolean, boolean];
      let pot = state.pot;
      let msg = '';

      if (action === 'call') {
        const pay = Math.min(toCall, stacks[pIdx]);
        stacks[pIdx] -= pay;
        bets[pIdx] += pay;
        pot += pay;
        acted[pIdx] = true;
        msg = toCall === 0 ? `J${state.turn} dit Parole.` : `J${state.turn} suit (+${pay}).`;
        sound.playCard();
      } else {
        const extra = action === 'allin' ? stacks[pIdx] : Math.min(stacks[pIdx], toCall + 40);
        stacks[pIdx] -= extra;
        bets[pIdx] += extra;
        pot += extra;
        acted[pIdx] = true;
        if (bets[pIdx] > bets[oIdx]) acted[oIdx] = false;
        msg = action === 'allin' ? `J${state.turn} fait Tapis (${extra}) !` : `J${state.turn} relance (+${extra}).`;
        sound.playCapture();
      }

      const bothMatched = bets[0] === bets[1] && acted[0] && acted[1];
      const someoneAllIn = (stacks[0] === 0 || stacks[1] === 0) && bets[0] === bets[1];

      let nextState: PokerState = {
        ...state,
        stacks,
        bets,
        pot,
        acted,
        lastAction: msg,
        turn: state.turn === 1 ? 2 : 1,
      };

      if (bothMatched || someoneAllIn) {
        const order: Street[] = ['preflop', 'flop', 'turn', 'river', 'showdown'];
        const nextStreet = someoneAllIn && state.street !== 'river' ? 'showdown' : order[order.indexOf(state.street) + 1];
        if (nextStreet === 'showdown') {
          nextState = resolveShowdown(nextState);
          const over = nextState.stacks[0] <= 0 || nextState.stacks[1] <= 0 || nextState.handNumber >= MAX_HANDS;
          pushState(nextState, over);
          return;
        } else {
          nextState = {
            ...nextState,
            street: nextStreet,
            bets: [0, 0],
            acted: [false, false],
            turn: state.dealer === 1 ? 2 : 1, // Out of position (non-dealer) acts first postflop
            lastAction: `${msg} → Passage au ${nextStreet.toUpperCase()}.`,
          };
        }
      }

      pushState(nextState, false);
    },
    [state, pushState]
  );

  // AI decision loop
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || state.turn !== 2 || state.street === 'showdown') return;
    const timer = setTimeout(() => {
      const visibleBoard = state.community.slice(0, visibleBoardCount);
      const strength = evalBest7([...state.hole2, ...visibleBoard]);
      const cat = strength.score[0];
      const highCard = Math.max(rankVal(state.hole2[0].rank), rankVal(state.hole2[1].rank));
      const toCall = Math.max(0, state.bets[0] - state.bets[1]);

      if (difficulty === 'easy') {
        if (toCall > 120 && cat === 0 && Math.random() < 0.25) applyAction('fold');
        else if (state.stacks[1] >= toCall + 40 && cat >= 3 && Math.random() < 0.4) applyAction('raise');
        else applyAction('call');
      } else if (difficulty === 'medium') {
        if (toCall > 100 && cat === 0 && highCard < 11 && Math.random() < 0.72) {
          applyAction('fold');
        } else if (state.stacks[1] >= toCall + 40 && (cat >= 2 || (cat >= 1 && Math.random() < 0.45) || Math.random() < 0.16)) {
          applyAction('raise');
        } else if (toCall > 40 && cat === 0 && highCard < 9 && Math.random() < 0.55) {
          applyAction('fold');
        } else {
          applyAction('call');
        }
      } else if (difficulty === 'hard') {
        if (toCall > 60 && cat === 0 && highCard < 12 && Math.random() < 0.8) {
          applyAction('fold');
        } else if (state.stacks[1] >= toCall + 40 && (cat >= 2 || (cat >= 1 && highCard >= 10 && Math.random() < 0.6))) {
          applyAction('raise');
        } else if (toCall > 20 && cat === 0 && highCard < 10 && Math.random() < 0.65) {
          applyAction('fold');
        } else {
          applyAction('call');
        }
      } else {
        // Extreme: disciplined folds vs big overbets, strong value raises + calculated semi-bluffs
        const potOddsBad = toCall > state.pot * 0.65;
        if (cat >= 4 && state.stacks[1] > toCall + 60 && Math.random() < 0.55) {
          applyAction('allin');
        } else if (
          state.stacks[1] >= toCall + 40 &&
          (cat >= 2 || (cat >= 1 && highCard >= 11) || (cat === 0 && toCall === 0 && Math.random() < 0.22))
        ) {
          applyAction('raise');
        } else if (toCall > 0 && ((cat === 0 && (highCard < 11 || potOddsBad)) || (cat === 1 && potOddsBad && highCard < 10))) {
          applyAction('fold');
        } else {
          applyAction('call');
        }
      }
    }, 620);
    return () => clearTimeout(timer);
  }, [phase, mode, state, visibleBoardCount, difficulty, applyAction]);

  const handleNextHand = () => {
    if (state.stacks[0] <= 0 || state.stacks[1] <= 0 || state.handNumber >= MAX_HANDS) {
      finishSession(state);
      return;
    }
    sound.playCard();
    const nextDealer: 1 | 2 = state.dealer === 1 ? 2 : 1;
    const next = dealNewHand(state.stacks, state.handNumber + 1, nextDealer);
    pushState(next, false);
  };

  const canAct =
    phase === 'PLAYING' &&
    state.street !== 'showdown' &&
    (mode === 'ai' ? state.turn === 1 : state.turn === mySlot);

  const pIdx = mySlot === 1 ? 0 : 1;
  const oIdx = mySlot === 1 ? 1 : 0;
  const myCards = mySlot === 1 ? state.hole1 : state.hole2;
  const oppCards = mySlot === 1 ? state.hole2 : state.hole1;
  const toCall = Math.max(0, state.bets[oIdx] - state.bets[pIdx]);
  const revealOpp = state.street === 'showdown';

  const myLiveEval = evalBest7([...myCards, ...state.community.slice(0, visibleBoardCount)]);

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
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">Main {state.handNumber}/{MAX_HANDS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300 font-bold">Pot : {state.pot}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[600px]">
        {/* Casino Green Felt Table */}
        <div className="w-full frame-mahogany rounded-[28px] p-2.5 sm:p-3.5 border border-amber-300/20">
          <div className="table-felt-green rounded-[20px] border border-emerald-300/20 p-3.5 sm:p-5 flex flex-col items-center gap-4 shadow-[inset_0_4px_18px_rgba(0,0,0,0.65)]">
            {/* Opponent zone */}
            <div className="w-full flex items-center justify-between gap-3">
              <div className="text-xs font-mono-num">
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <span>{mode === 'ai' ? 'Bot Croupier' : 'Adversaire'}</span>
                  {state.dealer !== mySlot && (
                    <span className="w-5 h-5 rounded-full bg-gradient-to-b from-white to-slate-300 text-slate-950 border border-slate-500 font-black text-[10px] inline-flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                </div>
                <div className="text-amber-300">{state.stacks[oIdx]} jetons · Mise {state.bets[oIdx]}</div>
              </div>
              <div className="flex items-center gap-1.5">
                {oppCards.map((c, idx) =>
                  revealOpp ? (
                    <PlayingCardVisual key={idx} suit={c.suit} rank={c.rank} compact className="w-12 h-17 sm:w-14 sm:h-20" />
                  ) : (
                    <PlayingCardBack key={idx} className="w-12 h-17 sm:w-14 sm:h-20" />
                  )
                )}
              </div>
            </div>

            {/* Community Board & Pot */}
            <div className="w-full rounded-2xl bg-black/28 border border-amber-200/15 py-3 px-2.5 flex flex-col items-center gap-2.5 shadow-inner">
              <div className="flex items-center gap-2 text-xs font-mono-num text-amber-300 font-bold">
                <div className="flex items-center -space-x-3 mr-0.5">
                  <CasinoChipSvg value={25} className="w-6 h-6" />
                  <CasinoChipSvg value={100} className="w-6 h-6" />
                </div>
                <span>POT : {state.pot} JETONS</span>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300 uppercase">{state.street}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {Array.from({ length: 5 }).map((_, i) =>
                  i < visibleBoardCount ? (
                    <PlayingCardVisual
                      key={i}
                      suit={state.community[i].suit}
                      rank={state.community[i].rank}
                      compact
                      className="w-12 h-17 sm:w-14 sm:h-20"
                    />
                  ) : (
                    <div
                      key={i}
                      className="w-12 h-17 sm:w-14 sm:h-20 rounded-xl border border-dashed border-emerald-200/20 bg-black/15"
                    />
                  )
                )}
              </div>
              <p className="text-xs text-slate-200 text-center font-medium">{state.lastAction}</p>
            </div>

            {/* Player zone */}
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 sm:gap-2">
                {myCards.map((c, idx) => (
                  <PlayingCardVisual key={idx} suit={c.suit} rank={c.rank} className="w-14 h-20 sm:w-16 sm:h-24" />
                ))}
              </div>
              <div className="text-right text-xs font-mono-num">
                <div className="font-semibold text-white flex items-center justify-end gap-1.5">
                  {state.dealer === mySlot && (
                    <span className="w-5 h-5 rounded-full bg-gradient-to-b from-white to-slate-300 text-slate-950 border border-slate-500 font-black text-[10px] inline-flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                  <span>Vous</span>
                </div>
                <div className="text-amber-300 font-bold">{state.stacks[pIdx]} jetons · Mise {state.bets[pIdx]}</div>
                <div className="text-emerald-300 mt-0.5">{myLiveEval.label}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        {state.street === 'showdown' ? (
          <button
            type="button"
            onClick={handleNextHand}
            className="w-full max-w-xs min-h-[46px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            {state.stacks[0] <= 0 || state.stacks[1] <= 0 || state.handNumber >= MAX_HANDS
              ? 'Voir le résultat final'
              : 'Main suivante →'}
          </button>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
            <button
              type="button"
              disabled={!canAct}
              onClick={() => applyAction('fold')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold text-xs sm:text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              Se coucher
            </button>
            <button
              type="button"
              disabled={!canAct}
              onClick={() => applyAction('call')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              {toCall === 0 ? 'Parole' : `Suivre (${Math.min(toCall, state.stacks[pIdx])})`}
            </button>
            <button
              type="button"
              disabled={!canAct || state.stacks[pIdx] <= toCall}
              onClick={() => applyAction('raise')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              Relancer +40
            </button>
            <button
              type="button"
              disabled={!canAct || state.stacks[pIdx] === 0}
              onClick={() => applyAction('allin')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              Tapis ({state.stacks[pIdx]})
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
};
