import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  RotateCcw,
  HelpCircle,
  Trophy,
  Play,
  Users,
  Bot,
  User,
  Globe,
  X
} from 'lucide-react';
import type { GameMetadata, GameMode } from '../types/games';
import { GameArtwork } from './GameArtwork';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { LiveRoomPanel } from './LiveRoomPanel';
import type { OnlineRoom } from '../services/multiplayer';
import { sound } from '../utils/sound';
import {
  getGameStats,
  getPlayerProfile,
  getRankInfo,
  POINTS_CHANGED_EVENT,
  type PlayerProfile,
} from '../utils/storage';

export type ShellPhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
export type Difficulty = 'easy' | 'medium';

export interface OnlineSession {
  room: OnlineRoom;
  playerId: string;
  mySlot: 1 | 2 | 3 | 4;
}

export interface GameResult {
  title: string;
  subtitle: string;
  won: boolean;
  score?: number;
  scoreLabel?: string;
}

interface GameShellProps {
  meta: GameMetadata;
  phase: ShellPhase;
  mode: GameMode;
  difficulty: Difficulty;
  onModeChange: (mode: GameMode) => void;
  onDifficultyChange: (diff: Difficulty) => void;
  onStart: () => void;
  onRestart: () => void;
  onBackToHub: () => void;
  hudCenter?: React.ReactNode;
  result?: GameResult | null;
  onlineInitialStateFactory?: () => unknown;
  onlineSession?: OnlineSession | null;
  onOnlineSessionConnected?: (session: OnlineSession) => void;
  children: React.ReactNode;
}

export const GameShell: React.FC<GameShellProps> = ({
  meta,
  phase,
  mode,
  difficulty,
  onModeChange,
  onDifficultyChange,
  onStart,
  onRestart,
  onBackToHub,
  hudCenter,
  result,
  onlineInitialStateFactory,
  onlineSession,
  onOnlineSessionConnected,
  children,
}) => {
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [showRules, setShowRules] = useState(false);
  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile>(() => getPlayerProfile());
  const stats = getGameStats(meta.id);
  const rank = getRankInfo(profile.points);

  useEffect(() => {
    setProfile(getPlayerProfile());
  }, [phase]);

  useEffect(() => {
    const syncProfile = () => setProfile(getPlayerProfile());
    window.addEventListener(POINTS_CHANGED_EVENT, syncProfile);
    return () => window.removeEventListener(POINTS_CHANGED_EVENT, syncProfile);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (phase === 'TITLE_MENU' && !showOnlineModal && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        sound.playClick();
        if (mode === 'online') {
          setShowOnlineModal(true);
        } else {
          onStart();
        }
      }
      if (e.key === 'Escape' && showRules) {
        setShowRules(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, mode, onStart, showRules, showOnlineModal]);

  const handleToggleMute = () => {
    const next = sound.toggleMute();
    setMuted(next);
    if (!next) sound.playClick();
  };

  const handlePrimaryStart = () => {
    sound.playClick();
    if (mode === 'online') {
      setShowOnlineModal(true);
    } else {
      onStart();
    }
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#0B111E] text-slate-100 select-none">
      {/* Perimeter Top HUD Bar */}
      <header className="h-14 shrink-0 px-4 md:px-6 border-b border-white/10 bg-[#0F172A]/95 flex items-center justify-between gap-4 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onBackToHub();
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Salon</span>
          </button>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
          <h1 className="font-display font-bold text-base md:text-lg text-white truncate">
            {meta.title}
          </h1>
          {mode === 'online' && onlineSession && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-mono-num text-emerald-400">
              · En direct ({onlineSession.room.code})
            </span>
          )}
        </div>

        {/* Center Live Status / Score HUD */}
        <div className="flex items-center justify-center min-w-0">
          {phase === 'PLAYING' && hudCenter}
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            title={`Rang ${rank.label}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-300 pr-1 whitespace-nowrap"
          >
            {profile.points} pts
          </span>
          {phase === 'PLAYING' && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onRestart();
              }}
              title="Recommencer la partie"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden md:inline">Rejouer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowRules((v) => !v);
            }}
            title="Règles du jeu"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Règles du jeu"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            title={muted ? 'Activer le son' : 'Couper le son'}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </header>

      {/* Main Playfield Stage */}
      <main className="salon-stage-bg relative flex-1 min-h-0 flex items-center justify-center overflow-auto p-3 md:p-6">
        {children}

        {/* Live Firebase Room Voice & Chat Drawer */}
        {(phase === 'PLAYING' || phase === 'GAME_OVER') && mode === 'online' && onlineSession && (
          <LiveRoomPanel
            room={onlineSession.room}
            playerId={onlineSession.playerId}
            mySlot={onlineSession.mySlot}
          />
        )}

        {/* Title Screen Overlay */}
        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#070B14]/88 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl bg-gradient-to-b from-[#1A243B] to-[#121A2C] border border-white/15 p-6 md:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.75)] animate-pop-in">
              <div className="flex items-start gap-5 mb-6">
                <div className="w-20 h-20 rounded-xl bg-[#0B111E] border border-white/15 p-2 shadow-inner shrink-0 flex items-center justify-center">
                  <GameArtwork id={meta.id} className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                    <span>{meta.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{meta.playersLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{meta.durationLabel}</span>
                  </div>
                  <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
                    {meta.title}
                  </h2>
                  <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                    {meta.subtitle}
                  </p>
                </div>
              </div>

              {/* Mode Selector */}
              {meta.modes.length > 1 && (
                <div className="mb-5">
                  <div className="text-xs font-medium text-slate-400 mb-2">Mode de jeu</div>
                  <div className={`grid gap-2 ${meta.modes.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {meta.modes.map((m) => {
                      const active = mode === m;
                      const label =
                        m === 'ai'
                          ? "Contre l'IA"
                          : m === 'local'
                          ? '2J Local'
                          : m === 'online'
                          ? 'En direct'
                          : 'Solo';
                      const Icon =
                        m === 'ai' ? Bot : m === 'local' ? Users : m === 'online' ? Globe : User;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            onModeChange(m);
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? m === 'online'
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#0F172A] text-slate-300 border-white/10 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Difficulty Selector */}
              {meta.hasDifficulty && (mode === 'ai' || mode === 'solo') && (
                <div className="mb-5">
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    {meta.id === 'minesweeper'
                      ? 'Taille & Difficulté'
                      : meta.id === 'snake'
                      ? 'Règles de bordure'
                      : "Niveau de l'IA"}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onDifficultyChange('easy');
                      }}
                      className={`py-2 px-4 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                        difficulty === 'easy'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-[#0F172A] text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {meta.id === 'minesweeper'
                        ? '9×9 (10 mines)'
                        : meta.id === 'snake'
                        ? 'Sans murs'
                        : 'Détente'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onDifficultyChange('medium');
                      }}
                      className={`py-2 px-4 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                        difficulty === 'medium'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                          : 'bg-[#0F172A] text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {meta.id === 'minesweeper'
                        ? '12×12 (22 mines)'
                        : meta.id === 'snake'
                        ? 'Classique (Murs)'
                        : 'Tactique'}
                    </button>
                  </div>
                </div>
              )}

              {/* Concise Rules */}
              <div className="mb-6 rounded-xl bg-[#0F172A] border border-white/5 p-4">
                <div className="text-xs font-semibold text-slate-300 mb-2">Règles rapides</div>
                <ul className="space-y-1.5 text-xs text-slate-400 leading-relaxed">
                  {meta.rules.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-400 font-mono-num shrink-0">{i + 1}.</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Player points & game stats row */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-5 px-1 font-mono-num">
                <span>
                  Solde : <strong className="text-amber-300">{profile.points} pts</strong>{' '}
                  <span className={rank.colorClass}>({rank.label})</span>
                </span>
                {stats.played > 0 && (
                  <span>
                    {stats.wins}V / {stats.played} p.
                    {stats.bestScore !== undefined ? ` · Rec. ${stats.bestScore}` : ''}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handlePrimaryStart}
                className={`w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-display font-bold text-base transition-colors cursor-pointer ${
                  mode === 'online'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {mode === 'online' ? <Globe className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{mode === 'online' ? 'Créer / Rejoindre une salle en direct' : 'Commencer la partie'}</span>
              </button>

              <p className="text-center text-xs text-slate-500 mt-3">
                {meta.controlsHint} · Entrée pour démarrer
              </p>
            </div>
          </div>
        )}

        {/* Online Lobby Modal */}
        {showOnlineModal && onlineInitialStateFactory && onOnlineSessionConnected && (
          <OnlineLobbyModal
            gameId={meta.id}
            gameTitle={meta.title}
            maxPlayers={meta.maxOnlinePlayers ?? 2}
            initialStateFactory={onlineInitialStateFactory}
            onRoomReady={(sess) => {
              setShowOnlineModal(false);
              onOnlineSessionConnected(sess);
            }}
            onClose={() => setShowOnlineModal(false)}
          />
        )}

        {/* Game Over / Victory Modal */}
        {phase === 'GAME_OVER' && result && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0B111E]/85 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl bg-[#161F33] border border-white/15 p-6 md:p-8 text-center shadow-2xl animate-pop-in">
              <div
                className={`w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center ${
                  result.won ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                <Trophy className="w-7 h-7" />
              </div>

              <h2 className="font-display text-2xl font-bold text-white mb-1">
                {result.title}
              </h2>
              <p className="text-sm text-slate-300 mb-5">{result.subtitle}</p>

              {result.score !== undefined && (
                <div className="mb-4 py-2.5 px-4 rounded-xl bg-[#0F172A] border border-white/10 inline-flex items-baseline gap-2">
                  <span className="text-xs text-slate-400">{result.scoreLabel ?? 'Score'}</span>
                  <span className="font-mono-num text-2xl font-bold text-amber-400">
                    {result.score}
                  </span>
                </div>
              )}

              <div className="mb-6 py-2.5 px-4 rounded-xl bg-[#0F172A] border border-white/10 flex flex-wrap items-center justify-center gap-2 text-xs font-mono-num">
                <span
                  className={`font-bold ${
                    profile.lastDelta > 0
                      ? 'text-emerald-400'
                      : profile.lastDelta < 0
                      ? 'text-rose-400'
                      : 'text-slate-300'
                  }`}
                >
                  {profile.lastDelta > 0
                    ? `+${profile.lastDelta} pts`
                    : profile.lastDelta < 0
                    ? `${profile.lastDelta} pts`
                    : '0 pt'}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">Total : {profile.points} pts</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className={rank.colorClass}>{rank.label}</span>
                {profile.winStreak >= 2 && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-emerald-300">Série {profile.winStreak}V</span>
                  </>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onRestart();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rejouer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onBackToHub();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-slate-200 border border-white/10 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Retour au Salon</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Rules Drawer/Modal */}
        {showRules && (
          <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0B111E]/80">
            <div className="w-full max-w-md rounded-2xl bg-[#161F33] border border-white/15 p-6 shadow-2xl animate-pop-in">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-white">
                  Règles — {meta.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed mb-5">
                {meta.rules.map((r, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-amber-400 font-mono-num font-bold">{idx + 1}.</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
              <div className="text-xs text-slate-400 border-t border-white/10 pt-3">
                Contrôles : {meta.controlsHint}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
