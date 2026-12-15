import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult, getGameStats } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'simon')!;

const PADS = [
  { id: 0, label: 'Vert', idle: 'from-emerald-700 to-emerald-950 border-emerald-500/40', active: 'from-emerald-300 to-emerald-500 border-white shadow-[0_0_32px_rgba(52,211,153,0.9)]', freq: 329.63 },
  { id: 1, label: 'Rouge', idle: 'from-rose-700 to-rose-950 border-rose-500/40', active: 'from-rose-300 to-rose-500 border-white shadow-[0_0_32px_rgba(251,113,133,0.9)]', freq: 440.0 },
  { id: 2, label: 'Jaune', idle: 'from-amber-600 to-amber-900 border-amber-400/40', active: 'from-yellow-200 to-amber-400 border-white shadow-[0_0_32px_rgba(251,191,36,0.9)]', freq: 554.37 },
  { id: 3, label: 'Bleu', idle: 'from-sky-700 to-blue-950 border-sky-500/40', active: 'from-sky-300 to-blue-500 border-white shadow-[0_0_32px_rgba(56,189,248,0.9)]', freq: 659.25 },
];

export const SimonGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('solo');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [sequence, setSequence] = useState<number[]>([]);
  const [userIdx, setUserIdx] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [playingSeq, setPlayingSeq] = useState(false);
  const [bestRound, setBestRound] = useState(() => getGameStats('simon').bestScore ?? 0);
  const [result, setResult] = useState<GameResult | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const playNote = useCallback((padId: number) => {
    if (sound.isMuted()) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current && Ctx) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(PADS[padId].freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // ignore
    }
  }, []);

  const runPlayback = useCallback(
    (seq: number[]) => {
      setPlayingSeq(true);
      seq.forEach((padId, stepIdx) => {
        setTimeout(() => {
          setLitPad(padId);
          playNote(padId);
          setTimeout(() => setLitPad(null), 290);
        }, 480 + stepIdx * 480);
      });
      setTimeout(() => {
        setPlayingSeq(false);
      }, 480 + seq.length * 480 + 80);
    },
    [playNote]
  );

  const resetGame = useCallback(() => {
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setUserIdx(0);
    setLitPad(null);
    setResult(null);
    setPhase('PLAYING');
    runPlayback(first);
  }, [runPlayback]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const pressPad = (padId: number) => {
    if (phase !== 'PLAYING' || playingSeq) return;
    setLitPad(padId);
    playNote(padId);
    setTimeout(() => setLitPad(null), 200);

    if (sequence[userIdx] !== padId) {
      sound.playError();
      const completed = Math.max(0, sequence.length - 1);
      recordGameResult('simon', completed >= 5, completed);
      if (completed > bestRound) setBestRound(completed);
      setResult({
        title: 'Fausse note !',
        subtitle: `Vous avez mémorisé une série de ${completed} note(s).`,
        won: completed >= 5,
        score: completed,
        scoreLabel: 'Manches réussies',
      });
      setTimeout(() => setPhase('GAME_OVER'), 380);
      return;
    }

    const nextIdx = userIdx + 1;
    if (nextIdx >= sequence.length) {
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(nextSeq);
      setUserIdx(0);
      if (sequence.length > bestRound) setBestRound(sequence.length);
      runPlayback(nextSeq);
    } else {
      setUserIdx(nextIdx);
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
          <span className="text-emerald-300 font-bold">Série : {Math.max(0, sequence.length - 1)}</span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Record : {bestRound}</span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-5 w-full max-w-[360px]">
        <div className="relative w-full aspect-square rounded-full p-4 bg-gradient-to-b from-slate-700 via-slate-900 to-black border-4 border-slate-700 shadow-[0_24px_55px_rgba(0,0,0,0.75)]">
          <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-3.5">
            {PADS.map((pad, idx) => {
              const cornerCls =
                idx === 0
                  ? 'rounded-tl-full rounded-tr-2xl rounded-bl-2xl rounded-br-lg'
                  : idx === 1
                  ? 'rounded-tr-full rounded-tl-2xl rounded-br-2xl rounded-bl-lg'
                  : idx === 2
                  ? 'rounded-bl-full rounded-tl-2xl rounded-br-2xl rounded-tr-lg'
                  : 'rounded-br-full rounded-tr-2xl rounded-bl-2xl rounded-tl-lg';
              const isLit = litPad === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  disabled={playingSeq}
                  onClick={() => pressPad(pad.id)}
                  className={`bg-gradient-to-br ${isLit ? pad.active : pad.idle} border-2 transition-all duration-100 ${cornerCls} ${
                    playingSeq ? 'cursor-default' : 'cursor-pointer active:scale-95'
                  }`}
                  aria-label={pad.label}
                />
              );
            })}
          </div>

          {/* Center metallic console hub */}
          <div className="absolute inset-0 m-auto w-24 h-24 rounded-full bg-gradient-to-b from-slate-800 to-slate-950 border-4 border-slate-600 shadow-2xl flex flex-col items-center justify-center pointer-events-none">
            <span className="font-display font-black text-xs text-slate-300 tracking-wider">SIMON</span>
            <span className="font-mono-num font-bold text-lg text-amber-400">{sequence.length}</span>
          </div>
        </div>

        <div className="text-xs text-slate-300 font-mono-num">
          {playingSeq ? 'Observez et écoutez la séquence...' : `À vous (${userIdx}/${sequence.length})`}
        </div>
      </div>
    </GameShell>
  );
};
