import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { DominoTileVisual } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface Tile {
  id: string;
  a: number;
  b: number;
}

interface DominoSyncState {
  hands: [Tile[], Tile[]];
  boneyard: Tile[];
  chain: Tile[];
  consecutivePasses: number;
  statusMsg: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'domino')!;

function createDeck(): Tile[] {
  const tiles: Tile[] = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      tiles.push({ id: `${i}-${j}`, a: i, b: j });
    }
  }
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

function dealDominoState(): DominoSyncState {
  const deck = createDeck();
  return {
    hands: [deck.slice(0, 7), deck.slice(7, 14)],
    boneyard: deck.slice(14),
    chain: [],
    consecutivePasses: 0,
    statusMsg: 'À vous de poser la première tuile.',
  };
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};

const DominoHalf: React.FC<{ value: number }> = ({ value }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full">
    {PIP_POSITIONS[value].map(([cx, cy], idx) => (
      <circle key={idx} cx={cx} cy={cy} r="10" fill={value === 6 ? '#D97706' : '#0F172A'} />
    ))}
  </svg>
);

export const DominoGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [hands, setHands] = useState<[Tile[], Tile[]]>([[], []]);
  const [boneyard, setBoneyard] = useState<Tile[]>([]);
  const [chain, setChain] = useState<Tile[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [choiceTile, setChoiceTile] = useState<Tile | null>(null);
  const [consecutivePasses, setConsecutivePasses] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Posez votre premier domino.');
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;
  const oppSlot: 1 | 2 = mySlot === 1 ? 2 : 1;

  const leftEnd = chain.length > 0 ? chain[0].a : null;
  const rightEnd = chain.length > 0 ? chain[chain.length - 1].b : null;

  const canPlayOn = (tile: Tile): { left: boolean; right: boolean } => {
    if (chain.length === 0) return { left: true, right: false };
    return {
      left: tile.a === leftEnd || tile.b === leftEnd,
      right: tile.a === rightEnd || tile.b === rightEnd,
    };
  };

  const sumPips = (hand: Tile[]) => hand.reduce((acc, t) => acc + t.a + t.b, 0);

  const finishGame = useCallback(
    (winner: 1 | 2 | 'draw', h: [Tile[], Tile[]], reason: string) => {
      const won = winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      const score = won ? sumPips(h[oppSlot - 1]) : 0;
      recordGameResult('domino', won, score);
      setResult({
        title: winner === mySlot ? 'Victoire !' : winner === 'draw' ? 'Match nul' : 'Défaite',
        subtitle: reason,
        won,
        score: won ? score : sumPips(h[mySlot - 1]),
        scoreLabel: won ? 'Points adverses capturés' : 'Points restants en main',
      });
      setPhase('GAME_OVER');
    },
    [mySlot, oppSlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = dealDominoState();
    setHands(fresh.hands);
    setBoneyard(fresh.boneyard);
    setChain([]);
    setTurn(1);
    setChoiceTile(null);
    setConsecutivePasses(0);
    setStatusMsg(fresh.statusMsg);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  // Subscribe to Firebase room
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as DominoSyncState;
          setHands(parsed.hands);
          setBoneyard(parsed.boneyard);
          setChain(parsed.chain);
          setConsecutivePasses(parsed.consecutivePasses);
          setStatusMsg(parsed.statusMsg);
          setTurn(room.turn === 2 ? 2 : 1);
          if (room.status === 'finished') {
            const winSlot = room.winnerSlot === 0 ? 'draw' : room.winnerSlot === 2 ? 2 : 1;
            finishGame(winSlot, parsed.hands, parsed.statusMsg);
          } else if (room.status === 'playing') {
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishGame]);

  const placeTile = useCallback(
    async (tile: Tile, side: 'left' | 'right', who: 1 | 2) => {
      sound.playMove();
      let oriented = { ...tile };
      const nextChain = [...chain];

      if (nextChain.length === 0) {
        nextChain.push(oriented);
      } else if (side === 'left') {
        const target = nextChain[0].a;
        if (oriented.b !== target) oriented = { id: tile.id, a: tile.b, b: tile.a };
        nextChain.unshift(oriented);
      } else {
        const target = nextChain[nextChain.length - 1].b;
        if (oriented.a !== target) oriented = { id: tile.id, a: tile.b, b: tile.a };
        nextChain.push(oriented);
      }

      const nextHands: [Tile[], Tile[]] = [
        who === 1 ? hands[0].filter((t) => t.id !== tile.id) : hands[0],
        who === 2 ? hands[1].filter((t) => t.id !== tile.id) : hands[1],
      ];

      const wonNow = nextHands[who - 1].length === 0;
      const nextTurn: 1 | 2 = who === 1 ? 2 : 1;
      const msg = wonNow
        ? `Joueur ${who} a posé son dernier domino !`
        : mode === 'ai'
        ? who === 1
          ? "L'IA réfléchit..."
          : 'À vous de jouer.'
        : `Au tour du Joueur ${nextTurn}`;

      setChain(nextChain);
      setHands(nextHands);
      setChoiceTile(null);
      setConsecutivePasses(0);
      setStatusMsg(msg);

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { hands: nextHands, boneyard, chain: nextChain, consecutivePasses: 0, statusMsg: msg },
          wonNow ? who : nextTurn,
          wonNow ? who : null
        );
      }

      if (wonNow) {
        finishGame(who, nextHands, msg);
        return;
      }

      setTurn(nextTurn);
    },
    [chain, hands, boneyard, mode, onlineSession, finishGame]
  );

  const handlePlayerTile = (tile: Tile) => {
    if (phase !== 'PLAYING' || turn !== mySlot) return;
    const { left, right } = canPlayOn(tile);
    if (!left && !right) {
      sound.playError();
      return;
    }
    if (chain.length === 0) {
      placeTile(tile, 'right', mySlot);
      return;
    }
    if (left && right && leftEnd !== rightEnd) {
      sound.playClick();
      setChoiceTile(tile);
      return;
    }
    placeTile(tile, left ? 'left' : 'right', mySlot);
  };

  const handleDrawOrPass = async () => {
    if (phase !== 'PLAYING' || turn !== mySlot) return;
    if (boneyard.length > 0) {
      sound.playCard();
      const drawn = boneyard[0];
      const nextHands: [Tile[], Tile[]] = [[...hands[0]], [...hands[1]]];
      nextHands[mySlot - 1].push(drawn);
      const nextBoneyard = boneyard.slice(1);
      const msg = `Tuile piochée : [${drawn.a} | ${drawn.b}]`;
      setHands(nextHands);
      setBoneyard(nextBoneyard);
      setStatusMsg(msg);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { hands: nextHands, boneyard: nextBoneyard, chain, consecutivePasses, statusMsg: msg },
          turn,
          null
        );
      }
    } else {
      sound.playClick();
      const passes = consecutivePasses + 1;
      const nextTurn: 1 | 2 = mySlot === 1 ? 2 : 1;
      if (passes >= 2) {
        const s1 = sumPips(hands[0]);
        const s2 = sumPips(hands[1]);
        const win: 1 | 2 | 'draw' = s1 < s2 ? 1 : s2 < s1 ? 2 : 'draw';
        const reason = `Jeu bloqué ! Points restants : J1 (${s1}) vs J2 (${s2}).`;
        if (mode === 'online' && onlineSession) {
          await pushOnlineMove(
            onlineSession.room.code,
            { hands, boneyard, chain, consecutivePasses: passes, statusMsg: reason },
            turn,
            win === 'draw' ? 0 : win
          );
        }
        finishGame(win, hands, reason);
        return;
      }
      const msg = `Joueur ${mySlot} passe son tour.`;
      setConsecutivePasses(passes);
      setStatusMsg(msg);
      setTurn(nextTurn);
      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { hands, boneyard, chain, consecutivePasses: passes, statusMsg: msg },
          nextTurn,
          null
        );
      }
    }
  };

  // AI Turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;

    const timer = setTimeout(() => {
      const aiHand = hands[1];
      const playable: { tile: Tile; side: 'left' | 'right' }[] = [];
      for (const t of aiHand) {
        const { left, right } = canPlayOn(t);
        if (left) playable.push({ tile: t, side: 'left' });
        else if (right) playable.push({ tile: t, side: 'right' });
      }

      if (playable.length > 0) {
        let pick = playable[0];
        if (difficulty === 'easy') {
          pick = playable[Math.floor(Math.random() * playable.length)];
        } else if (difficulty === 'medium') {
          playable.sort((x, y) => y.tile.a + y.tile.b - (x.tile.a + x.tile.b));
          pick = playable[0];
        } else {
          const pipFreq = Array(7).fill(0);
          for (const t of aiHand) {
            pipFreq[t.a]++;
            if (t.b !== t.a) pipFreq[t.b]++;
          }
          const playedCounts = Array(7).fill(0);
          for (const t of chain) {
            playedCounts[t.a]++;
            if (t.b !== t.a) playedCounts[t.b]++;
          }
          const scoreMove = (m: { tile: Tile; side: 'left' | 'right' }): number => {
            const t = m.tile;
            const isDouble = t.a === t.b;
            const pips = t.a + t.b;
            const l = chain.length === 0 ? t.a : m.side === 'left' ? (t.a === leftEnd ? t.b : t.a) : leftEnd!;
            const r = chain.length === 0 ? t.b : m.side === 'right' ? (t.a === rightEnd ? t.b : t.a) : rightEnd!;
            let sc = pips + (isDouble ? 8 : 0);
            sc += (pipFreq[l] + pipFreq[r]) * 4;
            if (difficulty === 'extreme') {
              // Favor open ends scarce outside our hand so opponent draws
              sc += (playedCounts[l] + playedCounts[r]) * 3;
            }
            return sc;
          };
          playable.sort((x, y) => scoreMove(y) - scoreMove(x));
          pick = playable[0];
        }
        placeTile(pick.tile, pick.side, 2);
      } else if (boneyard.length > 0) {
        sound.playCard();
        const drawn = boneyard[0];
        setHands(([h1, h2]) => [h1, [...h2, drawn]]);
        setBoneyard((prev) => prev.slice(1));
        setStatusMsg("L'IA pioche dans la réserve...");
      } else {
        const passes = consecutivePasses + 1;
        setConsecutivePasses(passes);
        if (passes >= 2) {
          const pSum = sumPips(hands[0]);
          const aSum = sumPips(hands[1]);
          if (pSum < aSum) finishGame(1, hands, `Jeu bloqué ! Vous gagnez (${pSum} vs ${aSum}).`);
          else if (aSum < pSum) finishGame(2, hands, `Jeu bloqué ! L'IA gagne (${aSum} vs ${pSum}).`);
          else finishGame('draw', hands, `Jeu bloqué à égalité (${pSum} pts).`);
          return;
        }
        setStatusMsg("L'IA passe son tour. À vous !");
        setTurn(1);
      }
    }, 580);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, hands, boneyard, consecutivePasses, chain, leftEnd, rightEnd, difficulty, placeTile, finishGame]);

  const myHand = hands[mySlot - 1] ?? [];
  const oppHand = hands[oppSlot - 1] ?? [];
  const myHasPlayable = myHand.some((t) => {
    const c = canPlayOn(t);
    return c.left || c.right;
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
      onlineInitialStateFactory={dealDominoState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        try {
          const init = JSON.parse(sess.room.stateJson) as DominoSyncState;
          setHands(init.hands);
          setBoneyard(init.boneyard);
          setChain(init.chain);
          setStatusMsg(init.statusMsg);
        } catch {
          // ignore
        }
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300">Vous : {myHand.length}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">Pioche : {boneyard.length}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">Adv. : {oppHand.length}</span>
        </div>
      }
    >
      <div className="frame-mahogany w-full max-w-4xl sm:h-full sm:max-h-[640px] rounded-[24px] sm:rounded-[28px] p-2 sm:p-3 border border-amber-200/15">
        <div className="table-felt-green w-full h-full rounded-[18px] sm:rounded-[22px] border border-black/45 shadow-[inset_0_4px_16px_rgba(0,0,0,0.65)] p-3 sm:p-4 md:p-6 flex flex-col justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs md:text-sm font-medium text-emerald-100 leading-snug">{statusMsg}</span>
            {chain.length > 0 && (
              <span className="self-start sm:self-auto text-[11px] sm:text-xs font-mono-num text-amber-300 bg-black/35 border border-white/10 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                Extrémités : {leftEnd} · {rightEnd}
              </span>
            )}
          </div>

          <div className="min-h-[120px] sm:flex-1 sm:my-2 rounded-2xl bg-black/25 border border-white/10 shadow-inner p-3 sm:p-4 flex items-center overflow-x-auto">
            {chain.length === 0 ? (
              <div className="w-full text-center text-xs sm:text-sm text-emerald-200/75 leading-relaxed px-2">
                Le tapis est vide — choisissez une tuile ci-dessous pour démarrer la chaîne.
              </div>
            ) : (
              <div className="flex items-center gap-2 mx-auto">
                {chain.map((t, i) => (
                  <div
                    key={`${t.id}-${i}`}
                    className="shrink-0 w-20 h-10 sm:w-22 sm:h-11 animate-pop-in"
                  >
                    <DominoTileVisual a={t.a} b={t.b} orientation="horizontal" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {choiceTile && (
            <div className="flex flex-wrap items-center justify-center gap-2 bg-[#161F33] border border-amber-400/50 rounded-xl p-2.5 animate-pop-in shadow-lg">
              <span className="text-xs text-slate-200">
                Poser [{choiceTile.a} | {choiceTile.b}] à :
              </span>
              <button
                type="button"
                onClick={() => placeTile(choiceTile, 'left', mySlot)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Gauche ({leftEnd})
              </button>
              <button
                type="button"
                onClick={() => placeTile(choiceTile, 'right', mySlot)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Droite ({rightEnd})
              </button>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-100">
                Votre main ({sumPips(myHand)} pts)
              </span>
              {turn === mySlot && !myHasPlayable && (
                <button
                  type="button"
                  onClick={handleDrawOrPass}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shadow whitespace-nowrap"
                >
                  {boneyard.length > 0 ? 'Piocher une tuile' : 'Passer le tour'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-2 pt-2 px-1">
              {myHand.map((t) => {
                const { left, right } = canPlayOn(t);
                const playable = turn === mySlot && (left || right);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handlePlayerTile(t)}
                    disabled={!playable}
                    className={`shrink-0 w-12 h-24 rounded-xl transition-all duration-150 ${
                      playable
                        ? 'hover:-translate-y-2 ring-2 ring-amber-400 cursor-pointer'
                        : 'opacity-45 cursor-not-allowed translate-y-1'
                    }`}
                  >
                    <DominoTileVisual a={t.a} b={t.b} orientation="vertical" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
