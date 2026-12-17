import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { RotateCw, Shuffle, Crosshair } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { BattleshipVesselSvg, type NavalShipId } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const SIZE = 10;
const SHIPS_CONFIG: { id: NavalShipId; name: string; length: number }[] = [
  { id: 'carrier', name: 'Porte-avions', length: 5 },
  { id: 'battleship', name: 'Cuirassé', length: 4 },
  { id: 'cruiser', name: 'Contre-torpilleur', length: 3 },
  { id: 'submarine', name: 'Sous-marin', length: 3 },
  { id: 'destroyer', name: 'Torpilleur', length: 2 },
];

type PlacedShipMeta = {
  id: NavalShipId;
  name: string;
  r: number;
  c: number;
  length: number;
  horizontal: boolean;
  sunk: boolean;
};

function extractPlacedShips(grid: Grid): PlacedShipMeta[] {
  const placed: PlacedShipMeta[] = [];
  for (const cfg of SHIPS_CONFIG) {
    const coords: { r: number; c: number; hit: boolean }[] = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c].shipId === cfg.id) {
          coords.push({ r, c, hit: grid[r][c].hit });
        }
      }
    }
    if (coords.length === cfg.length) {
      const minR = Math.min(...coords.map((p) => p.r));
      const minC = Math.min(...coords.map((p) => p.c));
      const horizontal = coords.every((p) => p.r === minR);
      const sunk = coords.every((p) => p.hit);
      placed.push({
        id: cfg.id,
        name: cfg.name,
        r: minR,
        c: minC,
        length: cfg.length,
        horizontal,
        sunk,
      });
    }
  }
  return placed;
}

type CellState = {
  shipId: string | null;
  hit: boolean;
};

type Grid = CellState[][];

const META = GAMES_CATALOG.find((g) => g.id === 'battleship')!;

function createEmptyGrid(): Grid {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({ shipId: null, hit: false }))
  );
}

function canPlace(grid: Grid, r: number, c: number, length: number, horizontal: boolean): boolean {
  for (let i = 0; i < length; i++) {
    const nr = horizontal ? r : r + i;
    const nc = horizontal ? c + i : c;
    if (nr >= SIZE || nc >= SIZE || grid[nr][nc].shipId !== null) return false;
  }
  return true;
}

function placeRandomFleet(): Grid {
  const grid = createEmptyGrid();
  for (const ship of SHIPS_CONFIG) {
    let placed = false;
    while (!placed) {
      const horizontal = Math.random() < 0.5;
      const r = Math.floor(Math.random() * SIZE);
      const c = Math.floor(Math.random() * SIZE);
      if (canPlace(grid, r, c, ship.length, horizontal)) {
        for (let i = 0; i < ship.length; i++) {
          const nr = horizontal ? r : r + i;
          const nc = horizontal ? c + i : c;
          grid[nr][nc].shipId = ship.id;
        }
        placed = true;
      }
    }
  }
  return grid;
}

function isShipSunk(grid: Grid, shipId: string): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c].shipId === shipId && !grid[r][c].hit) return false;
    }
  }
  return true;
}

function countRemainingShips(grid: Grid): number {
  return SHIPS_CONFIG.filter((s) => !isShipSunk(grid, s.id)).length;
}

export const BattleshipGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [setupStage, setSetupStage] = useState<'PLACING' | 'BATTLE'>('PLACING');
  const [playerGrid, setPlayerGrid] = useState<Grid>(() => placeRandomFleet());
  const [enemyGrid, setEnemyGrid] = useState<Grid>(() => placeRandomFleet());
  const [shipIndex, setShipIndex] = useState(0);
  const [horizontal, setHorizontal] = useState(true);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [statusMsg, setStatusMsg] = useState('Placez vos navires ou lancez directement la bataille.');
  const [shotsCount, setShotsCount] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setPlayerGrid(createEmptyGrid());
    setEnemyGrid(placeRandomFleet());
    setShipIndex(0);
    setHorizontal(true);
    setHoverCell(null);
    setSetupStage('PLACING');
    setIsPlayerTurn(true);
    setShotsCount(0);
    setStatusMsg('Cliquez sur votre grille pour placer : Porte-avions (5 cases)');
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const handleRandomizePlayer = () => {
    sound.playClick();
    setPlayerGrid(placeRandomFleet());
    setShipIndex(SHIPS_CONFIG.length);
    setStatusMsg('Flotte prête ! Lancez la bataille.');
  };

  const handlePlaceClick = (r: number, c: number) => {
    if (setupStage !== 'PLACING' || shipIndex >= SHIPS_CONFIG.length) return;
    const ship = SHIPS_CONFIG[shipIndex];
    if (!canPlace(playerGrid, r, c, ship.length, horizontal)) {
      sound.playError();
      return;
    }
    const next = playerGrid.map((row) => row.map((cell) => ({ ...cell })));
    for (let i = 0; i < ship.length; i++) {
      const nr = horizontal ? r : r + i;
      const nc = horizontal ? c + i : c;
      next[nr][nc].shipId = ship.id;
    }
    sound.playMove();
    setPlayerGrid(next);
    const nextIdx = shipIndex + 1;
    setShipIndex(nextIdx);
    if (nextIdx < SHIPS_CONFIG.length) {
      setStatusMsg(`Placez : ${SHIPS_CONFIG[nextIdx].name} (${SHIPS_CONFIG[nextIdx].length} cases)`);
    } else {
      setStatusMsg('Tous les navires sont en position. Lancez la bataille !');
    }
  };

  const handleFire = (r: number, c: number) => {
    if (phase !== 'PLAYING' || setupStage !== 'BATTLE' || !isPlayerTurn) return;
    if (enemyGrid[r][c].hit) return;

    const next = enemyGrid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].hit = true;
    const hitShipId = next[r][c].shipId;
    setEnemyGrid(next);
    setShotsCount((s) => s + 1);

    if (hitShipId) {
      sound.playExplosion();
      const sunk = isShipSunk(next, hitShipId);
      const shipName = SHIPS_CONFIG.find((s) => s.id === hitShipId)?.name ?? 'Navire';
      setStatusMsg(sunk ? `Coulé ! Vous avez détruit le ${shipName} ennemi.` : 'Touché !');
      if (countRemainingShips(next) === 0) {
        sound.playWin();
        recordGameResult('battleship', true, Math.max(10, 120 - shotsCount));
        setResult({
          title: 'Victoire navale !',
          subtitle: `Toute la flotte ennemie a été coulée en ${shotsCount + 1} tirs.`,
          won: true,
          score: Math.max(10, 120 - shotsCount),
          scoreLabel: 'Score tactique',
        });
        setPhase('GAME_OVER');
        return;
      }
    } else {
      sound.playWater();
      setStatusMsg('À l’eau ! Au tour de l’ennemi...');
    }

    setIsPlayerTurn(false);
  };

  // AI Firing Turn (Hunt/Target)
  useEffect(() => {
    if (phase !== 'PLAYING' || setupStage !== 'BATTLE' || isPlayerTurn) return;

    const timer = setTimeout(() => {
      const unhit: [number, number][] = [];
      const activeHits: [number, number][] = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cell = playerGrid[r][c];
          if (!cell.hit) unhit.push([r, c]);
          else if (cell.shipId && !isShipSunk(playerGrid, cell.shipId)) activeHits.push([r, c]);
        }
      }

      let target: [number, number];
      if (difficulty === 'easy') {
        target = unhit[Math.floor(Math.random() * unhit.length)];
      } else {
        const adjCandidates: [number, number][] = [];
        const alignedCandidates: [number, number][] = [];
        const hitSet = new Set(activeHits.map(([r, c]) => `${r},${c}`));

        for (const [r, c] of activeHits) {
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !playerGrid[nr][nc].hit) {
              adjCandidates.push([nr, nc]);
              // If the opposite side is also an active hit, this cell extends a known ship axis
              if (hitSet.has(`${r - dr},${c - dc}`)) {
                alignedCandidates.push([nr, nc]);
              }
            }
          }
        }

        if ((difficulty === 'hard' || difficulty === 'extreme') && alignedCandidates.length > 0) {
          target = alignedCandidates[Math.floor(Math.random() * alignedCandidates.length)];
        } else if (adjCandidates.length > 0) {
          target = adjCandidates[Math.floor(Math.random() * adjCandidates.length)];
        } else if (difficulty === 'extreme') {
          // Probability density heatmap over all unsunk ships
          const heat = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
          const remainingShips = SHIPS_CONFIG.filter((s) => !isShipSunk(playerGrid, s.id));
          for (const ship of remainingShips) {
            for (const horiz of [true, false]) {
              for (let r = 0; r < SIZE; r++) {
                for (let c = 0; c < SIZE; c++) {
                  let ok = true;
                  for (let k = 0; k < ship.length; k++) {
                    const nr = horiz ? r : r + k;
                    const nc = horiz ? c + k : c;
                    if (nr >= SIZE || nc >= SIZE) {
                      ok = false;
                      break;
                    }
                    const cell = playerGrid[nr][nc];
                    if (cell.hit && (!cell.shipId || isShipSunk(playerGrid, cell.shipId))) {
                      ok = false;
                      break;
                    }
                  }
                  if (ok) {
                    for (let k = 0; k < ship.length; k++) {
                      const nr = horiz ? r : r + k;
                      const nc = horiz ? c + k : c;
                      if (!playerGrid[nr][nc].hit) heat[nr][nc]++;
                    }
                  }
                }
              }
            }
          }
          let maxHeat = -1;
          let topCells: [number, number][] = [];
          for (const [r, c] of unhit) {
            if (heat[r][c] > maxHeat) {
              maxHeat = heat[r][c];
              topCells = [[r, c]];
            } else if (heat[r][c] === maxHeat) {
              topCells.push([r, c]);
            }
          }
          target = topCells[Math.floor(Math.random() * topCells.length)] ?? unhit[0];
        } else if (difficulty === 'hard') {
          const parity = unhit.filter(([r, c]) => (r + c) % 2 === 0);
          const pool = parity.length > 0 ? parity : unhit;
          target = pool[Math.floor(Math.random() * pool.length)];
        } else {
          const useParity = Math.random() < 0.5;
          const parity = unhit.filter(([r, c]) => (r + c) % 2 === 0);
          const pool = useParity && parity.length > 0 ? parity : unhit;
          target = pool[Math.floor(Math.random() * pool.length)];
        }
      }

      const [tr, tc] = target;
      const next = playerGrid.map((row) => row.map((cell) => ({ ...cell })));
      next[tr][tc].hit = true;
      setPlayerGrid(next);

      if (next[tr][tc].shipId) {
        sound.playExplosion();
        const sunk = isShipSunk(next, next[tr][tc].shipId!);
        setStatusMsg(sunk ? 'Un de vos navires a été coulé ! À vous de tirer.' : 'Votre flotte est touchée ! À vous de tirer.');
        if (countRemainingShips(next) === 0) {
          sound.playLose();
          recordGameResult('battleship', false);
          setResult({
            title: 'Flotte anéantie',
            subtitle: 'L’ennemi a coulé tous vos bâtiments.',
            won: false,
          });
          setPhase('GAME_OVER');
          return;
        }
      } else {
        sound.playWater();
        setStatusMsg('Tir ennemi dans l’eau. Sélectionnez une cible !');
      }

      setIsPlayerTurn(true);
    }, 600);

    return () => clearTimeout(timer);
  }, [phase, setupStage, isPlayerTurn, playerGrid, difficulty]);

  const playerLeft = countRemainingShips(playerGrid);
  const enemyLeft = countRemainingShips(enemyGrid);

  const playerPlacedShips = useMemo(() => extractPlacedShips(playerGrid), [playerGrid]);
  const enemySunkShips = useMemo(
    () => extractPlacedShips(enemyGrid).filter((s) => s.sunk),
    [enemyGrid]
  );

  const activePlacementShip =
    setupStage === 'PLACING' && shipIndex < SHIPS_CONFIG.length ? SHIPS_CONFIG[shipIndex] : null;
  const placementPreviewValid =
    activePlacementShip && hoverCell
      ? canPlace(playerGrid, hoverCell[0], hoverCell[1], activePlacementShip.length, horizontal)
      : false;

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
      hudCenter={
        setupStage === 'BATTLE' ? (
          <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
            <span className="text-cyan-300">Vos navires : {playerLeft}/5</span>
            <span className="text-slate-600">·</span>
            <span className="text-rose-300">Ennemis : {enemyLeft}/5</span>
          </div>
        ) : (
          <span className="text-xs md:text-sm text-cyan-300 font-medium">Préparation de la flotte</span>
        )
      }
    >
      <div className="flex flex-col items-center gap-3.5 w-full max-w-4xl">
        <div className="text-xs md:text-sm font-medium text-slate-200 text-center min-h-5 px-2">
          {statusMsg}
        </div>

        {setupStage === 'PLACING' && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setHorizontal((h) => !h);
              }}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161F33] border border-white/15 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCw className="w-4 h-4 text-cyan-400" />
              <span>Orientation : {horizontal ? 'Horizontale' : 'Verticale'}</span>
            </button>
            <button
              type="button"
              onClick={handleRandomizePlayer}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161F33] border border-white/15 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-amber-400" />
              <span>Placement aléatoire</span>
            </button>
            {shipIndex >= SHIPS_CONFIG.length && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setHoverCell(null);
                  setSetupStage('BATTLE');
                  setStatusMsg('Bataille engagée ! Cliquez sur le radar ennemi pour tirer.');
                }}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow-lg"
              >
                <Crosshair className="w-4 h-4" />
                <span>Lancer la bataille</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full items-start justify-items-center">
          {/* Player Ocean Fleet Grid */}
          <div className="w-full max-w-[390px] flex flex-col gap-2">
            <div className="text-xs font-semibold text-cyan-300 flex justify-between px-1">
              <span>Votre Flotte</span>
              <span className="font-mono-num text-slate-400">{playerLeft}/5 actifs</span>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#0E2944] to-[#07182B] border-2 border-cyan-500/35 p-2 sm:p-2.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.85)]">
              {/* Top Column Labels */}
              <div className="grid grid-cols-[18px_1fr] gap-1 mb-1">
                <span />
                <div className="grid grid-cols-10 text-[9px] font-mono-num text-cyan-300/65 text-center">
                  {'ABCDEFGHIJ'.split('').map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-[18px_1fr] gap-1 items-stretch">
                {/* Row Numbers */}
                <div className="grid grid-rows-10 text-[9px] font-mono-num text-cyan-300/65 text-center items-center">
                  {Array.from({ length: SIZE }).map((_, r) => (
                    <span key={r}>{r + 1}</span>
                  ))}
                </div>

                {/* Inner 10x10 Ocean Sea Chart */}
                <div
                  className="relative aspect-square w-full ocean-grid-surface rounded-lg overflow-hidden border border-cyan-400/25 shadow-[inset_0_4px_16px_rgba(0,0,0,0.75)]"
                  onMouseLeave={() => setHoverCell(null)}
                >
                  {/* Interactive Grid Cells */}
                  <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
                    {playerGrid.map((row, r) =>
                      row.map((_, c) => (
                        <button
                          key={`p-${r}-${c}`}
                          type="button"
                          onMouseEnter={() => activePlacementShip && setHoverCell([r, c])}
                          onClick={() => handlePlaceClick(r, c)}
                          className={`relative border-r border-b border-cyan-300/12 transition-colors ${
                            activePlacementShip ? 'hover:bg-cyan-400/15 cursor-pointer' : 'cursor-default'
                          }`}
                          aria-label={`Votre mer ${String.fromCharCode(65 + c)}${r + 1}`}
                        />
                      ))
                    )}
                  </div>

                  {/* Full-Length Realistic Naval Vessel Overlays */}
                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    {playerPlacedShips.map((ship) => (
                      <div
                        key={ship.id}
                        className="absolute p-[1.5px] transition-opacity duration-200"
                        style={{
                          left: `${ship.c * 10}%`,
                          top: `${ship.r * 10}%`,
                          width: `${(ship.horizontal ? ship.length : 1) * 10}%`,
                          height: `${(ship.horizontal ? 1 : ship.length) * 10}%`,
                        }}
                      >
                        <BattleshipVesselSvg
                          shipId={ship.id}
                          horizontal={ship.horizontal}
                          sunk={ship.sunk}
                        />
                      </div>
                    ))}

                    {/* Live Ghost Placement Silhouette */}
                    {activePlacementShip && hoverCell && (
                      <div
                        className="absolute p-[1.5px]"
                        style={{
                          left: `${hoverCell[1] * 10}%`,
                          top: `${hoverCell[0] * 10}%`,
                          width: `${(horizontal ? activePlacementShip.length : 1) * 10}%`,
                          height: `${(horizontal ? 1 : activePlacementShip.length) * 10}%`,
                        }}
                      >
                        <BattleshipVesselSvg
                          shipId={activePlacementShip.id}
                          horizontal={horizontal}
                          preview={placementPreviewValid ? 'valid' : 'invalid'}
                        />
                      </div>
                    )}
                  </div>

                  {/* Hits & Water Splashes Overlay */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-10 grid-rows-10">
                    {playerGrid.map((row, r) =>
                      row.map((cell, c) => (
                        <div key={`pfx-${r}-${c}`} className="flex items-center justify-center">
                          {cell.hit &&
                            (cell.shipId ? (
                              <svg viewBox="0 0 32 32" className="w-[78%] h-[78%] drop-shadow-[0_0_6px_rgba(249,115,22,0.9)]">
                                <polygon
                                  points="16,2 19,10 28,7 22,15 30,20 21,21 24,29 16,24 9,29 11,21 2,19 10,14 5,7 13,10"
                                  fill="#EF4444"
                                  stroke="#FDE047"
                                  strokeWidth="1.4"
                                />
                                <circle cx="16" cy="16" r="4.5" fill="#FEF08A" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 32 32" className="w-[64%] h-[64%] opacity-85">
                                <circle cx="16" cy="16" r="10" fill="rgba(186,230,253,0.14)" stroke="#7DD3FC" strokeWidth="1.8" />
                                <circle cx="16" cy="16" r="4.5" fill="none" stroke="#E0F2FE" strokeWidth="1.5" />
                              </svg>
                            ))}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Player Fleet Mini Silhouette Status Bar */}
            <div className="grid grid-cols-5 gap-1.5 px-0.5">
              {SHIPS_CONFIG.map((cfg) => {
                const placed = playerPlacedShips.find((s) => s.id === cfg.id);
                const sunk = placed?.sunk ?? false;
                const isNext = setupStage === 'PLACING' && activePlacementShip?.id === cfg.id;
                return (
                  <div
                    key={`pf-${cfg.id}`}
                    title={cfg.name}
                    className={`rounded-lg px-1 py-1.5 border flex flex-col items-center justify-center gap-1 transition ${
                      sunk
                        ? 'bg-rose-950/40 border-rose-500/35 opacity-55'
                        : isNext
                        ? 'bg-cyan-500/15 border-cyan-400/70 ring-1 ring-cyan-400/40'
                        : placed
                        ? 'bg-[#0B1C30]/80 border-cyan-400/20'
                        : 'bg-[#0B1525]/60 border-white/10 opacity-45'
                    }`}
                  >
                    <div className="w-full h-3.5 flex items-center justify-center">
                      <BattleshipVesselSvg shipId={cfg.id} horizontal sunk={sunk} className="w-full h-full object-contain" />
                    </div>
                    <span className={`text-[9px] font-mono-num leading-none ${sunk ? 'line-through text-rose-400' : 'text-slate-300'}`}>
                      {cfg.length}c
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Enemy Sonar Radar Grid */}
          <div className="w-full max-w-[390px] flex flex-col gap-2">
            <div className="text-xs font-semibold text-rose-300 flex justify-between px-1">
              <span>Radar Ennemi</span>
              <span className="font-mono-num text-slate-400">{enemyLeft}/5 restants</span>
            </div>

            <div className="rounded-2xl bg-gradient-to-b from-[#091A2B] to-[#040E1A] border-2 border-rose-500/35 p-2 sm:p-2.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.85)]">
              <div className="grid grid-cols-[18px_1fr] gap-1 mb-1">
                <span />
                <div className="grid grid-cols-10 text-[9px] font-mono-num text-emerald-300/60 text-center">
                  {'ABCDEFGHIJ'.split('').map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-[18px_1fr] gap-1 items-stretch">
                <div className="grid grid-rows-10 text-[9px] font-mono-num text-emerald-300/60 text-center items-center">
                  {Array.from({ length: SIZE }).map((_, r) => (
                    <span key={r}>{r + 1}</span>
                  ))}
                </div>

                {/* Inner 10x10 Radar Grid */}
                <div className="relative aspect-square w-full ocean-radar-surface rounded-lg overflow-hidden border border-emerald-400/25 shadow-[inset_0_4px_16px_rgba(0,0,0,0.8)]">
                  {/* Concentric Sonar Rings & Rotating Sweep Beam */}
                  <div className="pointer-events-none absolute inset-4 rounded-full border border-emerald-400/15" />
                  <div className="pointer-events-none absolute inset-12 rounded-full border border-emerald-400/15" />
                  <div className="pointer-events-none absolute inset-20 rounded-full border border-emerald-400/15" />
                  {setupStage === 'BATTLE' && (
                    <div
                      className="pointer-events-none absolute -inset-1/2 animate-radar-sweep opacity-25"
                      style={{
                        background:
                          'conic-gradient(from 0deg at 50% 50%, rgba(16,185,129,0.5) 0deg, transparent 48deg, transparent 360deg)',
                      }}
                    />
                  )}

                  {/* Interactive Radar Cells */}
                  <div className="relative z-10 grid grid-cols-10 grid-rows-10 w-full h-full">
                    {enemyGrid.map((row, r) =>
                      row.map((cell, c) => {
                        const sunk = cell.shipId && isShipSunk(enemyGrid, cell.shipId);
                        const canFire = setupStage === 'BATTLE' && isPlayerTurn && !cell.hit;
                        return (
                          <button
                            key={`e-${r}-${c}`}
                            type="button"
                            onClick={() => handleFire(r, c)}
                            disabled={!canFire}
                            className={`relative border-r border-b border-emerald-400/12 flex items-center justify-center transition-colors ${
                              sunk
                                ? 'bg-rose-950/55'
                                : cell.hit && cell.shipId
                                ? 'bg-rose-600/25'
                                : ''
                            } ${canFire ? 'hover:bg-rose-500/30 hover:ring-1 hover:ring-inset hover:ring-rose-400/70 cursor-crosshair' : 'cursor-default'}`}
                            aria-label={`Radar ${String.fromCharCode(65 + c)}${r + 1}`}
                          />
                        );
                      })
                    )}
                  </div>

                  {/* Revealed Sunk Enemy Ships (Full Realistic Silhouettes!) */}
                  <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                    {enemySunkShips.map((ship) => (
                      <div
                        key={`sunk-${ship.id}`}
                        className="absolute p-[1.5px] animate-pop-in"
                        style={{
                          left: `${ship.c * 10}%`,
                          top: `${ship.r * 10}%`,
                          width: `${(ship.horizontal ? ship.length : 1) * 10}%`,
                          height: `${(ship.horizontal ? 1 : ship.length) * 10}%`,
                        }}
                      >
                        <BattleshipVesselSvg shipId={ship.id} horizontal={ship.horizontal} sunk />
                      </div>
                    ))}
                  </div>

                  {/* Radar Hits & Misses Overlay */}
                  <div className="pointer-events-none absolute inset-0 z-20 grid grid-cols-10 grid-rows-10">
                    {enemyGrid.map((row, r) =>
                      row.map((cell, c) => (
                        <div key={`efx-${r}-${c}`} className="flex items-center justify-center">
                          {cell.hit &&
                            (cell.shipId ? (
                              <svg viewBox="0 0 32 32" className="w-[78%] h-[78%] drop-shadow-[0_0_7px_rgba(244,63,94,0.95)]">
                                <polygon
                                  points="16,2 19,10 28,7 22,15 30,20 21,21 24,29 16,24 9,29 11,21 2,19 10,14 5,7 13,10"
                                  fill="#EF4444"
                                  stroke="#FDE047"
                                  strokeWidth="1.4"
                                />
                                <circle cx="16" cy="16" r="4.5" fill="#FEF08A" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 32 32" className="w-[58%] h-[58%] opacity-70">
                                <circle cx="16" cy="16" r="9" fill="rgba(148,163,184,0.12)" stroke="#94A3B8" strokeWidth="1.8" />
                                <circle cx="16" cy="16" r="2.5" fill="#CBD5E1" />
                              </svg>
                            ))}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Enemy Fleet Silhouette Radar Tracker */}
            <div className="grid grid-cols-5 gap-1.5 px-0.5">
              {SHIPS_CONFIG.map((cfg) => {
                const sunk = isShipSunk(enemyGrid, cfg.id);
                return (
                  <div
                    key={`ef-${cfg.id}`}
                    title={cfg.name}
                    className={`rounded-lg px-1 py-1.5 border flex flex-col items-center justify-center gap-1 transition ${
                      sunk
                        ? 'bg-rose-950/50 border-rose-500/45 opacity-60'
                        : 'bg-[#091826]/85 border-emerald-400/20'
                    }`}
                  >
                    <div className="w-full h-3.5 flex items-center justify-center">
                      <BattleshipVesselSvg shipId={cfg.id} horizontal sunk={sunk} className="w-full h-full object-contain" />
                    </div>
                    <span className={`text-[9px] font-mono-num leading-none ${sunk ? 'line-through text-rose-400' : 'text-emerald-300/80'}`}>
                      {cfg.length}c
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
