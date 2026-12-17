import React, { useState, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'mastermind')!;

const PEG_COLORS = [
  { id: 0, name: 'Rouge', bg: 'from-rose-400 via-red-600 to-rose-900 border-rose-300' },
  { id: 1, name: 'Bleu', bg: 'from-sky-400 via-blue-600 to-blue-900 border-sky-200' },
  { id: 2, name: 'Jaune', bg: 'from-yellow-200 via-amber-400 to-amber-700 border-yellow-100' },
  { id: 3, name: 'Vert', bg: 'from-emerald-300 via-emerald-600 to-emerald-900 border-emerald-200' },
  { id: 4, name: 'Violet', bg: 'from-violet-400 via-purple-600 to-purple-950 border-violet-200' },
  { id: 5, name: 'Ivoire', bg: 'from-white via-stone-200 to-stone-400 border-white' },
];

interface GuessRow {
  pegs: number[];
  exact: number;
  misplaced: number;
}

function createSecret(allowDupes: boolean): number[] {
  if (allowDupes) {
    return Array.from({ length: 4 }, () => Math.floor(Math.random() * 6));
  }
  const pool = [0, 1, 2, 3, 4, 5];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 4);
}

function scoreGuess(secret: number[], guess: number[]): { exact: number; misplaced: number } {
  let exact = 0;
  const sRem: number[] = [];
  const gRem: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) exact++;
    else {
      sRem.push(secret[i]);
      gRem.push(guess[i]);
    }
  }
  let misplaced = 0;
  for (const g of gRem) {
    const idx = sRem.indexOf(g);
    if (idx !== -1) {
      misplaced++;
      sRem.splice(idx, 1);
    }
  }
  return { exact, misplaced };
}

export const MastermindGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [secret, setSecret] = useState<number[]>(() => createSecret(true));
  const [rows, setRows] = useState<GuessRow[]>([]);
  const [draft, setDraft] = useState<number[]>([0, 1, 2, 3]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [result, setResult] = useState<GameResult | null>(null);

  const maxRows = difficulty === 'hard' ? 8 : difficulty === 'extreme' ? 6 : 10;

  const resetGame = useCallback(() => {
    setSecret(createSecret(difficulty !== 'easy'));
    setRows([]);
    setDraft([0, 1, 2, 3]);
    setActiveSlot(0);
    setResult(null);
    setPhase('PLAYING');
  }, [difficulty]);

  const setColorAt = (colorId: number) => {
    sound.playClick();
    setDraft((prev) => prev.map((v, i) => (i === activeSlot ? colorId : v)));
    setActiveSlot((s) => (s + 1) % 4);
  };

  const submitRow = () => {
    if (phase !== 'PLAYING') return;
    const { exact, misplaced } = scoreGuess(secret, draft);
    const nextRows = [...rows, { pegs: [...draft], exact, misplaced }];
    setRows(nextRows);

    if (exact === 4) {
      sound.playWin();
      recordGameResult('mastermind', true, nextRows.length, true);
      setResult({
        title: 'Code secret déchiffré !',
        subtitle: `Combinaison trouvée en ${nextRows.length} tentative(s).`,
        won: true,
        score: nextRows.length,
        scoreLabel: 'Tentatives',
      });
      setTimeout(() => setPhase('GAME_OVER'), 400);
    } else if (nextRows.length >= maxRows) {
      sound.playLose();
      recordGameResult('mastermind', false);
      setResult({
        title: 'Coffre verrouillé',
        subtitle: `Le code était : ${secret.map((id) => PEG_COLORS[id].name).join(' · ')}.`,
        won: false,
      });
      setTimeout(() => setPhase('GAME_OVER'), 450);
    } else {
      sound.playMove();
    }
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
      hudCenter={
        <div className="flex items-center gap-3 text-xs md:text-sm font-mono-num">
          <span className="text-amber-300 font-bold">Essai {Math.min(rows.length + 1, maxRows)}/{maxRows}</span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">
            {difficulty === 'easy' ? 'Couleurs uniques' : 'Doublons autorisés'}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[400px]">
        <div className="w-full frame-walnut rounded-2xl p-3">
          <div className="w-full rounded-xl bg-[#101829] border border-white/10 p-3 space-y-1.5">
            {Array.from({ length: maxRows }).map((_, rIdx) => {
              const row = rows[rIdx];
              const isCurrent = rIdx === rows.length;
              return (
                <div
                  key={rIdx}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border ${
                    isCurrent
                      ? 'bg-amber-500/10 border-amber-400/45'
                      : 'bg-[#172136]/60 border-white/5'
                  }`}
                >
                  <span className="text-[11px] font-mono-num text-slate-500 w-4">{rIdx + 1}</span>
                  <div className="flex items-center gap-2.5">
                    {[0, 1, 2, 3].map((slot) => {
                      const pegId = row ? row.pegs[slot] : isCurrent ? draft[slot] : -1;
                      const pegStyle = pegId >= 0 ? PEG_COLORS[pegId].bg : '';
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={!isCurrent}
                          onClick={() => isCurrent && setActiveSlot(slot)}
                          className={`w-7 h-7 rounded-full border transition-all ${
                            pegId >= 0
                              ? `bg-gradient-to-br ${pegStyle} shadow-md`
                              : 'bg-[#090F1A] border-white/10'
                          } ${isCurrent && activeSlot === slot ? 'ring-2 ring-amber-300 scale-110 cursor-pointer' : isCurrent ? 'cursor-pointer' : 'cursor-default'}`}
                        />
                      );
                    })}
                  </div>

                  {/* 4 feedback key pins */}
                  <div className="grid grid-cols-2 gap-1 w-7 h-7 p-1 rounded bg-[#090F1A] border border-white/10">
                    {[0, 1, 2, 3].map((k) => {
                      let pinCls = 'bg-slate-800';
                      if (row) {
                        if (k < row.exact) pinCls = 'bg-rose-500 shadow-[0_0_5px_rgba(244,63,94,0.8)]';
                        else if (k < row.exact + row.misplaced) pinCls = 'bg-white';
                      }
                      return <span key={k} className={`w-2 h-2 rounded-full ${pinCls}`} />;
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Palette + Submit */}
        <div className="flex flex-col items-center gap-2.5 w-full">
          <div className="flex items-center justify-center gap-2.5">
            {PEG_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorAt(c.id)}
                title={c.name}
                className={`w-9 h-9 rounded-full bg-gradient-to-br ${c.bg} border shadow-lg hover:scale-110 transition-transform cursor-pointer`}
                aria-label={c.name}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={submitRow}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer shadow-lg"
          >
            Valider la ligne
          </button>
        </div>
      </div>
    </GameShell>
  );
};
