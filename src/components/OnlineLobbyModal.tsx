import React, { useState, useEffect } from 'react';
import { Copy, Check, Globe, Plus, Users, RefreshCw, AlertTriangle, X, Play } from 'lucide-react';
import { isFirebaseConfigured, getSavedPseudo, savePseudo } from '../config/firebase';
import {
  createOnlineRoom,
  joinOnlineRoom,
  listWaitingRooms,
  startOnlineRoom,
  subscribeToRoom,
  type OnlineRoom,
} from '../services/multiplayer';
import type { GameId } from '../types/games';
import { sound } from '../utils/sound';

interface OnlineLobbyModalProps {
  gameId: GameId;
  gameTitle: string;
  maxPlayers?: number;
  initialStateFactory: () => unknown;
  onRoomReady: (session: { room: OnlineRoom; playerId: string; mySlot: 1 | 2 | 3 | 4 }) => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  gameId,
  gameTitle,
  maxPlayers = 2,
  initialStateFactory,
  onRoomReady,
  onClose,
}) => {
  const configured = isFirebaseConfigured();
  const [pseudo, setPseudo] = useState(() => getSavedPseudo());
  const [joinCode, setJoinCode] = useState('');
  const [openRooms, setOpenRooms] = useState<OnlineRoom[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [waitingSession, setWaitingSession] = useState<{
    room: OnlineRoom;
    playerId: string;
    mySlot: 1 | 2 | 3 | 4;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchRooms = async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const list = await listWaitingRooms(gameId);
      setOpenRooms(list);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Erreur lors du chargement des salles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (configured) {
      fetchRooms();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, gameId]);

  useEffect(() => {
    if (!waitingSession) return;
    const unsub = subscribeToRoom(
      waitingSession.room.code,
      (updatedRoom) => {
        setWaitingSession((prev) => (prev ? { ...prev, room: updatedRoom } : null));
        if (updatedRoom.status === 'playing') {
          onRoomReady({
            room: updatedRoom,
            playerId: waitingSession.playerId,
            mySlot: waitingSession.mySlot,
          });
        }
      },
      (err) => setErrorMsg(err.message)
    );
    return () => unsub();
  }, [waitingSession?.room.code, onRoomReady]);

  const handleCreate = async () => {
    sound.playClick();
    savePseudo(pseudo);
    setErrorMsg(null);
    setLoading(true);
    try {
      const session = await createOnlineRoom(gameId, pseudo, initialStateFactory(), maxPlayers);
      setWaitingSession(session);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Impossible de créer la salle.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (codeToJoin: string) => {
    sound.playClick();
    savePseudo(pseudo);
    setErrorMsg(null);
    setLoading(true);
    try {
      const session = await joinOnlineRoom(codeToJoin, pseudo);
      if (session.room.status === 'playing') {
        onRoomReady(session);
      } else {
        setWaitingSession(session);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Impossible de rejoindre cette salle.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    if (!waitingSession) return;
    navigator.clipboard?.writeText(waitingSession.room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/80 p-3 sm:p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xs">
      <div className="my-auto w-full max-w-lg rounded-2xl bg-[#161F33] border border-white/15 p-5 sm:p-6 shadow-2xl animate-pop-in">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-emerald-400" />
            <h3 className="font-display text-lg font-bold text-white">
              Multijoueur en direct — {gameTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!configured ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs md:text-sm text-amber-100 leading-relaxed space-y-2">
                <p className="font-semibold text-amber-300">
                  Configuration Firebase requise pour le mode en direct
                </p>
                <p>
                  Pour synchroniser les parties en ligne entre plusieurs appareils, ajoutez vos clés Firebase dans le fichier <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-200">.env</code> (variables <code className="bg-black/40 px-1 rounded">VITE_FIREBASE_*</code>) ou directement dans <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-200">src/config/firebase.ts</code>.
                </p>
                <p className="text-xs text-slate-300">
                  Un fichier <code className="bg-black/40 px-1 rounded">firestore.rules</code> prêt à l&apos;emploi est également inclus dans le projet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-white/10 text-sm font-semibold text-slate-200 cursor-pointer"
            >
              Retour
            </button>
          </div>
        ) : waitingSession ? (
          <div className="space-y-5">
            <div className="rounded-xl bg-[#0F172A] border border-white/10 p-4 text-center">
              <div className="text-xs text-slate-400 mb-1">Code de la salle à partager</div>
              <div className="flex items-center justify-center gap-3">
                <span className="font-mono-num text-3xl font-extrabold tracking-[0.2em] text-amber-400">
                  {waitingSession.room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                  title="Copier le code"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 mb-2">
                Joueurs connectés ({waitingSession.room.players.length}/{waitingSession.room.maxPlayers})
              </div>
              <div className="space-y-2">
                {waitingSession.room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0F172A] border border-white/10 text-sm"
                  >
                    <span className="font-medium text-white">
                      {p.name} {p.id === waitingSession.playerId ? '(Vous)' : ''}
                    </span>
                    <span className="text-xs font-mono-num text-emerald-400">Joueur {p.slot}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center text-xs text-emerald-300/90">
              Chat vocal et écrit en direct disponible dès le lancement de la partie.
            </div>

            {waitingSession.mySlot === 1 && waitingSession.room.players.length >= 2 ? (
              <button
                type="button"
                onClick={() => startOnlineRoom(waitingSession.room.code)}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Démarrer la partie maintenant</span>
              </button>
            ) : (
              <div className="text-center text-xs text-slate-400 py-2">
                En attente qu&apos;un adversaire rejoigne la salle avec le code...
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Votre pseudo</label>
              <input
                type="text"
                maxLength={18}
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                placeholder="Ex: Alex"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0F172A] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleCreate}
                className="min-h-[44px] py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Créer une salle</span>
              </button>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Code (6 car.)"
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-[#0F172A] border border-white/10 text-sm font-mono-num uppercase text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  disabled={loading || joinCode.trim().length < 4}
                  onClick={() => handleJoin(joinCode)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Rejoindre
                </button>
              </div>
            </div>

            {/* Public waiting rooms */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Salles publiques en attente</span>
                </span>
                <button
                  type="button"
                  onClick={fetchRooms}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>

              {openRooms.length === 0 ? (
                <div className="rounded-xl bg-[#0F172A] border border-white/5 py-4 text-center text-xs text-slate-500">
                  Aucune salle ouverte pour ce jeu. Créez-en une !
                </div>
              ) : (
                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {openRooms.map((r) => (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => handleJoin(r.code)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-white/10 text-xs cursor-pointer"
                    >
                      <span className="font-semibold text-white">
                        Table de {r.players[0]?.name ?? 'Hôte'}
                      </span>
                      <span className="font-mono-num text-amber-400">
                        {r.code} · {r.players.length}/{r.maxPlayers}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
