import React, { useState, useCallback, useEffect } from 'react';
import { Dices } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult } from '../components/GameShell';
import { RealisticDie } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

type CategoryKey =
  | 'ones' | 'twos' | 'threes' | 'fours' | 'fives' | 'sixes'
  | 'threeKind' | 'fourKind' | 'fullHouse' | 'smallStraight' | 'largeStraight' | 'yams' | 'chance';

interface CategoryDef {
  key: CategoryKey;
  label: string;
  section: 'upper' | 'lower';
}

const CATEGORIES: CategoryDef[] = [
  { key: 'ones', label: 'Un (1)', section: 'upper' },
  { key: 'twos', label: 'Deux (2)', section: 'upper' },
  { key: 'threes', label: 'Trois (3)', section: 'upper' },
  { key: 'fours', label: 'Quatre (4)', section: 'upper' },
  { key: 'fives', label: 'Cinq (5)', section: 'upper' },
  { key: 'sixes', label: 'Six (6)', section: 'upper' },
  { key: 'threeKind', label: 'Brelan', section: 'lower' },
  { key: 'fourKind', label: 'Carré', section: 'lower' },
  { key: 'fullHouse', label: 'Full (25)', section: 'lower' },
  { key: 'smallStraight', label: 'Petite Suite (30)', section: 'lower' },
  { key: 'largeStraight', label: 'Grande Suite (40)', section: 'lower' },
  { key: 'yams', label: 'Yams (50)', section: 'lower' },
  { key: 'chance', label: 'Chance', section: 'lower' },
];

const META = GAMES_CATALOG.find((g) => g.id === 'yams')!;

const PIP_POS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};

function calcScore(cat: CategoryKey, dice: number[]): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const d of dice) {
    counts[d]++;
    sum += d;
  }
  switch (cat) {
    case 'ones': return counts[1] * 1;
    case 'twos': return counts[2] * 2;
    case 'threes': return counts[3] * 3;
    case 'fours': return counts[4] * 4;
    case 'fives': return counts[5] * 5;
    case 'sixes': return counts[6] * 6;
    case 'threeKind': return counts.some((c) => c >= 3) ? sum : 0;
    case 'fourKind': return counts.some((c) => c >= 4) ? sum : 0;
    case 'fullHouse': {
      const has3 = counts.some((c) => c === 3);
      const has2 = counts.some((c) => c === 2);
      const has5 = counts.some((c) => c === 5);
      return (has3 && has2) || has5 ? 25 : 0;
    }
    case 'smallStraight': {
      const s = new Set(dice);
      const straights = [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]];
      return straights.some((seq) => seq.every((n) => s.has(n))) ? 30 : 0;
    }
    case 'largeStraight': {
      const s = new Set(dice);
      return ([1, 2, 3, 4, 5].every((n) => s.has(n)) || [2, 3, 4, 5, 6].every((n) => s.has(n))) ? 40 : 0;
    }
    case 'yams': return counts.some((c) => c === 5) ? 50 : 0;
    case 'chance': return sum;
  }
}

function getTotals(sheet: Partial<Record<CategoryKey, number>>) {
  let upper = 0;
  let lower = 0;
  for (const c of CATEGORIES) {
    const val = sheet[c.key] ?? 0;
    if (c.section === 'upper') upper += val;
    else lower += val;
  }
  const bonus = upper >= 63 ? 35 : 0;
  return { upper, bonus, lower, total: upper + bonus + lower };
}

export const YamsGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  const [dice, setDice] = useState<number[]>([1, 2, 3, 4, 5]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [rollsLeft, setRollsLeft] = useState(3);
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [p1Sheet, setP1Sheet] = useState<Partial<Record<CategoryKey, number>>>({});
  const [p2Sheet, setP2Sheet] = useState<Partial<Record<CategoryKey, number>>>({});
  const [result, setResult] = useState<GameResult | null>(null);

  const rollRandomDice = (current: number[], locks: boolean[]) =>
    current.map((v, i) => (locks[i] ? v : Math.floor(Math.random() * 6) + 1));

  const resetGame = useCallback(() => {
    setDice(rollRandomDice([1, 1, 1, 1, 1], [false, false, false, false, false]));
    setHeld([false, false, false, false, false]);
    setRollsLeft(2);
    setTurn('p1');
    setP1Sheet({});
    setP2Sheet({});
    setResult(null);
    setPhase('PLAYING');
    sound.playDice();
  }, []);

  const isHumanTurn = mode === 'solo' || mode === 'local' || turn === 'p1';

  const handleRoll = () => {
    if (phase !== 'PLAYING' || !isHumanTurn || rollsLeft <= 0) return;
    sound.playDice();
    setDice((prev) => rollRandomDice(prev, held));
    setRollsLeft((r) => r - 1);
  };

  const toggleHold = (idx: number) => {
    if (phase !== 'PLAYING' || !isHumanTurn || rollsLeft === 3) return;
    sound.playClick();
    setHeld((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const checkFinished = useCallback(
    (s1: Partial<Record<CategoryKey, number>>, s2: Partial<Record<CategoryKey, number>>) => {
      const p1Done = Object.keys(s1).length === CATEGORIES.length;
      const p2Done = mode === 'solo' || Object.keys(s2).length === CATEGORIES.length;
      if (p1Done && p2Done) {
        const t1 = getTotals(s1).total;
        const t2 = getTotals(s2).total;
        const won = mode === 'solo' ? true : mode === 'local' ? true : t1 >= t2;
        if (won) sound.playWin();
        else sound.playLose();
        recordGameResult('yams', t1 >= t2, Math.max(t1, t2));
        setResult({
          title:
            mode === 'solo'
              ? 'Feuille complétée !'
              : t1 === t2
              ? 'Égalité !'
              : t1 > t2
              ? mode === 'local'
                ? 'Joueur 1 gagne !'
                : 'Victoire au Yams !'
              : mode === 'local'
              ? 'Joueur 2 gagne !'
              : "L'IA l'emporte",
          subtitle:
            mode === 'solo'
              ? `Vous terminez la partie avec ${t1} points.`
              : `Score final : ${mode === 'local' ? 'J1' : 'Vous'} ${t1} — ${t2} ${mode === 'local' ? 'J2' : 'IA'}`,
          won,
          score: Math.max(t1, t2),
          scoreLabel: 'Meilleur score',
        });
        setPhase('GAME_OVER');
        return true;
      }
      return false;
    },
    [mode]
  );

  const selectCategory = (cat: CategoryKey) => {
    if (phase !== 'PLAYING' || !isHumanTurn) return;
    const activeSheet = turn === 'p1' ? p1Sheet : p2Sheet;
    if (activeSheet[cat] !== undefined) return;

    const pts = calcScore(cat, dice);
    const nextS1 = turn === 'p1' ? { ...p1Sheet, [cat]: pts } : p1Sheet;
    const nextS2 = turn === 'p2' ? { ...p2Sheet, [cat]: pts } : p2Sheet;
    setP1Sheet(nextS1);
    setP2Sheet(nextS2);
    sound.playMove();

    if (checkFinished(nextS1, nextS2)) return;

    if (mode === 'ai') {
      setTurn('p2');
      setHeld([false, false, false, false, false]);
      setRollsLeft(3);
    } else if (mode === 'local') {
      setTurn(turn === 'p1' ? 'p2' : 'p1');
      setDice(rollRandomDice(dice, [false, false, false, false, false]));
      setHeld([false, false, false, false, false]);
      setRollsLeft(2);
      sound.playDice();
    } else {
      setDice(rollRandomDice(dice, [false, false, false, false, false]));
      setHeld([false, false, false, false, false]);
      setRollsLeft(2);
      sound.playDice();
    }
  };

  // AI Turn
  useEffect(() => {
    if (phase !== 'PLAYING' || mode !== 'ai' || turn !== 'p2') return;

    const timer = setTimeout(() => {
      sound.playDice();
      let d = rollRandomDice([1, 1, 1, 1, 1], [false, false, false, false, false]);
      const rerolls = difficulty === 'easy' ? 0 : difficulty === 'medium' ? 1 : 2;
      const available = CATEGORIES.filter((c) => p2Sheet[c.key] === undefined);

      for (let r = 0; r < rerolls; r++) {
        if (difficulty === 'extreme') {
          // Stop early if already holding Yams or Large Straight
          if ((p2Sheet.yams === undefined && calcScore('yams', d) === 50) || (p2Sheet.largeStraight === undefined && calcScore('largeStraight', d) === 40)) {
            break;
          }
          // Check 4-in-a-row straight draw if straight is still open
          const unique = Array.from(new Set(d)).sort((a, b) => a - b);
          const needStraight =
            (p2Sheet.largeStraight === undefined || p2Sheet.smallStraight === undefined) &&
            unique.length >= 4 &&
            unique[unique.length - 1] - unique[0] <= 4;

          if (needStraight && Math.max(...[1, 2, 3, 4, 5, 6].map((f) => d.filter((v) => v === f).length)) < 3) {
            const seen = new Set<number>();
            d = d.map((v) => {
              if (!seen.has(v)) {
                seen.add(v);
                return v;
              }
              return Math.floor(Math.random() * 6) + 1;
            });
            continue;
          }
        }

        const counts = [0, 0, 0, 0, 0, 0, 0];
        d.forEach((v) => counts[v]++);
        let bestFace = 1;
        for (let f = 2; f <= 6; f++) {
          if (counts[f] >= counts[bestFace]) bestFace = f;
        }
        d = d.map((v) => (v === bestFace ? v : Math.floor(Math.random() * 6) + 1));
      }

      let bestCat = available[0].key;
      if (difficulty === 'easy') {
        const pick = Math.random() < 0.45
          ? available[Math.floor(Math.random() * available.length)]
          : [...available].sort((a, b) => calcScore(b.key, d) - calcScore(a.key, d))[0];
        bestCat = pick.key;
      } else if (difficulty === 'extreme') {
        let bestVal = -Infinity;
        for (const c of available) {
          const pts = calcScore(c.key, d);
          let val = pts;
          if (pts === 0) {
            // Sacrifice low-priority categories (ones/twos/yams last) instead of high ones
            if (c.key === 'ones') val = -2;
            else if (c.key === 'twos') val = -4;
            else if (c.key === 'yams') val = -12;
            else val = -8;
          } else if (c.section === 'upper') {
            const faceVal: Partial<Record<CategoryKey, number>> = {
              ones: 1,
              twos: 2,
              threes: 3,
              fours: 4,
              fives: 5,
              sixes: 6,
            };
            val += pts >= 3 * (faceVal[c.key] ?? 1) ? 10 : 0;
          } else if (c.key === 'chance' && pts < 20) {
            val -= 6;
          }
          if (val > bestVal) {
            bestVal = val;
            bestCat = c.key;
          }
        }
      } else {
        let bestPts = -1;
        for (const c of available) {
          const s = calcScore(c.key, d);
          if (s > bestPts) {
            bestPts = s;
            bestCat = c.key;
          }
        }
      }

      const nextS2 = { ...p2Sheet, [bestCat]: calcScore(bestCat, d) };
      setP2Sheet(nextS2);

      if (!checkFinished(p1Sheet, nextS2)) {
        setTurn('p1');
        setDice(rollRandomDice(d, [false, false, false, false, false]));
        setHeld([false, false, false, false, false]);
        setRollsLeft(2);
      }
    }, 650);

    return () => clearTimeout(timer);
  }, [phase, mode, turn, p2Sheet, p1Sheet, difficulty, checkFinished]);

  const t1 = getTotals(p1Sheet);
  const t2 = getTotals(p2Sheet);
  const activeTotals = turn === 'p1' ? t1 : t2;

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
          <span className={`${turn === 'p1' ? 'text-amber-300 font-bold' : 'text-slate-400'}`}>
            {mode === 'local' ? 'J1' : 'Vous'} : {t1.total}
          </span>
          {mode !== 'solo' && (
            <>
              <span className="text-slate-600">·</span>
              <span className={`${turn === 'p2' ? 'text-rose-300 font-bold' : 'text-slate-400'}`}>
                {mode === 'local' ? 'J2' : 'IA'} : {t2.total}
              </span>
            </>
          )}
        </div>
      }
    >
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        <div className="md:col-span-5 frame-mahogany rounded-2xl p-2 border border-amber-200/15">
          <div className="table-felt-green rounded-xl border border-black/45 p-3.5 sm:p-5 flex flex-col items-center gap-4 sm:gap-5 shadow-[inset_0_3px_12px_rgba(0,0,0,0.65)]">
            <div className="text-xs font-semibold text-emerald-100 bg-black/35 border border-white/10 px-3 py-1.5 rounded-lg text-center">
              {mode === 'ai' && turn === 'p2'
                ? "L'IA lance les dés..."
                : `${mode === 'local' ? (turn === 'p1' ? 'Joueur 1' : 'Joueur 2') + ' · ' : ''}Lancers restants : ${rollsLeft}`}
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 w-full py-1 sm:py-2">
              {dice.map((val, idx) => (
                <RealisticDie
                  key={idx}
                  value={val}
                  held={held[idx]}
                  disabled={!isHumanTurn}
                  onClick={() => toggleHold(idx)}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleRoll}
              disabled={!isHumanTurn || rollsLeft <= 0}
              className={`w-full min-h-[44px] py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition shadow-md ${
                isHumanTurn && rollsLeft > 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-black/35 text-slate-400 border border-white/10 cursor-not-allowed'
              }`}
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>Relancer les dés ({rollsLeft})</span>
            </button>

            <div className="w-full text-xs text-emerald-100/80 border-t border-white/15 pt-3 flex justify-between gap-2 font-mono-num">
              <span>Bonus Supérieur (≥63)</span>
              <span className={activeTotals.bonus > 0 ? 'text-amber-300 font-bold' : 'text-emerald-50'}>
                {activeTotals.upper}/63 ({activeTotals.bonus > 0 ? '+35' : '0'})
              </span>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 rounded-2xl bg-gradient-to-b from-[#172136] to-[#11192A] border border-white/12 overflow-hidden shadow-xl">
          <div className="grid grid-cols-12 px-3 sm:px-4 py-2.5 bg-[#0F172A] text-xs font-semibold text-slate-400 border-b border-white/10">
            <span className="col-span-6">Combinaison</span>
            <span className="col-span-3 text-right">{mode === 'local' ? 'J1' : 'Vous'}</span>
            {mode !== 'solo' && <span className="col-span-3 text-right">{mode === 'local' ? 'J2' : 'IA'}</span>}
          </div>
          <div className="divide-y divide-white/5 md:max-h-[420px] md:overflow-y-auto">
            {CATEGORIES.map((cat) => {
              const v1 = p1Sheet[cat.key];
              const v2 = p2Sheet[cat.key];
              const canClick =
                isHumanTurn && ((turn === 'p1' && v1 === undefined) || (turn === 'p2' && v2 === undefined));
              const preview = canClick ? calcScore(cat.key, dice) : null;

              return (
                <button
                  key={cat.key}
                  type="button"
                  disabled={!canClick}
                  onClick={() => selectCategory(cat.key)}
                  className={`w-full min-h-[42px] grid grid-cols-12 items-center px-3 sm:px-4 py-2.5 md:py-2 text-left text-xs md:text-sm transition-colors ${
                    canClick ? 'hover:bg-amber-500/10 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className="col-span-6 font-medium text-slate-200 pr-2">{cat.label}</span>
                  <span className="col-span-3 text-right font-mono-num">
                    {v1 !== undefined ? (
                      <strong className="text-white">{v1}</strong>
                    ) : turn === 'p1' && preview !== null ? (
                      <span className="text-amber-400/90">+{preview}</span>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </span>
                  {mode !== 'solo' && (
                    <span className="col-span-3 text-right font-mono-num">
                      {v2 !== undefined ? (
                        <strong className="text-slate-200">{v2}</strong>
                      ) : turn === 'p2' && mode === 'local' && preview !== null ? (
                        <span className="text-rose-300">+{preview}</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GameShell>
  );
};
