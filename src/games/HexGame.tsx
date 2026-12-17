import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const N = 9;
type Cell = 0 | 1 | 2;
type HexGrid = Cell[][];

interface HexSyncState {
  grid: HexGrid;
  lastMove: [number, number] | null;
}

const META = GAMES_CATALOG.find((g) => g.id === 'hex')!;

const NEIGHBORS = [
  [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0],
];

function createGrid(): HexGrid {
  return Array.from({ length: N }, () => Array<Cell>(N).fill(0));
}

// Player 1 (Ruby) connects top (r=0) to bottom (r=N-1)
// Player 2 (Sapphire) connects left (c=0) to right (c=N-1)
function checkWinner(grid: HexGrid): { winner: 1 | 2; path: [number, number][] } | null {
  for (const player of [1, 2] as const) {
    const parent = new Map<string, string | null>();
    const queue: [number, number][] = [];

    for (let i = 0; i < N; i++) {
      const r = player === 1 ? 0 : i;
      const c = player === 1 ? i : 0;
      if (grid[r][c] === player) {
        const key = `${r},${c}`;
        parent.set(key, null);
        queue.push([r, c]);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      if ((player === 1 && r === N - 1) || (player === 2 && c === N - 1)) {
        const path: [number, number][] = [];
        let cur: string | null = `${r},${c}`;
        while (cur) {
          const [pr, pc] = cur.split(',').map(Number);
          path.push([pr, pc]);
          cur = parent.get(cur) ?? null;
        }
        return { winner: player, path };
      }
      for (const [dr, dc] of NEIGHBORS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && grid[nr][nc] === player) {
          const k = `${nr},${nc}`;
          if (!parent.has(k)) {
            parent.set(k, `${r},${c}`);
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return null;
}

// 0-1 BFS shortest connection distance
function shortestBridgeCost(grid: HexGrid, player: 1 | 2): number {
  const dist = Array.from({ length: N }, () => Array<number>(N).fill(999));
  const deque: [number, number][] = [];

  for (let i = 0; i < N; i++) {
    const r = player === 1 ? 0 : i;
    const c = player === 1 ? i : 0;
    if (grid[r][c] === player) {
      dist[r][c] = 0;
      deque.unshift([r, c]);
    } else if (grid[r][c] === 0) {
      dist[r][c] = 1;
      deque.push([r, c]);
    }
  }

  while (deque.length > 0) {
    const [r, c] = deque.shift()!;
    const d = dist[r][c];
    if ((player === 1 && r === N - 1) || (player === 2 && c === N - 1)) return d;
    for (const [dr, dc] of NEIGHBORS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
      if (grid[nr][nc] !== 0 && grid[nr][nc] !== player) continue;
      const w = grid[nr][nc] === player ? 0 : 1;
      if (d + w < dist[nr][nc]) {
        dist[nr][nc] = d + w;
        if (w === 0) deque.unshift([nr, nc]);
        else deque.push([nr, nc]);
      }
    }
  }
  return 999;
}

function chooseAiMove(grid: HexGrid, difficulty: Difficulty): [number, number] {
  const empties: [number, number][] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (difficulty === 'easy' && Math.random() < 0.65) {
    return empties[Math.floor(Math.random() * empties.length)];
  }

  const scored: { r: number; c: number; sc: number; myCost: number }[] = [];
  for (const [r, c] of empties) {
    grid[r][c] = 2;
    const myCost = shortestBridgeCost(grid, 2);
    const oppCost = shortestBridgeCost(grid, 1);
    grid[r][c] = 0;
    const centerBias = -(Math.abs(r - 4) + Math.abs(c - 4)) * 0.08;
    const noise = difficulty === 'medium' ? Math.random() * 1.4 : difficulty === 'easy' ? Math.random() * 2.5 : 0;
    const sc = oppCost * 1.15 - myCost * 1.25 + centerBias + noise;
    scored.push({ r, c, sc, myCost });
  }
  scored.sort((a, b) => b.sc - a.sc);
  if (difficulty !== 'extreme') {
    return [scored[0].r, scored[0].c];
  }
  if (scored[0].myCost === 0) {
    return [scored[0].r, scored[0].c];
  }

  // Extreme: 2-ply lookahead on top 10 candidate hexes
  const top = scored.slice(0, 10);
  let bestPos: [number, number] = [top[0].r, top[0].c];
  let bestWorstCase = -Infinity;

  for (const cand of top) {
    grid[cand.r][cand.c] = 2;
    const oppCands: { r: number; c: number; oppSc: number }[] = [];
    for (const [or, oc] of empties) {
      if (or === cand.r && oc === cand.c) continue;
      grid[or][oc] = 1;
      const mc = shortestBridgeCost(grid, 2);
      const ocCost = shortestBridgeCost(grid, 1);
      grid[or][oc] = 0;
      oppCands.push({ r: or, c: oc, oppSc: mc * 1.15 - ocCost * 1.25 });
    }
    oppCands.sort((a, b) => b.oppSc - a.oppSc);

    let worst = Infinity;
    for (const opp of oppCands.slice(0, 6)) {
      grid[opp.r][opp.c] = 1;
      const val = shortestBridgeCost(grid, 1) * 1.15 - shortestBridgeCost(grid, 2) * 1.25;
      grid[opp.r][opp.c] = 0;
      if (val < worst) worst = val;
    }
    grid[cand.r][cand.c] = 0;
    if (worst > bestWorstCase) {
      bestWorstCase = worst;
      bestPos = [cand.r, cand.c];
    }
  }
  return bestPos;
}

export const HexGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [grid, setGrid] = useState<HexGrid>(() => createGrid());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastMove, setLastMove] = useState<[number, number] | null>(null);
  const [winPath, setWinPath] = useState<[number, number][]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2, path: [number, number][]) => {
      setWinPath(path);
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('hex', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Pont achevé — Victoire !'
              : "L'IA relie ses deux bords"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire au Hex !'
              : 'Votre adversaire relie ses bords'
            : `Joueur ${winner} l’emporte !`,
        subtitle:
          winner === 1
            ? 'Chaîne continue établie entre les bords Haut et Bas.'
            : 'Chaîne continue établie entre les bords Gauche et Droite.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 420);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createGrid();
    setGrid(fresh);
    setTurn(1);
    setLastMove(null);
    setWinPath([]);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, { grid: fresh, lastMove: null });
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as HexSyncState;
          setGrid(parsed.grid);
          setLastMove(parsed.lastMove);
          setTurn(room.turn === 2 ? 2 : 1);
          const win = checkWinner(parsed.grid);
          if (win) finishMatch(win.winner, win.path);
          else if (room.status === 'playing') {
            setWinPath([]);
            setPhase('PLAYING');
          }
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const placeHex = useCallback(
    async (r: number, c: number) => {
      if (grid[r][c] !== 0) return;
      const next = grid.map((row) => [...row]);
      next[r][c] = turn;
      const mv: [number, number] = [r, c];
      setGrid(next);
      setLastMove(mv);
      sound.playMove();

      const win = checkWinner(next);
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { grid: next, lastMove: mv },
          win ? turn : nextTurn,
          win ? win.winner : null
        );
      }

      if (win) {
        finishMatch(win.winner, win.path);
      } else {
        setTurn(nextTurn);
      }
    },
    [grid, turn, mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || winPath.length > 0) return;
    const timer = setTimeout(() => {
      const clone = grid.map((row) => [...row]);
      const [r, c] = chooseAiMove(clone, difficulty);
      placeHex(r, c);
    }, 440);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, grid, difficulty, winPath.length, placeHex]);

  const canAct =
    phase === 'PLAYING' &&
    winPath.length === 0 &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

  // SVG Geometry for 9x9 pointy-top hex rhombus
  const R = 17;
  const dx = Math.sqrt(3) * R;
  const dy = 1.5 * R;
  const startX = 36;
  const startY = 36;
  const svgW = startX * 2 + (N - 1) * dx + (N - 1) * (dx / 2);
  const svgH = startY * 2 + (N - 1) * dy;

  const hexPoints = (cx: number, cy: number, radius: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 180) * (60 * i - 30);
      pts.push(`${(cx + radius * Math.cos(ang)).toFixed(1)},${(cy + radius * Math.sin(ang)).toFixed(1)}`);
    }
    return pts.join(' ');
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
      onlineInitialStateFactory={() => ({ grid: createGrid(), lastMove: null })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setGrid(createGrid());
        setTurn(1);
        setWinPath([]);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            Rubis (Haut ↔ Bas)
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-sky-300 font-bold' : 'text-slate-400'}>
            Saphir (G ↔ D)
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[560px]">
        <div className="w-full rounded-2xl p-2 sm:p-3 bg-gradient-to-br from-[#2C1E14] to-[#130D09] border border-amber-500/25 shadow-[0_24px_48px_rgba(0,0,0,0.85)]">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block select-none">
            {/* Border Rails showing connection sides */}
            <line
              x1={startX - R}
              y1={startY - R * 1.25}
              x2={startX + (N - 1) * dx + R}
              y2={startY - R * 1.25}
              stroke="#FB7185"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1={startX + (N - 1) * (dx / 2) - R}
              y1={startY + (N - 1) * dy + R * 1.25}
              x2={startX + (N - 1) * dx + (N - 1) * (dx / 2) + R}
              y2={startY + (N - 1) * dy + R * 1.25}
              stroke="#FB7185"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1={startX - R * 1.25}
              y1={startY - R * 0.5}
              x2={startX + (N - 1) * (dx / 2) - R * 1.25}
              y2={startY + (N - 1) * dy + R * 0.5}
              stroke="#38BDF8"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1={startX + (N - 1) * dx + R * 1.25}
              y1={startY - R * 0.5}
              x2={startX + (N - 1) * dx + (N - 1) * (dx / 2) + R * 1.25}
              y2={startY + (N - 1) * dy + R * 0.5}
              stroke="#38BDF8"
              strokeWidth="6"
              strokeLinecap="round"
            />

            {grid.map((row, r) =>
              row.map((cell, c) => {
                const cx = startX + c * dx + r * (dx / 2);
                const cy = startY + r * dy;
                const isLast = lastMove?.[0] === r && lastMove?.[1] === c;
                const isWin = winPath.some(([wr, wc]) => wr === r && wc === c);

                const fill =
                  cell === 1
                    ? '#E11D48'
                    : cell === 2
                    ? '#0284C7'
                    : '#E8D8BC';
                const stroke = isWin ? '#FDE68A' : isLast ? '#FFFFFF' : '#6B4F35';

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => canAct && cell === 0 && placeHex(r, c)}
                    className={canAct && cell === 0 ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}
                  >
                    <polygon
                      points={hexPoints(cx, cy, R - 0.8)}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isWin ? 2.8 : isLast ? 2.2 : 1.2}
                    />
                    {cell !== 0 && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={R * 0.36}
                        fill="rgba(255,255,255,0.22)"
                        className="pointer-events-none"
                      />
                    )}
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <p className="text-xs text-slate-300 text-center">
          {canAct
            ? `À votre tour (${turn === 1 ? 'Rubis : reliez Haut ↔ Bas' : 'Saphir : reliez Gauche ↔ Droite'}).`
            : mode === 'ai' && turn === 2
            ? "L'IA prépare son coup..."
            : 'Tour de votre adversaire...'}
        </p>
      </div>
    </GameShell>
  );
};
