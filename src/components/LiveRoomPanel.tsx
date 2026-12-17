import React, { useState } from 'react';
import {
  Headphones,
  HeadphoneOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  X,
} from 'lucide-react';
import type { OnlineRoom } from '../services/multiplayer';
import { sendRoomChat } from '../services/multiplayer';
import { useRoomVoiceChat } from '../services/voiceChat';
import { sound } from '../utils/sound';

interface LiveRoomPanelProps {
  room: OnlineRoom;
  playerId: string;
  mySlot: number;
}

const QUICK_PHRASES = ['Bonne chance !', 'Bien joué !', 'Bien vu', 'Revanche ?'];

const AudioBars: React.FC<{ level: number; active: boolean }> = ({ level, active }) => {
  const heights = active
    ? [
        Math.max(4, Math.min(14, Math.round(4 + level * 12))),
        Math.max(6, Math.min(16, Math.round(6 + level * 16))),
        Math.max(4, Math.min(14, Math.round(4 + level * 10))),
      ]
    : [4, 4, 4];

  return (
    <span className="inline-flex items-end gap-0.5 h-4" aria-hidden="true">
      {heights.map((h, idx) => (
        <span
          key={idx}
          style={{ height: `${h}px` }}
          className={`w-0.5 rounded-full transition-all duration-100 ${
            active ? 'bg-emerald-400' : 'bg-slate-600'
          }`}
        />
      ))}
    </span>
  );
};

export const LiveRoomPanel: React.FC<LiveRoomPanelProps> = ({ room, playerId, mySlot }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const me = room.players.find((p) => p.id === playerId);
  const myName = me?.name ?? `J${mySlot}`;

  const {
    status,
    error,
    muted,
    deafened,
    localSpeaking,
    localLevel,
    voicePeers,
    peerTelemetry,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleDeafen,
    retryRemoteAudioPlayback,
  } = useRoomVoiceChat({
    roomCode: room.code,
    playerId,
    playerName: myName,
    playerSlot: mySlot,
  });

  const inVoice = status === 'connected';
  const connectingVoice = status === 'connecting';
  const remotePeersWaiting = voicePeers.filter((p) => p.id !== playerId);
  const anyRemoteSpeaking = remotePeersWaiting.some((p) => peerTelemetry[p.id]?.speaking);

  const handleSend = async (msgText: string) => {
    if (!msgText.trim()) return;
    sound.playClick();
    setText('');
    await sendRoomChat(room.code, room.chat ?? [], playerId, myName, msgText);
  };

  const handleVoiceAction = async () => {
    sound.playClick();
    retryRemoteAudioPlayback();
    if (inVoice) {
      await toggleMute();
    } else if (!connectingVoice) {
      await joinVoice();
    }
  };

  return (
    <div
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 sm:right-4 z-40"
      onClick={() => {
        if (inVoice) retryRemoteAudioPlayback();
      }}
    >
      {!open ? (
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* 1-tap Voice Quick Control */}
          <button
            type="button"
            disabled={connectingVoice}
            onClick={handleVoiceAction}
            title={
              inVoice
                ? muted
                  ? 'Réactiver votre micro'
                  : 'Couper votre micro'
                : 'Rejoindre le chat vocal'
            }
            className={`inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold shadow-xl transition-colors cursor-pointer whitespace-nowrap ${
              inVoice
                ? muted
                  ? 'bg-rose-950/90 hover:bg-rose-900 border-rose-400/50 text-rose-100'
                  : localSpeaking || anyRemoteSpeaking
                  ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400 text-emerald-100'
                  : 'bg-[#161F33] hover:bg-slate-800 border-emerald-400/50 text-emerald-200'
                : remotePeersWaiting.length > 0
                ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950'
                : 'bg-[#161F33] hover:bg-slate-800 border-white/15 text-slate-200'
            }`}
          >
            {connectingVoice ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
            ) : inVoice ? (
              muted ? (
                <MicOff className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Mic className="w-4 h-4 text-emerald-400 shrink-0" />
              )
            ) : (
              <Mic className="w-4 h-4 shrink-0" />
            )}
            <span>
              {connectingVoice
                ? 'Vocal...'
                : inVoice
                ? muted
                  ? 'Micro coupé'
                  : 'Vocal actif'
                : remotePeersWaiting.length > 0
                ? `Vocal (${remotePeersWaiting.length})`
                : 'Vocal'}
            </span>
            {inVoice && !muted && <AudioBars level={localLevel} active={localSpeaking} />}
          </button>

          {inVoice && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                leaveVoice();
              }}
              title="Quitter le vocal"
              aria-label="Quitter le vocal"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-rose-500/90 hover:bg-rose-400 text-slate-950 border border-rose-300/40 shadow-xl transition-colors cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          )}

          {/* Room Chat & Details Toggle */}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setOpen(true);
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl bg-[#161F33] hover:bg-slate-800 border border-emerald-400/40 text-[11px] sm:text-xs font-semibold text-white shadow-xl cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono-num">{room.code}</span>
            {room.chat?.length > 0 && (
              <span className="font-mono-num text-amber-400">({room.chat.length})</span>
            )}
          </button>
        </div>
      ) : (
        <div className="w-80 max-w-[calc(100vw-1.5rem)] max-h-[min(76dvh,520px)] overflow-y-auto rounded-2xl bg-[#161F33] border border-white/15 shadow-2xl animate-pop-in">
          <div className="px-3.5 py-2.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between">
            <div className="text-xs font-semibold text-white flex items-center gap-2">
              <span>
                Salle <span className="font-mono-num text-amber-400">{room.code}</span>
              </span>
              {voicePeers.length > 0 && (
                <span className="font-mono-num text-[11px] text-emerald-400">
                  · {voicePeers.length} en vocal
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fermer le panneau"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live Voice Section */}
          <div className="p-3 border-b border-white/10 bg-[#101829] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Vocal en direct
              </div>
              {!inVoice && !connectingVoice && (
                <button
                  type="button"
                  onClick={handleVoiceAction}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                  <span>Rejoindre le vocal</span>
                </button>
              )}
              {connectingVoice && (
                <span className="inline-flex items-center gap-1.5 text-xs text-amber-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connexion micro...</span>
                </span>
              )}
            </div>

            {inVoice && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    toggleMute();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    muted
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  {muted ? <MicOff className="w-3.5 h-3.5 shrink-0" /> : <Mic className="w-3.5 h-3.5 shrink-0" />}
                  <span>{muted ? 'Coupé' : 'Micro'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    toggleDeafen();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    deafened
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                      : 'bg-[#0F172A] border-white/10 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {deafened ? (
                    <HeadphoneOff className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Headphones className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{deafened ? 'Sourdine' : 'Audio'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    leaveVoice();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-rose-500/90 hover:bg-rose-400 text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Quitter</span>
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-rose-200 leading-snug">
                {error}
              </div>
            )}

            {/* Participants Voice Status */}
            <div className="space-y-1">
              {room.players.map((p) => {
                const isMe = p.id === playerId;
                const peerDoc = voicePeers.find((vp) => vp.id === p.id);
                const telemetry = peerTelemetry[p.id];
                const isParticipantInVoice = isMe ? inVoice : Boolean(peerDoc);
                const isMuted = isMe ? muted : Boolean(peerDoc?.muted);
                const isSpeaking = isMe ? localSpeaking : Boolean(telemetry?.speaking);
                const level = isMe ? localLevel : telemetry?.level ?? 0;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border ${
                      isSpeaking
                        ? 'bg-emerald-500/10 border-emerald-400/50 text-white'
                        : 'bg-[#0F172A]/80 border-white/5 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num text-[10px] font-bold text-amber-400 shrink-0">
                        J{p.slot}
                      </span>
                      <span className="truncate font-medium">
                        {p.name}
                        {isMe ? ' (Vous)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isParticipantInVoice ? (
                        <>
                          {!isMuted && <AudioBars level={level} active={isSpeaking} />}
                          {isMuted ? (
                            <MicOff className="w-3.5 h-3.5 text-rose-400" />
                          ) : (
                            <Mic
                              className={`w-3.5 h-3.5 ${
                                isSpeaking ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            />
                          )}
                        </>
                      ) : (
                        <span className="text-[10px] text-slate-500">Hors vocal</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Room Chat Section */}
          <div className="p-3 h-36 overflow-y-auto space-y-2 text-xs">
            {(!room.chat || room.chat.length === 0) && (
              <div className="text-slate-500 text-center py-6">Aucun message pour l&apos;instant.</div>
            )}
            {room.chat?.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-2.5 py-1.5 ${
                  m.senderId === playerId ? 'bg-amber-500/20 text-amber-100 ml-4' : 'bg-[#0F172A] text-slate-200 mr-4'
                }`}
              >
                <div className="text-[10px] font-semibold text-slate-400">{m.senderName}</div>
                <div>{m.text}</div>
              </div>
            ))}
          </div>

          <div className="px-2.5 pb-2 flex flex-wrap gap-1">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => handleSend(phrase)}
                className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[10px] text-slate-300 cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(text);
            }}
            className="p-2 border-t border-white/10 flex gap-1.5"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message..."
              maxLength={100}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0F172A] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="p-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
              aria-label="Envoyer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
