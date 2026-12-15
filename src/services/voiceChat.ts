import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../config/firebase';

export type VoiceConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface VoicePeerDoc {
  id: string;
  name: string;
  slot: number;
  muted: boolean;
  sessionNonce: string;
  joinedAt: number;
}

export interface PeerAudioTelemetry {
  speaking: boolean;
  level: number;
  connectionState: RTCPeerConnectionState;
}

interface VoiceCallDoc {
  callerId: string;
  calleeId: string;
  sessionKey: string;
  offer?: { type: RTCSdpType; sdp: string } | null;
  answer?: { type: RTCSdpType; sdp: string } | null;
  updatedAt: number;
}

interface VoiceCandidateDoc {
  fromId: string;
  sessionKey: string;
  candidate: RTCIceCandidateInit;
  createdAt: number;
}

interface PeerConnectionEntry {
  remoteId: string;
  pairId: string;
  sessionKey: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  remoteStream: MediaStream | null;
  analyser: AnalyserNode | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  unsubCall: Unsubscribe;
  unsubCandidates: Unsubscribe;
  appliedOfferSdp: string | null;
  appliedAnswerSdp: string | null;
  appliedCandidateIds: Set<string>;
  pendingIce: RTCIceCandidateInit[];
  remoteDescSet: boolean;
  disposed: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function mapMicErrorToFrench(err: unknown): string {
  const name = err instanceof DOMException ? err.name : err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Accès au micro refusé. Autorisez le microphone dans les réglages du navigateur.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Aucun microphone détecté sur cet appareil.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Le microphone est déjà utilisé par une autre application.';
  }
  if (name === 'SecurityError') {
    return 'Le vocal nécessite une connexion sécurisée (HTTPS).';
  }
  if (msg) return msg;
  return 'Impossible de démarrer le chat vocal.';
}

function measureAnalyserLevel(analyser: AnalyserNode | null, buffer: Uint8Array<ArrayBuffer>): number {
  if (!analyser) return 0;
  analyser.getByteTimeDomainData(buffer);
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    const normalized = (buffer[i] - 128) / 128;
    sumSq += normalized * normalized;
  }
  const rms = Math.sqrt(sumSq / buffer.length);
  return Math.min(1, rms * 3.5);
}

export function subscribeToVoicePeers(
  roomCode: string,
  onPeers: (peers: VoicePeerDoc[]) => void
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services || !roomCode) return () => {};

  return onSnapshot(
    collection(services.db, 'rooms', roomCode, 'voicePeers'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as VoicePeerDoc)
        .filter((p) => Boolean(p?.id))
        .sort((a, b) => a.slot - b.slot);
      onPeers(list);
    },
    () => {
      // Ignore transient listener errors if rules aren't deployed yet
    }
  );
}

interface UseRoomVoiceChatParams {
  roomCode: string;
  playerId: string;
  playerName: string;
  playerSlot: number;
}

export function useRoomVoiceChat({
  roomCode,
  playerId,
  playerName,
  playerSlot,
}: UseRoomVoiceChatParams) {
  const [status, setStatus] = useState<VoiceConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [localLevel, setLocalLevel] = useState(0);
  const [voicePeers, setVoicePeers] = useState<VoicePeerDoc[]>([]);
  const [peerTelemetry, setPeerTelemetry] = useState<Record<string, PeerAudioTelemetry>>({});

  const statusRef = useRef<VoiceConnectionStatus>('idle');
  const mutedRef = useRef(false);
  const deafenedRef = useRef(false);
  const sessionNonceRef = useRef<string>('');
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const localAnalyserRef = useRef<AnalyserNode | null>(null);
  const localSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const peerEntriesRef = useRef<Map<string, PeerConnectionEntry>>(new Map());
  const telemetryIntervalRef = useRef<number | null>(null);
  const activeRoomRef = useRef(roomCode);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    deafenedRef.current = deafened;
    peerEntriesRef.current.forEach((entry) => {
      entry.audioEl.muted = deafened;
    });
  }, [deafened]);

  useEffect(() => {
    activeRoomRef.current = roomCode;
  }, [roomCode]);

  const disposePeerEntry = useCallback((entry: PeerConnectionEntry) => {
    entry.disposed = true;
    try {
      entry.unsubCall();
    } catch {
      // ignore
    }
    try {
      entry.unsubCandidates();
    } catch {
      // ignore
    }
    try {
      entry.sourceNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      entry.audioEl.pause();
      entry.audioEl.srcObject = null;
    } catch {
      // ignore
    }
    try {
      entry.pc.close();
    } catch {
      // ignore
    }
  }, []);

  const cleanupLocalMedia = useCallback(async () => {
    if (telemetryIntervalRef.current !== null) {
      window.clearInterval(telemetryIntervalRef.current);
      telemetryIntervalRef.current = null;
    }

    peerEntriesRef.current.forEach((entry) => disposePeerEntry(entry));
    peerEntriesRef.current.clear();

    try {
      localSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    localSourceRef.current = null;
    localAnalyserRef.current = null;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (audioCtxRef.current) {
      try {
        await audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }

    setLocalSpeaking(false);
    setLocalLevel(0);
    setPeerTelemetry({});

    const services = getFirebaseServices();
    if (services && activeRoomRef.current && playerId) {
      try {
        await deleteDoc(doc(services.db, 'rooms', activeRoomRef.current, 'voicePeers', playerId));
      } catch {
        // ignore cleanup failure
      }
    }
  }, [disposePeerEntry, playerId]);

  const createPeerEntry = useCallback(
    (remotePeer: VoicePeerDoc): PeerConnectionEntry | null => {
      const services = getFirebaseServices();
      const localStream = localStreamRef.current;
      const localNonce = sessionNonceRef.current;
      if (!services || !localStream || !localNonce) return null;

      const isCaller = playerId < remotePeer.id;
      const pairId = isCaller ? `${playerId}__${remotePeer.id}` : `${remotePeer.id}__${playerId}`;
      const sessionKey = isCaller
        ? `${localNonce}__${remotePeer.sessionNonce}`
        : `${remotePeer.sessionNonce}__${localNonce}`;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      localStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.muted = deafenedRef.current;

      const entry: PeerConnectionEntry = {
        remoteId: remotePeer.id,
        pairId,
        sessionKey,
        pc,
        audioEl,
        remoteStream: null,
        analyser: null,
        sourceNode: null,
        unsubCall: () => {},
        unsubCandidates: () => {},
        appliedOfferSdp: null,
        appliedAnswerSdp: null,
        appliedCandidateIds: new Set(),
        pendingIce: [],
        remoteDescSet: false,
        disposed: false,
      };

      const callDocRef = doc(services.db, 'rooms', roomCode, 'voiceCalls', pairId);
      const candidatesColRef = collection(services.db, 'rooms', roomCode, 'voiceCalls', pairId, 'candidates');

      pc.ontrack = (event) => {
        if (entry.disposed) return;
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        if (entry.remoteStream !== stream) {
          entry.remoteStream = stream;
          audioEl.srcObject = stream;
          audioEl.muted = deafenedRef.current;
          audioEl.play().catch(() => {
            // Autoplay fallback handled on next click
          });

          const ctx = audioCtxRef.current;
          if (ctx) {
            try {
              entry.sourceNode?.disconnect();
              const source = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              source.connect(analyser);
              entry.sourceNode = source;
              entry.analyser = analyser;
            } catch {
              // ignore analyser attach error
            }
          }
        }
      };

      pc.onicecandidate = (event) => {
        if (entry.disposed || !event.candidate) return;
        const payload: VoiceCandidateDoc = {
          fromId: playerId,
          sessionKey,
          candidate: event.candidate.toJSON(),
          createdAt: Date.now(),
        };
        addDoc(candidatesColRef, payload).catch(() => {
          // ignore ICE write error
        });
      };

      pc.onconnectionstatechange = () => {
        if (entry.disposed) return;
        setPeerTelemetry((prev) => ({
          ...prev,
          [remotePeer.id]: {
            speaking: prev[remotePeer.id]?.speaking ?? false,
            level: prev[remotePeer.id]?.level ?? 0,
            connectionState: pc.connectionState,
          },
        }));
      };

      const flushPendingIce = async () => {
        if (entry.disposed || !entry.remoteDescSet) return;
        const queue = [...entry.pendingIce];
        entry.pendingIce = [];
        for (const cand of queue) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // ignore bad candidate
          }
        }
      };

      entry.unsubCall = onSnapshot(callDocRef, async (snap) => {
        if (entry.disposed || !snap.exists()) return;
        const data = snap.data() as VoiceCallDoc;
        if (data.sessionKey !== sessionKey) return;

        if (isCaller) {
          if (data.answer?.sdp && entry.appliedAnswerSdp !== data.answer.sdp) {
            entry.appliedAnswerSdp = data.answer.sdp;
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
              entry.remoteDescSet = true;
              await flushPendingIce();
            } catch {
              // ignore duplicate answer application
            }
          }
        } else if (data.offer?.sdp && entry.appliedOfferSdp !== data.offer.sdp) {
          entry.appliedOfferSdp = data.offer.sdp;
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
            entry.remoteDescSet = true;
            await flushPendingIce();
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (!entry.disposed) {
              await updateDoc(callDocRef, {
                answer: { type: answer.type, sdp: answer.sdp ?? '' },
                updatedAt: Date.now(),
              });
            }
          } catch {
            // ignore offer handling error
          }
        }
      });

      entry.unsubCandidates = onSnapshot(candidatesColRef, async (snap) => {
        if (entry.disposed) return;
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          const d = change.doc;
          if (entry.appliedCandidateIds.has(d.id)) continue;
          const data = d.data() as VoiceCandidateDoc;
          if (data.sessionKey !== sessionKey || data.fromId !== remotePeer.id) continue;

          entry.appliedCandidateIds.add(d.id);
          if (entry.remoteDescSet) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } catch {
              // ignore candidate error
            }
          } else {
            entry.pendingIce.push(data.candidate);
          }
        }
      });

      if (isCaller) {
        (async () => {
          try {
            const offer = await pc.createOffer({ offerToReceiveAudio: true });
            if (entry.disposed) return;
            await pc.setLocalDescription(offer);
            if (entry.disposed) return;
            const docPayload: VoiceCallDoc = {
              callerId: playerId,
              calleeId: remotePeer.id,
              sessionKey,
              offer: { type: offer.type, sdp: offer.sdp ?? '' },
              answer: null,
              updatedAt: Date.now(),
            };
            await setDoc(callDocRef, docPayload);
          } catch {
            // ignore if disposed mid-offer
          }
        })();
      }

      return entry;
    },
    [playerId, roomCode]
  );

  // Passive subscription to all peers in voice chat for this room
  useEffect(() => {
    if (!roomCode || !isFirebaseConfigured()) return;
    const unsub = subscribeToVoicePeers(roomCode, setVoicePeers);
    return () => unsub();
  }, [roomCode]);

  // Synchronize WebRTC connections whenever voicePeers changes while we are connected
  useEffect(() => {
    if (status !== 'connected' && status !== 'connecting') return;
    if (!localStreamRef.current || !sessionNonceRef.current) return;

    const others = voicePeers.filter((p) => p.id !== playerId);
    const otherById = new Map(others.map((p) => [p.id, p]));

    // Close removed peers or peers whose sessionNonce changed
    peerEntriesRef.current.forEach((entry, remoteId) => {
      const remotePeer = otherById.get(remoteId);
      if (!remotePeer) {
        disposePeerEntry(entry);
        peerEntriesRef.current.delete(remoteId);
        return;
      }
      const isCaller = playerId < remoteId;
      const expectedSessionKey = isCaller
        ? `${sessionNonceRef.current}__${remotePeer.sessionNonce}`
        : `${remotePeer.sessionNonce}__${sessionNonceRef.current}`;

      if (entry.sessionKey !== expectedSessionKey) {
        disposePeerEntry(entry);
        peerEntriesRef.current.delete(remoteId);
      }
    });

    // Establish connections with any new remote peers
    for (const remotePeer of others) {
      if (!peerEntriesRef.current.has(remotePeer.id)) {
        const created = createPeerEntry(remotePeer);
        if (created) {
          peerEntriesRef.current.set(remotePeer.id, created);
        }
      }
    }
  }, [voicePeers, status, playerId, createPeerEntry, disposePeerEntry]);

  const joinVoice = useCallback(async () => {
    if (statusRef.current === 'connecting' || statusRef.current === 'connected') return;

    if (!isFirebaseConfigured()) {
      setError('Firebase doit être configuré pour utiliser le vocal en direct.');
      setStatus('error');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Votre navigateur ou connexion ne permet pas l’accès au microphone.');
      setStatus('error');
      return;
    }

    setError(null);
    setStatus('connecting');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const services = getFirebaseServices();
      if (!services) {
        stream.getTracks().forEach((t) => t.stop());
        throw new Error('Firebase indisponible.');
      }

      localStreamRef.current = stream;
      mutedRef.current = false;
      setMuted(false);

      const nonce = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      sessionNonceRef.current = nonce;

      const AudioCtx = getAudioContextConstructor();
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          localSourceRef.current = source;
          localAnalyserRef.current = analyser;
        } catch {
          // Speaking level metering is optional if AudioContext is blocked
        }
      }

      const peerDoc: VoicePeerDoc = {
        id: playerId,
        name: (playerName || `J${playerSlot}`).slice(0, 32),
        slot: playerSlot,
        muted: false,
        sessionNonce: nonce,
        joinedAt: Date.now(),
      };
      await setDoc(doc(services.db, 'rooms', roomCode, 'voicePeers', playerId), peerDoc);

      const sampleBuffer = new Uint8Array(new ArrayBuffer(128));
      telemetryIntervalRef.current = window.setInterval(() => {
        const micLevel = mutedRef.current
          ? 0
          : measureAnalyserLevel(localAnalyserRef.current, sampleBuffer);
        setLocalLevel(micLevel);
        setLocalSpeaking(!mutedRef.current && micLevel > 0.08);

        const nextRemote: Record<string, PeerAudioTelemetry> = {};
        peerEntriesRef.current.forEach((entry, remoteId) => {
          const remoteLevel = deafenedRef.current
            ? 0
            : measureAnalyserLevel(entry.analyser, sampleBuffer);
          nextRemote[remoteId] = {
            level: remoteLevel,
            speaking: remoteLevel > 0.08,
            connectionState: entry.pc.connectionState,
          };
        });
        setPeerTelemetry(nextRemote);
      }, 120);

      setStatus('connected');
    } catch (err) {
      await cleanupLocalMedia();
      setError(mapMicErrorToFrench(err));
      setStatus('error');
    }
  }, [cleanupLocalMedia, playerId, playerName, playerSlot, roomCode]);

  const leaveVoice = useCallback(async () => {
    sessionNonceRef.current = '';
    setStatus('idle');
    setError(null);
    await cleanupLocalMedia();
  }, [cleanupLocalMedia]);

  const toggleMute = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !mutedRef.current;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    if (nextMuted) {
      setLocalSpeaking(false);
      setLocalLevel(0);
    }

    const services = getFirebaseServices();
    if (services && roomCode && playerId) {
      try {
        await updateDoc(doc(services.db, 'rooms', roomCode, 'voicePeers', playerId), {
          muted: nextMuted,
        });
      } catch {
        // ignore
      }
    }
  }, [playerId, roomCode]);

  const toggleDeafen = useCallback(() => {
    setDeafened((prev) => !prev);
  }, []);

  const retryRemoteAudioPlayback = useCallback(() => {
    peerEntriesRef.current.forEach((entry) => {
      if (entry.audioEl.paused && entry.remoteStream) {
        entry.audioEl.play().catch(() => {});
      }
    });
  }, []);

  // Ensure clean disconnect on unmount or browser tab close
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (statusRef.current === 'connected' || statusRef.current === 'connecting') {
        cleanupLocalMedia().catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cleanupLocalMedia().catch(() => {});
    };
  }, [cleanupLocalMedia]);

  return {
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
  };
}
