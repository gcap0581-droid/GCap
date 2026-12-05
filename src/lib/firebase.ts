import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  setLogLevel,
  type Firestore,
} from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth';
import firebaseAppletConfig from '../../firebase-applet-config.json';

try {
  setLogLevel('silent');
} catch {}

const firebaseConfig = {
  apiKey: firebaseAppletConfig.apiKey,
  authDomain: firebaseAppletConfig.authDomain,
  projectId: firebaseAppletConfig.projectId,
  storageBucket: firebaseAppletConfig.storageBucket,
  messagingSenderId: firebaseAppletConfig.messagingSenderId,
  appId: firebaseAppletConfig.appId,
};

export const FIRESTORE_DATABASE_ID =
  firebaseAppletConfig.firestoreDatabaseId ||
  'ai-studio-gcap-978eb8da-bbb3-4e61-9f93-28b174b28c91';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;
let connectionTested = false;

export async function testFirestoreConnection(instance?: Firestore | null): Promise<boolean> {
  const targetDb = instance || getFirestoreDb();
  if (!targetDb) return false;
  try {
    await getDocFromServer(doc(targetDb, 'gcap_database', 'metadata'));
    connectionTested = true;
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.log('[Firebase] Client offline mode active.');
    }
    return false;
  }
}

export function getFirebaseApp(): FirebaseApp | null {
  try {
    if (!cachedApp) {
      cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    }
    return cachedApp;
  } catch (err) {
    console.log('[Firebase] App initialization error:', err);
    return null;
  }
}

export function getFirestoreDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  try {
    const app = getFirebaseApp();
    if (!app) return null;

    try {
      setLogLevel('silent');
    } catch {}

    try {
      cachedDb = initializeFirestore(
        app,
        { experimentalAutoDetectLongPolling: true },
        FIRESTORE_DATABASE_ID
      );
    } catch {
      cachedDb = getFirestore(app, FIRESTORE_DATABASE_ID);
    }

    if (typeof window !== 'undefined' && !connectionTested) {
      connectionTested = true;
      testFirestoreConnection(cachedDb).catch(() => {});
    }
    return cachedDb;
  } catch (err) {
    console.log('[Firebase] Firestore initialization error:', err);
    return null;
  }
}

export function getFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  try {
    const app = getFirebaseApp();
    if (!app) return null;
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch (err) {
    console.log('[Firebase] Auth initialization error:', err);
    return null;
  }
}

export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    const instance = getFirestoreDb();
    if (!instance) return undefined;
    const val = (instance as any)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});

export const auth = new Proxy({} as Auth, {
  get(_target, prop) {
    const instance = getFirebaseAuth();
    if (!instance) return undefined;
    const val = (instance as any)[prop];
    return typeof val === 'function' ? val.bind(instance) : val;
  },
});
