import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Dices } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { RealisticDie } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

// points[i] > 0 => Player 1 (Ivory) moving 23 -> 0 -> off
// points[i] < 0 => Player 2 (Ruby/Obsidian) moving 0 -> 23 -> off
interface BackgammonState {
  points: number[];
  bar: [number, number];
  off: [number, number];
  dice: [number, number] | null;
  movesLeft: number[];
  turn: 1 | 2;
  lastInfo: string;
}

interface BgMove {
  from: number | 'bar';
  to: number | 'off';
  die: number;
}

const META = GAMES_CATALOG.find((g) => g.id === 'backgammon')!;

function createInitialState(): BackgammonState {
  const pts = Array(24).fill(0);
  // Classic setup
  pts[23] = 2;
  pts[12] = 5;
  pts[7] = 3;
  pts[5] = 5;

  pts[0] = -2;
  pts[11] = -5;
  pts[16] = -3;
  pts[18] = -5;

  return {
    points: pts,
    bar: [0, 0],
    off: [0, 0],
    dice: null,
    movesLeft: [],
    turn: 1,
    lastInfo: 'Lancez les dés pour commencer.',
  };
}

function allInHome(points: number[], bar: [number, number], player: 1 | 2): boolean {
  if (bar[player === 1 ? 0 : 1] > 0) return false;
  if (player === 1) {
    for (let i = 6; i < 24; i++) if (points[i] > 0) return false;
    return true;
  } else {
    for (let i = 0; i < 18; i++) if (points[i] < 0) return false;
    return true;
  }
}

function getLegalMovesForDie(state: BackgammonState, player: 1 | 2, die: number): BgMove[] {
  const moves: BgMove[] = [];
  const sign = player === 1 ? 1 : -1;
  const barCount = state.bar[player === 1 ? 0 : 1];

  const isTargetOpen = (idx: number) => {
    const val = state.points[idx];
    return player === 1 ? val >= -1 : val <= 1;
  };

  if (barCount > 0) {
    const entryIdx = player === 1 ? 24 - die : die - 1;
    if (entryIdx >= 0 && entryIdx < 24 && isTargetOpen(entryIdx)) {
      moves.push({ from: 'bar', to: entryIdx, die });
    }
    return moves;
  }

  const canBearOff = allInHome(state.points, state.bar, player);

  for (let i = 0; i < 24; i++) {
    if (state.points[i] * sign <= 0) continue;
    const target = player === 1 ? i - die : i + die;

    if (target >= 0 && target < 24) {
      if (isTargetOpen(target)) {
        moves.push({ from: i, to: target, die });
      }
    } else if (canBearOff) {
      if (player === 1) {
        if (target === -1) {
          moves.push({ from: i, to: 'off', die });
        } else if (target < -1) {
          // Only allowed if no checker on a higher home point
          let hasHigher = false;
          for (let h = i + 1; h <= 5; h++) if (state.points[h] > 0) hasHigher = true;
          if (!hasHigher) moves.push({ from: i, to: 'off', die });
        }
      } else {
        if (target === 24) {
          moves.push({ from: i, to: 'off', die });
        } else if (target > 24) {
          let hasHigher = false;
          for (let h = 18; h < i; h++) if (state.points[h] < 0) hasHigher = true;
          if (!hasHigher) moves.push({ from: i, to: 'off', die });
        }
      }
    }
  }
  return moves;
}

function getAllLegalMoves(state: BackgammonState): BgMove[] {
  const seen = new Set<string>();
  const out: BgMove[] = [];
  for (const d of state.movesLeft) {
    for (const m of getLegalMovesForDie(state, state.turn, d)) {
      const key = `${m.from}->${m.to}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(m);
      }
    }
  }
  return out;
}

function applyMove(state: BackgammonState, move: BgMove): BackgammonState {
  const player = state.turn;
  const sign = player === 1 ? 1 : -1;
  const pIdx = player === 1 ? 0 : 1;
  const oIdx = player === 1 ? 1 : 0;

  const points = [...state.points];
  const bar: [number, number] = [...state.bar] as [number, number];
  const off: [number, number] = [...state.off] as [number, number];

  if (move.from === 'bar') {
    bar[pIdx] -= 1;
  } else {
    points[move.from] -= sign;
  }

  let hit = false;
  if (move.to === 'off') {
    off[pIdx] += 1;
  } else {
    if (points[move.to] === -sign) {
      points[move.to] = sign;
      bar[oIdx] += 1;
      hit = true;
    } else {
      points[move.to] += sign;
    }
  }

  const nextMovesLeft = [...state.movesLeft];
  const diePos = nextMovesLeft.indexOf(move.die);
  if (diePos !== -1) nextMovesLeft.splice(diePos, 1);

  return {
    ...state,
    points,
    bar,
    off,
    movesLeft: nextMovesLeft,
    lastInfo:
      move.to === 'off'
        ? `Pion sorti (${off[pIdx]}/15).`
        : hit
        ? 'Prise ! Un pion adverse envoyé à la barre.'
        : 'Déplacement effectué.',
  };
}

function scoreStateForP2(state: BackgammonState): number {
  let score = state.off[1] * 140 + state.bar[0] * 60 - state.bar[1] * 80;
  for (let i = 0; i < 24; i++) {
    const v = state.points[i];
    if (v < 0) {
      const cnt = -v;
      score += cnt * (i + 1) * 1.6;
      if (cnt >= 2) score += 16; // safe anchor
      else score -= 12; // exposed blot
    } else if (v === 1) {
      score += 6;
    }
  }
  return score;
}

export const BackgammonGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<BackgammonState>(() => createInitialState());
  const [selectedFrom, setSelectedFrom] = useState<number | 'bar' | null>(null);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('backgammon', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Victoire au Backgammon !'
              : "L'IA vide son jeu avant vous"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire au Backgammon !'
              : 'Votre adversaire gagne'
            : `Joueur ${winner} l’emporte !`,
        subtitle: 'Tous les 15 pions ont été sortis du plateau.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 350);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
    setSelectedFrom(null);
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
          const parsed = JSON.parse(room.stateJson) as BackgammonState;
          setState(parsed);
          setSelectedFrom(null);
          if (parsed.off[0] >= 15) finishMatch(1);
          else if (parsed.off[1] >= 15) finishMatch(2);
          else if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const syncOnline = useCallback(
    async (next: BackgammonState) => {
      if (mode !== 'online' || !onlineSession) return;
      const winner = next.off[0] >= 15 ? 1 : next.off[1] >= 15 ? 2 : null;
      await pushOnlineMove(onlineSession.room.code, next, next.turn, winner);
    },
    [mode, onlineSession]
  );

  const doRollDice = useCallback(
    (curr: BackgammonState): BackgammonState => {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const movesLeft = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
      return {
        ...curr,
        dice: [d1, d2],
        movesLeft,
        lastInfo: d1 === d2 ? `Double ${d1} ! 4 coups à jouer.` : `Dés : ${d1} et ${d2}.`,
      };
    },
    []
  );

  const handleRoll = () => {
    if (!canAct || state.movesLeft.length > 0) return;
    sound.playDice();
    setRolling(true);
    setTimeout(() => setRolling(false), 320);

    const rolled = doRollDice(state);
    const legal = getAllLegalMoves(rolled);
    if (legal.length === 0) {
      const passed: BackgammonState = {
        ...rolled,
        movesLeft: [],
        dice: null,
        turn: state.turn === 1 ? 2 : 1,
        lastInfo: `Dés ${rolled.dice?.[0]} & ${rolled.dice?.[1]} : aucun coup possible, tour passé.`,
      };
      setState(passed);
      syncOnline(passed);
      return;
    }
    setState(rolled);
    if (rolled.bar[rolled.turn === 1 ? 0 : 1] > 0) {
      setSelectedFrom('bar');
    }
    syncOnline(rolled);
  };

  // AI Turn automation
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || state.turn !== 2) return;
    if (state.off[0] >= 15 || state.off[1] >= 15) return;

    const timer = setTimeout(() => {
      if (state.movesLeft.length === 0) {
        sound.playDice();
        const rolled = doRollDice(state);
        const legal = getAllLegalMoves(rolled);
        if (legal.length === 0) {
          setState({
            ...rolled,
            movesLeft: [],
            dice: null,
            turn: 1,
            lastInfo: `L'IA tire ${rolled.dice?.[0]} & ${rolled.dice?.[1]} : bloquée.`,
          });
        } else {
          setState(rolled);
        }
        return;
      }

      const legal = getAllLegalMoves(state);
      if (legal.length === 0) {
        setState({
          ...state,
          movesLeft: [],
          dice: null,
          turn: 1,
          lastInfo: "Fin du tour de l'IA.",
        });
        return;
      }

      let chosen = legal[Math.floor(Math.random() * legal.length)];
      if (difficulty === 'medium') {
        let bestScore = -Infinity;
        for (const m of legal) {
          const sim = applyMove(state, m);
          const sc = scoreStateForP2(sim) + Math.random() * 14;
          if (sc > bestScore) {
            bestScore = sc;
            chosen = m;
          }
        }
      } else if (difficulty === 'hard') {
        let bestScore = -Infinity;
        for (const m of legal) {
          const sim = applyMove(state, m);
          const sc = scoreStateForP2(sim);
          if (sc > bestScore) {
            bestScore = sc;
            chosen = m;
          }
        }
      } else if (difficulty === 'extreme') {
        let bestScore = -Infinity;
        for (const m of legal) {
          const sim1 = applyMove(state, m);
          const followUps = sim1.movesLeft.length > 0 ? getAllLegalMoves(sim1) : [];
          let sc = scoreStateForP2(sim1);
          if (followUps.length > 0) {
            let best2 = -Infinity;
            for (const m2 of followUps) {
              const s2 = scoreStateForP2(applyMove(sim1, m2));
              if (s2 > best2) best2 = s2;
            }
            sc = best2;
          }
          if (sc > bestScore) {
            bestScore = sc;
            chosen = m;
          }
        }
      }

      sound.playMove();
      let next = applyMove(state, chosen);
      if (next.off[1] >= 15) {
        setState(next);
        finishMatch(2);
        return;
      }
      if (next.movesLeft.length === 0 || getAllLegalMoves(next).length === 0) {
        next = {
          ...next,
          movesLeft: [],
          dice: null,
          turn: 1,
          lastInfo: "L'IA a terminé son tour. À vous !",
        };
      }
      setState(next);
    }, 520);

    return () => clearTimeout(timer);
  }, [phase, mode, state, difficulty, doRollDice, finishMatch]);

  const canAct =
    phase === 'PLAYING' &&
    state.off[0] < 15 &&
    state.off[1] < 15 &&
    (mode === 'local' || (mode === 'ai' && state.turn === 1) || (mode === 'online' && state.turn === mySlot));

  const legalMoves = useMemo(() => (canAct ? getAllLegalMoves(state) : []), [canAct, state]);

  const destinationsForSelected = useMemo(() => {
    if (selectedFrom === null) return [];
    return legalMoves.filter((m) => m.from === selectedFrom);
  }, [legalMoves, selectedFrom]);

  const executePlayerMove = (move: BgMove) => {
    sound.playMove();
    let next = applyMove(state, move);
    setSelectedFrom(null);

    if (next.off[0] >= 15) {
      setState(next);
      syncOnline(next);
      finishMatch(1);
      return;
    }
    if (next.off[1] >= 15) {
      setState(next);
      syncOnline(next);
      finishMatch(2);
      return;
    }

    if (next.movesLeft.length === 0 || getAllLegalMoves(next).length === 0) {
      next = {
        ...next,
        movesLeft: [],
        dice: null,
        turn: next.turn === 1 ? 2 : 1,
        lastInfo:
          next.movesLeft.length > 0
            ? 'Plus de coup légal disponible — tour suivant.'
            : 'Tour terminé.',
      };
    } else if (next.bar[next.turn === 1 ? 0 : 1] > 0) {
      setSelectedFrom('bar');
    }

    setState(next);
    syncOnline(next);
  };

  const handlePointClick = (idx: number) => {
    if (!canAct || state.movesLeft.length === 0) return;

    const targetMove = destinationsForSelected.find((m) => m.to === idx);
    if (targetMove) {
      executePlayerMove(targetMove);
      return;
    }

    const hasLegalFrom = legalMoves.some((m) => m.from === idx);
    if (hasLegalFrom) {
      sound.playClick();
      setSelectedFrom(idx);
    } else if (selectedFrom !== null) {
      setSelectedFrom(null);
    }
  };

  const handleBearOffClick = () => {
    if (!canAct) return;
    const targetMove = destinationsForSelected.find((m) => m.to === 'off');
    if (targetMove) executePlayerMove(targetMove);
  };

  // Top row: 12..23 (left to right), Bottom row: 11..0 (left to right)
  const topIndices = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
  const botIndices = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = state.points[idx];
    const owner = val > 0 ? 1 : val < 0 ? 2 : 0;
    const count = Math.abs(val);
    const isSelected = selectedFrom === idx;
    const isDest = destinationsForSelected.some((m) => m.to === idx);
    const isSourceable = canAct && state.movesLeft.length > 0 && legalMoves.some((m) => m.from === idx);
    const isDarkTri = idx % 2 === 0;

    return (
      <button
        key={idx}
        type="button"
        onClick={() => handlePointClick(idx)}
        className={`relative flex-1 h-28 sm:h-36 flex ${
          isTop ? 'flex-col items-center pt-1' : 'flex-col-reverse items-center pb-1'
        } cursor-pointer rounded transition ${
          isDest ? 'bg-emerald-500/20 ring-1 ring-emerald-400' : ''
        } ${isSelected ? 'bg-amber-400/20 ring-1 ring-amber-400' : ''}`}
        aria-label={`Flèche ${idx + 1}`}
      >
        {/* Triangle background SVG with subtle leather/wood inlay shading */}
        <svg viewBox="0 0 24 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
          <defs>
            <linearGradient id={`bg-tri-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isDarkTri ? '#582018' : '#C8AE86'} />
              <stop offset="50%" stopColor={isDarkTri ? '#7E3429' : '#EAE0C8'} />
              <stop offset="100%" stopColor={isDarkTri ? '#4A1912' : '#B89A70'} />
            </linearGradient>
          </defs>
          <polygon
            points={isTop ? '1,0 23,0 12,92' : '1,100 23,100 12,8'}
            fill={`url(#bg-tri-${idx})`}
            stroke="rgba(15, 23, 42, 0.35)"
            strokeWidth="0.8"
          />
        </svg>

        {/* Checkers stack */}
        <div
          className={`relative z-10 flex ${
            isTop ? 'flex-col' : 'flex-col-reverse'
          } items-center -space-y-1.5 sm:-space-y-1 ${isSourceable && !isSelected ? 'brightness-110' : ''}`}
        >
          {Array.from({ length: Math.min(count, 5) }).map((_, i) => (
            <div
              key={i}
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border shadow-[0_2px_4px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.65)] flex items-center justify-center text-[9px] font-bold ${
                owner === 1
                  ? 'bg-gradient-to-b from-[#FFFDF8] via-[#EFE3C8] to-[#C2AF8C] border-[#786244] text-slate-900'
                  : 'bg-gradient-to-b from-[#FB7185] via-[#D81B4C] to-[#7F1D1D] border-rose-200/75 text-white'
              }`}
            >
              <span className="w-[68%] h-[68%] rounded-full border border-black/20 flex items-center justify-center shadow-inner">
                {i === 4 && count > 5 ? count : ''}
              </span>
            </div>
          ))}
        </div>
      </button>
    );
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
        setSelectedFrom(null);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className={state.turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            Ivoire {state.off[0]}/15
          </span>
          <span className="text-slate-600">·</span>
          <span className={state.turn === 2 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            Rubis {state.off[1]}/15
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[600px]">
        {/* Mahogany & Leather Backgammon Case */}
        <div className="w-full rounded-2xl p-2 sm:p-3 bg-gradient-to-br from-[#5A2D15] via-[#3A1C0C] to-[#231006] border-2 border-[#7E4826] shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          <div className="rounded-xl bg-[#163324] border border-[#0E2218] p-1.5 sm:p-2 shadow-[inset_0_3px_12px_rgba(0,0,0,0.75)]">
            {/* Top half */}
            <div className="flex items-stretch gap-1">
              <div className="flex flex-1 gap-0.5">{topIndices.slice(0, 6).map((idx) => renderPoint(idx, true))}</div>
              {/* Center Bar with Top Brass Hinge */}
              <div className="relative w-6 sm:w-8 bg-gradient-to-r from-[#231006] via-[#3F1F0E] to-[#231006] border-x border-[#784322] flex flex-col items-center justify-center gap-1 py-1">
                <span className="absolute top-1 w-3.5 h-2 rounded-xs bg-gradient-to-b from-amber-200 to-amber-600 border border-amber-900/60" />
                {state.bar[1] > 0 && (
                  <button
                    type="button"
                    onClick={() => canAct && state.turn === 2 && setSelectedFrom('bar')}
                    className={`w-5 h-5 rounded-full bg-gradient-to-b from-rose-400 to-rose-800 border border-rose-200 text-[10px] font-bold text-white shadow ${
                      selectedFrom === 'bar' && state.turn === 2 ? 'ring-2 ring-amber-300' : ''
                    }`}
                    title="Pion Rubis à la barre"
                  >
                    {state.bar[1]}
                  </button>
                )}
              </div>
              <div className="flex flex-1 gap-0.5">{topIndices.slice(6, 12).map((idx) => renderPoint(idx, true))}</div>
            </div>

            {/* Center gutter */}
            <div className="h-3 sm:h-4 border-y border-white/5 my-0.5 flex items-center justify-between px-2 text-[10px] font-mono-num text-emerald-200/70">
              <span>← Sortie Rubis ({state.off[1]})</span>
              <span>Sortie Ivoire ({state.off[0]}) →</span>
            </div>

            {/* Bottom half */}
            <div className="flex items-stretch gap-1">
              <div className="flex flex-1 gap-0.5">{botIndices.slice(0, 6).map((idx) => renderPoint(idx, false))}</div>
              {/* Center Bar with Bottom Brass Hinge */}
              <div className="relative w-6 sm:w-8 bg-gradient-to-r from-[#231006] via-[#3F1F0E] to-[#231006] border-x border-[#784322] flex flex-col items-center justify-center gap-1 py-1">
                <span className="absolute bottom-1 w-3.5 h-2 rounded-xs bg-gradient-to-b from-amber-200 to-amber-600 border border-amber-900/60" />
                {state.bar[0] > 0 && (
                  <button
                    type="button"
                    onClick={() => canAct && state.turn === 1 && setSelectedFrom('bar')}
                    className={`w-5 h-5 rounded-full bg-gradient-to-b from-[#FFFDF7] to-[#D4C3A3] border border-amber-800 text-[10px] font-bold text-slate-900 shadow ${
                      selectedFrom === 'bar' && state.turn === 1 ? 'ring-2 ring-emerald-400' : ''
                    }`}
                    title="Pion Ivoire à la barre"
                  >
                    {state.bar[0]}
                  </button>
                )}
              </div>
              <div className="flex flex-1 gap-0.5">{botIndices.slice(6, 12).map((idx) => renderPoint(idx, false))}</div>
            </div>
          </div>
        </div>

        {/* Dice, Bear-off & Roll Action Bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#131C2E] border border-white/10 p-3">
          <div className="flex items-center gap-2.5">
            {state.dice ? (
              <>
                <RealisticDie value={state.dice[0]} rolling={rolling} disabled sizeClass="w-11 h-11" />
                <RealisticDie value={state.dice[1]} rolling={rolling} disabled sizeClass="w-11 h-11" />
                <span className="text-xs font-mono-num text-amber-300">
                  Restants : {state.movesLeft.join(', ') || '0'}
                </span>
              </>
            ) : (
              <span className="text-xs text-slate-300">{state.lastInfo}</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {destinationsForSelected.some((m) => m.to === 'off') && (
              <button
                type="button"
                onClick={handleBearOffClick}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
              >
                Sortir le pion
              </button>
            )}
            <button
              type="button"
              disabled={!canAct || state.movesLeft.length > 0}
              onClick={handleRoll}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>Lancer les dés</span>
            </button>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
