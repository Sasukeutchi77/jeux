import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const SIZE = 9;
type Pos = { r: number; c: number };
type ActionTool = 'move' | 'h' | 'v';

interface QuoridorState {
  p1: Pos;
  p2: Pos;
  wallsLeft: [number, number];
  hWalls: boolean[][];
  vWalls: boolean[][];
  lastAction: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'quoridor')!;

function createGrid8(): boolean[][] {
  return Array.from({ length: SIZE - 1 }, () => Array<boolean>(SIZE - 1).fill(false));
}

function createInitialState(): QuoridorState {
  return {
    p1: { r: 8, c: 4 },
    p2: { r: 0, c: 4 },
    wallsLeft: [10, 10],
    hWalls: createGrid8(),
    vWalls: createGrid8(),
    lastAction: 'Déplacez votre pion vers la ligne opposée.',
  };
}

function isBlocked(
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  hWalls: boolean[][],
  vWalls: boolean[][]
): boolean {
  if (r2 < 0 || r2 >= SIZE || c2 < 0 || c2 >= SIZE) return true;
  if (r2 === r1 - 1 && c2 === c1) {
    return (c1 < 8 && hWalls[r1 - 1][c1]) || (c1 > 0 && hWalls[r1 - 1][c1 - 1]);
  }
  if (r2 === r1 + 1 && c2 === c1) {
    return (c1 < 8 && hWalls[r1][c1]) || (c1 > 0 && hWalls[r1][c1 - 1]);
  }
  if (c2 === c1 - 1 && r2 === r1) {
    return (r1 < 8 && vWalls[r1][c1 - 1]) || (r1 > 0 && vWalls[r1 - 1][c1 - 1]);
  }
  if (c2 === c1 + 1 && r2 === r1) {
    return (r1 < 8 && vWalls[r1][c1]) || (r1 > 0 && vWalls[r1 - 1][c1]);
  }
  return true;
}

function shortestDistance(pos: Pos, targetRow: number, hWalls: boolean[][], vWalls: boolean[][]): number {
  const visited = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
  const queue: [number, number, number][] = [[pos.r, pos.c, 0]];
  visited[pos.r][pos.c] = true;
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let head = 0;

  while (head < queue.length) {
    const [r, c, dist] = queue[head++];
    if (r === targetRow) return dist;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !visited[nr][nc]) {
        if (!isBlocked(r, c, nr, nc, hWalls, vWalls)) {
          visited[nr][nc] = true;
          queue.push([nr, nc, dist + 1]);
        }
      }
    }
  }
  return Infinity;
}

function getLegalPawnMoves(state: QuoridorState, player: 1 | 2): Pos[] {
  const me = player === 1 ? state.p1 : state.p2;
  const opp = player === 1 ? state.p2 : state.p1;
  const moves: Pos[] = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [dr, dc] of dirs) {
    const nr = me.r + dr;
    const nc = me.c + dc;
    if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
    if (isBlocked(me.r, me.c, nr, nc, state.hWalls, state.vWalls)) continue;

    if (nr === opp.r && nc === opp.c) {
      const jr = opp.r + dr;
      const jc = opp.c + dc;
      if (jr >= 0 && jr < SIZE && jc >= 0 && jc < SIZE && !isBlocked(opp.r, opp.c, jr, jc, state.hWalls, state.vWalls)) {
        moves.push({ r: jr, c: jc });
      } else {
        const perps = dr !== 0 ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
        for (const [pdr, pdc] of perps) {
          const sr = opp.r + pdr;
          const sc = opp.c + pdc;
          if (sr >= 0 && sr < SIZE && sc >= 0 && sc < SIZE && !isBlocked(opp.r, opp.c, sr, sc, state.hWalls, state.vWalls)) {
            moves.push({ r: sr, c: sc });
          }
        }
      }
    } else {
      moves.push({ r: nr, c: nc });
    }
  }
  return moves;
}

function canPlaceWall(state: QuoridorState, type: 'h' | 'v', r: number, c: number): boolean {
  if (r < 0 || r >= SIZE - 1 || c < 0 || c >= SIZE - 1) return false;
  if (state.hWalls[r][c] || state.vWalls[r][c]) return false;

  if (type === 'h') {
    if ((c > 0 && state.hWalls[r][c - 1]) || (c < SIZE - 2 && state.hWalls[r][c + 1])) {
      return false;
    }
    state.hWalls[r][c] = true;
    const ok =
      shortestDistance(state.p1, 0, state.hWalls, state.vWalls) < Infinity &&
      shortestDistance(state.p2, SIZE - 1, state.hWalls, state.vWalls) < Infinity;
    state.hWalls[r][c] = false;
    return ok;
  } else {
    if ((r > 0 && state.vWalls[r - 1][c]) || (r < SIZE - 2 && state.vWalls[r + 1][c])) {
      return false;
    }
    state.vWalls[r][c] = true;
    const ok =
      shortestDistance(state.p1, 0, state.hWalls, state.vWalls) < Infinity &&
      shortestDistance(state.p2, SIZE - 1, state.hWalls, state.vWalls) < Infinity;
    state.vWalls[r][c] = false;
    return ok;
  }
}

function chooseAiMove(state: QuoridorState, difficulty: Difficulty): QuoridorState {
  const legalMoves = getLegalPawnMoves(state, 2);
  let bestPawn = legalMoves[0];
  let bestPawnDist = Infinity;

  for (const m of legalMoves) {
    if (m.r === SIZE - 1) {
      bestPawn = m;
      bestPawnDist = 0;
      break;
    }
    const d = shortestDistance(m, SIZE - 1, state.hWalls, state.vWalls);
    if (d < bestPawnDist) {
      bestPawnDist = d;
      bestPawn = m;
    }
  }

  const myCurrDist = shortestDistance(state.p2, SIZE - 1, state.hWalls, state.vWalls);
  const oppCurrDist = shortestDistance(state.p1, 0, state.hWalls, state.vWalls);

  if (
    bestPawnDist === 0 ||
    state.wallsLeft[1] === 0 ||
    (difficulty === 'easy' && Math.random() < 0.85) ||
    (difficulty === 'medium' && myCurrDist <= oppCurrDist && Math.random() < 0.7) ||
    (difficulty === 'hard' && myCurrDist < oppCurrDist)
  ) {
    const chosenPawn =
      difficulty === 'easy' && legalMoves.length > 1 && Math.random() < 0.25
        ? legalMoves[Math.floor(Math.random() * legalMoves.length)]
        : bestPawn;
    return {
      ...state,
      p2: chosenPawn,
      lastAction: "L'IA avance son pion.",
    };
  }

  // Try placing a wall that increases opponent distance more than ours
  let bestWall: { type: 'h' | 'v'; r: number; c: number; gain: number; oppDelta: number } | null = null;
  const candidates: { type: 'h' | 'v'; r: number; c: number }[] = [];
  for (let r = 0; r < SIZE - 1; r++) {
    for (let c = 0; c < SIZE - 1; c++) {
      candidates.push({ type: 'h', r, c }, { type: 'v', r, c });
    }
  }

  for (const cand of candidates) {
    if (!canPlaceWall(state, cand.type, cand.r, cand.c)) continue;
    if (cand.type === 'h') state.hWalls[cand.r][cand.c] = true;
    else state.vWalls[cand.r][cand.c] = true;

    const newOpp = shortestDistance(state.p1, 0, state.hWalls, state.vWalls);
    const newMe = shortestDistance(state.p2, SIZE - 1, state.hWalls, state.vWalls);
    const oppDelta = newOpp - oppCurrDist;
    const gain = oppDelta - (newMe - myCurrDist);

    if (cand.type === 'h') state.hWalls[cand.r][cand.c] = false;
    else state.vWalls[cand.r][cand.c] = false;

    if (gain > 0 && (!bestWall || gain > bestWall.gain || (gain === bestWall.gain && oppDelta > bestWall.oppDelta))) {
      bestWall = { ...cand, gain, oppDelta };
    }
  }

  const shouldWall =
    bestWall &&
    (difficulty === 'extreme'
      ? bestWall.gain >= 2 || (oppCurrDist <= myCurrDist + 1 && bestWall.gain >= 1)
      : difficulty === 'hard'
      ? bestWall.gain >= 2 || (oppCurrDist < myCurrDist && bestWall.gain >= 1)
      : difficulty === 'medium'
      ? Math.random() < 0.7
      : Math.random() < 0.45);

  if (shouldWall && bestWall) {
    const hNext = state.hWalls.map((row) => [...row]);
    const vNext = state.vWalls.map((row) => [...row]);
    if (bestWall.type === 'h') hNext[bestWall.r][bestWall.c] = true;
    else vNext[bestWall.r][bestWall.c] = true;
    return {
      ...state,
      wallsLeft: [state.wallsLeft[0], state.wallsLeft[1] - 1],
      hWalls: hNext,
      vWalls: vNext,
      lastAction: "L'IA place une barrière tactique.",
    };
  }

  return {
    ...state,
    p2: bestPawn,
    lastAction: "L'IA avance son pion.",
  };
}

export const QuoridorGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [gameState, setGameState] = useState<QuoridorState>(() => createInitialState());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [tool, setTool] = useState<ActionTool>('move');
  const [hoverWall, setHoverWall] = useState<{ r: number; c: number } | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('quoridor', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Ligne d’arrivée atteinte !'
              : "L'IA franchit la ligne"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire au Quoridor !'
              : 'Votre adversaire atteint votre bord'
            : `Joueur ${winner} gagne !`,
        subtitle:
          winner === 1
            ? 'Le pion Ivoire a traversé le labyrinthe de barrières.'
            : 'Le pion Rubis a atteint sa ligne objectif.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 350);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setGameState(fresh);
    setTurn(1);
    setTool('move');
    setHoverWall(null);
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
          const parsed = JSON.parse(room.stateJson) as QuoridorState;
          setGameState(parsed);
          setTurn(room.turn === 2 ? 2 : 1);
          if (parsed.p1.r === 0) finishMatch(1);
          else if (parsed.p2.r === SIZE - 1) finishMatch(2);
          else if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const commitNextState = useCallback(
    async (next: QuoridorState, actor: 1 | 2) => {
      setGameState(next);
      const winner = next.p1.r === 0 ? 1 : next.p2.r === SIZE - 1 ? 2 : null;
      const nextTurn: 1 | 2 = actor === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          next,
          winner ? actor : nextTurn,
          winner
        );
      }

      if (winner) {
        finishMatch(winner);
      } else {
        setTurn(nextTurn);
        setTool('move');
      }
    },
    [mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    if (gameState.p1.r === 0 || gameState.p2.r === SIZE - 1) return;

    const timer = setTimeout(() => {
      const next = chooseAiMove(gameState, difficulty);
      sound.playMove();
      commitNextState(next, 2);
    }, 520);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, gameState, difficulty, commitNextState]);

  const canAct =
    phase === 'PLAYING' &&
    gameState.p1.r !== 0 &&
    gameState.p2.r !== SIZE - 1 &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  const legalMoves = useMemo(
    () => (canAct && tool === 'move' ? getLegalPawnMoves(gameState, turn) : []),
    [canAct, tool, gameState, turn]
  );

  const handleCellClick = (r: number, c: number) => {
    if (!canAct || tool !== 'move') return;
    const ok = legalMoves.some((m) => m.r === r && m.c === c);
    if (!ok) {
      sound.playError();
      return;
    }
    sound.playMove();
    const next: QuoridorState = {
      ...gameState,
      p1: turn === 1 ? { r, c } : gameState.p1,
      p2: turn === 2 ? { r, c } : gameState.p2,
      lastAction: `Joueur ${turn} déplace son pion.`,
    };
    commitNextState(next, turn);
  };

  const handleIntersectionClick = (r: number, c: number) => {
    if (!canAct || tool === 'move') return;
    const idx = turn === 1 ? 0 : 1;
    if (gameState.wallsLeft[idx] <= 0) {
      sound.playError();
      return;
    }
    if (!canPlaceWall(gameState, tool, r, c)) {
      sound.playError();
      return;
    }
    sound.playCapture();
    const hNext = gameState.hWalls.map((row) => [...row]);
    const vNext = gameState.vWalls.map((row) => [...row]);
    if (tool === 'h') hNext[r][c] = true;
    else vNext[r][c] = true;

    const wallsLeft: [number, number] = [...gameState.wallsLeft] as [number, number];
    wallsLeft[idx] -= 1;

    commitNextState(
      {
        ...gameState,
        wallsLeft,
        hWalls: hNext,
        vWalls: vNext,
        lastAction: `Barrière ${tool === 'h' ? 'horizontale' : 'verticale'} posée.`,
      },
      turn
    );
  };

  const wallsRemaining = gameState.wallsLeft[turn === 1 ? 0 : 1];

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
        setGameState(createInitialState());
        setTurn(1);
        setTool('move');
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            {mode === 'online' ? (mySlot === 1 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'Vous' : 'J1'} · {gameState.wallsLeft[0]} murs
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            {mode === 'online' ? (mySlot === 2 ? 'Vous' : 'Adv.') : mode === 'ai' ? 'IA' : 'J2'} · {gameState.wallsLeft[1]} murs
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[460px]">
        {/* Tool selector */}
        <div className="grid grid-cols-3 gap-1.5 w-full">
          <button
            type="button"
            disabled={!canAct}
            onClick={() => {
              sound.playClick();
              setTool('move');
            }}
            className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              tool === 'move'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#152036] text-slate-300 border-white/10 hover:text-white'
            } disabled:opacity-50`}
          >
            Déplacer pion
          </button>
          <button
            type="button"
            disabled={!canAct || wallsRemaining === 0}
            onClick={() => {
              sound.playClick();
              setTool('h');
            }}
            className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              tool === 'h'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#152036] text-slate-300 border-white/10 hover:text-white'
            } disabled:opacity-40`}
          >
            Mur Horiz. ─
          </button>
          <button
            type="button"
            disabled={!canAct || wallsRemaining === 0}
            onClick={() => {
              sound.playClick();
              setTool('v');
            }}
            className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              tool === 'v'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#152036] text-slate-300 border-white/10 hover:text-white'
            } disabled:opacity-40`}
          >
            Mur Vert. │
          </button>
        </div>

        {/* Carved Walnut Board */}
        <div className="w-full aspect-square rounded-2xl p-2.5 sm:p-3.5 bg-gradient-to-br from-[#5C3118] via-[#3A1E0E] to-[#231107] border-2 border-[#7C4724] shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          {/* Goal indicators */}
          <div className="relative w-full h-full rounded-xl bg-[#241309] p-1.5 sm:p-2 shadow-inner">
            <div className="relative grid grid-cols-9 grid-rows-9 gap-[5px] sm:gap-[6px] w-full h-full">
              {Array.from({ length: SIZE }).map((_, r) =>
                Array.from({ length: SIZE }).map((__, c) => {
                  const isP1 = gameState.p1.r === r && gameState.p1.c === c;
                  const isP2 = gameState.p2.r === r && gameState.p2.c === c;
                  const isLegal = legalMoves.some((m) => m.r === r && m.c === c);
                  const isGoalTop = r === 0;
                  const isGoalBot = r === SIZE - 1;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      className={`relative rounded-[5px] flex items-center justify-center transition ${
                        isGoalTop
                          ? 'bg-gradient-to-b from-[#6B3E23] to-[#56301A] border-t-2 border-amber-400/50'
                          : isGoalBot
                          ? 'bg-gradient-to-b from-[#6B3E23] to-[#56301A] border-b-2 border-rose-400/50'
                          : 'bg-gradient-to-b from-[#78482B] to-[#61371E]'
                      } ${isLegal ? 'ring-2 ring-emerald-400 cursor-pointer hover:brightness-110' : 'cursor-default'}`}
                      aria-label={`Case ${r + 1}-${c + 1}`}
                    >
                      {isLegal && !isP1 && !isP2 && (
                        <span className="w-3 h-3 rounded-full bg-emerald-400/80 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                      )}
                      {isP1 && (
                        <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-[#FFFDF7] via-[#FDE68A] to-[#B45309] border-2 border-[#FEF3C7] shadow-[0_3px_6px_rgba(0,0,0,0.65)]" />
                      )}
                      {isP2 && (
                        <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-[#FB7185] via-[#E11D48] to-[#881337] border-2 border-[#FECDD3] shadow-[0_3px_6px_rgba(0,0,0,0.65)]" />
                      )}
                    </button>
                  );
                })
              )}

              {/* Placed Walls Layer */}
              {gameState.hWalls.map((row, r) =>
                row.map((placed, c) =>
                  placed ? (
                    <div
                      key={`hw-${r}-${c}`}
                      className="pointer-events-none absolute z-10 rounded-full bg-gradient-to-b from-[#FDE68A] via-[#D97706] to-[#92400E] border border-amber-200/70 shadow-md"
                      style={{
                        top: `calc(${((r + 1) / SIZE) * 100}% - 3px)`,
                        left: `calc(${(c / SIZE) * 100}% + 2px)`,
                        width: `calc(${(2 / SIZE) * 100}% - 4px)`,
                        height: '6px',
                      }}
                    />
                  ) : null
                )
              )}

              {gameState.vWalls.map((row, r) =>
                row.map((placed, c) =>
                  placed ? (
                    <div
                      key={`vw-${r}-${c}`}
                      className="pointer-events-none absolute z-10 rounded-full bg-gradient-to-r from-[#FDE68A] via-[#D97706] to-[#92400E] border border-amber-200/70 shadow-md"
                      style={{
                        left: `calc(${((c + 1) / SIZE) * 100}% - 3px)`,
                        top: `calc(${(r / SIZE) * 100}% + 2px)`,
                        height: `calc(${(2 / SIZE) * 100}% - 4px)`,
                        width: '6px',
                      }}
                    />
                  ) : null
                )
              )}

              {/* Interactive Wall Intersection Targets (only shown when wall tool is active) */}
              {canAct && tool !== 'move' && (
                <>
                  {hoverWall && canPlaceWall(gameState, tool, hoverWall.r, hoverWall.c) && (
                    <div
                      className="pointer-events-none absolute z-20 rounded-full bg-amber-300/75"
                      style={
                        tool === 'h'
                          ? {
                              top: `calc(${((hoverWall.r + 1) / SIZE) * 100}% - 3px)`,
                              left: `calc(${(hoverWall.c / SIZE) * 100}% + 2px)`,
                              width: `calc(${(2 / SIZE) * 100}% - 4px)`,
                              height: '6px',
                            }
                          : {
                              left: `calc(${((hoverWall.c + 1) / SIZE) * 100}% - 3px)`,
                              top: `calc(${(hoverWall.r / SIZE) * 100}% + 2px)`,
                              height: `calc(${(2 / SIZE) * 100}% - 4px)`,
                              width: '6px',
                            }
                      }
                    />
                  )}
                  {Array.from({ length: SIZE - 1 }).map((_, r) =>
                    Array.from({ length: SIZE - 1 }).map((__, c) => {
                      const valid = canPlaceWall(gameState, tool, r, c);
                      if (!valid) return null;
                      return (
                        <button
                          key={`int-${r}-${c}`}
                          type="button"
                          onMouseEnter={() => setHoverWall({ r, c })}
                          onMouseLeave={() => setHoverWall(null)}
                          onClick={() => handleIntersectionClick(r, c)}
                          className="absolute z-30 -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer group"
                          style={{
                            top: `${((r + 1) / SIZE) * 100}%`,
                            left: `${((c + 1) / SIZE) * 100}%`,
                          }}
                          aria-label={`Poser mur ${r + 1}-${c + 1}`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-300/75 group-hover:scale-125 group-hover:bg-amber-200 transition-transform shadow" />
                        </button>
                      );
                    })
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-300 text-center">
          {canAct
            ? tool === 'move'
              ? `${gameState.lastAction} Touchez une case surlignée.`
              : 'Touchez un point doré pour poser votre barrière.'
            : mode === 'ai' && turn === 2
            ? "L'IA calcule son chemin..."
            : 'Tour de votre adversaire...'}
        </p>
      </div>
    </GameShell>
  );
};
