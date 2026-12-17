import React, { useState, useEffect, useCallback } from 'react';
import { Dices, Heart } from 'lucide-react';
import { GameShell, type ShellPhase, type Difficulty, type GameResult, type OnlineSession } from '../components/GameShell';
import { RealisticDie } from '../components/RealisticPieces';
import { GAMES_CATALOG, type GameMode } from '../types/games';
import { pushOnlineMove, restartOnlineRoom, subscribeToRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import { recordGameResult } from '../utils/storage';

interface TrailTile {
  label: string;
  event: string;
  type: 'normal' | 'boost' | 'sweet' | 'finish';
}

const TILES: TrailTile[] = [
  { label: 'Départ', event: 'C’est parti pour le parcours des cœurs !', type: 'normal' },
  { label: 'Sourire', event: 'Offrez-vous un beau sourire complice.', type: 'sweet' },
  { label: 'Compliment', event: 'Dis un compliment sincère sur ses yeux ou son sourire.', type: 'sweet' },
  { label: 'Élan +2', event: 'Élan amoureux ! Vous avancez de 2 cases bonus.', type: 'boost' },
  { label: 'Main', event: 'Tenez-vous la main pendant tout le prochain tour.', type: 'sweet' },
  { label: 'Souvenir', event: 'Raconte ton souvenir préféré de votre rencontre.', type: 'sweet' },
  { label: 'Câlin', event: 'Un gros câlin de 10 secondes (ou mot doux en vocal).', type: 'sweet' },
  { label: 'Raccourci', event: 'Complicité +2 ! Avancez de 2 cases supplémentaires.', type: 'boost' },
  { label: 'Chanson', event: 'Fredonne 5 secondes d’une chanson romantique.', type: 'sweet' },
  { label: 'Regard', event: 'Regardez-vous intensément 10 secondes sans rire.', type: 'sweet' },
  { label: 'Vœu', event: 'Fais un souhait pour votre prochain week-end ensemble.', type: 'sweet' },
  { label: 'Baiser', event: 'Un baiser tendre sur la joue ou les lèvres !', type: 'sweet' },
  { label: 'Élan +2', event: 'Coup de foudre ! +2 cases bonus.', type: 'boost' },
  { label: 'Secret', event: 'Avoue ce que tu préfères chez ton ou ta partenaire.', type: 'sweet' },
  { label: 'Danse', event: 'Un petit pas de slow de 10 secondes (ou promesse de danse).', type: 'sweet' },
  { label: 'Arrivée ♥', event: 'Dîner aux chandelles & grand câlin final remporté !', type: 'finish' },
];

const LAST_IDX = TILES.length - 1;
const META = GAMES_CATALOG.find((g) => g.id === 'lovetrail')!;

interface LoveTrailState {
  pos: [number, number];
  turn: 1 | 2;
  lastDie: number;
  message: string;
}

function createInitialState(): LoveTrailState {
  return {
    pos: [0, 0],
    turn: 1,
    lastDie: 1,
    message: 'Lancez le dé pour avancer vers le Dîner aux chandelles ♥',
  };
}

export const LoveTrailGame: React.FC<{ onBackToHub: () => void }> = ({ onBackToHub }) => {
  const [phase, setPhase] = useState<ShellPhase>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('local');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [state, setState] = useState<LoveTrailState>(() => createInitialState());
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  const mySlot: 1 | 2 = mode === 'online' && onlineSession ? (onlineSession.mySlot === 2 ? 2 : 1) : 1;

  const finishMatch = useCallback(
    (winner: 1 | 2) => {
      sound.playWin();
      recordGameResult('lovetrail', mode === 'local' ? true : winner === mySlot);
      setResult({
        title: `Partenaire ${winner} atteint le cœur final !`,
        subtitle: 'Parcours romantique complété — place à la récompense tendresse.',
        won: mode === 'local' ? true : winner === mySlot,
      });
      setTimeout(() => setPhase('GAME_OVER'), 420);
    },
    [mode, mySlot]
  );

  const resetGame = useCallback(async () => {
    const fresh = createInitialState();
    setState(fresh);
    setResult(null);
    setPhase('PLAYING');
    if (mode === 'online' && onlineSession) {
      await restartOnlineRoom(onlineSession.room.code, fresh);
    }
  }, [mode, onlineSession]);

  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const unsub = subscribeToRoom(onlineSession.room.code, (room) => {
      setOnlineSession((prev) => (prev ? { ...prev, room } : null));
      if (room.stateJson) {
        try {
          const parsed = JSON.parse(room.stateJson) as LoveTrailState;
          setState(parsed);
          if (parsed.pos[0] >= LAST_IDX) finishMatch(1);
          else if (parsed.pos[1] >= LAST_IDX) finishMatch(2);
          else if (room.status === 'playing') setPhase('PLAYING');
        } catch {
          // ignore
        }
      }
    });
    return () => unsub();
  }, [mode, onlineSession?.room.code, finishMatch]);

  const canAct =
    phase === 'PLAYING' &&
    state.pos[0] < LAST_IDX &&
    state.pos[1] < LAST_IDX &&
    (mode === 'local' || state.turn === mySlot);

  const handleRoll = async () => {
    if (!canAct || rolling) return;
    sound.playDice();
    setRolling(true);
    setTimeout(() => setRolling(false), 320);

    const die = Math.floor(Math.random() * 4) + 1; // 1..4 for rich stop-and-play events along 16 tiles
    const pIdx = state.turn - 1;
    let target = Math.min(LAST_IDX, state.pos[pIdx] + die);
    let tile = TILES[target];
    if (tile.type === 'boost') {
      target = Math.min(LAST_IDX, target + 2);
      tile = TILES[target];
    }

    const pos: [number, number] = [...state.pos] as [number, number];
    pos[pIdx] = target;
    const winner = target >= LAST_IDX ? state.turn : null;

    const next: LoveTrailState = {
      pos,
      turn: winner ? state.turn : state.turn === 1 ? 2 : 1,
      lastDie: die,
      message: `Dé ${die} → Case ${target + 1} (${tile.label}) : ${tile.event}`,
    };
    setState(next);

    if (mode === 'online' && onlineSession) {
      await pushOnlineMove(onlineSession.room.code, next, next.turn, winner);
    }
    if (winner) finishMatch(winner);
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
      onlineInitialStateFactory={createInitialState}
      onlineSession={onlineSession}
      onOnlineSessionConnected={(sess) => {
        setOnlineSession(sess);
        setState(createInitialState());
        setPhase('PLAYING');
      }}
      hudCenter={
        <div className="flex items-center gap-2 sm:gap-3 text-xs md:text-sm font-mono-num">
          <span className={state.turn === 1 ? 'text-rose-300 font-bold' : 'text-slate-400'}>
            P1 : {state.pos[0] + 1}/{TILES.length}
          </span>
          <span className="text-slate-600">·</span>
          <span className={state.turn === 2 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
            P2 : {state.pos[1] + 1}/{TILES.length}
          </span>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 w-full max-w-[540px]">
        {/* Board Grid (4x4 snake trail) */}
        <div className="w-full rounded-[26px] p-3 bg-gradient-to-b from-[#4C1D35] to-[#230C18] border border-rose-400/30 shadow-2xl">
          <div className="grid grid-cols-4 gap-2">
            {TILES.map((t, idx) => {
              const hasP1 = state.pos[0] === idx;
              const hasP2 = state.pos[1] === idx;
              return (
                <div
                  key={idx}
                  className={`relative rounded-xl p-2 min-h-[64px] sm:min-h-[72px] border flex flex-col justify-between ${
                    t.type === 'finish'
                      ? 'bg-gradient-to-br from-rose-500/40 to-amber-500/30 border-amber-300'
                      : t.type === 'boost'
                      ? 'bg-emerald-500/15 border-emerald-400/35'
                      : 'bg-[#170B13] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                    <span>{idx + 1}</span>
                    {t.type === 'finish' && <Heart className="w-3 h-3 text-rose-400 fill-current" />}
                  </div>
                  <div className="text-[11px] font-semibold text-white leading-tight truncate">
                    {t.label}
                  </div>
                  <div className="flex items-center gap-1 min-h-[16px]">
                    {hasP1 && (
                      <span className="w-4 h-4 rounded-full bg-rose-500 border border-rose-200 text-[9px] font-bold text-white flex items-center justify-center shadow">
                        1
                      </span>
                    )}
                    {hasP2 && (
                      <span className="w-4 h-4 rounded-full bg-amber-400 border border-amber-100 text-[9px] font-bold text-slate-950 flex items-center justify-center shadow">
                        2
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Event Banner & Roll Control */}
        <div className="w-full rounded-2xl bg-[#1C1020] border border-rose-400/20 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <RealisticDie value={state.lastDie} rolling={rolling} disabled sizeClass="w-11 h-11 shrink-0" />
            <p className="text-xs sm:text-sm text-rose-100 leading-snug">{state.message}</p>
          </div>
          <button
            type="button"
            disabled={!canAct}
            onClick={handleRoll}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Dices className="w-4 h-4 shrink-0" />
            <span>Lancer (P{state.turn})</span>
          </button>
        </div>
      </div>
    </GameShell>
  );
};
