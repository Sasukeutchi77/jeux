import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'whackamole')!;
type HoleContent = 'empty' | 'mole' | 'golden' | 'bomb';

export const WhackAMoleGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [holes, setHoles] = useState<HoleContent[]>(() => Array<HoleContent>(9).fill('empty'));
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [bestScore, setBestScore] = useState(() => getGameStats('whackamole').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setHoles(Array<HoleContent>(9).fill('empty'));
    setScore(0);
    setTimeLeft(30);
    setResult(null);
    setPhase('PLAYING');
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const countdown = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(countdown);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(countdown);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING' || timeLeft > 0) return;
    sound.playWin();
    const prev = getGameStats('whackamole').bestScore ?? 0;
    recordGameResult('whackamole', score >= 120, score);
    if (score > prev) setBestScore(score);
    setResult({
      title: 'Chrono écoulé !',
      subtitle: 'Vos réflexes ont été mis à rude épreuve.',
      won: score >= 120,
      score,
      scoreLabel: 'Score final',
    });
    setPhase('GAME_OVER');
  }, [phase, timeLeft, score]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const spawner = setInterval(() => {
      setHoles(() => {
        const next = Array<HoleContent>(9).fill('empty');
        const count = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * 9);
          const roll = Math.random();
          next[idx] = roll < 0.18 ? 'bomb' : roll < 0.35 ? 'golden' : 'mole';
        }
        return next;
      });
    }, 680);
    return () => clearInterval(spawner);
  }, [phase]);

  const whackHole = (idx: number) => {
    if (phase !== 'PLAYING') return;
    const item = holes[idx];
    if (item === 'empty') return;

    setHoles((prev) => prev.map((h, i) => (i === idx ? 'empty' : h)));
    if (item === 'mole') {
      sound.playMove();
      setScore((s) => s + 10);
    } else if (item === 'golden') {
      sound.playWin();
      setScore((s) => s + 25);
    } else if (item === 'bomb') {
      sound.playExplosion();
      setScore((s) => Math.max(0, s - 20));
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
          <span className="text-amber-300 font-bold">Score : {score}</span>
          <span className="text-slate-600">·</span>
          <span className={timeLeft <= 5 ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
            {timeLeft}s
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">Record : {Math.max(bestScore, score)}</span>
        </div>
      }
    >
      <div className="w-full max-w-[420px] aspect-square frame-mahogany rounded-3xl p-3">
        <div className="w-full h-full rounded-2xl table-felt-green p-4 grid grid-cols-3 grid-rows-3 gap-4">
          {holes.map((content, idx) => (
            <button
              key={idx}
              type="button"
              onPointerDown={() => whackHole(idx)}
              className="relative rounded-full bg-gradient-to-b from-[#170D08] to-[#2F1A0F] border-4 border-[#6E4427] shadow-[inset_0_10px_14px_rgba(0,0,0,0.85)] flex items-center justify-center overflow-hidden cursor-pointer active:scale-95 transition-transform"
              aria-label={`Terrier ${idx + 1}`}
            >
              {content === 'mole' && (
                <div className="w-[70%] h-[70%] rounded-full bg-gradient-to-b from-[#A16207] to-[#713F12] border-2 border-amber-300/60 flex flex-col items-center justify-center shadow-lg animate-token-drop">
                  <div className="flex gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full bg-slate-950" />
                    <span className="w-2 h-2 rounded-full bg-slate-950" />
                  </div>
                  <span className="w-3.5 h-2.5 rounded-full bg-rose-400" />
                </div>
              )}
              {content === 'golden' && (
                <div className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-700 border-2 border-white flex flex-col items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.75)] animate-token-drop">
                  <span className="font-display font-black text-xs text-slate-950">+25</span>
                </div>
              )}
              {content === 'bomb' && (
                <div className="w-[68%] h-[68%] rounded-full bg-gradient-to-b from-rose-500 to-red-900 border-2 border-rose-200 flex items-center justify-center shadow-lg animate-token-drop">
                  <span className="font-display font-black text-sm text-white">-20</span>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
};
