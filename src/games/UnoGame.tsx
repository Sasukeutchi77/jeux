import React, { useState, useEffect, useCallback } from 'react';
import { RotateCw, RotateCcw, Megaphone } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { UnoCardVisual } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type UnoColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
type UnoValue =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

interface UnoCard {
  id: string;
  color: UnoColor;
  value: UnoValue;
}

interface UnoSyncState {
  hands: UnoCard[][];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: 'red' | 'blue' | 'green' | 'yellow';
  direction: 1 | -1;
  logMsg: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'uno')!;
const COLORS: ('red' | 'blue' | 'green' | 'yellow')[] = ['red', 'blue', 'green', 'yellow'];
const COLOR_LABELS: Record<'red' | 'blue' | 'green' | 'yellow', string> = {
  red: 'Rouge',
  blue: 'Bleu',
  green: 'Vert',
  yellow: 'Jaune',
};
const COLOR_BG: Record<UnoColor, string> = {
  red: 'bg-red-600 border-red-300',
  blue: 'bg-blue-600 border-blue-300',
  green: 'bg-emerald-600 border-emerald-300',
  yellow: 'bg-amber-400 border-amber-100 text-slate-950',
  wild: 'bg-slate-900 border-white/60 text-white',
};

const BOT_NAMES = ['Vous', 'Lucas (Bot)', 'Chloé (Bot)', 'Néo (Bot)'];

function buildDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let uid = 0;
  for (const color of COLORS) {
    deck.push({ id: `u-${uid++}`, color, value: '0' });
    const vals: UnoValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
    for (const value of vals) {
      deck.push({ id: `u-${uid++}`, color, value });
      deck.push({ id: `u-${uid++}`, color, value });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `u-${uid++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `u-${uid++}`, color: 'wild', value: 'wild4' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function dealState(playerCount: number): UnoSyncState {
  const deck = buildDeck();
  const hands: UnoCard[][] = Array.from({ length: playerCount }, () => []);
  for (let i = 0; i < 7; i++) {
    for (let p = 0; p < playerCount; p++) {
      hands[p].push(deck.pop()!);
    }
  }
  let starter = deck.pop()!;
  while (starter.color === 'wild') {
    deck.unshift(starter);
    starter = deck.pop()!;
  }
  return {
    hands,
    drawPile: deck,
    discardPile: [starter],
    activeColor: starter.color as 'red' | 'blue' | 'green' | 'yellow',
    direction: 1,
    logMsg: 'Partie lancée ! À vous de jouer.',
  };
}

function cardLabel(value: UnoValue): string {
  switch (value) {
    case 'skip': return '⊘';
    case 'reverse': return '⇄';
    case 'draw2': return '+2';
    case 'wild': return 'JOKER';
    case 'wild4': return '+4';
    default: return value;
  }
}

function canPlayCard(card: UnoCard, topCard: UnoCard, activeColor: 'red' | 'blue' | 'green' | 'yellow'): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export const UnoGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [hands, setHands] = useState<UnoCard[][]>([[], [], [], []]);
  const [drawPile, setDrawPile] = useState<UnoCard[]>([]);
  const [discardPile, setDiscardPile] = useState<UnoCard[]>([]);
  const [activeColor, setActiveColor] = useState<'red' | 'blue' | 'green' | 'yellow'>('red');
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [calledUno, setCalledUno] = useState(false);
  const [logMsg, setLogMsg] = useState('À votre tour de jouer !');
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const myIdx = mode === 'online' && onlineSession ? onlineSession.mySlot - 1 : 0;

  const finishWithWinner = useCallback(
    (winnerIdx: number) => {
      const won = winnerIdx === myIdx;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('uno', won);
      const winnerName =
        mode === 'online' && onlineSession
          ? onlineSession.room.players[winnerIdx]?.name ?? `Joueur ${winnerIdx + 1}`
          : BOT_NAMES[winnerIdx];
      setResult({
        title: won ? 'UNO — Victoire !' : `${winnerName} gagne !`,
        subtitle: won
          ? 'Vous avez vidé votre main en premier.'
          : 'Un adversaire a défaussé sa dernière carte.',
        won,
      });
      setPhase('GAME_OVER');
    },
    [myIdx, mode, onlineSession]
  );

  const resetGame = useCallback(async () => {
    const pCount = mode === 'online' ? 2 : 4;
    const init = dealState(pCount);
    setHands(init.hands);
    setDrawPile(init.drawPile);
    setDiscardPile(init.discardPile);
    setActiveColor(init.activeColor);
    setCurrentPlayer(0);
    setDirection(1);
    setPendingWildCard(null);
    setCalledUno(false);
    setLogMsg(init.logMsg);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, init);
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase online room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as UnoSyncState;
          setHands(parsed.hands);
          setDrawPile(parsed.drawPile);
          setDiscardPile(parsed.discardPile);
          setActiveColor(parsed.activeColor);
          setDirection(parsed.direction);
          setLogMsg(parsed.logMsg);
          setCurrentPlayer(Math.max(0, room.turn - 1));
          if (room.status === 'finished' && room.winnerSlot) {
            finishWithWinner(room.winnerSlot - 1);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishWithWinner]);

  const drawCardsFromPile = (
    count: number,
    currDraw: UnoCard[],
    currDiscard: UnoCard[]
  ): { drawn: UnoCard[]; nextDraw: UnoCard[]; nextDiscard: UnoCard[] } => {
    let dPile = [...currDraw];
    let disc = [...currDiscard];
    const drawn: UnoCard[] = [];

    for (let i = 0; i < count; i++) {
      if (dPile.length === 0) {
        if (disc.length <= 1) break;
        const top = disc[disc.length - 1];
        const recycled = disc.slice(0, -1).sort(() => Math.random() - 0.5);
        dPile = recycled;
        disc = [top];
      }
      const c = dPile.pop();
      if (c) drawn.push(c);
    }
    return { drawn, nextDraw: dPile, nextDiscard: disc };
  };

  const advanceTurn = useCallback(
    async (
      playerIdx: number,
      card: UnoCard,
      chosenColor: 'red' | 'blue' | 'green' | 'yellow',
      currHands: UnoCard[][],
      currDraw: UnoCard[],
      currDiscard: UnoCard[],
      currDir: 1 | -1
    ) => {
      const nPlayers = currHands.length;
      let nextDir = currDir;
      let step = 1;
      let drawPenalty = 0;

      if (card.value === 'reverse') {
        if (nPlayers === 2) step = 2;
        else nextDir = (currDir * -1) as 1 | -1;
      } else if (card.value === 'skip') {
        step = 2;
      } else if (card.value === 'draw2') {
        drawPenalty = 2;
        step = 2;
      } else if (card.value === 'wild4') {
        drawPenalty = 4;
        step = 2;
      }

      const victimIdx = (playerIdx + nextDir + nPlayers) % nPlayers;
      let updatedDraw = currDraw;
      let updatedDiscard = [...currDiscard, card];
      const updatedHands = currHands.map((h) => [...h]);

      if (drawPenalty > 0) {
        const res = drawCardsFromPile(drawPenalty, updatedDraw, updatedDiscard);
        updatedHands[victimIdx].push(...res.drawn);
        updatedDraw = res.nextDraw;
        updatedDiscard = res.nextDiscard;
      }

      const actorName =
        mode === 'online' && onlineSession
          ? onlineSession.room.players[playerIdx]?.name ?? `J${playerIdx + 1}`
          : BOT_NAMES[playerIdx];

      let msg = `${actorName} joue ${cardLabel(card.value)} (${COLOR_LABELS[chosenColor]}).`;
      if (playerIdx === myIdx && updatedHands[myIdx].length === 1 && !calledUno) {
        const pen = drawCardsFromPile(2, updatedDraw, updatedDiscard);
        updatedHands[myIdx].push(...pen.drawn);
        updatedDraw = pen.nextDraw;
        updatedDiscard = pen.nextDiscard;
        msg = 'Oubli du cri UNO ! +2 cartes de pénalité.';
        sound.playError();
      }

      setHands(updatedHands);
      setDrawPile(updatedDraw);
      setDiscardPile(updatedDiscard);
      setActiveColor(chosenColor);
      setDirection(nextDir);
      setLogMsg(msg);
      if (playerIdx === myIdx) setCalledUno(false);

      const wonNow = updatedHands[playerIdx].length === 0;
      const nextPlayer = (playerIdx + step * nextDir + nPlayers * 10) % nPlayers;

      if (mode === 'online' && onlineSession) {
        const payload: UnoSyncState = {
          hands: updatedHands,
          drawPile: updatedDraw,
          discardPile: updatedDiscard,
          activeColor: chosenColor,
          direction: nextDir,
          logMsg: msg,
        };
        await pushOnlineMove(
          onlineSession.room.code,
          payload,
          nextPlayer + 1,
          wonNow ? playerIdx + 1 : null
        );
      }

      if (wonNow) {
        finishWithWinner(playerIdx);
        return;
      }

      setCurrentPlayer(nextPlayer);
    },
    [calledUno, finishWithWinner, mode, myIdx, onlineSession]
  );

  const handlePlayerCardClick = (card: UnoCard) => {
    if (phase !== 'PLAYING' || currentPlayer !== myIdx || pendingWildCard) return;
    const top = discardPile[discardPile.length - 1];
    if (!canPlayCard(card, top, activeColor)) {
      sound.playError();
      return;
    }

    sound.playCard();
    const nextHands = hands.map((h, idx) =>
      idx === myIdx ? h.filter((c) => c.id !== card.id) : [...h]
    );

    if (card.color === 'wild') {
      setHands(nextHands);
      setPendingWildCard(card);
      return;
    }

    advanceTurn(
      myIdx,
      card,
      card.color as 'red' | 'blue' | 'green' | 'yellow',
      nextHands,
      drawPile,
      discardPile,
      direction
    );
  };

  const handleWildColorSelect = (color: 'red' | 'blue' | 'green' | 'yellow') => {
    if (!pendingWildCard) return;
    sound.playClick();
    const card = pendingWildCard;
    setPendingWildCard(null);
    advanceTurn(myIdx, card, color, hands, drawPile, discardPile, direction);
  };

  const handlePlayerDraw = async () => {
    if (phase !== 'PLAYING' || currentPlayer !== myIdx || pendingWildCard) return;
    sound.playCard();
    const res = drawCardsFromPile(1, drawPile, discardPile);
    const updatedHands = hands.map((h, idx) =>
      idx === myIdx ? [...h, ...res.drawn] : [...h]
    );
    const nPlayers = updatedHands.length;
    const nextPlayer = (myIdx + direction + nPlayers) % nPlayers;
    const msg = `${mode === 'online' ? 'Adversaire' : 'Vous'} pioche une carte.`;

    setHands(updatedHands);
    setDrawPile(res.nextDraw);
    setDiscardPile(res.nextDiscard);
    setCalledUno(false);
    setLogMsg('Carte piochée. Tour suivant.');
    setCurrentPlayer(nextPlayer);

    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(
        onlineSession.room.code,
        {
          hands: updatedHands,
          drawPile: res.nextDraw,
          discardPile: res.nextDiscard,
          activeColor,
          direction,
          logMsg: msg,
        },
        nextPlayer + 1,
        null
      );
    }
  };

  // Bot turn (AI mode only)
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || currentPlayer === 0 || pendingWildCard) return;

    const timer = setTimeout(() => {
      const botHand = hands[currentPlayer];
      const top = discardPile[discardPile.length - 1];
      const playable = botHand.filter((c) => canPlayCard(c, top, activeColor));

      if (playable.length > 0) {
        sound.playCard();
        let chosen: UnoCard;
        if (difficulty === 'easy') {
          chosen = playable[Math.floor(Math.random() * playable.length)];
        } else if (difficulty === 'medium') {
          const nonWild = playable.filter((c) => c.color !== 'wild');
          chosen = nonWild.length > 0 ? nonWild[0] : playable[0];
        } else {
          const nextIdx = (currentPlayer + direction + 4) % 4;
          const prevIdx = (currentPlayer - direction + 4) % 4;
          const nextCount = hands[nextIdx].length;
          const prevCount = hands[prevIdx].length;
          const colorCounts: Record<string, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
          for (const c of botHand) {
            if (c.color !== 'wild') colorCounts[c.color]++;
          }
          const scoreCard = (c: UnoCard): number => {
            let sc = 0;
            if (c.color !== 'wild') sc += 20 + colorCounts[c.color] * 3;
            else sc -= 15;
            if (c.value === 'wild4') sc += nextCount <= 2 ? 75 : difficulty === 'extreme' ? -25 : 5;
            else if (c.value === 'draw2') sc += nextCount <= 3 ? 65 : 18;
            else if (c.value === 'skip') sc += nextCount <= 3 ? 55 : 14;
            else if (c.value === 'reverse') {
              if (difficulty === 'extreme') sc += nextCount <= 3 && prevCount > 3 ? 45 : -5;
              else sc += 10;
            } else if (c.value !== 'wild') {
              sc += parseInt(c.value, 10) || 0;
            }
            return sc;
          };
          chosen = [...playable].sort((a, b) => scoreCard(b) - scoreCard(a))[0];
        }

        const nextHands = hands.map((h, idx) =>
          idx === currentPlayer ? h.filter((c) => c.id !== chosen.id) : [...h]
        );
        let nextColor: 'red' | 'blue' | 'green' | 'yellow' =
          chosen.color === 'wild'
            ? COLORS[Math.floor(Math.random() * 4)]
            : (chosen.color as 'red' | 'blue' | 'green' | 'yellow');

        if (chosen.color === 'wild' && nextHands[currentPlayer].length > 0 && difficulty !== 'easy') {
          const counts: Record<string, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
          for (const c of nextHands[currentPlayer]) {
            if (c.color !== 'wild') {
              counts[c.color] += difficulty === 'extreme' && (c.value === 'draw2' || c.value === 'skip') ? 2 : 1;
            }
          }
          nextColor = COLORS.reduce((a, b) => (counts[a] >= counts[b] ? a : b));
        }

        advanceTurn(currentPlayer, chosen, nextColor, nextHands, drawPile, discardPile, direction);
      } else {
        sound.playCard();
        const res = drawCardsFromPile(1, drawPile, discardPile);
        const updatedHands = hands.map((h, idx) =>
          idx === currentPlayer ? [...h, ...res.drawn] : [...h]
        );
        setHands(updatedHands);
        setDrawPile(res.nextDraw);
        setDiscardPile(res.nextDiscard);
        setLogMsg(`${BOT_NAMES[currentPlayer]} pioche une carte.`);
        setCurrentPlayer((currentPlayer + direction + 4) % 4);
      }
    }, 680);

    return () => clearTimeout(timer);
  }, [phase, mode, currentPlayer, pendingWildCard, hands, discardPile, activeColor, drawPile, direction, difficulty, advanceTurn]);

  const topCard = discardPile[discardPile.length - 1];
  const myHand = hands[myIdx] ?? [];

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
      onlineInitialStateFactory={() => dealState(2)}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        try {
          const init = JSON.parse(sess.room.stateJson) as UnoSyncState;
          setHands(init.hands);
          setDrawPile(init.drawPile);
          setDiscardPile(init.discardPile);
          setActiveColor(init.activeColor);
          setDirection(init.direction);
          setLogMsg(init.logMsg);
        } catch {
          // ignore
        }
        setCurrentPlayer(0);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-medium">
          <span className="flex items-center gap-1.5 text-slate-300">
            {direction === 1 ? <RotateCw className="w-4 h-4 text-emerald-400" /> : <RotateCcw className="w-4 h-4 text-amber-400" />}
            <span>{direction === 1 ? 'Horaire' : 'Anti-horaire'}</span>
          </span>
          <span className="text-slate-600">·</span>
          <span className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-full inline-block ${activeColor === 'red' ? 'bg-red-500' : activeColor === 'blue' ? 'bg-blue-500' : activeColor === 'green' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
            <span className="text-slate-200">{COLOR_LABELS[activeColor]}</span>
          </span>
        </div>
      }
    >
      <div className="frame-mahogany w-full max-w-4xl sm:h-full sm:max-h-[680px] rounded-[24px] sm:rounded-[28px] p-2 sm:p-3 border border-amber-200/15">
        <div className="table-felt-green w-full h-full rounded-[18px] sm:rounded-[22px] border border-black/45 shadow-[inset_0_4px_16px_rgba(0,0,0,0.65)] p-3 sm:p-4 md:p-6 flex flex-col justify-between gap-3 relative overflow-hidden">
          {/* Opponents Bar with mini card stacks */}
          <div className="flex items-center justify-center sm:justify-between gap-1.5 sm:gap-2 flex-wrap">
            {hands.map((h, idx) => {
              if (idx === myIdx) return null;
              const label =
                mode === 'online' && onlineSession
                  ? onlineSession.room.players[idx]?.name ?? `Joueur ${idx + 1}`
                  : BOT_NAMES[idx];
              const cardBackShow = Math.min(4, h.length);
              return (
                <div
                  key={idx}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center gap-2 shadow-md ${
                    currentPlayer === idx
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-black/35 text-slate-200 border-white/10'
                  }`}
                >
                  <div className="hidden sm:flex items-center -space-x-2" aria-hidden="true">
                    {Array.from({ length: cardBackShow }).map((_, ci) => (
                      <span key={ci} className="w-3 h-4.5 rounded-[3px] bg-slate-900 border border-white/75 shadow-xs" />
                    ))}
                  </div>
                  <span className="whitespace-nowrap">{label} · {h.length}</span>
                </div>
              );
            })}
          </div>

          {/* Center Table */}
          <div className="flex flex-col items-center justify-center gap-3 sm:gap-4 my-1 sm:my-2">
            <div className="flex items-center justify-center gap-5 sm:gap-7 md:gap-12">
              {/* Realistic Stacked Draw Deck */}
              <button
                type="button"
                onClick={handlePlayerDraw}
                disabled={currentPlayer !== myIdx || !!pendingWildCard}
                className={`relative w-[72px] h-[104px] sm:w-20 sm:h-28 md:w-24 md:h-36 rounded-xl bg-white p-[3px] shadow-[4px_6px_0_rgba(15,23,42,0.85),6px_12px_20px_rgba(0,0,0,0.6)] transition-transform ${
                  currentPlayer === myIdx && !pendingWildCard
                    ? 'hover:-translate-y-1.5 cursor-pointer ring-2 ring-amber-400/75'
                    : 'opacity-85 cursor-default'
                }`}
              >
                <div className="w-full h-full rounded-[9px] bg-gradient-to-br from-slate-900 via-[#111827] to-black flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="w-14 h-9 sm:w-16 sm:h-11 rounded-full bg-gradient-to-br from-red-500 to-red-700 -rotate-20 border-2 border-white/80 flex items-center justify-center shadow-md">
                    <span className="font-display font-black text-sm sm:text-base text-amber-300 tracking-wider drop-shadow">UNO</span>
                  </div>
                  <span className="absolute bottom-1.5 text-[10px] text-slate-300 font-mono-num">{drawPile.length}</span>
                </div>
              </button>

              {/* Center Discard Card */}
              {topCard && (
                <div className="relative w-[72px] h-[104px] sm:w-20 sm:h-28 md:w-24 md:h-36 animate-card-deal">
                  <UnoCardVisual
                    color={topCard.color}
                    value={topCard.value}
                    activeWildColor={activeColor}
                    size="table"
                  />
                </div>
              )}
            </div>

            <div className="px-3.5 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-emerald-100 text-center font-medium shadow-inner leading-snug max-w-full">
              {logMsg}
            </div>
          </div>

          {/* Player Hand & UNO Shout */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs font-semibold px-3 py-1 rounded-lg shadow whitespace-nowrap ${currentPlayer === myIdx ? 'bg-amber-400 text-slate-950' : 'bg-black/35 text-slate-200'}`}>
                {currentPlayer === myIdx ? 'Votre tour' : 'Patientez...'} ({myHand.length} cartes)
              </span>

              {myHand.length <= 2 && myHand.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playWin();
                    setCalledUno(true);
                  }}
                  disabled={calledUno}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-md whitespace-nowrap ${
                    calledUno
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{calledUno ? 'UNO annoncé !' : 'Crier UNO !'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 md:gap-2 overflow-x-auto pb-2 pt-3 px-1">
              {myHand.map((card) => {
                const playable =
                  currentPlayer === myIdx &&
                  !pendingWildCard &&
                  topCard &&
                  canPlayCard(card, topCard, activeColor);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handlePlayerCardClick(card)}
                    disabled={!playable}
                    className={`shrink-0 w-15 h-22 md:w-18 md:h-26 rounded-xl transition-all duration-150 ${
                      playable
                        ? 'hover:-translate-y-2.5 cursor-pointer ring-2 ring-amber-300/90'
                        : 'opacity-45 cursor-not-allowed translate-y-1'
                    }`}
                  >
                    <UnoCardVisual color={card.color} value={card.value} size="hand" />
                  </button>
                );
              })}
            </div>
          </div>

        {pendingWildCard && (
          <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-20 p-4">
            <div className="bg-[#161F33] border border-white/15 rounded-2xl p-6 text-center max-w-xs w-full animate-pop-in">
              <h3 className="font-display font-bold text-lg text-white mb-4">
                Choisissez la couleur
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => handleWildColorSelect(col)}
                    className={`py-3 rounded-xl font-bold text-sm border-2 cursor-pointer transition-transform hover:scale-105 ${COLOR_BG[col]}`}
                  >
                    {COLOR_LABELS[col]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </GameShell>
  );
};
