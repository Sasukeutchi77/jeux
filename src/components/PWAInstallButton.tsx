import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { sound } from '../utils/sound';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    sound.playClick();
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161F33] hover:bg-slate-800 border border-white/15 text-slate-100 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isInstallable ? <Download className="w-4 h-4 text-amber-400 shrink-0" /> : <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />}
        <span>Installer l&apos;app</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/75 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="my-auto w-full max-w-md rounded-2xl bg-[#161F33] border border-white/15 p-5 sm:p-6 shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2 pr-2">
                <Smartphone className="w-5 h-5 text-amber-400 shrink-0" />
                <span>Installer LudoSalon sur Android / Mobile</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed mb-5">
                <p>1. Touchez le bouton <strong>Partager</strong> dans la barre Safari.</p>
                <p>2. Faites défiler et choisissez <strong>Sur l&apos;écran d&apos;accueil</strong>.</p>
                <p>3. Confirmez avec <strong>Ajouter</strong> pour lancer LudoSalon en plein écran.</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed mb-5">
                <p>1. Ouvrez le menu de Chrome sur Android (<strong className="text-white">⋮</strong> en haut à droite).</p>
                <p>2. Appuyez sur <strong className="text-amber-300">Installer l&apos;application</strong> ou <strong className="text-amber-300">Ajouter à l&apos;écran d&apos;accueil</strong>.</p>
                <p>3. L&apos;icône LudoSalon s&apos;ajoute à votre téléphone et fonctionne en mode application plein écran, même hors ligne pour les jeux solo.</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-[calc(3.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 sm:top-auto sm:left-4 sm:bottom-4 sm:translate-x-0 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-xl whitespace-nowrap">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode hors ligne — Jeux solo prêts</span>
    </div>
  );
};
