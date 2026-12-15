import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ensurePlayerAuth,
  getFirebaseServices,
  handleFirestoreError,
  OperationType,
} from '../config/firebase';
import type { GameId } from '../types/games';

export interface RoomPlayer {
  id: string;
  name: string;
  slot: 1 | 2 | 3 | 4;
}

export interface RoomChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
}

export interface OnlineRoom {
  code: string;
  gameId: GameId;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  hostId: string;
  players: RoomPlayer[];
  turn: number;
  winnerSlot: number | null;
  stateJson: string;
  chat: RoomChatMsg[];
  createdAt: number;
  updatedAt: number;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export async function createOnlineRoom<T>(
  gameId: GameId,
  hostName: string,
  initialState: T,
  maxPlayers: number = 2
): Promise<{ room: OnlineRoom; playerId: string; mySlot: 1 | 2 | 3 | 4 }> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase n’est pas encore configuré.');
  }

  const playerId = await ensurePlayerAuth();
  const code = generateRoomCode();
  const path = `rooms/${code}`;
  const now = Date.now();

  const room: OnlineRoom = {
    code,
    gameId,
    status: 'waiting',
    maxPlayers,
    hostId: playerId,
    players: [{ id: playerId, name: hostName.trim().slice(0, 18) || 'Hôte', slot: 1 }],
    turn: 1,
    winnerSlot: null,
    stateJson: JSON.stringify(initialState),
    chat: [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(services.db, 'rooms', code), room);
    return { room, playerId, mySlot: 1 };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinOnlineRoom(
  rawCode: string,
  guestName: string
): Promise<{ room: OnlineRoom; playerId: string; mySlot: 1 | 2 | 3 | 4 }> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase n’est pas encore configuré.');
  }

  const code = rawCode.trim().toUpperCase();
  const path = `rooms/${code}`;
  const playerId = await ensurePlayerAuth();

  let snap;
  try {
    snap = await getDoc(doc(services.db, 'rooms', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error(`Salle "${code}" introuvable.`);
  }

  const room = snap.data() as OnlineRoom;
  const existing = room.players.find((p) => p.id === playerId);
  if (existing) {
    return { room, playerId, mySlot: existing.slot };
  }

  if (room.players.length >= room.maxPlayers) {
    throw new Error('Cette salle est déjà complète.');
  }

  const nextSlot = (room.players.length + 1) as 1 | 2 | 3 | 4;
  const updatedPlayers: RoomPlayer[] = [
    ...room.players,
    { id: playerId, name: guestName.trim().slice(0, 18) || `Joueur ${nextSlot}`, slot: nextSlot },
  ];

  const nextStatus: OnlineRoom['status'] =
    updatedPlayers.length >= room.maxPlayers ? 'playing' : room.status;

  try {
    await updateDoc(doc(services.db, 'rooms', code), {
      players: updatedPlayers,
      status: nextStatus,
      updatedAt: Date.now(),
    });
    return {
      room: { ...room, players: updatedPlayers, status: nextStatus },
      playerId,
      mySlot: nextSlot,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function startOnlineRoom(code: string): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(services.db, 'rooms', code), {
      status: 'playing',
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushOnlineMove<T>(
  code: string,
  nextState: T,
  nextTurn: number,
  winnerSlot: number | null = null
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(services.db, 'rooms', code), {
      stateJson: JSON.stringify(nextState),
      turn: nextTurn,
      winnerSlot,
      status: winnerSlot !== null ? 'finished' : 'playing',
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function restartOnlineRoom<T>(code: string, initialState: T): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(services.db, 'rooms', code), {
      stateJson: JSON.stringify(initialState),
      turn: 1,
      winnerSlot: null,
      status: 'playing',
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function sendRoomChat(
  code: string,
  currentChat: RoomChatMsg[],
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  const trimmed = text.trim().slice(0, 120);
  if (!trimmed) return;
  const path = `rooms/${code}`;
  const msg: RoomChatMsg = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    senderId,
    senderName,
    text: trimmed,
    createdAt: Date.now(),
  };
  const nextChat = [...currentChat, msg].slice(-25);
  try {
    await updateDoc(doc(services.db, 'rooms', code), {
      chat: nextChat,
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listWaitingRooms(gameId?: GameId): Promise<OnlineRoom[]> {
  const services = getFirebaseServices();
  if (!services) return [];
  const path = 'rooms';
  try {
    const q = gameId
      ? query(
          collection(services.db, 'rooms'),
          where('status', '==', 'waiting'),
          where('gameId', '==', gameId),
          limit(10)
        )
      : query(collection(services.db, 'rooms'), where('status', '==', 'waiting'), limit(12));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OnlineRoom);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeToRoom(
  code: string,
  onRoom: (room: OnlineRoom) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) {
    return () => {};
  }
  const path = `rooms/${code}`;
  return onSnapshot(
    doc(services.db, 'rooms', code),
    (snap) => {
      if (snap.exists()) {
        onRoom(snap.data() as OnlineRoom);
      }
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    }
  );
}
