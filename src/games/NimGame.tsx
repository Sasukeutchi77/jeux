import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const INITIAL_ROWS = [1, 3, 5, 7];
interface NimState {
  rows: number[];
  lastAction: string;
}

const META = GAMES_CATALOG.find((g) => g.id === 'nim')!;

function pickAiNimMove(rows: number[], difficulty: Difficulty): { row: number; count: number } {
  const nonZero = rows.map((v, i) => (v > 0 ? i : -1)).filter((i) => i !== -1);
  if (nonZero.length === 0) return { row: 0, count: 1 };

  const blunderRate =
    difficulty === 'easy' ? 0.7 : difficulty === 'medium' ? 0.35 : difficulty === 'hard' ? 0.12 : 0;
  if (Math.random() < blunderRate) {
    const r = nonZero[Math.floor(Math.random() * nonZero.length)];
    const maxTake = Math.min(3, rows[r]);
    return { row: r, count: 1 + Math.floor(Math.random() * maxTake) };
  }

  // Try all legal moves (1..3 from a single row) looking for a winning Nim-sum (misere aware)
  const candidates: { row: number; count: number }[] = [];
  for (const r of nonZero) {
    const maxTake = Math.min(3, rows[r]);
    for (let c = 1; c <= maxTake; c++) {
      candidates.push({ row: r, count: c });
    }
  }

  for (const mv of candidates) {
    const next = [...rows];
    next[mv.row] -= mv.count;
    const totalLeft = next.reduce((a, b) => a + b, 0);
    if (totalLeft === 1) return mv; // Force opponent to take the very last stick!
    const nonOne = next.filter((v) => v > 1).length;
    if (nonOne === 0) {
      // Only piles of size 1 remain: winning misere if odd count of piles of 1 remain
      const ones = next.filter((v) => v === 1).length;
      if (ones % 2 === 1) return mv;
    } else {
      // Grundy value mod 4 (since max take is 3)
      const nimSum = next.reduce((acc, v) => acc ^ (v % 4), 0);
      if (nimSum === 0 && totalLeft > 0) return mv;
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export const NimGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [rows, setRows] = useState<number[]>(() => [...INITIAL_ROWS]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastAction, setLastAction] = useState('Sélectionnez une rangée et le nombre de bâtonnets (1 à 3).');
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2) => {
      const won = mode === 'local' ? true : winner === mySlot;
      if (won) sound.playWin();
      else sound.playLose();
      recordGameResult('nim', winner === mySlot);
      setResult({
        title:
          mode === 'ai'
            ? winner === 1
              ? 'Bien joué — Victoire !'
              : "L'IA vous a piégé"
            : mode === 'online'
            ? winner === mySlot
              ? 'Victoire au jeu de Nim !'
              : 'Vous avez dû prendre le dernier bâtonnet'
            : `Joueur ${winner} remporte la manche !`,
        subtitle: 'Le joueur forcé de retirer la dernière allumette perd la partie.',
        won,
      });
      setTimeout(() => setPhase('GAME_OVER'), 420);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = [...INITIAL_ROWS];
    setRows(fresh);
    setTurn(1);
    setLastAction('À vous : retirez 1 à 3 bâtonnets sur une seule rangée.');
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, {
        rows: fresh,
        lastAction: 'Nouvelle manche commencée.',
      });
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (!room.stateJson) return;
      try {
        const parsed = JSON.parse(room.stateJson) as NimState;
        setRows(parsed.rows);
        setLastAction(parsed.lastAction);
        setTurn(room.turn === 2 ? 2 : 1);
        if (parsed.rows.every((v) => v === 0)) {
          const winner: 1 | 2 = room.winnerSlot === 2 ? 2 : 1;
          finishMatch(winner);
        } else if (room.status === 'playing') {
          setPhase('PLAYING');
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const takeSticks = useCallback(
    async (rowIdx: number, count: number) => {
      if (rows[rowIdx] < count || count < 1 || count > 3) return;
      const next = [...rows];
      next[rowIdx] -= count;
      const actor = mode === 'ai' ? (turn === 1 ? 'Vous' : "L'IA") : `J${turn}`;
      const msg = `${actor} retire ${count} bâtonnet${count > 1 ? 's' : ''} de la rangée ${rowIdx + 1}.`;
      setRows(next);
      setLastAction(msg);
      sound.playMove();

      const totalLeft = next.reduce((a, b) => a + b, 0);
      const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

      if (mode === 'online' && onlineSession) {
        await pushOnlineMove(
          onlineSession.room.code,
          { rows: next, lastAction: msg },
          totalLeft === 0 ? turn : nextTurn,
          totalLeft === 0 ? nextTurn : null // Misere: current taker loses!
        );
      }

      if (totalLeft === 0) {
        finishMatch(nextTurn);
        return;
      }
      setTurn(nextTurn);
    },
    [rows, turn, mode, onlineSession, finishMatch]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2) return;
    if (rows.every((v) => v === 0)) return;
    const timer = setTimeout(() => {
      const mv = pickAiNimMove(rows, difficulty);
      takeSticks(mv.row, mv.count);
    }, 520);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, rows, difficulty, takeSticks]);

  const canAct =
    phase === 'PLAYING' &&
    rows.some((v) => v > 0) &&
    (mode === 'local' || (mode === 'ai' && turn === 1) || (mode === 'online' && turn === mySlot));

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
      onlineInitialStateFactory={() => ({
        rows: [...INITIAL_ROWS],
        lastAction: 'Nouvelle manche — retirez 1 à 3 bâtonnets.',
      })}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setRows([...INITIAL_ROWS]);
        setTurn(1);
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">
            Restants : {rows.reduce((a, b) => a + b, 0)}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-300">
            Tour : {mode === 'online' ? (turn === mySlot ? 'Vous' : 'Adv.') : mode === 'ai' ? (turn === 1 ? 'Vous' : 'IA') : `J${turn}`}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[540px]">
        <div className="w-full frame-mahogany rounded-2xl p-3">
          <div className="w-full rounded-xl table-felt-green p-4 sm:p-6 space-y-4">
            {rows.map((count, rIdx) => (
              <div
                key={rIdx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/25 rounded-xl px-4 py-3 border border-white/10"
              >
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-mono-num text-emerald-200/70 w-8">R{rIdx + 1}</span>
                  {count === 0 ? (
                    <span className="text-xs italic text-emerald-100/40">Vide</span>
                  ) : (
                    Array.from({ length: count }).map((_, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        disabled={!canAct}
                        onClick={() => {
                          const fromRight = count - sIdx;
                          if (fromRight <= 3) takeSticks(rIdx, fromRight);
                          else takeSticks(rIdx, 1);
                        }}
                        title="Retirer ce bâtonnet"
                        className={`flex flex-col items-center group transition-transform ${
                          canAct ? 'hover:-translate-y-1.5 cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-rose-500 to-rose-800 border border-rose-300/60 shadow-sm" />
                        <span className="w-1.5 h-10 rounded-b bg-gradient-to-r from-[#E6C58D] via-[#CFA25E] to-[#9B6F31] shadow" />
                      </button>
                    ))
                  )}
                </div>

                {count > 0 && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {[1, 2, 3]
                      .filter((n) => n <= count)
                      .map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={!canAct}
                          onClick={() => takeSticks(rIdx, n)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/90 hover:bg-amber-400 disabled:opacity-35 text-slate-950 font-mono-num font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                        >
                          -{n}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs text-slate-300 text-center">{lastAction}</div>
      </div>
    </GameShell>
  );
};
