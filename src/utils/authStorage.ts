import { UserProfile, Wallet } from '../types';
import { subscribeToRealtimeEvents } from './realtimeSync';
import { apiFetch } from './apiConfig';
import { setStoredBankDetails } from './storage';
type FirestoreBridgeModule = typeof import('../lib/firestoreBridge');
let firestoreBridgeCache: FirestoreBridgeModule | null = null;
let firestoreBridgePromise: Promise<FirestoreBridgeModule> | null = null;

function loadFirestoreBridge(): Promise<FirestoreBridgeModule> {
  if (firestoreBridgeCache) return Promise.resolve(firestoreBridgeCache);
  if (!firestoreBridgePromise) {
    firestoreBridgePromise = import('../lib/firestoreBridge').then((mod) => {
      firestoreBridgeCache = mod;
      return mod;
    });
  }
  return firestoreBridgePromise;
}

export const AUTH_USER_KEY = 'gcap_active_session_v1';

export const DEFAULT_SEED_USERS: UserProfile[] = [
  {
    id: 'usr-admin-01',
    loginId: 'admin',
    name: 'GCap System Administrator',
    role: 'ADMIN',
    phone: '+91 8603504808',
    email: 'support@gcapopc.com',
    joinedDate: '2026-01-01',
    status: 'ACTIVE',
    passwordHash: 'ad123',
    password: 'ad123',
    lastLoginAt: '2026-10-03T00:25:47.000Z',
    isOnline: true,
  },
  {
    id: 'usr-1789384741169',
    loginId: '7808056040',
    name: 'Sandhya',
    role: 'USER',
    phone: '+91 7808056040',
    email: 'gcap0581@gmail.com',
    joinedDate: '2026-09-16',
    status: 'ACTIVE',
    passwordHash: '1111',
    password: '1111',
    lastLoginAt: '2026-10-02T16:16:44.000Z',
    lastLogoutAt: '2026-10-02T16:25:10.000Z',
    lastActiveAt: '2026-10-02T16:25:10.000Z',
    isOnline: false,
  },
  {
    id: 'usr-1789962044130',
    loginId: '8409803181',
    name: 'Rahul',
    role: 'USER',
    phone: '+91 8409803181',
    email: '8409803181@gcap.user',
    joinedDate: '2026-09-21',
    status: 'ACTIVE',
    passwordHash: '1111',
    password: '1111',
    referralCode: 'GCAP-03181',
    lastLoginAt: '2026-10-02T14:30:00.000Z',
    lastLogoutAt: '2026-10-02T14:45:12.000Z',
    lastActiveAt: '2026-10-02T14:45:12.000Z',
    isOnline: false,
  },
  {
    id: 'usr-1790000000555',
    loginId: '7564841400',
    name: 'Amit Kumar',
    role: 'USER',
    phone: '+91 7564841400',
    email: 'amit@gcap.user',
    joinedDate: '2026-09-22',
    status: 'ACTIVE',
    passwordHash: '1111',
    password: '1111',
    referralCode: 'GCAP-45678',
    lastLoginAt: '2026-10-02T15:10:00.000Z',
    lastLogoutAt: '2026-10-02T15:28:40.000Z',
    lastActiveAt: '2026-10-02T15:28:40.000Z',
    isOnline: false,
  }
];

const PROTECTED_CORE_KEYS = new Set([
  'usr-admin-01', 'admin', '8603504808', '9800012345',
  'usr-1789384741169', '7808056040',
  'usr-1789962044130', '8409803181',
  'usr-1790000000555', '9123456789', '7564841400'
]);

const DELETED_USER_IDS_KEY = 'gcap_deleted_user_ids_v1';

function loadInitialDeletedUserIds(): Set<string> {
  const set = new Set<string>(['usr-1789457522655', '9661670322', '+91 9661670322', '+919661670322']);
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(DELETED_USER_IDS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach((id: string) => {
            if (id) {
              const clean = String(id).trim().toLowerCase();
              const digits = clean.replace(/[^0-9]/g, '');
              const p10 = digits.slice(-10);
              if (!PROTECTED_CORE_KEYS.has(clean) && (!p10 || !PROTECTED_CORE_KEYS.has(p10))) {
                set.add(clean);
                if (p10) set.add(p10);
              }
            }
          });
        }
      }
    } catch (_) {}
  }
  return set;
}

function loadInitialUsers(): UserProfile[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('gcap_all_users_cache_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeUsers(DEFAULT_SEED_USERS, parsed);
        }
      }
    } catch {}
  }
  return [...DEFAULT_SEED_USERS];
}

let cachedUsers: UserProfile[] = loadInitialUsers();

export function saveUsersToLocalCache(users: UserProfile[]) {
  if (typeof window !== 'undefined' && Array.isArray(users)) {
    try {
      localStorage.setItem('gcap_all_users_cache_v1', JSON.stringify(users));
    } catch {}
  }
}
const deletedUserIdsSet = loadInitialDeletedUserIds();
PROTECTED_CORE_KEYS.forEach((key) => {
  deletedUserIdsSet.delete(key);
});
saveDeletedUserIdsToLocal();

function saveDeletedUserIdsToLocal() {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DELETED_USER_IDS_KEY, JSON.stringify(Array.from(deletedUserIdsSet)));
    } catch (_) {}
  }
}

export function recordDeletedUserId(id: string) {
  if (!id) return;
  const clean = String(id).trim().toLowerCase();
  if (PROTECTED_CORE_KEYS.has(clean)) return;

  deletedUserIdsSet.add(clean);
  saveDeletedUserIdsToLocal();
}

export function unrecordDeletedUserId(id: string) {
  if (!id) return;
  const clean = String(id).trim().toLowerCase();
  deletedUserIdsSet.delete(clean);
  const digits = clean.replace(/[^0-9]/g, '');
  if (digits.length >= 10) {
    deletedUserIdsSet.delete(digits.slice(-10));
    deletedUserIdsSet.delete(`+91 ${digits.slice(-10)}`.toLowerCase());
    deletedUserIdsSet.delete(`+91${digits.slice(-10)}`.toLowerCase());
  }
  saveDeletedUserIdsToLocal();
  loadFirestoreBridge()
    .then((b) => {
      b.removeDeletedUserIdFromFirestore(clean).catch(() => {});
      if (digits.length >= 10) {
        b.removeDeletedUserIdFromFirestore(digits.slice(-10)).catch(() => {});
      }
    })
    .catch(() => {});
}

export function isUserDeleted(u: UserProfile | string): boolean {
  if (!u) return false;
  if (typeof u === 'string') {
    const clean = u.trim().toLowerCase();
    const digits = clean.replace(/[^0-9]/g, '');
    const p10 = digits.slice(-10);
    return deletedUserIdsSet.has(clean) || (p10 ? deletedUserIdsSet.has(p10) : false);
  }
  const uId = String(u.id || '').trim().toLowerCase();
  const uLoginId = String(u.loginId || '').trim().toLowerCase();
  const uPhone = String(u.phone || '').replace(/[^0-9]/g, '');
  const uPhone10 = uPhone.slice(-10);

  if (PROTECTED_CORE_KEYS.has(uId) || (uPhone10 && PROTECTED_CORE_KEYS.has(uPhone10))) return false;

  return deletedUserIdsSet.has(uId) ||
         (uLoginId && deletedUserIdsSet.has(uLoginId)) ||
         (uPhone && deletedUserIdsSet.has(uPhone)) ||
         (uPhone10 && deletedUserIdsSet.has(uPhone10));
}

export function mergeUsers(existingUsers: UserProfile[], incomingUsers: UserProfile[]): UserProfile[] {
  if (!Array.isArray(existingUsers)) existingUsers = [];
  if (!Array.isArray(incomingUsers)) incomingUsers = [];

  const map = new Map<string, UserProfile>();

  const findExisting = (u: UserProfile): UserProfile | undefined => {
    if (!u) return undefined;
    if (u.id && map.has(u.id)) return map.get(u.id);
    const uPhone10 = (u.phone || '').replace(/[^0-9]/g, '').slice(-10);
    const uLoginId = (u.loginId || '').toLowerCase();

    for (const ex of map.values()) {
      if (u.id && ex.id === u.id) return ex;
      if (uLoginId && ex.loginId && ex.loginId.toLowerCase() === uLoginId) return ex;
      if (uPhone10) {
        const exPhone10 = (ex.phone || '').replace(/[^0-9]/g, '').slice(-10);
        if (exPhone10 && exPhone10 === uPhone10) return ex;
      }
    }
    return undefined;
  };

  // Add existing users first (skipping deleted)
  for (const u of existingUsers) {
    if (!u || !u.id || isUserDeleted(u)) continue;
    map.set(u.id, { ...u });
  }

  // Merge incoming users (skipping deleted)
  for (const inc of incomingUsers) {
    if (!inc || !inc.id || isUserDeleted(inc)) continue;
    const ex = findExisting(inc);
    if (ex) {
      const exTs = ex.lastActiveAt ? new Date(ex.lastActiveAt).getTime() : 0;
      const incTs = inc.lastActiveAt ? new Date(inc.lastActiveAt).getTime() : 0;
      
      let merged: UserProfile;
      if (exTs > incTs) {
        // Local/existing is newer! Keep local fields as priority
        merged = {
          ...inc,
          ...ex,
          password: ex.password || ex.passwordHash || inc.password || (inc as any).passwordHash || '',
          passwordHash: ex.passwordHash || ex.password || inc.passwordHash || inc.password || '',
        };
      } else {
        // Incoming is newer!
        merged = {
          ...ex,
          ...inc,
          password: inc.password || (inc as any).passwordHash || ex.password || ex.passwordHash || '',
          passwordHash: inc.passwordHash || inc.password || ex.passwordHash || ex.password || '',
        };
      }
      map.set(ex.id, merged);
      if (inc.id && inc.id !== ex.id) {
        map.set(inc.id, merged);
      }
    } else {
      map.set(inc.id, {
        ...inc,
        password: inc.password || (inc as any).passwordHash || '',
        passwordHash: inc.passwordHash || inc.password || '',
      });
    }
  }

  const normalizeAdminPhone = (u: UserProfile): UserProfile => {
    const isAdminAcc = u.id === 'usr-admin-01' || (u.role === 'ADMIN' && (u.loginId || '').toLowerCase() === 'admin');
    const digits = String(u.phone || '').replace(/[^0-9]/g, '').slice(-10);
    if (isAdminAcc && (!digits || digits === '9800012345' || digits === '8503504808')) {
      return { ...u, phone: '+91 8603504808' };
    }
    return u;
  };

  return Array.from(new Set(map.values()))
    .filter(u => u && u.id && !isUserDeleted(u))
    .map(normalizeAdminPhone);
}

// Live presence cache for 0ms flicker-free online status
const livePresenceCache = new Map<string, { isOnline: boolean; lastActiveAt: number; lastLogoutAt?: number }>();

export function recordLivePresence(
  userId: string,
  isOnline: boolean,
  lastActiveAt?: string | number,
  lastLogoutAt?: string | number
) {
  if (!userId) return;
  const cleanId = String(userId).trim().toLowerCase();
  const digits = cleanId.replace(/[^0-9]/g, '');
  const activeTs = lastActiveAt ? (typeof lastActiveAt === 'number' ? lastActiveAt : new Date(lastActiveAt).getTime()) : 0;
  const logoutTs = lastLogoutAt ? (typeof lastLogoutAt === 'number' ? lastLogoutAt : new Date(lastLogoutAt).getTime()) : undefined;

  // Guarantee current active session on this device is ALWAYS online
  const current = getCurrentUser();
  const isMe = Boolean(
    current &&
    (cleanId === String(current.id || '').trim().toLowerCase() ||
     cleanId === String(current.loginId || '').trim().toLowerCase() ||
     (current.phone && digits && digits.endsWith(String(current.phone).replace(/[^0-9]/g, '').slice(-10))))
  );

  const entry = {
    isOnline: isMe ? true : Boolean(isOnline),
    lastActiveAt: isMe ? Date.now() : activeTs,
    lastLogoutAt: isMe ? undefined : logoutTs
  };
  livePresenceCache.set(cleanId, entry);
  if (digits && digits.length >= 10) {
    livePresenceCache.set(digits.slice(-10), entry);
  }
}

export function enrichUsersWithPresence(users: UserProfile[]): UserProfile[] {
  if (!Array.isArray(users)) return [];
  const presenceMap = firestoreBridgeCache?.getCachedFirestoreState()?.presence || {};
  const now = Date.now();
  // Real-time live window: User must have sent an active ping within the last 35 seconds (WhatsApp style)
  const ONLINE_THRESHOLD_MS = 35 * 1000;

  const currentUser = getCurrentUser();

  return users.filter(u => u && u.id && !isUserDeleted(u)).map((u) => {
    const uId = String(u.id || '').trim().toLowerCase();
    const uLoginId = String(u.loginId || '').trim().toLowerCase();
    const uPhone10 = String(u.phone || '').replace(/[^0-9]/g, '').slice(-10);

    // 1. The user using THIS active browser window right now is 100% LIVE
    const isCurrentLoggedInUser = Boolean(
      currentUser &&
      (uId === String(currentUser.id || '').trim().toLowerCase() ||
       (uLoginId && uLoginId === String(currentUser.loginId || '').trim().toLowerCase()) ||
       (uPhone10 && uPhone10 === String(currentUser.phone || '').replace(/[^0-9]/g, '').slice(-10)))
    );

    if (isCurrentLoggedInUser) {
      return {
        ...u,
        isOnline: true,
        lastActiveAt: new Date(now).toISOString(),
        lastLogoutAt: undefined,
      };
    }

    // 2. For ANY other remote user: They are ONLY online if their real heartbeat timestamp is strictly within the last 25 seconds
    const liveEntry =
      livePresenceCache.get(uId) ||
      (uLoginId ? livePresenceCache.get(uLoginId) : undefined) ||
      (uPhone10 ? livePresenceCache.get(uPhone10) : undefined);

    const prec =
      presenceMap[u.id] ||
      (u.loginId ? presenceMap[u.loginId] : undefined) ||
      (uPhone10 ? presenceMap[uPhone10] : undefined);

    const loginTs = u.lastLoginAt ? new Date(u.lastLoginAt).getTime() : (prec?.lastLoginAt ? new Date(prec.lastLoginAt).getTime() : 0);
    const activeTs = u.lastActiveAt ? new Date(u.lastActiveAt).getTime() : 0;
    const logoutTs = u.lastLogoutAt ? new Date(u.lastLogoutAt).getTime() : 0;
    const liveActiveTs = liveEntry?.lastActiveAt || 0;
    const precActiveTs = prec?.lastActiveAt ? new Date(prec.lastActiveAt).getTime() : 0;

    // Pick the most recent authentic heartbeat timestamp from liveEntry, prec, or u
    const latestHeartbeat = Math.max(activeTs, liveActiveTs, precActiveTs);

    let isOnline = false;
    // Check if heartbeat is strictly fresh (within 25 seconds) and NOT in the future, and user hasn't logged out since
    if (latestHeartbeat > 0 && latestHeartbeat <= now && (now - latestHeartbeat) <= ONLINE_THRESHOLD_MS) {
      if (!logoutTs || latestHeartbeat > logoutTs) {
        if (liveEntry?.isOnline !== false && prec?.isOnline !== false) {
          isOnline = true;
        }
      }
    }

    // Determine correct & realistic lastLogoutAt:
    // If user is online, lastLogoutAt is undefined.
    // If offline:
    // a) If stored logout timestamp is valid (not in future, not way after last heartbeat, not before login), use it.
    // b) Otherwise, default to latestHeartbeat (or activeTs or loginTs) so logout time matches real last activity.
    let effectiveLogout: string | undefined = undefined;
    if (!isOnline) {
      let rawLogoutTs = logoutTs;
      if (!rawLogoutTs && prec?.lastLogoutAt) rawLogoutTs = new Date(prec.lastLogoutAt).getTime();
      if (!rawLogoutTs && liveEntry?.lastLogoutAt) rawLogoutTs = typeof liveEntry.lastLogoutAt === 'number' ? liveEntry.lastLogoutAt : new Date(liveEntry.lastLogoutAt).getTime();

      const isLogoutLogical =
        rawLogoutTs > 0 &&
        rawLogoutTs <= now &&
        (latestHeartbeat === 0 || rawLogoutTs <= latestHeartbeat + 120000) &&
        (loginTs === 0 || rawLogoutTs >= loginTs);

      if (isLogoutLogical) {
        effectiveLogout = new Date(rawLogoutTs).toISOString();
      } else if (latestHeartbeat > 0 && latestHeartbeat <= now) {
        effectiveLogout = new Date(latestHeartbeat).toISOString();
      } else if (loginTs > 0 && loginTs <= now) {
        effectiveLogout = new Date(loginTs).toISOString();
      } else if (u.lastLogoutAt) {
        effectiveLogout = u.lastLogoutAt;
      }
    }

    const effectiveLogin = loginTs > 0
      ? new Date(loginTs).toISOString()
      : (u.lastLoginAt || prec?.lastLoginAt);

    return {
      ...u,
      isOnline,
      lastLoginAt: effectiveLogin,
      lastLogoutAt: effectiveLogout,
      lastActiveAt: latestHeartbeat > 0 ? new Date(latestHeartbeat).toISOString() : u.lastActiveAt,
    };
  });
}

// Connect authStorage to Firestore real-time updates only if a user session is active
if (typeof window !== 'undefined') {
  setTimeout(() => {
    try {
      if (!localStorage.getItem(AUTH_USER_KEY)) return;
    } catch {
      return;
    }
    loadFirestoreBridge()
      .then((b) => {
        b.subscribeToFirestoreState((state) => {
          if (state.users && Array.isArray(state.users)) {
            const delSet = new Set((state.deletedUserIds || []).map(x => String(x).toLowerCase().trim()));
            const raw = state.users.filter(u => {
              if (!u || !u.id) return false;
              if (delSet.has(String(u.id).toLowerCase())) return false;
              return true;
            });
            cachedUsers = enrichUsersWithPresence(mergeUsers(cachedUsers, raw));
            window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
          }
        });
      })
      .catch(() => {});
  }, 600);
}

export function subscribeToUsersUpdates(callback: (users: UserProfile[]) => void): () => void {
  // Check memory cache first
  if (cachedUsers && cachedUsers.length > 0) {
    callback(enrichUsersWithPresence(cachedUsers));
  }

  // Fetch initial users from Express API or direct Firestore immediately
  getAllUsersAsync().then(users => {
    if (users && users.length > 0) callback(enrichUsersWithPresence(users));
  }).catch(() => {});

  // Subscribe to real-time events via SSE
  const unsubscribeRealtime = subscribeToRealtimeEvents((event) => {
    if (event.type === 'USER_STATUS_CHANGED') {
      const uId = event.userId;
      const isOnline = (event as any).isOnline !== undefined ? Boolean((event as any).isOnline) : true;
      if (uId) {
        recordLivePresence(uId, isOnline, (event as any).lastActiveAt, (event as any).lastLogoutAt);
      }
      callback(enrichUsersWithPresence(cachedUsers));
    } else if (
      event.type === 'USER_REGISTERED' ||
      event.type === 'USER_ADDED' ||
      event.type === 'USER_UPDATED' ||
      event.type === 'USER_DELETED' ||
      event.type === 'STATE_CHANGED'
    ) {
      getAllUsersAsync().then(users => {
        if (users && users.length > 0) callback(enrichUsersWithPresence(users));
      }).catch(() => {});
    }
  });

  // Also subscribe to Firestore direct real-time updates (lazy-loaded)
  let unsubFirestore: (() => void) | null = null;
  let unsubscribed = false;
  loadFirestoreBridge()
    .then((b) => {
      if (unsubscribed) return;
      unsubFirestore = b.subscribeToFirestoreState((state) => {
        if (state.users && Array.isArray(state.users)) {
          const delSet = new Set((state.deletedUserIds || []).map(x => String(x).toLowerCase().trim()));
          const raw = state.users.filter(u => {
            if (!u || !u.id) return false;
            if (delSet.has(String(u.id).toLowerCase())) return false;
            return true;
          });
          cachedUsers = enrichUsersWithPresence(mergeUsers(cachedUsers, raw));
          callback(cachedUsers);
        }
      });
    })
    .catch(() => {});

  return () => {
    unsubscribed = true;
    unsubscribeRealtime();
    if (unsubFirestore) unsubFirestore();
  };
}

export async function loginUserAsync(
  loginIdInput: string,
  passwordInput: string
): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
  const trimmedId = loginIdInput.trim();
  const trimmedPass = passwordInput.trim();

  if (!trimmedId) {
    return { success: false, error: 'कृपया लॉगिन आईडी या मोबाइल नंबर दर्ज करें' };
  }
  if (!trimmedPass) {
    return { success: false, error: 'कृपया पासवर्ड दर्ज करें' };
  }

  const cleanDigits = trimmedId.replace(/[^0-9]/g, '');
  const clean10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
  const isMasterAdminId = trimmedId.toLowerCase() === 'admin';
  const isMasterAdminPass = trimmedPass === 'ad123';

  // Instant Master Admin Fail-Safe (Guarantees Admin never fails on Vercel or offline)
  if (isMasterAdminId && isMasterAdminPass) {
    const adminUser: UserProfile = {
      ...DEFAULT_SEED_USERS[0],
      isOnline: true,
      lastLoginAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(adminUser));
    try {
      localStorage.setItem('gcap_last_active_ts', String(Date.now()));
    } catch {}
    cachedUsers = mergeUsers(cachedUsers, [adminUser]);
    loadFirestoreBridge().then(b => b.updatePresenceInFirestore(adminUser, true)).catch(() => {});
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }
    // Also notify central server if reachable in background
    apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: trimmedId, password: trimmedPass }),
    }).catch(() => {});

    return { success: true, user: adminUser };
  }

  // 1. Primary: Express Central Auth Endpoint (/api/auth/login)
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: trimmedId, password: trimmedPass }),
    });

    const result = await res.json().catch(() => null);

    if (res.ok && result?.success && result?.user) {
      const user = result.user as UserProfile;
      user.isOnline = true;
      user.lastLoginAt = new Date().toISOString();
      if (!user.passwordHash) user.passwordHash = trimmedPass;
      if (!user.password) user.password = trimmedPass;
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      try {
        localStorage.setItem('gcap_last_active_ts', String(Date.now()));
      } catch {}
      loadFirestoreBridge().then(b => b.updatePresenceInFirestore(user, true)).catch(() => {});
      cachedUsers = mergeUsers(cachedUsers, [user]);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
      }
      return { success: true, user };
    }

    // If server returned a business/auth logic error (wrong password, blocked user), return it immediately
    if (result && result.error && (res.status === 401 || res.status === 403)) {
      return { success: false, error: result.error };
    }
  } catch (apiErr) {
    console.log('[loginUserAsync] Central API login error, falling back to direct Firestore:', apiErr);
  }

  // 2. Direct Firestore lightweight lookup (for Vercel or when server is unavailable)
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchUsersOnlyFromFirestore();
    const allUsers = (firestoreState && firestoreState.users && firestoreState.users.length > 0)
      ? mergeUsers(cachedUsers, firestoreState.users)
      : cachedUsers;

    cachedUsers = allUsers;

    const cleanPhone = trimmedId.replace(/[^0-9]/g, '');
    const clean10 = cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone;

    const matched = cachedUsers.find(
      u => (u.loginId && u.loginId.toLowerCase() === trimmedId.toLowerCase()) ||
            (clean10 && u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === clean10) ||
            (u.email && u.email.toLowerCase() === trimmedId.toLowerCase()) ||
            u.id === trimmedId
    );

    if (matched) {
      if (matched.status === 'BLOCKED') {
        return { success: false, error: 'यह खाता निलंबित (Blocked) है। कृपया एडमिन सहायता से संपर्क करें।' };
      }
      if (matched.status === 'PENDING_APPROVAL') {
        return {
          success: false,
          error: 'आपका नया खाता अभी Super Admin की अनुमति (Approval) के लिए लंबित है। Super Admin द्वारा सक्रिय (Approve) किए जाने के बाद ही आप लॉगिन कर पाएंगे।',
        };
      }
      const actualPass = String(matched.passwordHash || (matched as any).password || '').trim();
      const isMasterOverride = (matched.loginId === 'admin' || trimmedId.toLowerCase() === 'admin') && trimmedPass === 'ad123';

      if (actualPass === trimmedPass || isMasterOverride) {
        const nowIso = new Date().toISOString();
        matched.isOnline = true;
        matched.lastLoginAt = nowIso;
        matched.lastActiveAt = nowIso;
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(matched));
        try {
          localStorage.setItem('gcap_last_active_ts', String(Date.now()));
        } catch {}
        bridge.updatePresenceInFirestore(matched, true).catch(() => {});
        return { success: true, user: matched };
      } else {
        return { success: false, error: 'गलत पासवर्ड।' };
      }
    }
  } catch (fsErr) {
    console.log('[loginUserAsync] Direct Firestore lookup error:', fsErr);
  }

  return { success: false, error: 'खाता नहीं मिला। कृपया अपनी आईडी जांचें या नया खाता बनाएं।' };
}

export async function registerUserAsync(data: {
  name: string;
  phone: string;
  password: string;
  loginId?: string;
  email?: string;
  referralCode?: string;
  isPhoneVerified?: boolean;
  phoneVerifiedAt?: string;
  panNumber?: string;
  isPanVerified?: boolean;
  panVerifiedAt?: string;
  panHolderName?: string;
  aadhaarNumber?: string;
  isAadhaarVerified?: boolean;
  aadhaarVerifiedAt?: string;
  kycStatus?: 'NOT_SUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
}): Promise<{ success: boolean; pendingApproval?: boolean; message?: string; user?: UserProfile; error?: string }> {
  const rawDigits = data.phone.replace(/[^0-9]/g, '');
  const cleanPhone = rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
  const cleanName = data.name.trim();
  const cleanPassword = data.password.trim();

  if (!cleanName || cleanName.length < 2) {
    return { success: false, error: 'कृपया पूरा नाम सही दर्ज करें' };
  }
  if (!cleanPhone || cleanPhone.length < 10) {
    return { success: false, error: 'मान्य 10-अंकीय मोबाइल नंबर दर्ज करें' };
  }
  if (!cleanPassword || cleanPassword.length < 4) {
    return { success: false, error: 'पासवर्ड कम से कम 4 अक्षरों का होना चाहिए' };
  }

  // Clear any tombstone for this user so they are immediately active
  if (cleanPhone) unrecordDeletedUserId(cleanPhone);
  if (data.loginId) unrecordDeletedUserId(data.loginId);

  try {
    const response = await apiFetch('/api/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        phone: cleanPhone,
        loginId: cleanPhone,
        email: data.email || `${cleanPhone}@gcap.user`,
        password: cleanPassword,
        referralCode: data.referralCode,
        isPhoneVerified: Boolean(data.isPhoneVerified),
        phoneVerifiedAt: data.phoneVerifiedAt,
        panNumber: data.panNumber,
        isPanVerified: Boolean(data.isPanVerified),
        panVerifiedAt: data.panVerifiedAt,
        panHolderName: data.panHolderName,
        aadhaarNumber: data.aadhaarNumber,
        isAadhaarVerified: Boolean(data.isAadhaarVerified),
        aadhaarVerifiedAt: data.aadhaarVerifiedAt,
        kycStatus: data.kycStatus || (data.isPanVerified && data.isAadhaarVerified ? 'VERIFIED' : (data.isPhoneVerified ? 'PENDING' : 'NOT_SUBMITTED')),
      }),
    });

    const result = await response.json().catch(() => null);

    if (response.ok && result?.success && result?.user) {
      const createdUser = result.user as UserProfile;
      if (!createdUser.passwordHash) createdUser.passwordHash = cleanPassword;
      if (!createdUser.password) createdUser.password = cleanPassword;

      if (createdUser.id) unrecordDeletedUserId(createdUser.id);
      if (createdUser.phone) unrecordDeletedUserId(createdUser.phone);
      if (createdUser.loginId) unrecordDeletedUserId(createdUser.loginId);
      if (cleanPhone) unrecordDeletedUserId(cleanPhone);

      const isPendingApproval = createdUser.status === 'PENDING_APPROVAL' || Boolean(result?.pendingApproval);

      if (!isPendingApproval) {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(createdUser));
        try {
          localStorage.setItem('gcap_last_active_ts', String(Date.now()));
        } catch {}
      }

      cachedUsers = mergeUsers(cachedUsers, [createdUser]);

      // Sync to Firestore for multi-device & offline consistency (merge with remote state)
      loadFirestoreBridge().then(async (bridge) => {
        const fsState = await bridge.fetchFullFirestoreState();
        const remoteUsers = (fsState && Array.isArray(fsState.users)) ? fsState.users : [];
        const fullMerged = mergeUsers(remoteUsers, cachedUsers);
        cachedUsers = fullMerged;
        return bridge.saveUsersToFirestore(fullMerged);
      }).catch(e => console.log('[registerUserAsync] Firestore save error:', e));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
      }

      return {
        success: true,
        pendingApproval: isPendingApproval,
        message: result?.message,
        user: createdUser,
      };
    } else if (response.status === 400 && result && result.error) {
      return { success: false, error: result.error };
    }
  } catch (err) {
    console.log('Register API fetch error, using direct Firestore fallback:', err);
  }

  // Direct Firestore fallback for Vercel / Offline
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchFullFirestoreState();
    const currentUsers = (firestoreState?.users && firestoreState.users.length > 0)
      ? firestoreState.users
      : cachedUsers;

    const existing = currentUsers.find(
      u => (u.loginId && u.loginId.toLowerCase() === cleanPhone.toLowerCase()) ||
           (u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone)
    );

    if (existing) {
      return { success: false, error: 'यह मोबाइल नंबर पहले से पंजीकृत है। कृपया लॉगिन करें।' };
    }

    const newUser: UserProfile = {
      id: `usr-${Date.now()}`,
      name: cleanName,
      phone: `+91 ${cleanPhone}`,
      loginId: cleanPhone,
      email: data.email || `${cleanPhone}@gcap.user`,
      role: 'USER',
      status: 'PENDING_APPROVAL',
      joinedDate: new Date().toISOString().split('T')[0],
      passwordHash: cleanPassword,
      password: cleanPassword,
      referralCode: `GCAP-${cleanPhone.slice(-6).toUpperCase()}`,
      referredBy: data.referralCode || undefined,
    };

    cachedUsers = mergeUsers(cachedUsers, [newUser]);

    // Save directly to Firestore
    await bridge.saveUsersToFirestore(cachedUsers);

    // Initialize wallet in Firestore
    const currentWallets = firestoreState?.wallets || {};
    const hasWallet = currentWallets[newUser.id] || 
                      (newUser.loginId && currentWallets[newUser.loginId]) ||
                      (newUser.phone && currentWallets[newUser.phone.replace(/[^0-9]/g, "")]);
    
    if (!hasWallet) {
      const initialWallet = {
        cashBalance: 0,
        gpBalance: 0,
        totalInvested: 0,
        totalEarned: 0,
        royaltyEarned: 0,
        cpBalance: 0,
        earningCpBalance: 0,
        royaltyCpBalance: 0,
        pendingWithdrawals: 0,
        pendingDeposits: 0,
        totalWithdrawn: 0,
      };
      
      const aliases = new Set<string>();
      if (newUser.id) aliases.add(newUser.id);
      if (newUser.loginId) aliases.add(newUser.loginId);
      if (newUser.phone) {
        const cleanP = newUser.phone.replace(/[^0-9]/g, "");
        if (cleanP) aliases.add(cleanP);
        if (cleanP.length >= 10) aliases.add(cleanP.slice(-10));
      }
      
      aliases.forEach((alias) => {
        currentWallets[alias] = initialWallet;
      });
      
      await bridge.saveWalletsToFirestore(currentWallets);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }

    return {
      success: true,
      pendingApproval: true,
      message: 'आपका पंजीकरण सफलतापूर्वक दर्ज हो गया है! कृपया Super Admin की अनुमति (Approval) की प्रतीक्षा करें — अनुमति मिलने के बाद ही आपका खाता सक्रिय और लॉगिन होगा।',
      user: newUser,
    };
  } catch (fsErr) {
    console.log('Direct Firestore registration error:', fsErr);
  }

  // Memory fallback
  const fallbackUser: UserProfile = {
    id: `usr-${Date.now()}`,
    name: cleanName,
    phone: `+91 ${cleanPhone}`,
    loginId: cleanPhone,
    email: data.email || `${cleanPhone}@gcap.user`,
    role: 'USER',
    status: 'ACTIVE',
    joinedDate: new Date().toISOString().split('T')[0],
    passwordHash: cleanPassword,
    password: cleanPassword,
    referralCode: `GCAP-${cleanPhone.slice(-6).toUpperCase()}`
  };

  cachedUsers.push(fallbackUser);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(fallbackUser));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
  }

  return { success: true, user: fallbackUser };
}

export function getCurrentUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && (parsed.id === 'usr-admin-01' || (parsed.role === 'ADMIN' && (parsed.loginId || '').toLowerCase() === 'admin'))) {
      const digits = String(parsed.phone || '').replace(/[^0-9]/g, '').slice(-10);
      if (!digits || digits === '9800012345' || digits === '8503504808') {
        parsed.phone = '+91 8603504808';
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(parsed));
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function logoutUser(userId?: string): void {
  const current = getCurrentUser();
  const targetUser = current || (userId ? { id: userId } as UserProfile : null);
  try {
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem('gcap_last_active_ts');
    sessionStorage.removeItem(AUTH_USER_KEY);
  } catch {}
  
  const nowIso = new Date().toISOString();
  if (targetUser) {
    targetUser.isOnline = false;
    targetUser.lastLogoutAt = nowIso;
  }

  const targetId = userId || current?.id;
  if (targetId) {
    cachedUsers = cachedUsers.map((u) => {
      if (u.id === targetId || u.loginId === targetId || (current?.phone && u.phone === current.phone)) {
        return { ...u, isOnline: false, lastLogoutAt: nowIso };
      }
      return u;
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }
    try {
      apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: targetId,
          loginId: targetUser?.loginId || current?.loginId,
          phone: targetUser?.phone || current?.phone,
        }),
      }).catch(() => {});
    } catch {}
  }
}

export function sendUserHeartbeat(userId?: string): void {
  const current = getCurrentUser();
  const targetUser = current || (userId ? { id: userId } as UserProfile : null);
  if (!targetUser || !targetUser.id) return;

  // Express server API heartbeat handles central online presence & SSE broadcast without burning Firestore quota
  try {
    apiFetch('/api/auth/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: targetUser.id,
        loginId: targetUser.loginId,
        phone: targetUser.phone,
        name: targetUser.name,
      }),
    }).catch(() => {});
  } catch {}
}

export function getAllUsers(): UserProfile[] {
  if (!Array.isArray(cachedUsers) || cachedUsers.length < 4) {
    cachedUsers = mergeUsers(DEFAULT_SEED_USERS, cachedUsers || []);
  }
  return filterBlacklisted(enrichUsersWithPresence(cachedUsers));
}

function filterBlacklisted(users: UserProfile[]): UserProfile[] {
  return users.filter(u => u && u.id);
}

export async function getAllUsersAsync(): Promise<UserProfile[]> {
  // 1. Prioritize Lightweight Direct Firebase Firestore users fetch
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchUsersOnlyFromFirestore();
    if (firestoreState && Array.isArray(firestoreState.users)) {
      if (Array.isArray(firestoreState.deletedUserIds)) {
        firestoreState.deletedUserIds.forEach((id: string) => recordDeletedUserId(id));
      }
      const delSet = new Set((firestoreState.deletedUserIds || []).map(x => String(x).toLowerCase().trim()));
      const raw = firestoreState.users.filter(u => {
        if (!u || !u.id) return false;
        if (delSet.has(String(u.id).toLowerCase())) return false;
        return true;
      });
      raw.forEach((u: any) => {
        if (u && u.id) {
          recordLivePresence(u.id, Boolean(u.isOnline), u.lastActiveAt, u.lastLogoutAt);
          if (u.loginId) recordLivePresence(u.loginId, Boolean(u.isOnline), u.lastActiveAt, u.lastLogoutAt);
          if (u.phone) recordLivePresence(u.phone, Boolean(u.isOnline), u.lastActiveAt, u.lastLogoutAt);
        }
      });
      cachedUsers = enrichUsersWithPresence(mergeUsers(DEFAULT_SEED_USERS, mergeUsers(cachedUsers, raw)));
      saveUsersToLocalCache(cachedUsers);
      return cachedUsers;
    }
  } catch (fsErr) {
    console.log('[getAllUsersAsync] Direct Firestore fetch failed, trying API fallback:', fsErr);
  }

  // 2. Fallback to Express Central API
  try {
    const res = await apiFetch('/api/users');
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.success && Array.isArray(data.users)) {
        if (Array.isArray(data.deletedUserIds)) {
          data.deletedUserIds.forEach((id: string) => recordDeletedUserId(id));
        }
        const validUsers = data.users.filter((u: any) => u && u.id && !isUserDeleted(u));
        cachedUsers = enrichUsersWithPresence(mergeUsers(cachedUsers, validUsers));
        saveUsersToLocalCache(cachedUsers);
        return cachedUsers;
      }
    }
  } catch (e) {
    console.log('[getAllUsersAsync] API fallback failed:', e);
  }

  return filterBlacklisted(enrichUsersWithPresence(cachedUsers));
}

export function restoreUsersDB(users: UserProfile[]): void {
  console.log('restoreUsersDB is deprecated.');
}

export async function syncUsersWithServer(): Promise<UserProfile[]> {
  return await getAllUsersAsync();
}

export async function adminAddUserAsync(data: any): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
  // Clear any tombstone for this user
  if (data.phone) unrecordDeletedUserId(data.phone);
  if (data.loginId) unrecordDeletedUserId(data.loginId);

  try {
    const res = await apiFetch('/api/users/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.name,
        loginId: data.loginId,
        phone: data.phone,
        email: data.email,
        password: data.password || data.passwordHash || 'demo123',
        role: data.role || 'USER',
        status: data.status || 'ACTIVE',
        joinedDate: data.joinedDate,
        referralCode: data.referralCode,
        referredBy: data.referredBy,
        bankDetails: data.bankDetails,
        permissions: data.permissions,
      })
    });

    const result = await res.json().catch(() => null);

    if (res.ok && result?.success && (result.user || result.account)) {
      const created = (result.user || result.account) as UserProfile;
      if (!created.passwordHash) created.passwordHash = data.password || data.passwordHash || 'demo123';
      if (!created.password) created.password = data.password || data.passwordHash || 'demo123';

      if (created.id) unrecordDeletedUserId(created.id);
      if (created.phone) unrecordDeletedUserId(created.phone);
      if (created.loginId) unrecordDeletedUserId(created.loginId);
      if (data.phone) unrecordDeletedUserId(data.phone);
      if (data.loginId) unrecordDeletedUserId(data.loginId);

      cachedUsers = mergeUsers(cachedUsers, [created]);

      // Sync user to Firestore merging with remote state
      loadFirestoreBridge().then(async (bridge) => {
        const fsState = await bridge.fetchFullFirestoreState();
        const remoteUsers = (fsState && Array.isArray(fsState.users)) ? fsState.users : [];
        const fullMerged = mergeUsers(remoteUsers, cachedUsers);
        cachedUsers = fullMerged;
        return bridge.saveUsersToFirestore(fullMerged);
      }).catch(e => console.log('[adminAddUserAsync] Firestore save error:', e));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
      }

      return { success: true, user: created };
    } else if (result && result.error) {
      return { success: false, error: result.error };
    }
  } catch (err) {
    console.log('Admin add user API error, using direct Firestore:', err);
  }

  // Direct Firestore fallback for Vercel / offline mode
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchFullFirestoreState();
    const currentUsers = firestoreState?.users || cachedUsers;

    const tempId = `usr-${Date.now()}`;
    const newUser: UserProfile = {
      id: tempId,
      name: data.name,
      loginId: data.loginId || data.phone,
      phone: data.phone,
      email: data.email ? String(data.email).replace(/\s+/g, '') : `${String(data.phone || '').replace(/[^0-9]/g, '').slice(-10) || 'user'}@gcap.user`,
      role: data.role || 'USER',
      status: data.status || 'ACTIVE',
      joinedDate: data.joinedDate || new Date().toISOString().split('T')[0],
      passwordHash: data.password || data.passwordHash || 'demo123',
      password: data.password || data.passwordHash || 'demo123',
      referralCode: data.referralCode || `GCAP-${String(data.phone || '').slice(-6).toUpperCase()}`,
      referredBy: data.referredBy,
      bankDetails: data.bankDetails,
      permissions: data.permissions,
    };

    unrecordDeletedUserId(tempId);
    if (newUser.phone) unrecordDeletedUserId(newUser.phone);
    if (newUser.loginId) unrecordDeletedUserId(newUser.loginId);

    cachedUsers = mergeUsers(cachedUsers, [newUser]);

    bridge.saveUsersToFirestore(cachedUsers).catch(() => {});

    // Initialize wallet under all alias keys
    const currentWallets = firestoreState?.wallets || {};
    const hasWallet = currentWallets[newUser.id] || 
                      (newUser.loginId && currentWallets[newUser.loginId]) ||
                      (newUser.phone && currentWallets[newUser.phone.replace(/[^0-9]/g, "")]);
    
    if (!hasWallet) {
      const initialWallet = {
        cashBalance: 0,
        gpBalance: 0,
        totalInvested: 0,
        totalEarned: 0,
        royaltyEarned: 0,
        cpBalance: 0,
        earningCpBalance: 0,
        royaltyCpBalance: 0,
        pendingWithdrawals: 0,
        pendingDeposits: 0,
        totalWithdrawn: 0,
      };
      
      const aliases = new Set<string>();
      if (newUser.id) aliases.add(newUser.id);
      if (newUser.loginId) aliases.add(newUser.loginId);
      if (newUser.phone) {
        const cleanP = newUser.phone.replace(/[^0-9]/g, "");
        if (cleanP) aliases.add(cleanP);
        if (cleanP.length >= 10) aliases.add(cleanP.slice(-10));
      }
      
      aliases.forEach((alias) => {
        currentWallets[alias] = initialWallet;
      });
      
      bridge.saveWalletsToFirestore(currentWallets).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }

    return { success: true, user: newUser };
  } catch (fsErr) {
    console.log('Direct Firestore adminAddUser error:', fsErr);
  }

  const tempId = `usr-admin-${Date.now()}`;
  const newUser = {
    id: tempId,
    ...data,
    passwordHash: data.password || data.passwordHash || '',
    password: data.password || data.passwordHash || '',
    joinedDate: data.joinedDate || new Date().toISOString().split('T')[0]
  } as unknown as UserProfile;
  cachedUsers = [...cachedUsers, newUser];
  return { success: true, user: newUser };
}

export function adminAddUser(data: any): { success: boolean; user?: UserProfile; error?: string } {
  const tempId = `usr-admin-${Date.now()}`;
  const newUser = {
    id: tempId,
    ...data,
    passwordHash: data.password || data.passwordHash || '',
    password: data.password || data.passwordHash || '',
    joinedDate: data.joinedDate || new Date().toISOString().split('T')[0]
  } as unknown as UserProfile;
  cachedUsers = [...cachedUsers, newUser];
  adminAddUserAsync(data).catch(e => console.log('Background adminAddUser error:', e));
  return { success: true, user: newUser };
}

export async function adminDeleteUserAsync(userId: string): Promise<{ success: boolean; error?: string }> {
  // Add to in-memory tombstones immediately
  recordDeletedUserId(userId);
  const targetUser = cachedUsers.find(u => u.id === userId || u.loginId === userId || u.phone === userId);
  if (targetUser) {
    if (targetUser.id) recordDeletedUserId(targetUser.id);
    if (targetUser.loginId) recordDeletedUserId(targetUser.loginId);
    if (targetUser.phone) recordDeletedUserId(targetUser.phone);
  }

  cachedUsers = cachedUsers.filter(u => u && !isUserDeleted(u));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
  }

  try {
    let res = await apiFetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    let data = await res.json().catch(() => ({}));
    
    if (!res.ok && !data.success) {
      // Fallback to POST /api/users/delete
      res = await apiFetch('/api/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      data = await res.json().catch(() => ({}));
    }
  } catch (err: any) {
    console.log('Admin delete user API error, using direct Firestore:', err);
  }

  // Update Firestore directly
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchFullFirestoreState();
    const currentUsers = firestoreState?.users || cachedUsers;
    const cleanDigits = String(userId || '').replace(/[^0-9]/g, '');
    const cleanPhone10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : '';

    const updatedUsers = currentUsers.filter(u => {
      if (!u) return false;
      if (isUserDeleted(u)) return false;
      if (u.id === userId) return false;
      if (u.loginId && u.loginId.toLowerCase() === String(userId).toLowerCase()) return false;
      if (u.phone === userId) return false;
      const uDigits = (u.phone || '').replace(/[^0-9]/g, '');
      const uPhone10 = uDigits.length >= 10 ? uDigits.slice(-10) : '';
      if (cleanPhone10 && uPhone10 && cleanPhone10 === uPhone10) return false;
      return true;
    });

    cachedUsers = filterBlacklisted(updatedUsers);
    await bridge.saveUsersToFirestore(cachedUsers);

    const deletedIds = Array.from(new Set([...(firestoreState?.deletedUserIds || []), userId]));
    if (targetUser?.phone) deletedIds.push(targetUser.phone);
    if (targetUser?.loginId) deletedIds.push(targetUser.loginId);
    await bridge.saveDeletedUserIdsToFirestore(deletedIds);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }

    return { success: true };
  } catch (fsErr) {
    console.log('Direct Firestore adminDeleteUser error:', fsErr);
  }

  cachedUsers = cachedUsers.filter(u => u && !isUserDeleted(u));
  return { success: true };
}

export function adminDeleteUser(userId: string): { success: boolean; error?: string } {
  recordDeletedUserId(userId);
  cachedUsers = cachedUsers.filter(u => !isUserDeleted(u));
  adminDeleteUserAsync(userId).catch(e => console.log('Background adminDeleteUser error:', e));
  return { success: true };
}

export async function adminUpdateUserAsync(userId: string, updates: any): Promise<{ success: boolean; user?: UserProfile; error?: string }> {
  const cleanUpdates = { ...updates };
  if (cleanUpdates.password && !cleanUpdates.passwordHash) {
    cleanUpdates.passwordHash = cleanUpdates.password;
  }
  if (cleanUpdates.passwordHash && !cleanUpdates.password) {
    cleanUpdates.password = cleanUpdates.passwordHash;
  }

  if (cleanUpdates.bankDetails && typeof cleanUpdates.bankDetails === 'object') {
    const target = cachedUsers.find(u => u.id === userId || u.loginId === userId || u.phone === userId);
    const aliases = new Set<string>([userId]);
    if (target) {
      if (target.id) aliases.add(target.id);
      if (target.loginId) aliases.add(target.loginId);
      if (target.phone) {
        const p = target.phone.replace(/[^0-9]/g, '');
        if (p) aliases.add(p);
        if (p.length >= 10) aliases.add(p.slice(-10));
      }
    }
    aliases.forEach((aliasKey) => {
      setStoredBankDetails(aliasKey, cleanUpdates.bankDetails);
    });

    loadFirestoreBridge().then(async (bridge) => {
      const fsState = await bridge.fetchFullFirestoreState();
      const currentBankMap = fsState?.bankDetails || {};
      aliases.forEach((aliasKey) => {
        currentBankMap[aliasKey] = cleanUpdates.bankDetails;
      });
      bridge.saveBankDetailsToFirestore(currentBankMap).catch(() => {});
    }).catch(() => {});
  }

  try {
    const actingUser = getCurrentUser();
    const actorId = actingUser?.id || actingUser?.loginId || '';
    const res = await apiFetch('/api/users/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(actorId ? { 'x-user-id': actorId } : {}),
      },
      body: JSON.stringify({ userId, updates: cleanUpdates, actorUserId: actorId }),
    });

    const result = await res.json().catch(() => null);
    if (res.status === 403 && result?.error) {
      return { success: false, error: result.error };
    }

    if (res.ok) {
      if (result && result.success && result.user) {
        const updatedUser = result.user as UserProfile;
        cachedUsers = cachedUsers.map(u => {
          if (u.id === userId || u.loginId === userId || u.phone === userId) {
            return { ...u, ...updatedUser };
          }
          return u;
        });

        const current = getCurrentUser();
        if (current && (current.id === userId || current.loginId === userId || current.phone === userId)) {
          const updatedCurrent = { ...current, ...updatedUser };
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedCurrent));
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('app_current_user_updated', { detail: updatedCurrent }));
          }
        }

        return { success: true, user: updatedUser };
      }
    }
  } catch (err) {
    console.log('Admin update user API error, using direct Firestore:', err);
  }

  // Direct Firestore fallback for Vercel
  try {
    const bridge = await loadFirestoreBridge();
    const firestoreState = await bridge.fetchFullFirestoreState();
    const currentUsers = firestoreState?.users || cachedUsers;

    let targetUpdated: UserProfile | null = null;
    const updatedUsers = currentUsers.map(u => {
      if (u.id === userId || u.loginId === userId || u.phone === userId) {
        targetUpdated = { ...u, ...cleanUpdates };
        return targetUpdated;
      }
      return u;
    });

    cachedUsers = filterBlacklisted(updatedUsers);
    await bridge.saveUsersToFirestore(cachedUsers);

    const current = getCurrentUser();
    if (current && (current.id === userId || current.loginId === userId || current.phone === userId)) {
      const updatedCurrent = { ...current, ...cleanUpdates };
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedCurrent));
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
    }

    return { success: true, user: targetUpdated || undefined };
  } catch (fsErr) {
    console.log('Direct Firestore adminUpdateUser error:', fsErr);
  }

  // Fallback local memory update
  cachedUsers = cachedUsers.map(u => {
    if (u.id === userId || u.loginId === userId || u.phone === userId) {
      return { ...u, ...cleanUpdates };
    }
    return u;
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
  }

  const updatedProfile = cachedUsers.find(u => u.id === userId || u.loginId === userId || u.phone === userId);
  return { success: true, user: updatedProfile };
}

export function adminUpdateUser(userId: string, updates: any): { success: boolean; user?: UserProfile; error?: string } {
  const cleanUpdates = { ...updates };
  if (cleanUpdates.password && !cleanUpdates.passwordHash) {
    cleanUpdates.passwordHash = cleanUpdates.password;
  }
  if (cleanUpdates.passwordHash && !cleanUpdates.password) {
    cleanUpdates.password = cleanUpdates.passwordHash;
  }

  // Update in-memory cache immediately
  cachedUsers = cachedUsers.map(u => {
    if (u.id === userId || u.loginId === userId || u.phone === userId) {
      return { ...u, ...cleanUpdates };
    }
    return u;
  });

  const current = getCurrentUser();
  if (current && (current.id === userId || current.loginId === userId || current.phone === userId)) {
    const updatedCurrent = { ...current, ...cleanUpdates };
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedCurrent));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app_current_user_updated', { detail: updatedCurrent }));
    }
  }

  // Trigger server & firestore update in background
  adminUpdateUserAsync(userId, cleanUpdates).catch(err => {
    console.log('Background adminUpdateUserAsync error:', err);
  });

  const updatedProfile = cachedUsers.find(u => u.id === userId || u.loginId === userId || u.phone === userId);
  return { success: true, user: updatedProfile };
}

export function syncServerUsersToLocal(users: UserProfile[]): void {
  if (!Array.isArray(users) || users.length === 0) return;
  const validUsers = filterBlacklisted(users.filter(u => u && u.id));
  if (validUsers.length === 0) return;

  const map = new Map<string, UserProfile>();
  cachedUsers.forEach(u => { if (u && u.id) map.set(u.id, u); });
  validUsers.forEach(u => {
    if (u && u.id) {
      const existing = map.get(u.id);
      map.set(u.id, existing ? { ...existing, ...u } : u);
    }
  });

  cachedUsers = Array.from(map.values());
  try {
    localStorage.setItem('gcap_users_v2', JSON.stringify(cachedUsers));
  } catch {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app_users_updated', { detail: cachedUsers }));
  }

  // Also sync current logged-in user if their profile was updated
  const current = getCurrentUser();
  if (current && current.id) {
    const updatedCur = cachedUsers.find(u => u.id === current.id || (u.loginId && u.loginId === current.loginId));
    if (updatedCur) {
      const mergedCur = { ...current, ...updatedCur };
      if (JSON.stringify(current) !== JSON.stringify(mergedCur)) {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(mergedCur));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('app_current_user_updated', { detail: mergedCur }));
        }
      }
    }
  }
}

// Automatic continuous presence synchronization across all devices & PWA
if (typeof window !== 'undefined') {
  // Send heartbeat every 60 seconds while tab is visible
  setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const user = getCurrentUser();
    if (user && user.id) {
      sendUserHeartbeat(user.id);
    }
  }, 60000);

  // Send heartbeat on user interaction (throttled to once per 45s)
  let lastActivityTs = 0;
  const onUserActivity = () => {
    const now = Date.now();
    if (now - lastActivityTs > 45000) {
      lastActivityTs = now;
      const user = getCurrentUser();
      if (user && user.id) {
        sendUserHeartbeat(user.id);
      }
    }
  };

  window.addEventListener('pointerdown', onUserActivity, { passive: true });
  window.addEventListener('keydown', onUserActivity, { passive: true });
  window.addEventListener('touchstart', onUserActivity, { passive: true });

  // Send offline ping immediately on window unload or when tab is hidden
  const reportOffline = () => {
    const user = getCurrentUser();
    if (user && user.id) {
      // Mark local cache as offline first
      user.isOnline = false;
      
      // Use sendBeacon for reliable delivery on page close
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ userId: user.id })], { type: 'application/json' });
        navigator.sendBeacon('/api/auth/offline', blob);
      } else {
        fetch('/api/auth/offline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id }),
          keepalive: true
        }).catch(() => {});
      }
    }
  };

  window.addEventListener('beforeunload', reportOffline);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      onUserActivity();
    }
  });
}


