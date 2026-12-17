import React, { useState, useEffect, useCallback } from 'react';
import { Dices, Star } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { RealisticDie, LudoPawnSvg } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'ludo')!;

// Simplified clean 52-cell main track + 6-cell home stretch (progress: -1 = base, 0..50 = track, 51..55 = home stretch, 56 = finished)
// Player 1 (Red, bottom-left) starts at track index 0; Player 2 (Blue, top-right) starts at track index 26.
const TRACK_COORDS: [number, number][] = [
  // Up left-col of bottom arm -> 5 cells: (13,6) .. (9,6)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Left across left arm top row -> 6 cells: (8,5) .. (8,0)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Up middle-left -> (7,0), (6,0)
  [7, 0], [6, 0],
  // Right across left arm top -> 5 cells: (6,1)..(6,5)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Up top arm left col -> 6 cells: (5,6)..(0,6)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Right top edge -> (0,7), (0,8)
  [0, 7], [0, 8],
  // Down top arm right col -> 5 cells: (1,8)..(5,8)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Right across right arm top -> 6 cells: (6,9)..(6,14)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Down right edge -> (7,14), (8,14)
  [7, 14], [8, 14],
  // Left across right arm bottom -> 5 cells: (8,13)..(8,9)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Down bottom arm right col -> 6 cells: (9,8)..(14,8)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Left bottom edge -> (14,7), (14,6)
  [14, 7], [14, 6],
];

const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const P1_HOME_STRETCH: [number, number][] = [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]];
const P2_HOME_STRETCH: [number, number][] = [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]];
const P1_BASE: [number, number][] = [[10, 1], [10, 4], [13, 1], [13, 4]];
const P2_BASE: [number, number][] = [[1, 10], [1, 13], [4, 10], [4, 13]];

function getTrackIndex(player: 1 | 2, progress: number): number {
  const offset = player === 1 ? 0 : 26;
  return (offset + progress) % 52;
}

function getPawnCoord(player: 1 | 2, idx: number, progress: number): [number, number] {
  if (progress === -1) return player === 1 ? P1_BASE[idx] : P2_BASE[idx];
  if (progress >= 51) {
    const sIdx = Math.min(5, progress - 51);
    return player === 1 ? P1_HOME_STRETCH[sIdx] : P2_HOME_STRETCH[sIdx];
  }
  return TRACK_COORDS[getTrackIndex(player, progress)];
}

export const LudoGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [pawns, setPawns] = useState<[number[], number[]]>([[-1, -1, -1, -1], [-1, -1, -1, -1]]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [diceVal, setDiceVal] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState('Lancez le dé pour commencer.');
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setPawns([[-1, -1, -1, -1], [-1, -1, -1, -1]]);
    setTurn(1);
    setDiceVal(null);
    setStatusMsg('Lancez le dé ! Obtenez un 6 pour sortir un pion.');
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const getMovableIndices = (player: 1 | 2, roll: number, state: [number[], number[]]): number[] => {
    const list = state[player - 1];
    const movable: number[] = [];
    list.forEach((prog, idx) => {
      if (prog === 56) return;
      if (prog === -1 && roll === 6) movable.push(idx);
      else if (prog >= 0 && prog + roll <= 56) movable.push(idx);
    });
    return movable;
  };

  const movePawn = useCallback(
    (player: 1 | 2, pawnIdx: number, roll: number) => {
      const next: [number[], number[]] = [[...pawns[0]], [...pawns[1]]];
      const curProg = next[player - 1][pawnIdx];
      const newProg = curProg === -1 ? 0 : curProg + roll;
      next[player - 1][pawnIdx] = newProg;

      let captured = false;
      if (newProg < 51) {
        const myTrack = getTrackIndex(player, newProg);
        if (!SAFE_TRACK_INDICES.has(myTrack)) {
          const opp = player === 1 ? 2 : 1;
          next[opp - 1] = next[opp - 1].map((oppProg) => {
            if (oppProg >= 0 && oppProg < 51 && getTrackIndex(opp, oppProg) === myTrack) {
              captured = true;
              return -1;
            }
            return oppProg;
          });
        }
      }

      if (captured) sound.playCapture();
      else sound.playMove();

      setPawns(next);
      setDiceVal(null);

      // Check victory
      if (next[player - 1].every((p) => p === 56)) {
        const won = mode === 'ai' ? player === 1 : true;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('ludo', player === 1);
        setResult({
          title:
            mode === 'ai'
              ? player === 1
                ? 'Victoire au Ludo !'
                : "L'IA remporte la course"
              : `Joueur ${player} gagne !`,
          subtitle: 'Tous les 4 pions ont atteint la maison centrale.',
          won,
        });
        setPhase('GAME_OVER');
        return;
      }

      if (roll === 6 || captured || newProg === 56) {
        setStatusMsg(
          `${player === 1 ? (mode === 'ai' ? 'Vous' : 'J1') : mode === 'ai' ? "L'IA" : 'J2'} rejoue (${roll === 6 ? '6 obtenu' : captured ? 'Capture' : 'Arrivée'}) !`
        );
      } else {
        const nextTurn: 1 | 2 = player === 1 ? 2 : 1;
        setTurn(nextTurn);
        setStatusMsg(
          nextTurn === 2 && mode === 'ai'
            ? "Tour de l'IA..."
            : `Au tour de ${nextTurn === 1 ? (mode === 'ai' ? 'Vous (Rouge)' : 'Joueur 1') : 'Joueur 2 (Bleu)'}`
        );
      }
    },
    [pawns, mode]
  );

  const rollDice = useCallback(() => {
    if (phase !== 'PLAYING' || diceVal !== null) return;
    sound.playDice();
    const roll = Math.floor(Math.random() * 6) + 1;
    setDiceVal(roll);
    const movable = getMovableIndices(turn, roll, pawns);
    if (movable.length === 0) {
      setStatusMsg(`Résultat ${roll} : aucun déplacement possible.`);
      setTimeout(() => {
        setDiceVal(null);
        const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;
        setTurn(nextTurn);
        setStatusMsg(
          nextTurn === 2 && mode === 'ai'
            ? "Tour de l'IA..."
            : `Au tour de ${nextTurn === 1 ? (mode === 'ai' ? 'Vous (Rouge)' : 'Joueur 1') : 'Joueur 2 (Bleu)'}`
        );
      }, 650);
    } else if (movable.length === 1 && (turn === 1 || mode === 'local')) {
      setTimeout(() => movePawn(turn, movable[0], roll), 320);
    } else {
      setStatusMsg(`Dé : ${roll} — Choisissez un pion à déplacer.`);
    }
  }, [phase, diceVal, turn, pawns, mode, movePawn]);

  // AI Turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    if (diceVal === null) {
      const t = setTimeout(() => {
        rollDice();
      }, 550);
      return () => clearTimeout(t);
    } else {
      const movable = getMovableIndices(2, diceVal, pawns);
      if (movable.length === 0) return;
      const t = setTimeout(() => {
        let chosen = movable[0];
        if (difficulty === 'easy') {
          chosen = movable[Math.floor(Math.random() * movable.length)];
        } else {
          let bestScore = -9999;
          for (const idx of movable) {
            const cur = pawns[1][idx];
            const nxt = cur === -1 ? 0 : cur + diceVal;
            let sc = nxt;
            if (difficulty === 'medium') {
              sc += (cur === -1 ? 20 : 0) + (nxt === 56 ? 40 : 0) + Math.random() * 35;
            } else {
              if (cur === -1) sc += difficulty === 'extreme' ? 45 : 30;
              if (nxt === 56) sc += difficulty === 'extreme' ? 120 : 60;
              if (nxt >= 51 && nxt < 56) sc += 30;
              if (nxt < 51) {
                const tr = getTrackIndex(2, nxt);
                const isSafe = SAFE_TRACK_INDICES.has(tr);
                if (!isSafe && pawns[0].some((p1) => p1 >= 0 && p1 < 51 && getTrackIndex(1, p1) === tr)) {
                  sc += difficulty === 'extreme' ? 110 : 80;
                }
                if (difficulty === 'extreme') {
                  if (isSafe) sc += 35;
                  const curTr = cur >= 0 && cur < 51 ? getTrackIndex(2, cur) : -1;
                  if (curTr >= 0 && SAFE_TRACK_INDICES.has(curTr)) sc -= 18;
                  const inDanger = pawns[0].some((p1) => {
                    if (p1 < 0 || p1 >= 51) return false;
                    const p1Tr = getTrackIndex(1, p1);
                    const dist = (tr - p1Tr + 52) % 52;
                    return dist >= 1 && dist <= 6 && !isSafe;
                  });
                  if (inDanger) sc -= 35;
                }
              }
            }
            if (sc > bestScore) {
              bestScore = sc;
              chosen = idx;
            }
          }
        }
        movePawn(2, chosen, diceVal);
      }, 500);
      return () => clearTimeout(t);
    }
  }, [phase, mode, turn, diceVal, pawns, difficulty, rollDice, movePawn]);

  const movableForHuman =
    diceVal !== null && !(mode === 'ai' && turn === 2) ? getMovableIndices(turn, diceVal, pawns) : [];

  const p1Home = pawns[0].filter((p) => p === 56).length;
  const p2Home = pawns[1].filter((p) => p === 56).length;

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
        <div className="flex items-center gap-4 text-xs md:text-sm font-mono-num">
          <span className={turn === 1 ? 'text-rose-400 font-bold' : 'text-slate-400'}>
            Rouge : {p1Home}/4
          </span>
          <span className="text-slate-600">·</span>
          <span className={turn === 2 ? 'text-sky-400 font-bold' : 'text-slate-400'}>
            Bleu : {p2Home}/4
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[530px]">
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#11192A]/80 border border-white/10 rounded-xl px-3.5 py-2.5">
          <span className="text-xs sm:text-sm font-medium text-slate-200 leading-snug text-center sm:text-left">
            {statusMsg}
          </span>
          <div className="flex items-center justify-center sm:justify-end gap-2.5 shrink-0">
            {diceVal !== null && (
              <div className="w-10 h-10 shrink-0">
                <RealisticDie value={diceVal} rolling disabled sizeClass="w-10 h-10" />
              </div>
            )}
            <button
              type="button"
              onClick={rollDice}
              disabled={diceVal !== null || (mode === 'ai' && turn === 2)}
              className={`shrink-0 min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs md:text-sm transition whitespace-nowrap ${
                diceVal === null && !(mode === 'ai' && turn === 2)
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md cursor-pointer'
                  : 'bg-[#161F33] text-slate-400 border border-white/10 cursor-default'
              }`}
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>{diceVal !== null ? `Dé : ${diceVal}` : 'Lancer le dé'}</span>
            </button>
          </div>
        </div>

        {/* 15x15 Classic Parchment Ludo Board in Walnut Frame */}
        <div className="frame-walnut w-full aspect-square rounded-2xl p-2 sm:p-3 border border-amber-200/15">
          <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#EFE6D2] p-0.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)]">
            <div className="grid grid-cols-15 grid-rows-15 gap-[1px] w-full h-full bg-slate-800/35 relative">
              {Array.from({ length: 15 * 15 }).map((_, cellIdx) => {
                const r = Math.floor(cellIdx / 15);
                const c = cellIdx % 15;
                const isRedBase = r >= 9 && c <= 5;
                const isBlueBase = r <= 5 && c >= 9;
                const isGreenBase = r <= 5 && c <= 5;
                const isYellowBase = r >= 9 && c >= 9;
                const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
                const isRedStretch = c === 7 && r >= 9 && r <= 13;
                const isBlueStretch = c === 7 && r >= 1 && r <= 5;
                const isGreenStretch = r === 7 && c >= 1 && c <= 5;
                const isYellowStretch = r === 7 && c >= 9 && c <= 13;

                const isBaseSlot = P1_BASE.some(([br, bc]) => br === r && bc === c) || P2_BASE.some(([br, bc]) => br === r && bc === c);
                const trackIdx = TRACK_COORDS.findIndex(([tr, tc]) => tr === r && tc === c);
                const isSafe = trackIdx !== -1 && SAFE_TRACK_INDICES.has(trackIdx);

                let bg = 'bg-[#FAF4E8]';
                if (isRedBase) bg = isBaseSlot ? 'bg-white shadow-inner' : 'bg-[#DC2626]';
                else if (isBlueBase) bg = isBaseSlot ? 'bg-white shadow-inner' : 'bg-[#2563EB]';
                else if (isGreenBase) bg = 'bg-[#059669]';
                else if (isYellowBase) bg = 'bg-[#D97706]';
                else if (isCenter) bg = 'bg-[#1E293B]';
                else if (isRedStretch || trackIdx === 0) bg = 'bg-[#EF4444]';
                else if (isBlueStretch || trackIdx === 26) bg = 'bg-[#3B82F6]';
                else if (isGreenStretch || trackIdx === 13) bg = 'bg-[#10B981]/75';
                else if (isYellowStretch || trackIdx === 39) bg = 'bg-[#F59E0B]/75';

                const p1Here = pawns[0]
                  .map((prog, idx) => ({ idx, prog, coord: getPawnCoord(1, idx, prog) }))
                  .filter((x) => x.coord[0] === r && x.coord[1] === c && x.prog < 56);
                const p2Here = pawns[1]
                  .map((prog, idx) => ({ idx, prog, coord: getPawnCoord(2, idx, prog) }))
                  .filter((x) => x.coord[0] === r && x.coord[1] === c && x.prog < 56);

                return (
                  <div
                    key={cellIdx}
                    className={`relative flex items-center justify-center ${bg} ${
                      isBaseSlot ? 'rounded-full m-[2px] ring-2 ring-black/20' : ''
                    }`}
                  >
                    {isSafe && p1Here.length === 0 && p2Here.length === 0 && (
                      <Star className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${trackIdx === 0 || trackIdx === 26 || trackIdx === 13 || trackIdx === 39 ? 'text-white fill-white/80' : 'text-amber-600 fill-amber-500/40'}`} />
                    )}
                    {p1Here.map((p) => {
                      const canMove = turn === 1 && movableForHuman.includes(p.idx);
                      return (
                        <button
                          key={`p1-${p.idx}`}
                          type="button"
                          onClick={() => canMove && diceVal !== null && movePawn(1, p.idx, diceVal)}
                          className={`w-[92%] h-[92%] rounded-full flex items-center justify-center transition-transform ${
                            canMove
                              ? 'ring-2 ring-amber-300 bg-amber-300/20 scale-125 cursor-pointer animate-pulse z-10'
                              : 'cursor-default'
                          }`}
                          aria-label={`Pion rouge ${p.idx + 1}`}
                        >
                          <LudoPawnSvg color="red" className="w-full h-full" />
                        </button>
                      );
                    })}
                    {p2Here.map((p) => {
                      const canMove = turn === 2 && mode === 'local' && movableForHuman.includes(p.idx);
                      return (
                        <button
                          key={`p2-${p.idx}`}
                          type="button"
                          onClick={() => canMove && diceVal !== null && movePawn(2, p.idx, diceVal)}
                          className={`w-[92%] h-[92%] rounded-full flex items-center justify-center transition-transform ${
                            canMove
                              ? 'ring-2 ring-amber-300 bg-amber-300/20 scale-125 cursor-pointer animate-pulse z-10'
                              : 'cursor-default'
                          }`}
                          aria-label={`Pion bleu ${p.idx + 1}`}
                        >
                          <LudoPawnSvg color="blue" className="w-full h-full" />
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* 4-Triangle Central Home Jewel */}
              <div className="pointer-events-none absolute top-[40%] left-[40%] w-[20%] h-[20%] z-10 p-[1px]">
                <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
                  <polygon points="0,0 50,50 0,100" fill="#059669" stroke="#0F172A" strokeWidth="2.5" />
                  <polygon points="0,0 100,0 50,50" fill="#2563EB" stroke="#0F172A" strokeWidth="2.5" />
                  <polygon points="100,0 100,100 50,50" fill="#D97706" stroke="#0F172A" strokeWidth="2.5" />
                  <polygon points="0,100 100,100 50,50" fill="#DC2626" stroke="#0F172A" strokeWidth="2.5" />
                  <circle cx="50" cy="50" r="16" fill="#FEF3C7" stroke="#0F172A" strokeWidth="2.5" />
                  <polygon
                    points="50,38 53,46 61,46 55,51 57,59 50,54 43,59 45,51 39,46 47,46"
                    fill="#D97706"
                    stroke="#78350F"
                    strokeWidth="1"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
};
