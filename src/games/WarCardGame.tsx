import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { PlayingCardBack, PlayingCardVisual, type CardSuit } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface WCard {
  suit: CardSuit;
  rank: number; // 2..14 (14 = As)
}

interface WarSyncState {
  decks: [WCard[], WCard[]];
  drawn: [WCard | null, WCard | null];
  resolved: [WCard | null, WCard | null];
  potCount: number;
  round: number;
  scores: [number, number];
  banner: string;
}

const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const META = GAMES_CATALOG.find((g) => g.id === 'warcard')!;
const MAX_ROUNDS = 16;

function cardPower(rank: number): number {
  return rank === 1 ? 14 : rank;
}

function buildWarDecks(): [WCard[], WCard[]] {
  const all: WCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) all.push({ suit, rank });
  }
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return [all.slice(0, 26), all.slice(26)];
}

function createInitialWar(): WarSyncState {
  return {
    decks: buildWarDecks(),
    drawn: [null, null],
    resolved: [null, null],
    potCount: 0,
    round: 1,
    scores: [0, 0],
    banner: 'Tirez une carte pour engager le premier pli !',
  };
}

export const WarCardGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<WarSyncState>(() => createInitialWar());
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (st: WarSyncState) => {
      const s1 = st.scores[0];
      const s2 = st.scores[1];
      const winner: 1 | 2 | 'draw' = s1 > s2 ? 1 : s2 > s1 ? 2 : 'draw';
      const won = winner === mySlot;
      if (winner === 'draw') sound.playClick();
      else if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('warcard', won, mySlot === 1 ? s1 : s2);
      setResult({
        title:
          winner === 'draw'
            ? 'Égalité parfaite !'
            : won
            ? 'Victoire à La Bataille !'
            : "L'adversaire remporte la guerre",
        subtitle: `Score final des plis : ${s1} à ${s2}.`,
        won,
        score: mySlot === 1 ? s1 : s2,
        scoreLabel: 'Plis gagnés',
      });
      setTimeout(() => setPhase('GAME_OVER'), 550);
    },
    [mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialWar();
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
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as WarSyncState;
        setState(parsed);
        if (parsed.round > MAX_ROUNDS || parsed.decks[0].length === 0 || parsed.decks[1].length === 0) {
          if (parsed.drawn[0] === null && parsed.drawn[1] === null) finishMatch(parsed);
        } else if (room.status === 'playing') {
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const drawCard = async () => {
    if (phase !== 'PLAYING') return;
    const nextDecks: [WCard[], WCard[]] = [[...state.decks[0]], [...state.decks[1]]];

    if (mode === 'ai') {
      const c1 = nextDecks[0].shift();
      const c2 = nextDecks[1].shift();
      if (!c1 || !c2) {
        finishMatch(state);
        return;
      }
      sound.playCard();
      const p1 = cardPower(c1.rank);
      const p2 = cardPower(c2.rank);
      let banner = '';
      let pot = state.potCount + 2;
      const scores: [number, number] = [...state.scores];
      let nextRound = state.round;

      if (p1 > p2) {
        scores[0] += pot;
        pot = 0;
        nextRound += 1;
        banner = 'Vous remportez le pli !';
      } else if (p2 > p1) {
        scores[1] += pot;
        pot = 0;
        nextRound += 1;
        banner = "L'IA remporte le pli.";
      } else {
        // Auto-burn 1 card each for battle suspense
        if (nextDecks[0].length > 1) {
          nextDecks[0].shift();
          pot++;
        }
        if (nextDecks[1].length > 1) {
          nextDecks[1].shift();
          pot++;
        }
        banner = `BATAILLE ! (${pot} cartes en jeu sur la table)`;
        sound.playCapture();
      }

      const nextState: WarSyncState = {
        decks: nextDecks,
        drawn: [null, null],
        resolved: [c1, c2],
        potCount: pot,
        round: nextRound,
        scores,
        banner,
      };
      setState(nextState);

      if (nextRound > MAX_ROUNDS || nextDecks[0].length === 0 || nextDecks[1].length === 0) {
        if (pot > 0) {
          // split leftover pot evenly if deck ends mid-battle
          nextState.scores[0] += Math.floor(pot / 2);
          nextState.scores[1] += Math.ceil(pot / 2);
        }
        finishMatch(nextState);
      }
      return;
    }

    // Online simultaneous lock-in
    const idx = mySlot - 1;
    if (state.drawn[idx] !== null) return;
    const myCard = nextDecks[idx].shift();
    if (!myCard) return;
    sound.playCard();

    const nextDrawn: [WCard | null, WCard | null] = [...state.drawn];
    nextDrawn[idx] = myCard;

    let nextState: WarSyncState;
    let gameEnded = false;
    if (nextDrawn[0] && nextDrawn[1]) {
      const c1 = nextDrawn[0];
      const c2 = nextDrawn[1];
      const p1 = cardPower(c1.rank);
      const p2 = cardPower(c2.rank);
      let pot = state.potCount + 2;
      const scores: [number, number] = [...state.scores];
      let nextRound = state.round;
      let banner = '';

      if (p1 > p2) {
        scores[0] += pot;
        pot = 0;
        nextRound++;
        banner = 'Joueur 1 gagne le pli !';
      } else if (p2 > p1) {
        scores[1] += pot;
        pot = 0;
        nextRound++;
        banner = 'Joueur 2 gagne le pli !';
      } else {
        if (nextDecks[0].length > 1) {
          nextDecks[0].shift();
          pot++;
        }
        if (nextDecks[1].length > 1) {
          nextDecks[1].shift();
          pot++;
        }
        banner = `BATAILLE ! ${pot} cartes en jeu !`;
      }
      gameEnded = nextRound > MAX_ROUNDS || nextDecks[0].length === 0 || nextDecks[1].length === 0;
      nextState = {
        decks: nextDecks,
        drawn: [null, null],
        resolved: [c1, c2],
        potCount: pot,
        round: nextRound,
        scores,
        banner,
      };
    } else {
      nextState = {
        ...state,
        decks: nextDecks,
        drawn: nextDrawn,
        banner: 'Carte posée — en attente de votre adversaire...',
      };
    }

    setState(nextState);
    if (onlineSession) {
      const winSlot = gameEnded
        ? nextState.scores[0] > nextState.scores[1]
          ? 1
          : nextState.scores[1] > nextState.scores[0]
          ? 2
          : 0
        : null;
      await pushOnlineMove(onlineSession.room.code, nextState, mySlot === 1 ? 2 : 1, winSlot);
    }
    if (gameEnded) finishMatch(nextState);
  };

  const myIdx = mySlot - 1;
  const oppIdx = mySlot === 1 ? 1 : 0;
  const myResolved = state.resolved[myIdx];
  const oppResolved = state.resolved[oppIdx];
  const alreadyDrawnOnline = mode === 'online' && state.drawn[myIdx] !== null;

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
      onlineInitialStateFactory={() => createInitialWar()}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitialWar());
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-emerald-300 font-bold">Vous : {state.scores[myIdx]}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">Manche {Math.min(state.round, MAX_ROUNDS)}/{MAX_ROUNDS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300 font-bold">Adv. : {state.scores[oppIdx]}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[540px]">
        <div className="w-full frame-mahogany rounded-3xl p-3">
          <div className="w-full rounded-2xl table-felt-green p-5 flex flex-col items-center gap-5">
            {/* Opponent card */}
            <div className="flex items-center gap-4">
              <PlayingCardBack className="w-16 h-24" />
              {oppResolved ? (
                <PlayingCardVisual suit={oppResolved.suit} rank={oppResolved.rank} className="w-20 h-28" />
              ) : (
                <div className="w-20 h-28 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center text-xs text-white/35">
                  Adv.
                </div>
              )}
            </div>

            <div className="px-4 py-2 rounded-xl bg-black/30 border border-amber-300/20 text-xs sm:text-sm text-amber-200 font-medium text-center">
              {state.banner}
            </div>

            {/* Player card */}
            <div className="flex items-center gap-4">
              {myResolved ? (
                <PlayingCardVisual suit={myResolved.suit} rank={myResolved.rank} className="w-20 h-28" />
              ) : (
                <div className="w-20 h-28 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center text-xs text-white/35">
                  Vous
                </div>
              )}
              <PlayingCardBack className="w-16 h-24" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={drawCard}
          disabled={alreadyDrawnOnline}
          className="px-7 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shadow-lg"
        >
          {alreadyDrawnOnline ? 'En attente de l’adversaire...' : 'Tirer une carte'}
        </button>
      </div>
    </GameShell>
  );
};
