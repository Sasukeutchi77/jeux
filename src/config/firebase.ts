import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';

/**
 * CONFIGURATION FIREBASE
 * Option 1 : Définissez les variables VITE_FIREBASE_* dans votre fichier .env
 * Option 2 : Remplissez directement l'objet MANUAL_FIREBASE_CONFIG ci-dessous.
 */
const MANUAL_FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
  firestoreDatabaseId: '',
};

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || MANUAL_FIREBASE_CONFIG.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || MANUAL_FIREBASE_CONFIG.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || MANUAL_FIREBASE_CONFIG.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || MANUAL_FIREBASE_CONFIG.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || MANUAL_FIREBASE_CONFIG.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || MANUAL_FIREBASE_CONFIG.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID || MANUAL_FIREBASE_CONFIG.firestoreDatabaseId,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let connectionChecked = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance?.currentUser?.uid ?? null,
      email: authInstance?.currentUser?.email ?? null,
      emailVerified: authInstance?.currentUser?.emailVerified ?? null,
      isAnonymous: authInstance?.currentUser?.isAnonymous ?? null,
      tenantId: authInstance?.currentUser?.tenantId ?? null,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFirebaseServices(): { app: FirebaseApp; db: Firestore; auth: Auth } | null {
  if (!isFirebaseConfigured()) return null;

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    dbInstance = firebaseConfig.firestoreDatabaseId
      ? getFirestore(appInstance, firebaseConfig.firestoreDatabaseId)
      : getFirestore(appInstance);
    authInstance = getAuth(appInstance);

    if (!connectionChecked && dbInstance) {
      connectionChecked = true;
      getDocFromServer(doc(dbInstance, 'test', 'connection')).catch((error) => {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Vérifiez votre configuration Firebase : client hors ligne.');
        }
      });
    }
  }

  return { app: appInstance, db: dbInstance!, auth: authInstance! };
}

export async function ensurePlayerAuth(): Promise<string> {
  const localId = getLocalPlayerId();
  const services = getFirebaseServices();
  if (!services) return localId;

  if (!services.auth.currentUser) {
    try {
      const cred = await signInAnonymously(services.auth);
      return cred.user.uid;
    } catch {
      // Fallback to persistent local player ID if Anonymous Auth is disabled in user's console
      return localId;
    }
  }
  return services.auth.currentUser.uid;
}

const PLAYER_ID_KEY = 'ludosalon_player_id';
const PLAYER_PSEUDO_KEY = 'ludosalon_player_pseudo';

export function getLocalPlayerId(): string {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedPseudo(): string {
  try {
    return localStorage.getItem(PLAYER_PSEUDO_KEY) || 'Joueur';
  } catch {
    return 'Joueur';
  }
}

export function savePseudo(pseudo: string): void {
  try {
    localStorage.setItem(PLAYER_PSEUDO_KEY, pseudo.trim().slice(0, 18) || 'Joueur');
  } catch {
    // ignore
  }
}
