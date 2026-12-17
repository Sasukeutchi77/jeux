import React, { useState, useMemo, useEffect } from 'react';
import { Play, Search, Shuffle, RotateCcw, Globe, Heart } from 'lucide-react';
import { GAMES_CATALOG, type GameCategory, type GameId } from '../types/games';
import { GameArtwork } from './GameArtwork';
import { PWAInstallButton } from './PWAInstallButton';
import { isFirebaseConfigured } from '../config/firebase';
import {
  getAllStats,
  getPlayerProfile,
  getRankInfo,
  POINTS_CHANGED_EVENT,
  resetAllStats,
  type PlayerProfile,
} from '../utils/storage';
import { sound } from '../utils/sound';

interface HubLobbyProps {
  onSelectGame: (id: GameId) => void;
}

const CATEGORIES: { id: 'all' | GameCategory; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'couples', label: 'Couples' },
  { id: 'plateau', label: 'Plateau' },
  { id: 'cartes-des', label: 'Cartes & Dés' },
  { id: 'puzzles', label: 'Puzzles' },
  { id: 'arcade', label: 'Arcade' },
];

export const HubLobby: React.FC<HubLobbyProps> = ({ onSelectGame }) => {
  const [category, setCategory] = useState<'all' | GameCategory>('all');
  const [query, setQuery] = useState('');
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);
  const [statsVersion, setStatsVersion] = useState(0);
  const [profile, setProfile] = useState<PlayerProfile>(() => getPlayerProfile());
  const firebaseReady = isFirebaseConfigured();

  useEffect(() => {
    const sync = () => {
      setProfile(getPlayerProfile());
      setStatsVersion((v) => v + 1);
    };
    sync();
    window.addEventListener(POINTS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(POINTS_CHANGED_EVENT, sync);
  }, []);

  const rank = getRankInfo(profile.points);
  const rankProgress =
    rank.nextPoints !== null
      ? Math.min(100, Math.max(0, Math.round(((profile.points - rank.minPoints) / (rank.nextPoints - rank.minPoints)) * 100)))
      : 100;

  const statsMap = useMemo(() => {
    void statsVersion;
    return getAllStats();
  }, [statsVersion]);

  const totals = useMemo(() => {
    let played = 0;
    let wins = 0;
    Object.values(statsMap).forEach((s) => {
      if (s) {
        played += s.played;
        wins += s.wins;
      }
    });
    return { played, wins };
  }, [statsMap]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES_CATALOG.filter((g) => {
      const matchCat = category === 'all' || g.category === category;
      const matchOnline = !onlyOnline || g.modes.includes('online');
      const matchQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.categoryLabel.toLowerCase().includes(q);
      return matchCat && matchOnline && matchQuery;
    });
  }, [category, query, onlyOnline]);

  const handleRandomGame = () => {
    sound.playClick();
    const pool = filteredGames.length > 0 ? filteredGames : GAMES_CATALOG;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onSelectGame(pick.id);
  };

  return (
    <div className="min-h-screen bg-[#0B111E] text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#0B111E]/95 backdrop-blur-sm border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setCategory('all');
              setQuery('');
              setOnlyOnline(false);
            }}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            LudoSalon
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Catégories">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setCategory(cat.id);
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-amber-400 border-amber-400'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleRandomGame}
              className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 shrink-0" />
              <span>Jeu aléatoire</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 md:py-10 space-y-7 sm:space-y-10">
        {/* Hero Tabletop Showcase */}
        <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 bg-[#131C2E] min-h-[260px] sm:min-h-[300px] md:min-h-[330px] flex items-center">
          {!heroImgError ? (
            <img
              src="/src/assets/images/salon_tabletop_hero_1797259278813.jpg"
              alt="Table de jeux de société LudoSalon avec échecs, cartes et dominos"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0F5132] via-[#131C2E] to-[#0B111E]" />
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-[#0B111E] via-[#0B111E]/90 to-[#0B111E]/40"
            aria-hidden="true"
          />

          <div className="relative z-10 p-5 sm:p-8 md:p-12 max-w-2xl space-y-3.5 sm:space-y-4">
            <div className="text-[11px] sm:text-xs font-medium text-amber-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{GAMES_CATALOG.length} mini-jeux réunis</span>
              <span aria-hidden="true">·</span>
              <span>Solo, IA, 2J local et en direct</span>
              <span aria-hidden="true">·</span>
              <span>Installable sur Android</span>
            </div>

            <h1 className="font-display text-[26px] sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-[1.12] text-balance">
              Votre salon de jeux, toujours prêt pour une manche.
            </h1>

            <p className="text-xs sm:text-sm md:text-base text-slate-300 leading-relaxed max-w-xl">
              Jouez en direct et en vocal avec vos amis via Firebase ou défiez l&apos;IA sur {GAMES_CATALOG.length} classiques de plateau, cartes, puzzles et arcade.
            </p>

            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-rose-300">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-rose-500 text-rose-400 shrink-0" />
              <span>Créé pour mon amour Alexane</span>
            </p>

            <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectGame('checkers');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Jouer aux Dames</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectGame('uno');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm border border-white/15 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Lancer le UNO</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </section>

        {/* Workspace Toolbar */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl md:text-2xl font-bold text-white">
                Catalogue des jeux
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1 font-mono-num">
                <span className="text-amber-300 font-bold">{profile.points} pts</span>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${rank.colorClass}`}>Rang {rank.label}</span>
                {profile.winStreak >= 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-400">Série {profile.winStreak}V</span>
                  </>
                )}
                {profile.lossStreak >= 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-400">Série {profile.lossStreak}D</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{filteredGames.length} jeux</span>
                <span aria-hidden="true">·</span>
                <span className={firebaseReady ? 'text-emerald-400' : 'text-slate-400'}>
                  {firebaseReady ? 'Sync Firebase prête' : 'Firebase à configurer'}
                </span>
                {totals.played > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{totals.wins}V / {totals.played} parties</span>
                  </>
                )}
              </div>
              {rank.nextPoints !== null && (
                <div className="mt-2.5 flex items-center gap-3 max-w-xs">
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300"
                      style={{ width: `${rankProgress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-500 whitespace-nowrap">
                    {profile.points}/{rank.nextPoints} pts
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              {/* Mobile category selector */}
              <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1 w-full -mx-1 px-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setCategory(cat.id);
                    }}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      category === cat.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#141D2F] text-slate-300 border border-white/10'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un jeu..."
                  className="w-full min-h-[42px] pl-9 pr-4 py-2 rounded-xl bg-[#141D2F] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setOnlyOnline((v) => !v);
                }}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-none ${
                  onlyOnline
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-[#141D2F] text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>Multijoueur en direct</span>
              </button>

              {totals.played > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    resetAllStats();
                    setStatsVersion((v) => v + 1);
                  }}
                  title="Réinitialiser les statistiques locales"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Effacer scores</span>
                </button>
              )}
            </div>
          </div>

          {filteredGames.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Aucun jeu ne correspond à votre recherche.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredGames.map((game) => {
                const st = statsMap[game.id];
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onSelectGame(game.id);
                    }}
                    className="group text-left rounded-2xl bg-gradient-to-b from-[#172136] to-[#11192A] border border-white/10 hover:border-amber-400/55 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.7)] hover:shadow-[0_18px_36px_-10px_rgba(245,158,11,0.18)] p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5 sm:gap-4">
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#0A101C] border border-white/12 p-1.5 shadow-inner shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform duration-150">
                        <GameArtwork id={game.id} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] sm:text-xs text-slate-400 mb-0.5 sm:mb-1">
                          <span>{game.categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{game.playersLabel}</span>
                        </div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-amber-300 transition-colors truncate">
                          {game.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {game.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/5 text-xs">
                      <span className="text-slate-500 font-mono-num truncate">
                        {st && st.played > 0
                          ? st.bestScore !== undefined
                            ? `Record : ${st.bestScore} · ${st.played} p.`
                            : `${st.wins}V / ${st.played} parties`
                          : `Durée ~${game.durationLabel}`}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-400 group-hover:text-amber-300 whitespace-nowrap shrink-0">
                        <span>Jouer</span>
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-white/10 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] mt-6 sm:mt-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-xs text-slate-500">
          <span>LudoSalon — Application de {GAMES_CATALOG.length} mini-jeux en solo et multijoueur en direct</span>
          <span className="inline-flex items-center gap-1.5 text-rose-300/90 font-medium">
            <Heart className="w-3 h-3 fill-rose-500 text-rose-400 shrink-0" />
            <span>Créé pour mon amour Alexane</span>
          </span>
        </div>
      </footer>
    </div>
  );
};
