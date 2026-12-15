import React, { useState, useCallback, useEffect } from 'react';
import { RotateCw, Shuffle, Crosshair } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const SIZE = 10;
const SHIPS_CONFIG = [
  { id: 'carrier', name: 'Porte-avions', length: 5 },
  { id: 'battleship', name: 'Croiseur', length: 4 },
  { id: 'cruiser', name: 'Contre-torpilleur', length: 3 },
  { id: 'submarine', name: 'Sous-marin', length: 3 },
  { id: 'destroyer', name: 'Torpilleur', length: 2 },
];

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
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [statusMsg, setStatusMsg] = useState('Placez vos navires ou lancez directement la bataille.');
  const [shotsCount, setShotsCount] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setPlayerGrid(createEmptyGrid());
    setEnemyGrid(placeRandomFleet());
    setShipIndex(0);
    setHorizontal(true);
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
      // Find unhit adjacent cells to existing non-sunk hits
      const candidates: [number, number][] = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cell = playerGrid[r][c];
          if (cell.hit && cell.shipId && !isShipSunk(playerGrid, cell.shipId)) {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !playerGrid[nr][nc].hit) {
                candidates.push([nr, nc]);
              }
            }
          }
        }
      }

      let target: [number, number];
      if (candidates.length > 0) {
        target = candidates[Math.floor(Math.random() * candidates.length)];
      } else {
        const unhit: [number, number][] = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (!playerGrid[r][c].hit) unhit.push([r, c]);
          }
        }
        // Parity checkerboard for smarter search
        const parity = unhit.filter(([r, c]) => (r + c) % 2 === 0);
        const pool = parity.length > 0 ? parity : unhit;
        target = pool[Math.floor(Math.random() * pool.length)];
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
  }, [phase, setupStage, isPlayerTurn, playerGrid]);

  const playerLeft = countRemainingShips(playerGrid);
  const enemyLeft = countRemainingShips(enemyGrid);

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
      <div className="flex flex-col items-center gap-4 w-full max-w-4xl">
        <div className="text-xs md:text-sm font-medium text-slate-200 text-center min-h-5">
          {statusMsg}
        </div>

        {setupStage === 'PLACING' && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setHorizontal((h) => !h);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161F33] border border-white/15 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCw className="w-4 h-4 text-cyan-400" />
              <span>Orientation : {horizontal ? 'Horizontale' : 'Verticale'}</span>
            </button>
            <button
              type="button"
              onClick={handleRandomizePlayer}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161F33] border border-white/15 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-amber-400" />
              <span>Placement aléatoire</span>
            </button>
            {shipIndex >= SHIPS_CONFIG.length && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSetupStage('BATTLE');
                  setStatusMsg('Bataille engagée ! Cliquez sur le radar ennemi pour tirer.');
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                <span>Lancer la bataille</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full items-start justify-items-center">
          {/* Player Grid */}
          <div className="w-full max-w-[375px]">
            <div className="text-xs font-semibold text-cyan-300 mb-1.5 flex justify-between px-1">
              <span>Votre Flotte</span>
              <span className="font-mono-num text-slate-400">{playerLeft}/5 actifs</span>
            </div>
            <div className="table-felt-navy rounded-2xl border-2 border-cyan-500/30 p-2.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)]">
              <div className="grid grid-cols-11 gap-0.5 mb-1 text-[9px] font-mono-num text-cyan-300/60 text-center">
                <span />
                {'ABCDEFGHIJ'.split('').map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
              <div className="space-y-0.5">
                {playerGrid.map((row, r) => (
                  <div key={r} className="grid grid-cols-11 gap-0.5 items-center">
                    <span className="text-[9px] font-mono-num text-cyan-300/60 text-center">{r + 1}</span>
                    {row.map((cell, c) => {
                      const hasShip = !!cell.shipId;
                      const sameTop = r > 0 && playerGrid[r - 1][c].shipId === cell.shipId;
                      const sameBot = r < SIZE - 1 && playerGrid[r + 1][c].shipId === cell.shipId;
                      const sameLeft = c > 0 && playerGrid[r][c - 1].shipId === cell.shipId;
                      const sameRight = c < SIZE - 1 && playerGrid[r][c + 1].shipId === cell.shipId;

                      return (
                        <button
                          key={`p-${r}-${c}`}
                          type="button"
                          onClick={() => handlePlaceClick(r, c)}
                          className={`aspect-square relative flex items-center justify-center transition-colors rounded-[3px] ${
                            hasShip
                              ? 'bg-[#0C4A6E]/70'
                              : 'bg-[#082F49]/65 border border-cyan-400/10'
                          } ${
                            setupStage === 'PLACING' && shipIndex < SHIPS_CONFIG.length
                              ? 'hover:bg-cyan-500/40 cursor-pointer'
                              : 'cursor-default'
                          }`}
                        >
                          {hasShip && (
                            <div
                              className="w-full h-full bg-gradient-to-b from-slate-300 via-slate-400 to-slate-600 border border-slate-200/70 shadow-inner flex items-center justify-center"
                              style={{
                                borderTopLeftRadius: !sameTop && !sameLeft ? '7px' : '1px',
                                borderTopRightRadius: !sameTop && !sameRight ? '7px' : '1px',
                                borderBottomLeftRadius: !sameBot && !sameLeft ? '7px' : '1px',
                                borderBottomRightRadius: !sameBot && !sameRight ? '7px' : '1px',
                              }}
                            >
                              {!cell.hit && <span className="w-2 h-2 rounded-full bg-slate-700/70 border border-slate-200/40" />}
                            </div>
                          )}
                          {cell.hit && (
                            <span
                              className={`absolute w-3.5 h-3.5 rounded-full ${
                                cell.shipId
                                  ? 'bg-gradient-to-br from-amber-300 via-rose-500 to-rose-700 ring-2 ring-white shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                                  : 'border-2 border-cyan-300/65 bg-cyan-400/20'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Enemy Radar Grid */}
          <div className="w-full max-w-[375px]">
            <div className="text-xs font-semibold text-rose-300 mb-1.5 flex justify-between px-1">
              <span>Radar Ennemi</span>
              <span className="font-mono-num text-slate-400">{enemyLeft}/5 restants</span>
            </div>
            <div className="relative rounded-2xl bg-[#071525] border-2 border-rose-500/35 p-2.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)] overflow-hidden">
              {/* Subtle concentric sonar rings */}
              <div className="pointer-events-none absolute inset-6 rounded-full border border-emerald-400/10" />
              <div className="pointer-events-none absolute inset-16 rounded-full border border-emerald-400/10" />

              <div className="relative grid grid-cols-11 gap-0.5 mb-1 text-[9px] font-mono-num text-emerald-300/55 text-center">
                <span />
                {'ABCDEFGHIJ'.split('').map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
              <div className="relative space-y-0.5">
                {enemyGrid.map((row, r) => (
                  <div key={r} className="grid grid-cols-11 gap-0.5 items-center">
                    <span className="text-[9px] font-mono-num text-emerald-300/55 text-center">{r + 1}</span>
                    {row.map((cell, c) => {
                      const sunk = cell.shipId && isShipSunk(enemyGrid, cell.shipId);
                      const canFire = setupStage === 'BATTLE' && isPlayerTurn && !cell.hit;
                      return (
                        <button
                          key={`e-${r}-${c}`}
                          type="button"
                          onClick={() => handleFire(r, c)}
                          disabled={!canFire}
                          className={`aspect-square rounded-[3px] border flex items-center justify-center transition-colors ${
                            sunk
                              ? 'bg-rose-950/90 border-rose-400/50'
                              : cell.hit && cell.shipId
                              ? 'bg-rose-700/35 border-rose-400/40'
                              : 'bg-[#0D1E32]/85 border-emerald-400/10'
                          } ${canFire ? 'hover:bg-rose-500/30 hover:border-rose-400/60 cursor-crosshair' : 'cursor-default'}`}
                          aria-label={`Radar ${r + 1}-${c + 1}`}
                        >
                          {cell.hit && (
                            <span
                              className={`w-3.5 h-3.5 rounded-full ${
                                cell.shipId
                                  ? 'bg-gradient-to-br from-amber-300 via-rose-500 to-rose-700 ring-2 ring-amber-200 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                                  : 'border-2 border-slate-400/60 bg-slate-300/15'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
