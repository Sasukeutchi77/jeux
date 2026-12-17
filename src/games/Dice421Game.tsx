import React, { useState, useEffect, useCallback } from 'react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { RealisticDie } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

const META = GAMES_CATALOG.find((g) => g.id === 'dice421')!;
const TOTAL_DUELS = 5;

function evaluate421(dice: number[]): { rank: number; label: string } {
  const s = [...dice].sort((a, b) => b - a);
  const [a, b, c] = s;
  if (a === 4 && b === 2 && c === 1) return { rank: 1000, label: '421 (Imbattable !)' };
  if (a === 1 && b === 1 && c === 1) return { rank: 900, label: 'Brelan d’As (7 pts)' };
  if (b === 1 && c === 1) return { rank: 800 + a, label: `Fiche ${a}-1-1` };
  if (a === b && b === c) return { rank: 700 + a, label: `Baraque de ${a}` };
  if (a === b + 1 && b === c + 1) return { rank: 600 + a, label: `Tierce ${c}-${b}-${a}` };
  if (a === 2 && b === 2 && c === 1) return { rank: 500, label: 'Nénette (2-2-1)' };
  return { rank: a * 100 + b * 10 + c, label: `${a}-${b}-${c}` };
}

function rollSet(current: number[], held: boolean[]): number[] {
  return current.map((v, i) => (held[i] ? v : 1 + Math.floor(Math.random() * 6)));
}

export const Dice421Game: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [duel, setDuel] = useState(1);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [dice, setDice] = useState<number[]>([4, 2, 1]);
  const [held, setHeld] = useState<boolean[]>([false, false, false]);
  const [rollsLeft, setRollsLeft] = useState(3);
  const [rolling, setRolling] = useState(false);
  const [p1Hand, setP1Hand] = useState<{ dice: number[]; rank: number; label: string } | null>(null);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [banner, setBanner] = useState('Lancez les 3 dés pour commencer la manche.');
  const [result, setResult] = useState<GameResult | null>(null);

  const resetGame = useCallback(() => {
    setDuel(1);
    setTurn(1);
    setDice([4, 2, 1]);
    setHeld([false, false, false]);
    setRollsLeft(3);
    setP1Hand(null);
    setScores([0, 0]);
    setBanner('Manche 1 : lancez les 3 dés !');
    setResult(null);
    setPhase('PLAYING');
  }, []);

  const rollDice = () => {
    if (rollsLeft <= 0 || rolling) return;
    sound.playDice();
    setRolling(true);
    setTimeout(() => {
      setDice((prev) => rollSet(prev, rollsLeft === 3 ? [false, false, false] : held));
      setRollsLeft((r) => r - 1);
      setRolling(false);
    }, 240);
  };

  const lockScore = useCallback(
    (finalDice: number[]) => {
      const ev = evaluate421(finalDice);
      if (turn === 1) {
        setP1Hand({ dice: finalDice, ...ev });
        setTurn(2);
        setHeld([false, false, false]);
        setRollsLeft(3);
        setBanner(mode === 'ai' ? `Vous posez ${ev.label}. Tour de l'IA...` : `J1 pose ${ev.label}. Tour du Joueur 2 !`);
        sound.playClick();
      } else if (p1Hand) {
        const nextScores: [number, number] = [...scores];
        let msg = '';
        if (p1Hand.rank > ev.rank) {
          nextScores[0]++;
          msg = `Manche ${duel} : ${p1Hand.label} bat ${ev.label} !`;
          sound.playCapture();
        } else if (ev.rank > p1Hand.rank) {
          nextScores[1]++;
          msg = `Manche ${duel} : ${ev.label} bat ${p1Hand.label}.`;
          sound.playError();
        } else {
          msg = `Manche ${duel} : Égalité parfaite (${ev.label}) !`;
          sound.playClick();
        }

        setScores(nextScores);
        if (duel >= TOTAL_DUELS) {
          const won = mode === 'local' ? true : nextScores[0] >= nextScores[1];
          recordGameResult('dice421', won, nextScores[0]);
          setResult({
            title:
              nextScores[0] === nextScores[1]
                ? 'Match nul au 421 !'
                : mode === 'ai'
                ? nextScores[0] > nextScores[1]
                  ? 'Roi du 421 !'
                  : "L'IA remporte la partie"
                : `Joueur ${nextScores[0] > nextScores[1] ? 1 : 2} l'emporte !`,
            subtitle: `Score des manches : ${nextScores[0]} à ${nextScores[1]}.`,
            won,
          });
          setTimeout(() => setPhase('GAME_OVER'), 550);
        } else {
          setDuel((d) => d + 1);
          setTurn(1);
          setP1Hand(null);
          setHeld([false, false, false]);
          setRollsLeft(3);
          setBanner(msg);
        }
      }
    },
    [turn, p1Hand, scores, duel, mode]
  );

  // Automated AI turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 2 || !p1Hand) return;
    const timer = setTimeout(() => {
      let curDice = rollSet([1, 1, 1], [false, false, false]);
      const maxAttempts = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;

      for (let attempt = 1; attempt < maxAttempts; attempt++) {
        const curEval = evaluate421(curDice);
        if (curEval.rank > p1Hand.rank) break;

        let aiHeld: boolean[];
        if (difficulty === 'extreme') {
          // Keep unique 4, 2, 1 toward 4-2-1, OR keep multiple 1s / high triples if chasing rank
          const seen421 = new Set<number>();
          const onesCount = curDice.filter((v) => v === 1).length;
          if (onesCount >= 2) {
            aiHeld = curDice.map((v) => v === 1);
          } else {
            aiHeld = curDice.map((v) => {
              if ((v === 4 || v === 2 || v === 1) && !seen421.has(v)) {
                seen421.add(v);
                return true;
              }
              return false;
            });
          }
        } else {
          aiHeld = curDice.map((v) => v === 4 || v === 2 || v === 1);
        }
        curDice = rollSet(curDice, aiHeld);
      }

      setDice(curDice);
      sound.playDice();
      lockScore(curDice);
    }, 650);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, p1Hand, difficulty, lockScore]);

  const currentEval = rollsLeft < 3 ? evaluate421(dice) : null;
  const canInteract = phase === 'PLAYING' && !(mode === 'ai' && turn === 2);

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
          <span className="text-emerald-300 font-bold">
            {mode === 'ai' ? 'Vous' : 'J1'} : {scores[0]}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-300">Duel {duel}/{TOTAL_DUELS}</span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300 font-bold">
            {mode === 'ai' ? 'IA' : 'J2'} : {scores[1]}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 w-full max-w-[480px]">
        <div className="w-full frame-mahogany rounded-3xl p-3">
          <div className="w-full rounded-2xl table-felt-green p-5 flex flex-col items-center gap-5">
            {p1Hand && (
              <div className="text-xs font-mono-num text-emerald-100/85 bg-black/25 px-3 py-1.5 rounded-lg border border-white/10">
                Score à battre ({mode === 'ai' ? 'Vous' : 'J1'}) : <strong className="text-amber-300">{p1Hand.label}</strong>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 w-56">
              {dice.map((val, idx) => (
                <RealisticDie
                  key={idx}
                  value={val}
                  held={held[idx]}
                  rolling={rolling}
                  disabled={!canInteract || rollsLeft === 3 || rollsLeft === 0}
                  onClick={() => {
                    sound.playClick();
                    setHeld((h) => h.map((v, i) => (i === idx ? !v : v)));
                  }}
                />
              ))}
            </div>

            <div className="text-center space-y-1">
              {currentEval && (
                <div className="font-display font-bold text-base text-amber-300">
                  {currentEval.label}
                </div>
              )}
              <div className="text-xs text-emerald-100/85">{banner}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!canInteract || rollsLeft <= 0 || rolling}
            onClick={rollDice}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            Lancer ({rollsLeft} restant{rollsLeft > 1 ? 's' : ''})
          </button>
          <button
            type="button"
            disabled={!canInteract || rollsLeft === 3 || rolling}
            onClick={() => lockScore(dice)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            Valider la main
          </button>
        </div>
      </div>
    </GameShell>
  );
};
