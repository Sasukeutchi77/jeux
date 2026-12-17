import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Layers } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { PlayingCardVisual, PlayingCardBack, cardRankLabel, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface Card {
  id: string;
  suit: CardSuit;
  rank: number; // 1=As, 7..13
}

interface BluffState {
  hands: Card[][];
  pile: Card[];
  declaredRank: number | null;
  lastClaim: { seat: number; count: number; cards: Card[] } | null;
  lastReveal: { challenger: number; accused: number; lied: boolean; cards: Card[]; pilePicked: number } | null;
  turn: number; // 0..3
  lastInfo: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'bluff')!;
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS = [7, 8, 9, 10, 11, 12, 13, 1];

function createInitialState(): BluffState {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const sort = (arr: Card[]) => [...arr].sort((a, b) => (a.rank === 1 ? 14 : a.rank) - (b.rank === 1 ? 14 : b.rank));
  return {
    hands: [
      sort(deck.slice(0, 8)),
      sort(deck.slice(8, 16)),
      sort(deck.slice(16, 24)),
      sort(deck.slice(24, 32)),
    ],
    pile: [],
    declaredRank: null,
    lastClaim: null,
    lastReveal: null,
    turn: 0,
    lastInfo: 'Choisissez 1 à 3 cartes et annoncez leur rang pour ouvrir la manche.',
  };
}

export const BluffGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<BluffState>(() => createInitialState());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickRank, setPickRank] = useState<number>(1);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySeat = mode === 'online' && onlineSession ? onlineSession.mySlot - 1 : 0;

  const finishMatch = useCallback(
    (winnerSeat: number) => {
      const won = winnerSeat === mySeat;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('bluff', won);
      setResult({
        title: won ? 'Vous videz votre main !' : `Place ${winnerSeat + 1} remporte la manche`,
        subtitle: won
          ? 'Vos bluffs et lectures de table ont payé.'
          : 'Un adversaire a posé sa dernière carte sans être démasqué.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 350);
    },
    [mySeat]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
    setSelectedIds([]);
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
          const parsed = JSON.parse(room.stateJson) as BluffState;
          setState(parsed);
          const winner = parsed.hands.findIndex((h) => h.length === 0);
          if (winner !== -1) finishMatch(winner);
          else if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const commitState = useCallback(
    async (next: BluffState) => {
      setState(next);
      const winner = next.hands.findIndex((h) => h.length === 0);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          next,
          next.turn + 1,
          winner !== -1 ? winner + 1 : null
        );
      }
      if (winner !== -1) finishMatch(winner);
    },
    [mode, onlineSession, finishMatch]
  );

  const playCards = useCallback(
    (seat: number, cardIds: string[], announced: number) => {
      const hand = state.hands[seat];
      const played = hand.filter((c) => cardIds.includes(c.id));
      if (played.length === 0 || played.length > 3) return;

      sound.playCard();
      const remaining = hand.filter((c) => !cardIds.includes(c.id));
      const hands = state.hands.map((h, i) => (i === seat ? remaining : h));
      const nextTurn = (seat + 1) % 4;
      const rankStr = cardRankLabel(announced);

      commitState({
        hands,
        pile: [...state.pile, ...played],
        declaredRank: announced,
        lastClaim: { seat, count: played.length, cards: played },
        lastReveal: null,
        turn: nextTurn,
        lastInfo: `J${seat + 1} pose ${played.length} carte${played.length > 1 ? 's' : ''} et annonce « ${rankStr} ».`,
      });
      if (seat === mySeat) setSelectedIds([]);
    },
    [state, mySeat, commitState]
  );

  const callMenteur = useCallback(
    (challengerSeat: number) => {
      if (!state.lastClaim || state.declaredRank === null) return;
      const accused = state.lastClaim.seat;
      const lied = state.lastClaim.cards.some((c) => c.rank !== state.declaredRank);
      const loser = lied ? accused : challengerSeat;
      const nextStarter = lied ? challengerSeat : accused;
      const pileCount = state.pile.length;

      sound.playCapture();
      const sort = (arr: Card[]) => [...arr].sort((a, b) => (a.rank === 1 ? 14 : a.rank) - (b.rank === 1 ? 14 : b.rank));
      const hands = state.hands.map((h, i) => (i === loser ? sort([...h, ...state.pile]) : h));

      commitState({
        hands,
        pile: [],
        declaredRank: null,
        lastClaim: null,
        lastReveal: {
          challenger: challengerSeat,
          accused,
          lied,
          cards: state.lastClaim.cards,
          pilePicked: pileCount,
        },
        turn: nextStarter,
        lastInfo: lied
          ? `Menteur démasqué ! J${accused + 1} ramasse ${pileCount} cartes.`
          : `Vérité ! J${challengerSeat + 1} s'est trompé et ramasse ${pileCount} cartes.`,
      });
    },
    [state, commitState]
  );

  // Bot automation
  useEffect(() => {
    if (phase !== 'PLAYING' || state.hands.some((h) => h.length === 0)) return;
    const seat = state.turn;
    const isBot =
      mode === 'ai'
        ? seat !== 0
        : mode === 'online' && onlineSession
        ? onlineSession.mySlot === 1 && !onlineSession.room.players.some((p) => p.slot === seat + 1)
        : false;
    if (!isBot) return;

    const timer = setTimeout(() => {
      const hand = state.hands[seat];
      if (state.lastClaim && state.declaredRank !== null) {
        const oppEmptyDanger = state.hands[state.lastClaim.seat].length <= 2;
        const mySameCount = hand.filter((c) => c.rank === state.declaredRank).length;
        const impossible = mySameCount + state.lastClaim.count > 4;
        const suspicious = state.lastClaim.count >= 3 || mySameCount + state.lastClaim.count === 4;

        let challengeProb = 0.12;
        if (difficulty === 'easy') {
          challengeProb = impossible ? 0.45 : oppEmptyDanger ? 0.55 : 0.12;
        } else if (difficulty === 'medium') {
          challengeProb = impossible || oppEmptyDanger ? 0.85 : 0.24;
        } else if (difficulty === 'hard') {
          challengeProb = impossible ? 0.96 : oppEmptyDanger ? 0.9 : suspicious ? 0.42 : 0.18;
        } else {
          // Extreme: perfect impossibility check + high suspicion punish
          challengeProb = impossible ? 1.0 : oppEmptyDanger ? 0.95 : suspicious ? 0.52 : 0.15;
        }
        if (Math.random() < challengeProb) {
          callMenteur(seat);
          return;
        }
      }

      if (state.declaredRank === null) {
        const counts = new Map<number, Card[]>();
        for (const c of hand) {
          counts.set(c.rank, [...(counts.get(c.rank) ?? []), c]);
        }
        const entries = Array.from(counts.entries()).sort((a, b) => b[1].length - a[1].length);
        const best = difficulty === 'easy' && entries.length > 1 && Math.random() < 0.4
          ? entries[entries.length - 1]
          : entries[0];
        const chosen = best[1].slice(0, 3).map((c) => c.id);
        playCards(seat, chosen, best[0]);
      } else {
        const truth = hand.filter((c) => c.rank === state.declaredRank);
        const bluffInsteadOfTruth = difficulty === 'easy' && Math.random() < 0.35;
        if (truth.length > 0 && !bluffInsteadOfTruth) {
          const maxPlay = difficulty === 'extreme' ? Math.min(3, truth.length) : 3;
          playCards(seat, truth.slice(0, maxPlay).map((c) => c.id), state.declaredRank);
        } else {
          const bluffCount =
            difficulty === 'extreme'
              ? 1
              : difficulty === 'hard'
              ? Math.min(hand.length, Math.random() < 0.85 ? 1 : 2)
              : Math.min(hand.length, Math.random() < 0.7 ? 1 : 2);
          playCards(seat, hand.slice(0, bluffCount).map((c) => c.id), state.declaredRank);
        }
      }
    }, 680);

    return () => clearTimeout(timer);
  }, [phase, mode, state, difficulty, onlineSession, callMenteur, playCards]);

  const toggleSelect = (id: string) => {
    if (state.turn !== mySeat) return;
    sound.playClick();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const canAct = phase === 'PLAYING' && state.turn === mySeat;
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
        setSelectedIds([]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 text-xs font-mono-num">
          <span className="text-amber-300 font-bold">Pile : {state.pile.length}</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300">
            {state.declaredRank ? `Rang : ${cardRankLabel(state.declaredRank)}` : 'Nouveau pli'}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[620px]">
        <div className="w-full rounded-[28px] p-2.5 sm:p-3.5 bg-gradient-to-b from-[#5A2D15] to-[#2A1308] border-2 border-[#7C4724] shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          <div className="felt-table rounded-[20px] border border-emerald-300/20 p-3 sm:p-5 flex flex-col items-center gap-3.5">
            {/* Seats status */}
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
                  <div>{state.hands[s].length} cartes</div>
                </div>
              ))}
            </div>

            {/* Center Pile & Announcement */}
            <div className="w-full rounded-2xl bg-black/25 border border-white/10 p-3.5 flex flex-col items-center gap-2.5">
              {state.lastReveal ? (
                <div className="flex flex-col items-center gap-2">
                  <span className={`text-xs font-bold ${state.lastReveal.lied ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {state.lastReveal.lied ? 'BLUFF DÉMASQUÉ !' : 'ANNONCE VÉRIDIQUE !'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {state.lastReveal.cards.map((c) => (
                      <PlayingCardVisual key={c.id} suit={c.suit} rank={c.rank} compact className="w-11 h-16" />
                    ))}
                  </div>
                </div>
              ) : state.pile.length > 0 ? (
                <div className="flex items-center gap-3">
                  <PlayingCardBack className="w-12 h-17" />
                  <div className="text-left text-xs">
                    <div className="font-mono-num font-bold text-amber-300">
                      {state.pile.length} carte{state.pile.length > 1 ? 's' : ''} au centre
                    </div>
                    {state.lastClaim && (
                      <div className="text-slate-200 mt-0.5">
                        {seatName(state.lastClaim.seat)} annonce {state.lastClaim.count}× « {cardRankLabel(state.declaredRank!)} »
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>Nouvelle manche — lancez le premier rang !</span>
                </div>
              )}
              <p className="text-xs text-emerald-200/90 text-center">{state.lastInfo}</p>
            </div>

            {/* Declared rank selector (only when leading a fresh pile) */}
            {canAct && state.declaredRank === null && (
              <div className="w-full">
                <div className="text-[11px] text-slate-300 text-center mb-1.5">Rang annoncé :</div>
                <div className="flex items-center justify-center flex-wrap gap-1.5">
                  {RANKS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setPickRank(r);
                      }}
                      className={`min-w-[38px] min-h-[38px] px-2.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        pickRank === r
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#0F172A]/80 text-slate-200 border-white/15'
                      }`}
                    >
                      {cardRankLabel(r)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Player Hand */}
            <div className="w-full flex items-center justify-center flex-wrap gap-1.5 sm:gap-2">
              {state.hands[mySeat].map((c) => {
                const isSel = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!canAct}
                    onClick={() => toggleSelect(c.id)}
                    className={`transition-transform ${canAct ? 'cursor-pointer' : 'opacity-70 cursor-default'}`}
                  >
                    <PlayingCardVisual
                      suit={c.suit}
                      rank={c.rank}
                      selected={isSel}
                      compact
                      className="w-11 h-16 sm:w-13 sm:h-19"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Play & Challenge buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
          <button
            type="button"
            disabled={!canAct || selectedIds.length === 0}
            onClick={() =>
              playCards(mySeat, selectedIds, state.declaredRank ?? pickRank)
            }
            className="flex-1 min-w-[160px] min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            Poser ({selectedIds.length}) en « {cardRankLabel(state.declaredRank ?? pickRank)} »
          </button>

          {state.lastClaim && state.lastClaim.seat !== mySeat && (
            <button
              type="button"
              disabled={!canAct}
              onClick={() => callMenteur(mySeat)}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Menteur !</span>
            </button>
          )}
        </div>
      </div>
    </GameShell>
  );
};
