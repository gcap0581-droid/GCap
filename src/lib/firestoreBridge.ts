import {
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  collection,
  onSnapshot,
} from 'firebase/firestore';
import { db, getFirestoreDb, getFirebaseAuth } from './firebase';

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

const QUOTA_COOLDOWN_KEY = 'gcap_fs_write_quota_until';
let memoryQuotaPausedUntil = 0;
const lastClientDocHashes = new Map<string, string>();
let hasFullFirestoreSnapshot = false;

export function markWriteQuotaExhausted(paused: boolean = true, durationMs: number = 15 * 60 * 1000): void {
  const nextUntil = paused ? Date.now() + durationMs : 0;
  memoryQuotaPausedUntil = nextUntil;
  try {
    if (typeof localStorage !== 'undefined') {
      if (paused) localStorage.setItem(QUOTA_COOLDOWN_KEY, String(nextUntil));
      else localStorage.removeItem(QUOTA_COOLDOWN_KEY);
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (paused) sessionStorage.setItem(QUOTA_COOLDOWN_KEY, String(nextUntil));
      else sessionStorage.removeItem(QUOTA_COOLDOWN_KEY);
    }
  } catch {}
}

export function isWriteQuotaExhausted(): boolean {
  const now = Date.now();
  if (memoryQuotaPausedUntil > now) return true;
  try {
    if (typeof localStorage !== 'undefined') {
      const until = Number(localStorage.getItem(QUOTA_COOLDOWN_KEY) || '0');
      if (until > now) {
        memoryQuotaPausedUntil = until;
        return true;
      }
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      const until = Number(sessionStorage.getItem(QUOTA_COOLDOWN_KEY) || '0');
      if (until > now) {
        memoryQuotaPausedUntil = until;
        return true;
      }
    }
  } catch {}
  return false;
}

function checkAndMarkQuotaError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  if (
    msg.includes('resource-exhausted') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('free daily write units') ||
    (msg.includes('429') && msg.includes('quota'))
  ) {
    markWriteQuotaExhausted(true);
    return true;
  }
  return false;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  checkAndMarkQuotaError(error);
  const authInst = getFirebaseAuth();
  const currentUser = authInst?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.log('[FirestoreNotice]:', errInfo.operationType, errInfo.path, errInfo.error);
  return errInfo;
}
import {
  Wallet,
  ActiveInvestment,
  Transaction,
  InvestmentPlan,
  AppRules,
  LiveInterfaceConfig,
  CompanyTreasury,
  TreasuryLog,
  BankAccountDetails,
  UserProfile,
  AdminMessage,
  SmsSettings,
} from '../types';
import { DEFAULT_GCAP_RULES } from '../utils/rulesStorage';
import { DEFAULT_COMPANY_PROFILE, getStoredCompanyProfile, mergeCompanyProfiles } from '../utils/companyStorage';
import { reconcileUserWallet } from '../utils/storage';
import {
  EARNING_RESET_CUTOFF_MS,
  CYCLE_EPOCH_BASE_AFTER_RESET_MS,
  getNextFixedCycleTimestamp,
  countElapsedFixedSlots,
  clampPostResetInvestment,
} from '../utils/cycleTiming';

export interface UserPresenceRecord {
  userId: string;
  loginId?: string;
  phone?: string;
  name?: string;
  role?: string;
  isOnline: boolean;
  lastActiveAt: string;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  timestamp: number;
}

export interface FirestoreDatabaseState {
  users: UserProfile[];
  wallets: Record<string, Wallet>;
  investments: ActiveInvestment[];
  transactions: Transaction[];
  plans: InvestmentPlan[];
  rules: AppRules | null;
  liveConfig: LiveInterfaceConfig | null;
  bankDetails: Record<string, BankAccountDetails>;
  treasury: CompanyTreasury | null;
  treasuryLogs: TreasuryLog[];
  messages: AdminMessage[];
  smsSettings: SmsSettings | null;
  deletedUserIds: string[];
  companyLedger?: any[];
  companyProfile?: any;
  tallyState?: any;
  readNotifications?: Record<string, string[]>;
  presence?: Record<string, UserPresenceRecord>;
  lastUpdated: string;
}

// Memory cache of latest Firestore data for zero-latency lookups
let cachedFirestoreDb: FirestoreDatabaseState | null = null;
let activeFirestoreListenersCount = 0;
let unsubscribeFirestoreSnapshot: (() => void) | null = null;
const stateChangeListeners: Set<(state: FirestoreDatabaseState) => void> = new Set();

// Authoritative local / server-confirmed wallets map to prevent stale snapshots from rolling back balances
const authoritativeWalletsMap = new Map<string, { wallet: Wallet; timestamp: number }>();

export function setAuthoritativeWallet(userIdOrAlias: string, wallet: Wallet) {
  if (!userIdOrAlias || !wallet) return;
  const clean = String(userIdOrAlias).trim();
  authoritativeWalletsMap.set(clean, { wallet: { ...wallet }, timestamp: Date.now() });
  const digits = clean.replace(/[^0-9]/g, '');
  if (digits) {
    authoritativeWalletsMap.set(digits, { wallet: { ...wallet }, timestamp: Date.now() });
    if (digits.length >= 10) {
      authoritativeWalletsMap.set(digits.slice(-10), { wallet: { ...wallet }, timestamp: Date.now() });
    }
  }
}

export function getAuthoritativeWallets(): Map<string, { wallet: Wallet; timestamp: number }> {
  return authoritativeWalletsMap;
}

// Authoritative wallets are dynamically derived from live investments and withdrawals

function withTimeout<T>(promise: Promise<T>, timeoutMs = 10000, fallbackVal?: T): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (fallbackVal !== undefined) {
        resolve(fallbackVal);
      } else {
        reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Save current Firestore DB state to localStorage for offline / quota fallback
 */
let offlineBackupWriteTimer: any = null;
export function saveOfflineDbToLocalStorage(state: FirestoreDatabaseState) {
  if (typeof window !== 'undefined' && state) {
    if (offlineBackupWriteTimer) clearTimeout(offlineBackupWriteTimer);
    offlineBackupWriteTimer = setTimeout(() => {
      try {
        localStorage.setItem('gcap_offline_db_backup', JSON.stringify(state));
      } catch (e) {
        console.log('[FirestoreBridge] Failed to save offline DB backup:', e);
      }
    }, 100);
  }
}

/**
 * Load offline Firestore DB state from localStorage backup
 */
export function loadOfflineDbFromLocalStorage(): FirestoreDatabaseState | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('gcap_offline_db_backup');
      if (raw) {
        const parsed = JSON.parse(raw);
        return cleanDatabaseState(parsed);
      }
    } catch (e) {
      console.log('[FirestoreBridge] Failed to load offline DB backup:', e);
    }
  }
  return null;
}


/**
 * Sanitizes and flattens data before writing to Firestore.
 * Strips undefined values and flattens unsupported nested arrays.
 */
export function cleanForFirestore<T>(input: T): any {
  if (input === null || input === undefined) return input;

  function sanitize(val: any): any {
    if (val === null || val === undefined) return null;
    if (Array.isArray(val)) {
      const flattened: any[] = [];
      for (const item of val) {
        if (Array.isArray(item)) {
          const subItems = sanitize(item);
          if (Array.isArray(subItems)) {
            flattened.push(...subItems);
          } else {
            flattened.push(subItems);
          }
        } else {
          flattened.push(sanitize(item));
        }
      }
      return flattened;
    }
    if (typeof val === 'object') {
      const obj: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) {
          obj[k] = sanitize(v);
        }
      }
      return obj;
    }
    return val;
  }

  return sanitize(JSON.parse(JSON.stringify(input)));
}

function cleanDatabaseState(state: FirestoreDatabaseState): FirestoreDatabaseState {
  if (state && Array.isArray(state.companyLedger)) {
    state.companyLedger = state.companyLedger.map((e: any) => {
      if (!e) return e;
      if (e.id === "led-1790688785634-811" || (e.description && String(e.description).toLowerCase().includes("rubber stamp"))) {
        return { ...e, type: "EXPENSE", category: "अन्य व्यय" };
      }
      if (e.id === "led-1790688743297-183" || (e.description && String(e.description).toLowerCase().includes("stamp paper"))) {
        return { ...e, type: "EXPENSE", category: "प्रशासनिक शुल्क" };
      }
      return e;
    });
  }

  if (state) {
    const localProfile = getStoredCompanyProfile();
    if (!state.companyProfile || state.companyProfile.pan === 'AABCG1234F' || (state.companyProfile.registeredAddress && state.companyProfile.registeredAddress.includes('Grand Plaza'))) {
      state.companyProfile = localProfile;
    } else {
      state.companyProfile = mergeCompanyProfiles(localProfile, state.companyProfile);
    }

    // Upgrade legacy 0.16% / 0.040% short-term rules, plans, and investments to 0.164% daily (0.041% per 6h)
    if (state.rules) {
      const nextRules: any = { ...state.rules };
      if (nextRules.shortTerm6hRate === 0.04 || nextRules.shortTerm6hRate === 0.040 || !nextRules.shortTerm6hRate) {
        nextRules.shortTerm6hRate = 0.041;
      }
      if (!nextRules.gpToCpRate || Number(nextRules.gpToCpRate) <= 0) {
        nextRules.gpToCpRate = 1;
      }
      state.rules = nextRules;
    }

    if (Array.isArray(state.plans)) {
      state.plans = state.plans.map((p: any) => {
        if (
          p &&
          p.id === 'short-term' &&
          (p.dailyRoiPercent === 0.16 ||
            p.dailyRoiPercent === 0.1644 ||
            String(p.tagHi || '').includes('0.040%') ||
            String(p.descriptionHi || '').includes('0.040%'))
        ) {
          return {
            ...p,
            dailyRoiPercent: 0.164,
            payoutFrequencyHi: 'हर 6 घंटे में 0.041% GP',
            tag: '641 Days • First 24h Lock • 0.041%/6h GP',
            tagHi: '641 दिन • पहले 24 घंटे का लॉक • हर 6h में 0.041% GP',
            description: 'Special 641-day Short Term investment plan. Deposit ₹100,000 to Unlimited. First 24 hours lock. Earn 0.041% of your investment amount every 6 hours as GP (1 GP = ₹1) automatically credited.',
            descriptionHi: 'विशेष 641 दिवसीय शॉर्ट टर्म निवेश योजना। निवेश सीमा ₹1,00,000 से असीमित (Unlimited)। पहले 24 घंटे का लॉक। हर 6 घंटे में 0.041% GP स्वतः जमा।',
            features: Array.isArray(p.features)
              ? p.features.map((f: string) => String(f).replace(/0\.040%/g, '0.041%'))
              : ['न्यूनतम निवेश ₹1,00,000 से अधिकतम असीमित (Unlimited)', 'परिपक्वता अवधि 641 दिन (पहले 24 घंटे का लॉक)', 'हर 6 घंटे में 0.041% GP लाभ', 'महीने की 1 से 5 तारीख तक निकासी'],
            featuresHi: Array.isArray(p.featuresHi)
              ? p.featuresHi.map((f: string) => String(f).replace(/0\.040%/g, '0.041%'))
              : ['न्यूनतम निवेश ₹1,00,000 से अधिकतम असीमित (Unlimited)', 'परिपक्वता अवधि 641 दिन (पहले 24 घंटे का लॉक)', 'हर 6 घंटे में 0.041% GP लाभ', 'महीने की 1 से 5 तारीख तक निकासी'],
          };
        }
        if (
          p &&
          p.id === 'daily-deposit' &&
          (p.durationDays !== 360 ||
            p.minAmount !== 50 ||
            p.dailyRoiPercent !== 6.67 ||
            p.payoutFrequency !== 'Monthly' ||
            !String(p.descriptionHi || '').includes('18,650'))
        ) {
          return {
            ...p,
            name: 'Daily Deposit Plan (1-Year RD)',
            nameHi: 'दैनिक जमा योजना - RD (1 साल की RD)',
            dailyRoiPercent: 6.67,
            durationDays: 360,
            minAmount: 50,
            maxAmount: 1000,
            payoutFrequency: 'Monthly',
            payoutFrequencyHi: 'रोज़ जमा → 30 दिन की मासिक RD किस्त • 1 साल (12 माह) बाद मूलधन+फायदा निकासी',
            tag: '360 Days (1-Year RD) • Daily ₹50–₹1,000 → Monthly RD Installment • ~₹18,650 on ₹50/day',
            tagHi: '360 दिन (1 साल RD) • रोज़ ₹50–₹1,000 जमा → महीने की RD किस्त • ₹50/दिन पर 1 साल बाद ~₹18,650',
            badge: '📅 Daily Deposit RD (1 Year • ₹50/दिन से शुरू)',
            description: '1-Year (360-Day / 12-Month) Recurring Deposit (RD) Plan. Deposit small amounts daily (₹50–₹1,000/day); every 30 days pools into 1 Monthly RD Installment (e.g., ₹50/day × 30 = ₹1,500/month → ₹18,000 deposited in 1 year → ~₹18,650 maturity payout = ~₹650 net profit at 6.67% p.a. RD simple interest).',
            descriptionHi: '1 साल (360 दिन / 12 माह) की Recurring Deposit (RD) योजना। रोज़ थोड़ा-थोड़ा पैसा जमा करें (₹50–₹1,000/दिन), हर 30 दिन जुड़कर महीने की RD किस्त बनती है। उदाहरण: रोज़ ₹50 जमा → 1 महीने में ₹1,500 RD किस्त → 1 साल में ₹18,000 जमा → 1 साल बाद ~₹18,650 मिलेगा (लगभग ₹650 शुद्ध फायदा)।',
            features: [
              'रोज़ थोड़ा-थोड़ा जमा करें (न्यूनतम ₹50/दिन – अधिकतम ₹1,000/दिन) → 30 दिन में 1 मासिक RD किस्त बनेगी',
              'उदाहरण: ₹50/दिन → 1 माह = ₹1,500 • 1 साल (360 दिन) में जमा = ₹18,000 → मिलेगा ~₹18,650 (+₹650 फायदा)',
              'ब्याज मासिक RD आधार (6.67% वार्षिक सरल ब्याज) पर केवल जमा मूलधन पर जुड़ता है और 1 साल पूरा होने पर कुल जमा + फायदा निकासी होता है',
            ],
            featuresHi: [
              'रोज़ थोड़ा-थोड़ा जमा करें (न्यूनतम ₹50/दिन – अधिकतम ₹1,000/दिन) → 30 दिन में 1 मासिक RD किस्त बनेगी',
              'उदाहरण: ₹50/दिन → 1 माह = ₹1,500 • 1 साल (360 दिन) में जमा = ₹18,000 → मिलेगा ~₹18,650 (+₹650 फायदा)',
              'ब्याज मासिक RD आधार (6.67% वार्षिक सरल ब्याज) पर केवल जमा मूलधन पर जुड़ता है और 1 साल पूरा होने पर कुल जमा + फायदा निकासी होता है',
            ],
          };
        }
        if (
          p &&
          p.id === 'fixed-deposit' &&
          (p.durationDays !== 1825 ||
            p.dailyRoiPercent !== 7.5 ||
            p.payoutFrequency !== 'At Maturity' ||
            !String(p.tagHi || '').includes('7.5%'))
        ) {
          return {
            ...p,
            name: 'Fixed Deposit Plan (1–5 Year FD • Up to 7.5% p.a.)',
            nameHi: 'सावधि जमा योजना - FD (1–5 साल • 7.5% तक वार्षिक)',
            dailyRoiPercent: 7.5,
            durationDays: 1825,
            minAmount: 5000,
            maxAmount: 50000000,
            payoutFrequency: 'At Maturity',
            payoutFrequencyHi: 'सुरक्षा + फिक्स्ड रिटर्न • 1Y (6.9%), 2Y (7.0%), 3Y (7.1%), 5Y (7.5% वार्षिक)',
            tag: 'Safety + Fixed Return • 1Y: 6.9% | 2Y: 7.0% | 3Y: 7.1% | 5Y: 7.5% p.a. (Higher than Major Banks)',
            tagHi: 'सुरक्षा + फिक्स्ड रिटर्न • 1 साल: 6.9% | 2 साल: 7.0% | 3 साल: 7.1% | 5 साल: 7.5% (बड़े बैंकों से ज़्यादा)',
            badge: '🔒 FD Safety + Fixed Return (5Y @ 7.5% p.a.)',
            description: 'Safety + Fixed Return Fixed Deposit with bank-beating interest rates: 1 Year @ 6.9% p.a., 2 Years @ 7.0% p.a., 3 Years @ 7.1% p.a., and 5 Years @ 7.5% p.a. (higher than major banks).',
            descriptionHi: 'सुरक्षा + फिक्स्ड रिटर्न सावधि जमा योजना (FD): 1 साल @ 6.9%, 2 साल @ 7.0%, 3 साल @ 7.1% और 5 साल @ 7.5% वार्षिक — बड़े बैंकों से ज़्यादा सुनिश्चित रिटर्न।',
            features: [
              '1 साल @ 6.9% • 2 साल @ 7.0% • 3 साल @ 7.1% • 5 साल @ 7.5% वार्षिक (बड़े बैंकों से अधिक)',
              'सुरक्षा + 100% फिक्स्ड गारंटीड रिटर्न — बाज़ार के उतार-चढ़ाव से पूरी तरह सुरक्षित',
              'न्यूनतम ₹5,000 से ₹5 करोड़ तक निवेश • परिपक्वता पर पूरा मूलधन + निश्चित ब्याज निकासी',
            ],
            featuresHi: [
              '1 साल @ 6.9% • 2 साल @ 7.0% • 3 साल @ 7.1% • 5 साल @ 7.5% वार्षिक (बड़े बैंकों से अधिक)',
              'सुरक्षा + 100% फिक्स्ड गारंटीड रिटर्न — बाज़ार के उतार-चढ़ाव से पूरी तरह सुरक्षित',
              'न्यूनतम ₹5,000 से ₹5 करोड़ तक निवेश • परिपक्वता पर पूरा मूलधन + निश्चित ब्याज निकासी',
            ],
          };
        }
        return p;
      });
    }

    // Repair legacy cross-user phone/loginId fields on Amit Kumar's records & normalize short-term rate + 6 Dec 2026 reset epoch
    if (Array.isArray(state.investments)) {
      const nowMs = Date.now();
      const shortRate = state.rules?.shortTerm6hRate || 0.041;
      const longRate = state.rules?.longTerm6hRate || 0.033;
      const firstSlabAfterReset = getNextFixedCycleTimestamp(CYCLE_EPOCH_BASE_AFTER_RESET_MS);
      const resetCompletedCount = countElapsedFixedSlots(firstSlabAfterReset, nowMs);

      state.investments = state.investments.map((inv: any) => {
        if (!inv) return inv;
        let updated = inv;
        if (updated.id === 'inv-amit-7564841400-641' || updated.userId === 'usr-1790000000555') {
          updated = {
            ...updated,
            userId: 'usr-1790000000555',
            userLoginId: '7564841400',
            userPhone: '+91 7564841400',
            userName: updated.userName || 'Amit Kumar',
          };
        }
        if (updated.planId === 'short-term' && (updated.dailyRoiPercent === 0.16 || updated.dailyRoiPercent === 0.1644 || !updated.cycleReturnAmount || updated.cycleReturnAmount === 40)) {
          const invAmt = Number(updated.investedAmount || 0);
          updated = {
            ...updated,
            dailyRoiPercent: Math.round(shortRate * 4 * 1000) / 1000,
            dailyReturnAmount: Math.round(((invAmt * shortRate * 4) / 100) * 100) / 100,
            cycleReturnAmount: Math.round(((invAmt * shortRate) / 100) * 100) / 100,
          };
        }
        return clampPostResetInvestment(updated, state.rules, nowMs);
      });
    }
    if (Array.isArray(state.transactions)) {
      state.transactions = state.transactions
        .filter((t: any) => {
          if (!t) return false;
          // Exclude pre-reset 6h cycle payout rows so stale Firestore snapshots don't restore old cycle history
          if (t.type === 'RETURN_PAYOUT') {
            const idStr = String(t.id || '');
            const ts = Number(t.timestamp || (t.date ? new Date(t.date).getTime() : 0));
            if (
              (idStr.startsWith('txn-cyc-') && !idStr.startsWith('txn-cyc-r261206-')) ||
              /^txn-ddp-.*-t\d+-c\d+/.test(idStr) ||
              /^txn-ddp-m-.*-m\d+/.test(idStr) ||
              ts < EARNING_RESET_CUTOFF_MS
            ) {
              return false;
            }
          }
          return true;
        })
        .map((t: any) => {
          if (t && (t.id === 'WTH3260749976' || t.referenceId === 'WTH3260749976')) {
            return {
              ...t,
              userId: 'usr-1790000000555',
              userLoginId: '7564841400',
              userPhone: '+91 7564841400',
              userName: 'Amit Kumar',
              method: 'UPI: 7564841400@ptyes',
              destinationDetails: 'UPI: 7564841400@ptyes',
            };
          }
          if (t && (t.userId === 'usr-1790000000555' || (t.id && String(t.id).includes('inv-amit-7564841400-641')))) {
            return {
              ...t,
              userId: 'usr-1790000000555',
              userLoginId: '7564841400',
              userPhone: '+91 7564841400',
              userName: t.userName || 'Amit Kumar',
            };
          }
          return t;
        });
    }

    // Reconcile wallets from live investments and transactions so stale Firestore wallet totals never appear
    if (state.wallets && Array.isArray(state.users) && Array.isArray(state.investments) && Array.isArray(state.transactions)) {
      for (const u of state.users) {
        if (!u || !u.id || u.role === 'ADMIN') continue;
        const phone10 = u.phone ? String(u.phone).replace(/[^0-9]/g, '').slice(-10) : '';
        const aliasKeys = [
          u.id,
          u.id.startsWith('usr-') ? u.id.slice(4) : '',
          u.loginId || '',
          phone10,
          phone10 ? `91${phone10}` : '',
        ].filter(Boolean);
        const baseWallet = aliasKeys.map((k) => state.wallets[k]).find(Boolean) || null;
        const reconciled = reconcileUserWallet(u, baseWallet, state.investments, state.transactions);
        aliasKeys.forEach((k) => {
          state.wallets[k] = { ...reconciled };
        });
      }
    }

    // Apply very recent (<= 30s) authoritative local / server-confirmed wallets
    if (state.wallets && authoritativeWalletsMap.size > 0) {
      const nowMs = Date.now();
      authoritativeWalletsMap.forEach((entry, k) => {
        if (entry && entry.wallet && nowMs - entry.timestamp <= 30000) {
          state.wallets[k] = { ...entry.wallet };
        }
      });
    }

    // Ensure stale Firestore rules snapshots (especially during quota exhaustion) NEVER override Admin's referral setting
    if (state.rules) {
      if (typeof window !== 'undefined') {
        const authorPref = localStorage.getItem('gcap_rules_referral_state');
        if (authorPref === 'DISABLED' || authorPref === 'false') {
          state.rules.isReferralEnabled = false;
        } else if (authorPref === 'ENABLED' || authorPref === 'true') {
          state.rules.isReferralEnabled = true;
        } else {
          state.rules.isReferralEnabled = state.rules.isReferralEnabled === true;
        }
      } else {
        state.rules.isReferralEnabled = state.rules.isReferralEnabled === true;
      }
    }
  }

  return state;
}

/**
 * Parses snapshot documents into structured state
 */
function parseSnapshotDocs(docs: any[]): FirestoreDatabaseState {
  const map: Record<string, any> = {};
  let metaLastUpdated: string | null = null;
  docs.forEach((d) => {
    const raw = d.data();
    if (d.id === 'metadata') {
      metaLastUpdated = raw?.lastUpdated || raw?.data?.lastUpdated || null;
      map[d.id] = raw?.data || (raw?.lastUpdated ? { lastUpdated: raw.lastUpdated } : null);
    } else {
      map[d.id] = raw?.data;
      if (d.id !== 'presence' && raw?.data !== undefined) {
        try {
          lastClientDocHashes.set(d.id, JSON.stringify(cleanForFirestore(raw.data)));
        } catch {}
      }
    }
  });

  // Extract presence map correctly from both data map and flat/data.* fields
  const presenceMap: Record<string, any> = {};
  const presenceDoc = docs.find((d) => d.id === 'presence');
  if (presenceDoc) {
    const rawP = presenceDoc.data() || {};
    if (rawP.data && typeof rawP.data === 'object') {
      Object.assign(presenceMap, rawP.data);
    }
    Object.keys(rawP).forEach((k) => {
      if (k === 'data') return;
      const cleanKey = k.startsWith('data.') ? k.slice(5) : k;
      const val = rawP[k];
      if (val && typeof val === 'object' && val.isOnline !== undefined) {
        presenceMap[cleanKey] = val;
      }
    });
  }

  const state: FirestoreDatabaseState = {
    users: Array.isArray(map['users']) ? map['users'].filter((u: any) => u && u.id) : [],
    wallets: (typeof map['wallets'] === 'object' && map['wallets']) ? map['wallets'] : {},
    investments: Array.isArray(map['investments']) ? map['investments'] : [],
    transactions: Array.isArray(map['transactions']) ? map['transactions'] : [],
    plans: Array.isArray(map['plans']) ? map['plans'] : [],
    rules: map['rules'] || null,
    liveConfig: map['liveConfig'] || null,
    bankDetails: (typeof map['bankDetails'] === 'object' && map['bankDetails']) ? map['bankDetails'] : {},
    treasury: map['treasury'] || null,
    treasuryLogs: Array.isArray(map['treasuryLogs']) ? map['treasuryLogs'] : [],
    messages: Array.isArray(map['messages']) ? map['messages'] : [],
    smsSettings: map['smsSettings'] || null,
    deletedUserIds: Array.isArray(map['deletedUserIds']) ? map['deletedUserIds'] : [],
    companyLedger: Array.isArray(map['companyLedger']) ? map['companyLedger'] : [],
    companyProfile: map['companyProfile'] || null,
    tallyState: map['tallyState'] || null,
    readNotifications: (typeof map['readNotifications'] === 'object' && map['readNotifications']) ? map['readNotifications'] : {},
    presence: Object.keys(presenceMap).length > 0 ? presenceMap : ((typeof map['presence'] === 'object' && map['presence']) ? map['presence'] : {}),
    lastUpdated: metaLastUpdated || (map['metadata'] && map['metadata'].lastUpdated) || '',
  };

  return cleanDatabaseState(state);
}

/**
 * Returns current in-memory cached state from Firestore
 */
export function getCachedFirestoreState(): FirestoreDatabaseState | null {
  return cachedFirestoreDb;
}

/**
 * Starts global real-time snapshot listener on Firestore collection 'gcap_database'
 */
export function initFirestoreRealtimeListener(): () => void {
  activeFirestoreListenersCount++;

  if (!unsubscribeFirestoreSnapshot) {
    try {
      const firestore = getFirestoreDb();
      if (!firestore) {
        console.log('[FirestoreBridge] Firestore unavailable, real-time sync in offline mode');
        return () => {};
      }
      const colRef = collection(firestore, 'gcap_database');
      unsubscribeFirestoreSnapshot = onSnapshot(
        colRef,
        (snapshot) => {
          if (!snapshot.empty) {
            const parsed = parseSnapshotDocs(snapshot.docs);
            (parsed as any)._cacheTime = Date.now();
            hasFullFirestoreSnapshot = true;
            cachedFirestoreDb = parsed;

            // Save to offline backup
            saveOfflineDbToLocalStorage(parsed);

            // Notify all registered listeners
            stateChangeListeners.forEach((listener) => {
              try {
                listener(parsed);
              } catch (e) {
                console.log('[FirestoreBridge] Listener callback error:', e);
              }
            });

            // Dispatch global browser event for cross-component re-renders
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('firestore_state_updated', { detail: parsed }));
            }
          }
        },
        (error) => {
          console.log('[FirestoreBridge] Realtime listener error:', error);
          // If we hit quota limit, fallback to localStorage backup and notify UI immediately to prevent hanging
          const offlineBackup = loadOfflineDbFromLocalStorage();
          if (offlineBackup) {
            cachedFirestoreDb = offlineBackup;
            stateChangeListeners.forEach((listener) => {
              try {
                listener(offlineBackup);
              } catch (e) {
                console.log('[FirestoreBridge] Fallback listener error:', e);
              }
            });
            // Dispatch global browser event for cross-component re-renders
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('firestore_state_updated', { detail: offlineBackup }));
            }
          }
        }
      );
    } catch (err) {
      console.log('[FirestoreBridge] Failed to initialize snapshot listener:', err);
    }
  }

  return () => {
    activeFirestoreListenersCount--;
    if (activeFirestoreListenersCount <= 0 && unsubscribeFirestoreSnapshot) {
      unsubscribeFirestoreSnapshot();
      unsubscribeFirestoreSnapshot = null;
    }
  };
}

/**
 * Subscribes a callback to Firestore real-time state changes
 */
export function subscribeToFirestoreState(
  callback: (state: FirestoreDatabaseState) => void
): () => void {
  stateChangeListeners.add(callback);
  const unsubListener = initFirestoreRealtimeListener();

  // Load from offline backup if in-memory cache is not yet loaded
  if (!cachedFirestoreDb) {
    cachedFirestoreDb = loadOfflineDbFromLocalStorage();
  }

  // If we already have cached or offline backup data, trigger immediately
  if (cachedFirestoreDb) {
    try {
      callback(cachedFirestoreDb);
    } catch (e) {
      console.log('[FirestoreBridge] Initial callback error:', e);
    }
  }

  return () => {
    stateChangeListeners.delete(callback);
    unsubListener();
  };
}

let inFlightFullFirestoreFetch: Promise<FirestoreDatabaseState | null> | null = null;

/**
 * Direct fetch of all documents from Firestore 'gcap_database' collection
 */
export async function fetchFullFirestoreState(forceRefresh: boolean = false): Promise<FirestoreDatabaseState | null> {
  // When real-time onSnapshot is already active and cache is fresh (< 25s), serve straight from memory
  if (!forceRefresh && hasFullFirestoreSnapshot && cachedFirestoreDb) {
    const age = Date.now() - Number((cachedFirestoreDb as any)._cacheTime || 0);
    const freshnessWindow = activeFirestoreListenersCount > 0 ? 25000 : 5000;
    if (age < freshnessWindow) {
      return cachedFirestoreDb;
    }
  }

  if (inFlightFullFirestoreFetch) {
    return inFlightFullFirestoreFetch;
  }

  inFlightFullFirestoreFetch = (async () => {
    try {
      const docKeys = [
        'users',
        'wallets',
        'investments',
        'transactions',
        'plans',
        'rules',
        'liveConfig',
        'bankDetails',
        'treasury',
        'treasuryLogs',
        'messages',
        'smsSettings',
        'deletedUserIds',
        'companyLedger',
        'companyProfile',
        'tallyState',
        'readNotifications',
        'presence',
        'metadata',
      ];

      const firestore = getFirestoreDb();
      if (!firestore) {
        console.log('[FirestoreBridge] Firestore unavailable, using offline local database state');
        return cachedFirestoreDb || loadOfflineDbFromLocalStorage();
      }

      const CRITICAL_KEYS = new Set(['users', 'wallets', 'investments', 'transactions']);
      const promises = docKeys.map((key) =>
        withTimeout(
          getDocFromServer(doc(firestore, 'gcap_database', key))
            .catch(() => getDoc(doc(firestore, 'gcap_database', key)))
            .then((snap) => ({ key, snap, ok: Boolean(snap && typeof snap.exists === 'function' && snap.exists()) }))
            .catch(() => ({ key, snap: null, ok: false })),
          8000,
          { key, snap: null, ok: false }
        )
      );
      const results = await Promise.all(promises);

      const docMap: Record<string, any> = {};
      let metaLastUpdated: string | null = null;
      let criticalMissing = false;

      results.forEach(({ key, snap, ok }) => {
        if (ok && snap) {
          const raw = snap.data();
          if (key === 'metadata') {
            metaLastUpdated = raw?.lastUpdated || raw?.data?.lastUpdated || null;
            docMap[key] = raw?.data || (metaLastUpdated ? { lastUpdated: metaLastUpdated } : null);
          } else {
            docMap[key] = raw?.data;
            if (key !== 'presence' && raw?.data !== undefined) {
              try {
                lastClientDocHashes.set(key, JSON.stringify(cleanForFirestore(raw.data)));
              } catch {}
            }
          }
        } else if (CRITICAL_KEYS.has(key)) {
          criticalMissing = true;
        }
      });

      const prev = cachedFirestoreDb || loadOfflineDbFromLocalStorage();
      const state: FirestoreDatabaseState = {
        users: Array.isArray(docMap['users'])
          ? docMap['users'].filter((u: any) => u && u.id)
          : (prev?.users || []),
        wallets: (typeof docMap['wallets'] === 'object' && docMap['wallets'])
          ? docMap['wallets']
          : (prev?.wallets || {}),
        investments: Array.isArray(docMap['investments'])
          ? docMap['investments']
          : (prev?.investments || []),
        transactions: Array.isArray(docMap['transactions'])
          ? docMap['transactions']
          : (prev?.transactions || []),
        plans: Array.isArray(docMap['plans']) ? docMap['plans'] : (prev?.plans || []),
        rules: docMap['rules'] || prev?.rules || null,
        liveConfig: docMap['liveConfig'] || prev?.liveConfig || null,
        bankDetails: (typeof docMap['bankDetails'] === 'object' && docMap['bankDetails']) ? docMap['bankDetails'] : (prev?.bankDetails || {}),
        treasury: docMap['treasury'] || prev?.treasury || null,
        treasuryLogs: Array.isArray(docMap['treasuryLogs']) ? docMap['treasuryLogs'] : (prev?.treasuryLogs || []),
        messages: Array.isArray(docMap['messages']) ? docMap['messages'] : (prev?.messages || []),
        smsSettings: docMap['smsSettings'] || prev?.smsSettings || null,
        deletedUserIds: Array.isArray(docMap['deletedUserIds']) ? docMap['deletedUserIds'] : (prev?.deletedUserIds || []),
        companyLedger: Array.isArray(docMap['companyLedger']) ? docMap['companyLedger'] : (prev?.companyLedger || []),
        companyProfile: docMap['companyProfile'] || prev?.companyProfile || null,
        tallyState: docMap['tallyState'] || prev?.tallyState || null,
        readNotifications: (typeof docMap['readNotifications'] === 'object' && docMap['readNotifications']) ? docMap['readNotifications'] : (prev?.readNotifications || {}),
        presence: (typeof docMap['presence'] === 'object' && docMap['presence']) ? docMap['presence'] : (prev?.presence || {}),
        lastUpdated: metaLastUpdated || (docMap['metadata'] && docMap['metadata'].lastUpdated) || prev?.lastUpdated || '',
      };

      const cleanedState = cleanDatabaseState(state);
      (cleanedState as any)._cacheTime = Date.now();
      if (!criticalMissing) {
        hasFullFirestoreSnapshot = true;
      }
      cachedFirestoreDb = cleanedState;

      // Save to offline backup
      saveOfflineDbToLocalStorage(cleanedState);

      return cleanedState;
    } catch (err) {
      const errMsg = String(err && (err as any).message || err || "").toLowerCase();
      if (errMsg.includes("resource_exhausted") || errMsg.includes("quota")) {
        console.log('[FirestoreBridge] Firestore quota limit reached. Falling back to local offline DB backup.', err);
      } else {
        console.log('[FirestoreBridge] Error fetching full state:', err);
      }

      // Try loading from local offline backup
      const offlineBackup = loadOfflineDbFromLocalStorage();
      if (offlineBackup) {
        cachedFirestoreDb = offlineBackup;
        return offlineBackup;
      }
      return cachedFirestoreDb;
    } finally {
      inFlightFullFirestoreFetch = null;
    }
  })();

  return inFlightFullFirestoreFetch;
}

let inFlightUsersOnlyFetch: Promise<{ users: UserProfile[]; deletedUserIds: string[] } | null> | null = null;
let cachedUsersOnlyTs = 0;

/**
 * Lightweight Firestore fetch for Login & user-list sync (reads only users & deletedUserIds).
 */
export async function fetchUsersOnlyFromFirestore(
  forceRefresh: boolean = false
): Promise<{ users: UserProfile[]; deletedUserIds: string[] } | null> {
  if (
    !forceRefresh &&
    cachedFirestoreDb &&
    Array.isArray(cachedFirestoreDb.users) &&
    cachedFirestoreDb.users.length > 0 &&
    Date.now() - Math.max(Number((cachedFirestoreDb as any)._cacheTime || 0), cachedUsersOnlyTs) < 15000
  ) {
    return {
      users: cachedFirestoreDb.users,
      deletedUserIds: cachedFirestoreDb.deletedUserIds || [],
    };
  }

  if (inFlightUsersOnlyFetch) {
    return inFlightUsersOnlyFetch;
  }

  inFlightUsersOnlyFetch = (async () => {
    try {
      const firestore = getFirestoreDb();
      if (!firestore) {
        const offline = cachedFirestoreDb || loadOfflineDbFromLocalStorage();
        return offline
          ? { users: offline.users || [], deletedUserIds: offline.deletedUserIds || [] }
          : null;
      }

      const [usersSnap, delSnap] = await Promise.all([
        withTimeout(
          getDocFromServer(doc(firestore, 'gcap_database', 'users')).catch(() =>
            getDoc(doc(firestore, 'gcap_database', 'users'))
          ),
          3000,
          null as any
        ),
        withTimeout(
          getDocFromServer(doc(firestore, 'gcap_database', 'deletedUserIds')).catch(() =>
            getDoc(doc(firestore, 'gcap_database', 'deletedUserIds'))
          ),
          2500,
          null as any
        ),
      ]);

      const rawUsers =
        usersSnap && typeof usersSnap.exists === 'function' && usersSnap.exists()
          ? usersSnap.data()?.data
          : undefined;
      const rawDeleted =
        delSnap && typeof delSnap.exists === 'function' && delSnap.exists()
          ? delSnap.data()?.data
          : undefined;

      const users: UserProfile[] = Array.isArray(rawUsers)
        ? rawUsers.filter((u: any) => u && u.id)
        : (cachedFirestoreDb?.users || []);
      const deletedUserIds: string[] = Array.isArray(rawDeleted)
        ? rawDeleted
        : (cachedFirestoreDb?.deletedUserIds || []);

      cachedUsersOnlyTs = Date.now();
      if (cachedFirestoreDb) {
        cachedFirestoreDb.users = users;
        cachedFirestoreDb.deletedUserIds = deletedUserIds;
      }
      return { users, deletedUserIds };
    } catch (err) {
      console.log('[FirestoreBridge] Lightweight users fetch error:', err);
      const offline = cachedFirestoreDb || loadOfflineDbFromLocalStorage();
      return offline
        ? { users: offline.users || [], deletedUserIds: offline.deletedUserIds || [] }
        : null;
    } finally {
      inFlightUsersOnlyFetch = null;
    }
  })();

  return inFlightUsersOnlyFetch;
}

/**
 * Direct Firestore save helpers
 */
export async function saveDocToFirestore(docId: string, data: any): Promise<boolean> {
  // Ensure 917808056040 is never saved
  if (docId === 'wallets' && data && typeof data === 'object') {
    if (data['917808056040']) {
      if (!data['7808056040']) data['7808056040'] = data['917808056040'];
      delete data['917808056040'];
    }
  } else if (docId === 'users' && Array.isArray(data)) {
    data.forEach(u => {
      if (u && u.loginId === '917808056040') u.loginId = '7808056040';
    });
  } else if (docId === 'transactions' && Array.isArray(data)) {
    data.forEach(t => {
      if (t && t.userLoginId === '917808056040') t.userLoginId = '7808056040';
      if (t && t.note && t.note.includes('917808056040')) t.note = t.note.replaceAll('917808056040', '7808056040');
      if (t && t.noteHi && t.noteHi.includes('917808056040')) t.noteHi = t.noteHi.replaceAll('917808056040', '7808056040');
    });
  } else if (docId === 'investments' && Array.isArray(data)) {
    data.forEach(i => {
      if (i && i.userLoginId === '917808056040') i.userLoginId = '7808056040';
    });
  }

  // Update memory cache and offline localStorage backup instantly
  if (!cachedFirestoreDb) {
    cachedFirestoreDb = loadOfflineDbFromLocalStorage() || {
      users: [],
      wallets: {},
      investments: [],
      transactions: [],
      plans: [],
      rules: null,
      liveConfig: null,
      bankDetails: {},
      treasury: null,
      treasuryLogs: [],
      messages: [],
      deletedUserIds: [],
      smsSettings: null,
      lastUpdated: new Date().toISOString()
    };
  }

  if (cachedFirestoreDb) {
    (cachedFirestoreDb as any)[docId] = data;
    cachedFirestoreDb.lastUpdated = new Date().toISOString();
    saveOfflineDbToLocalStorage(cachedFirestoreDb);

    // Notify all registered listeners
    stateChangeListeners.forEach((listener) => {
      try {
        listener(cachedFirestoreDb!);
      } catch (e) {
        console.log('[FirestoreBridge] Listener callback error on local save:', e);
      }
    });

    // Dispatch global browser event for cross-component re-renders
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('firestore_state_updated', { detail: cachedFirestoreDb }));
    }
  }

  try {
    if (isWriteQuotaExhausted()) return false;
    const firestore = getFirestoreDb();
    if (!firestore) return false;

    const cleanedPayload = cleanForFirestore(data);
    const payloadStr = JSON.stringify(cleanedPayload);
    if (lastClientDocHashes.get(docId) === payloadStr) {
      return true;
    }
    lastClientDocHashes.set(docId, payloadStr);

    const ref = doc(firestore, 'gcap_database', docId);
    await withTimeout(setDoc(ref, { data: cleanedPayload }), 12000);

    // Always stamp metadata on real non-presence mutations so server listeners & other devices sync immediately
    if (docId !== 'presence' && docId !== 'metadata') {
      const metaRef = doc(firestore, 'gcap_database', 'metadata');
      await withTimeout(
        setDoc(metaRef, { lastUpdated: new Date().toISOString() }, { merge: true }),
        8000
      ).catch((e) => {
        checkAndMarkQuotaError(e);
      });
    }

    return true;
  } catch (err) {
    lastClientDocHashes.delete(docId);
    handleFirestoreError(err, OperationType.WRITE, `gcap_database/${docId}`);
    return false;
  }
}

async function fetchRemoteDocData(docId: string): Promise<any> {
  try {
    const firestore = getFirestoreDb();
    if (!firestore) return undefined;
    const snap = await withTimeout(
      getDocFromServer(doc(firestore, 'gcap_database', docId)).catch(() => getDoc(doc(firestore, 'gcap_database', docId))),
      6000,
      null as any
    );
    if (snap && typeof snap.exists === 'function' && snap.exists()) {
      return snap.data()?.data;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `gcap_database/${docId}`);
  }
  return undefined;
}

function mergeArrayItemsById<T extends Record<string, any>>(
  baseList: T[],
  incomingList: T[],
  getKey: (item: T) => string,
  resolveConflict?: (existing: T, incoming: T) => T
): T[] {
  const map = new Map<string, T>();
  (baseList || []).forEach((item) => {
    if (!item) return;
    const k = getKey(item);
    if (k) map.set(k, item);
  });
  (incomingList || []).forEach((item) => {
    if (!item) return;
    const k = getKey(item);
    if (!k) return;
    const prev = map.get(k);
    if (!prev) {
      map.set(k, item);
    } else {
      map.set(k, resolveConflict ? resolveConflict(prev, item) : { ...prev, ...item });
    }
  });
  return Array.from(map.values());
}

export async function saveUsersToFirestore(users: UserProfile[]): Promise<boolean> {
  const validIncoming = (users || []).filter((u) => u && u.id);

  // Merge with remote users unless we hold a verified full snapshot or caller passed all users
  let baseUsers: UserProfile[] = cachedFirestoreDb?.users || [];
  if (!hasFullFirestoreSnapshot || validIncoming.length <= 2) {
    const remoteUsers = await fetchRemoteDocData('users');
    if (Array.isArray(remoteUsers)) {
      baseUsers = remoteUsers;
    }
  }

  const deletedSet = new Set(
    (cachedFirestoreDb?.deletedUserIds || []).map((x) => String(x).toLowerCase().trim())
  );
  const mergedUsers = mergeArrayItemsById(
    baseUsers,
    validIncoming,
    (u) => String(u.id || ''),
    (prev, inc) => ({ ...prev, ...inc })
  ).filter((u) => {
    if (!u || !u.id) return false;
    const uId = String(u.id).toLowerCase().trim();
    const uLogin = String(u.loginId || '').toLowerCase().trim();
    return !deletedSet.has(uId) && !(uLogin && deletedSet.has(uLogin));
  });

  // Automatically un-blacklist any active users currently being saved
  if (cachedFirestoreDb && Array.isArray(cachedFirestoreDb.deletedUserIds)) {
    const activeIds = new Set<string>();
    validIncoming.forEach((u) => {
      if (u.id) activeIds.add(String(u.id).toLowerCase().trim());
      if (u.loginId) activeIds.add(String(u.loginId).toLowerCase().trim());
      if (u.phone) {
        const p = String(u.phone).replace(/[^0-9]/g, '');
        if (p) activeIds.add(p);
        if (p.length >= 10) activeIds.add(p.slice(-10));
      }
    });

    cachedFirestoreDb.deletedUserIds = cachedFirestoreDb.deletedUserIds.filter(
      (id) => !activeIds.has(String(id).toLowerCase().trim())
    );
  }

  return await saveDocToFirestore('users', mergedUsers);
}

export async function saveWalletsToFirestore(wallets: Record<string, Wallet>): Promise<boolean> {
  let remoteWallets: Record<string, Wallet> = cachedFirestoreDb?.wallets || {};
  if (!hasFullFirestoreSnapshot) {
    const fetched = await fetchRemoteDocData('wallets');
    if (fetched && typeof fetched === 'object') {
      remoteWallets = { ...fetched, ...remoteWallets };
    }
  }
  const mergedWallets: Record<string, Wallet> = { ...remoteWallets };
  for (const [k, incRaw] of Object.entries(wallets || {})) {
    if (!incRaw || typeof incRaw !== 'object') continue;
    const prevW = remoteWallets[k];
    if (!prevW) {
      mergedWallets[k] = incRaw;
      continue;
    }
    const prevCp = Number(prevW.cpBalance || 0) + Number(prevW.cashBalance || 0);
    const incCp = Number(incRaw.cpBalance || 0) + Number(incRaw.cashBalance || 0);
    const prevCpTs = Number(prevW.cpUpdatedAt || 0);
    const incCpTs = Number(incRaw.cpUpdatedAt || 0);
    if (prevCp > 0 && incCp === 0 && incCpTs <= prevCpTs) {
      mergedWallets[k] = {
        ...prevW,
        ...incRaw,
        cpBalance: prevW.cpBalance,
        cashBalance: prevW.cashBalance,
        earningCpBalance: prevW.earningCpBalance,
        royaltyCpBalance: prevW.royaltyCpBalance,
        cpUpdatedAt: prevW.cpUpdatedAt || prevCpTs,
      };
    } else if (prevCpTs > 0 && incCpTs > 0 && incCpTs < prevCpTs) {
      mergedWallets[k] = {
        ...incRaw,
        ...prevW,
      };
    } else {
      mergedWallets[k] = { ...prevW, ...incRaw };
    }
  }
  return await saveDocToFirestore('wallets', mergedWallets);
}

export async function saveInvestmentsToFirestore(investments: ActiveInvestment[]): Promise<boolean> {
  let baseInvs: ActiveInvestment[] = cachedFirestoreDb?.investments || [];
  const remoteInvs = await fetchRemoteDocData('investments');
  if (Array.isArray(remoteInvs)) {
    baseInvs = remoteInvs;
  }
  const mergedInvs = mergeArrayItemsById(
    baseInvs,
    investments || [],
    (inv) => String(inv?.id || ''),
    (prevRaw, incRaw) => {
      const rules = cachedFirestoreDb?.rules || null;
      const prev = clampPostResetInvestment(prevRaw, rules);
      const inc = clampPostResetInvestment(incRaw, rules);
      const prevReset = Number(prev.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
      const incReset = Number(inc.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
      if (incReset && !prevReset) {
        return { ...prev, ...inc };
      }
      if (prevReset && !incReset) {
        return { ...inc, ...prev };
      }
      const maxCycles = Math.max(prev.completedCyclesCount || 0, inc.completedCyclesCount || 0);
      const maxEarned = Math.max(prev.earnedSoFar || 0, inc.earnedSoFar || 0);
      const maxWithdrawn = Math.max(prev.totalWithdrawn || 0, inc.totalWithdrawn || 0);
      return clampPostResetInvestment(
        {
          ...prev,
          ...inc,
          completedCyclesCount: maxCycles,
          cyclesCompleted: maxCycles,
          earnedSoFar: maxEarned,
          totalEarnedSoFar: maxEarned,
          totalWithdrawn: maxWithdrawn,
        },
        rules
      );
    }
  ).map((inv) => clampPostResetInvestment(inv, cachedFirestoreDb?.rules || null));
  return await saveDocToFirestore('investments', mergedInvs);
}

export async function saveTransactionsToFirestore(transactions: Transaction[]): Promise<boolean> {
  let baseTxns: Transaction[] = cachedFirestoreDb?.transactions || [];
  const remoteTxns = await fetchRemoteDocData('transactions');
  if (Array.isArray(remoteTxns)) {
    baseTxns = remoteTxns;
  }
  const mergedTxns = mergeArrayItemsById(
    baseTxns,
    transactions || [],
    (t) => String(t?.id || t?.referenceId || ''),
    (prev, inc) => {
      const prevFinal = prev.status === 'SUCCESS' || prev.status === 'REJECTED' || prev.status === 'FAILED';
      const incFinal = inc.status === 'SUCCESS' || inc.status === 'REJECTED' || inc.status === 'FAILED';
      if (prevFinal && inc.status === 'PENDING') {
        return { ...inc, ...prev };
      }
      if (incFinal && prev.status === 'PENDING') {
        return { ...prev, ...inc };
      }
      return { ...prev, ...inc };
    }
  ).sort((a, b) => {
    const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
    const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
    return tB - tA;
  });
  return await saveDocToFirestore('transactions', mergedTxns);
}

export async function deleteTransactionFromFirestore(transactionId: string): Promise<boolean> {
  if (!transactionId) return false;
  const remoteTxns = await fetchRemoteDocData('transactions');
  const sourceTxns: Transaction[] = Array.isArray(remoteTxns)
    ? remoteTxns
    : (cachedFirestoreDb?.transactions || []);
  const filtered = sourceTxns.filter(
    (t) => t && t.id !== transactionId && t.referenceId !== transactionId
  );
  return await saveDocToFirestore('transactions', filtered);
}

export async function savePlansToFirestore(plans: InvestmentPlan[]): Promise<boolean> {
  return await saveDocToFirestore('plans', plans);
}

export async function saveRulesToFirestore(rules: AppRules): Promise<boolean> {
  return await saveDocToFirestore('rules', rules);
}

export async function saveLiveConfigToFirestore(liveConfig: LiveInterfaceConfig): Promise<boolean> {
  return await saveDocToFirestore('liveConfig', liveConfig);
}

export async function saveTreasuryToFirestore(
  treasury: CompanyTreasury,
  logs?: TreasuryLog[]
): Promise<boolean> {
  const s1 = await saveDocToFirestore('treasury', treasury);
  if (logs) {
    await saveDocToFirestore('treasuryLogs', logs);
  }
  return s1;
}

export async function saveBankDetailsToFirestore(
  bankDetails: Record<string, BankAccountDetails>
): Promise<boolean> {
  return await saveDocToFirestore('bankDetails', bankDetails);
}

export async function saveMessagesToFirestore(messages: AdminMessage[]): Promise<boolean> {
  const cachedMsgs = cachedFirestoreDb?.messages || [];
  const cachedMap = new Map<string, AdminMessage>();
  cachedMsgs.forEach((m) => {
    if (m && m.id) cachedMap.set(m.id, m);
  });
  const merged = (messages || []).map((m) => {
    if (!m || !m.id) return m;
    const prev = cachedMap.get(m.id);
    if (!prev) return m;
    return {
      ...m,
      readByUserIds: Array.from(new Set([...(prev.readByUserIds || []), ...(m.readByUserIds || [])])),
      dismissedByUserIds: Array.from(new Set([...(prev.dismissedByUserIds || []), ...(m.dismissedByUserIds || [])])),
    };
  });
  return await saveDocToFirestore('messages', merged);
}

/**
 * Direct Firebase persistence for per-user read notification IDs (never reverts to unread)
 */
export async function fetchReadNotificationsFromFirestore(userId: string): Promise<string[]> {
  if (!userId) return [];
  const path = 'gcap_database/readNotifications';
  const firestore = getFirestoreDb();
  if (!firestore) return cachedFirestoreDb?.readNotifications?.[userId] || [];
  try {
    const ref = doc(firestore, 'gcap_database', 'readNotifications');
    let snap: any;
    try {
      snap = await withTimeout(getDocFromServer(ref), 6000);
    } catch {
      snap = await withTimeout(getDoc(ref), 6000);
    }
    if (snap && typeof snap.exists === 'function' && snap.exists()) {
      const map = snap.data()?.data || {};
      updateFirestoreBridgeCache({ readNotifications: map });
      return Array.isArray(map[userId]) ? map[userId] : [];
    }
    return cachedFirestoreDb?.readNotifications?.[userId] || [];
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return cachedFirestoreDb?.readNotifications?.[userId] || [];
  }
}

export async function saveReadNotificationsToFirestore(userId: string, readIds: string[]): Promise<boolean> {
  if (!userId) return false;
  const path = 'gcap_database/readNotifications';
  const prevIds = cachedFirestoreDb?.readNotifications?.[userId] || [];
  const unionIds = Array.from(new Set([...prevIds, ...(readIds || [])])).filter(Boolean);
  updateFirestoreBridgeCache({
    readNotifications: {
      ...(cachedFirestoreDb?.readNotifications || {}),
      [userId]: unionIds,
    },
  });

  if (isWriteQuotaExhausted()) return true;
  const firestore = getFirestoreDb();
  if (!firestore) return false;
  try {
    const ref = doc(firestore, 'gcap_database', 'readNotifications');
    let remoteMap: Record<string, string[]> = {};
    try {
      const snap = await withTimeout(getDoc(ref), 5000);
      if (snap && snap.exists()) {
        remoteMap = snap.data()?.data || {};
      }
    } catch {}
    const remoteUserIds = Array.isArray(remoteMap[userId]) ? remoteMap[userId] : [];
    const finalIds = Array.from(new Set([...remoteUserIds, ...unionIds]));
    await withTimeout(
      setDoc(ref, { data: { [userId]: cleanForFirestore(finalIds) } }, { merge: true }),
      8000
    );
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export function subscribeReadNotificationsFromFirestore(
  userId: string,
  onUpdate: (readIds: string[]) => void
): () => void {
  if (!userId) return () => {};
  const path = 'gcap_database/readNotifications';
  const firestore = getFirestoreDb();
  if (!firestore) return () => {};
  try {
    const ref = doc(firestore, 'gcap_database', 'readNotifications');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const map = snap.data()?.data || {};
          updateFirestoreBridgeCache({ readNotifications: map });
          if (Array.isArray(map[userId])) {
            onUpdate(map[userId]);
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, path);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return () => {};
  }
}

export async function markMessageReadInFirestore(messageId: string, userId: string): Promise<boolean> {
  if (!messageId || !userId) return false;
  try {
    await saveReadNotificationsToFirestore(userId, [messageId]);
    const firestore = getFirestoreDb();
    if (!firestore) return true;
    const msgRef = doc(firestore, 'gcap_database', 'messages');
    const snap = await withTimeout(getDoc(msgRef), 6000).catch(() => null);
    const msgs: AdminMessage[] = (snap && snap.exists() && Array.isArray(snap.data()?.data))
      ? snap.data()!.data
      : (cachedFirestoreDb?.messages || []);
    let changed = false;
    const updated = msgs.map((m) => {
      if (m && m.id === messageId) {
        const prevRead = Array.isArray(m.readByUserIds) ? m.readByUserIds : [];
        if (!prevRead.includes(userId)) {
          changed = true;
          return { ...m, readByUserIds: [...prevRead, userId] };
        }
      }
      return m;
    });
    if (changed) {
      updateFirestoreBridgeCache({ messages: updated });
      if (!isWriteQuotaExhausted()) {
        await withTimeout(setDoc(msgRef, { data: cleanForFirestore(updated) }), 8000);
      }
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gcap_database/messages');
    return false;
  }
}

export async function dismissMessageInFirestore(messageId: string, userId: string): Promise<boolean> {
  if (!messageId || !userId) return false;
  try {
    await saveReadNotificationsToFirestore(userId, [messageId]);
    const firestore = getFirestoreDb();
    if (!firestore) return true;
    const msgRef = doc(firestore, 'gcap_database', 'messages');
    const snap = await withTimeout(getDoc(msgRef), 6000).catch(() => null);
    const msgs: AdminMessage[] = (snap && snap.exists() && Array.isArray(snap.data()?.data))
      ? snap.data()!.data
      : (cachedFirestoreDb?.messages || []);
    let changed = false;
    const updated = msgs.map((m) => {
      if (m && m.id === messageId) {
        const prevRead = Array.isArray(m.readByUserIds) ? m.readByUserIds : [];
        const prevDismiss = Array.isArray(m.dismissedByUserIds) ? m.dismissedByUserIds : [];
        if (!prevRead.includes(userId) || !prevDismiss.includes(userId)) {
          changed = true;
          return {
            ...m,
            readByUserIds: Array.from(new Set([...prevRead, userId])),
            dismissedByUserIds: Array.from(new Set([...prevDismiss, userId])),
          };
        }
      }
      return m;
    });
    if (changed) {
      updateFirestoreBridgeCache({ messages: updated });
      if (!isWriteQuotaExhausted()) {
        await withTimeout(setDoc(msgRef, { data: cleanForFirestore(updated) }), 8000);
      }
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gcap_database/messages');
    return false;
  }
}

export async function saveSmsSettingsToFirestore(smsSettings: SmsSettings): Promise<boolean> {
  return await saveDocToFirestore('smsSettings', smsSettings);
}

export async function saveDeletedUserIdsToFirestore(deletedIds: string[]): Promise<boolean> {
  return await saveDocToFirestore('deletedUserIds', deletedIds);
}

export async function saveCompanyLedgerToFirestore(companyLedger: any[]): Promise<boolean> {
  const cleanLedger = Array.isArray(companyLedger) ? companyLedger.map((e: any) => {
    if (!e) return e;
    if (e.id === "led-1790688785634-811" || (e.description && String(e.description).toLowerCase().includes("rubber stamp"))) {
      return { ...e, type: "EXPENSE", category: "अन्य व्यय" };
    }
    if (e.id === "led-1790688743297-183" || (e.description && String(e.description).toLowerCase().includes("stamp paper"))) {
      return { ...e, type: "EXPENSE", category: "प्रशासनिक शुल्क" };
    }
    return e;
  }) : [];
  return await saveDocToFirestore('companyLedger', cleanLedger);
}

export async function saveCompanyProfileToFirestore(companyProfile: any): Promise<boolean> {
  updateFirestoreBridgeCache({ companyProfile });
  return await saveDocToFirestore('companyProfile', companyProfile);
}

/**
 * Direct Firebase Firestore persistence & real-time sync for Admin-only TallyPrime ERP state
 */
export async function fetchTallyStateFromFirestore(): Promise<any | null> {
  const path = 'gcap_database/tallyState';
  const firestore = getFirestoreDb();
  if (!firestore) return cachedFirestoreDb?.tallyState || null;
  try {
    const ref = doc(firestore, 'gcap_database', 'tallyState');
    let snap: any;
    try {
      snap = await withTimeout(getDocFromServer(ref), 6000);
    } catch {
      snap = await withTimeout(getDoc(ref), 6000);
    }
    if (snap && typeof snap.exists === 'function' && snap.exists()) {
      const data = snap.data()?.data || null;
      if (data) {
        updateFirestoreBridgeCache({ tallyState: data });
      }
      return data;
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return cachedFirestoreDb?.tallyState || null;
  }
}

export async function saveTallyStateToFirestore(tallyState: any): Promise<boolean> {
  const path = 'gcap_database/tallyState';
  updateFirestoreBridgeCache({ tallyState });
  if (isWriteQuotaExhausted()) return true;
  const firestore = getFirestoreDb();
  if (!firestore) return false;
  try {
    const ref = doc(firestore, 'gcap_database', 'tallyState');
    await withTimeout(setDoc(ref, { data: cleanForFirestore(tallyState) }), 10000);
    const metaRef = doc(firestore, 'gcap_database', 'metadata');
    withTimeout(setDoc(metaRef, { lastUpdated: new Date().toISOString() }, { merge: true }), 8000).catch(() => {});
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export function subscribeTallyStateFromFirestore(
  onUpdate: (tallyState: any) => void,
  onError?: (info: FirestoreErrorInfo) => void
): () => void {
  const path = 'gcap_database/tallyState';
  const firestore = getFirestoreDb();
  if (!firestore) return () => {};
  try {
    const ref = doc(firestore, 'gcap_database', 'tallyState');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data()?.data;
          if (data) {
            updateFirestoreBridgeCache({ tallyState: data });
            onUpdate(data);
          }
        }
      },
      (err) => {
        const info = handleFirestoreError(err, OperationType.GET, path);
        if (onError) onError(info);
      }
    );
  } catch (err) {
    const info = handleFirestoreError(err, OperationType.GET, path);
    if (onError) onError(info);
    return () => {};
  }
}

export async function removeDeletedUserIdFromFirestore(target: string): Promise<void> {
  if (!target) return;
  const cleanTarget = String(target).toLowerCase().trim();
  const digits = cleanTarget.replace(/[^0-9]/g, '');
  const phone10 = digits.length >= 10 ? digits.slice(-10) : '';

  if (cachedFirestoreDb && Array.isArray(cachedFirestoreDb.deletedUserIds)) {
    const originalLen = cachedFirestoreDb.deletedUserIds.length;
    cachedFirestoreDb.deletedUserIds = cachedFirestoreDb.deletedUserIds.filter(id => {
      const c = String(id).toLowerCase().trim();
      const d = c.replace(/[^0-9]/g, '');
      const p10 = d.length >= 10 ? d.slice(-10) : '';
      if (c === cleanTarget) return false;
      if (phone10 && (c === phone10 || p10 === phone10)) return false;
      return true;
    });
    if (cachedFirestoreDb.deletedUserIds.length !== originalLen) {
      await saveDeletedUserIdsToFirestore(cachedFirestoreDb.deletedUserIds).catch(() => {});
    }
  }
}

export async function savePresenceToFirestore(presence: Record<string, UserPresenceRecord>): Promise<boolean> {
  return await saveDocToFirestore('presence', presence);
}

/**
 * Universal real-time presence broadcaster.
 * Instantly syncs any user's online / offline status across all devices worldwide via Firestore.
 */
const lastPresenceWriteMap = new Map<string, number>();

export async function updatePresenceInFirestore(
  user: UserProfile | { id: string; name?: string; loginId?: string; phone?: string; role?: string; lastActiveAt?: string; lastLoginAt?: string },
  isOnline: boolean = true,
  isManualLogout: boolean = false
): Promise<void> {
  if (!user || !user.id) return;
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const uId = String(user.id).trim();
  const uLoginId = user.loginId ? String(user.loginId).trim() : '';
  const uPhone = user.phone ? String(user.phone).replace(/[^0-9]/g, '').slice(-10) : '';

  const logoutTimestamp = !isOnline
    ? (isManualLogout ? nowIso : (user.lastActiveAt || user.lastLoginAt || nowIso))
    : undefined;

  const record: UserPresenceRecord = {
    userId: uId,
    loginId: uLoginId || undefined,
    phone: user.phone ? String(user.phone) : undefined,
    name: user.name ? String(user.name) : 'User',
    role: user.role ? String(user.role) : 'USER',
    isOnline,
    lastActiveAt: isOnline ? nowIso : (user.lastActiveAt || nowIso),
    lastLoginAt: user.lastLoginAt || (isOnline ? nowIso : undefined),
    lastLogoutAt: logoutTimestamp,
    timestamp: now,
  };

  // 1. Instantly update in-memory cache and notify local listeners
  if (!cachedFirestoreDb) {
    cachedFirestoreDb = loadOfflineDbFromLocalStorage() || {
      users: [],
      wallets: {},
      investments: [],
      transactions: [],
      plans: [],
      rules: null,
      liveConfig: null,
      bankDetails: {},
      treasury: null,
      treasuryLogs: [],
      messages: [],
      deletedUserIds: [],
      presence: {},
      smsSettings: null,
      lastUpdated: nowIso,
    };
  }

  if (cachedFirestoreDb) {
    if (!cachedFirestoreDb.presence) cachedFirestoreDb.presence = {};
    cachedFirestoreDb.presence[uId] = record;
    if (uLoginId) cachedFirestoreDb.presence[uLoginId] = record;
    if (uPhone) cachedFirestoreDb.presence[uPhone] = record;

    // Immediately inform local listeners of presence change
    stateChangeListeners.forEach((listener) => {
      try {
        if (cachedFirestoreDb) listener(cachedFirestoreDb);
      } catch {}
    });
  }

  // 2. Persist to Firestore presence document for global real-time propagation (heavily throttled to conserve daily write quota)
  if (isWriteQuotaExhausted()) return;
  const lastBroadcastKey = `${uId}:${isOnline ? '1' : '0'}`;
  const nowTs = Date.now();
  if (lastPresenceWriteMap.get(lastBroadcastKey) && nowTs - lastPresenceWriteMap.get(lastBroadcastKey)! < 900000) {
    return;
  }
  lastPresenceWriteMap.set(lastBroadcastKey, nowTs);

  try {
    const firestore = getFirestoreDb();
    if (!firestore) return;
    const presenceRef = doc(firestore, 'gcap_database', 'presence');
    const updateObj: Record<string, any> = {
      [`data.${uId}`]: record,
    };
    if (uLoginId && uLoginId !== uId) {
      updateObj[`data.${uLoginId}`] = record;
    }
    if (uPhone && uPhone !== uId && uPhone !== uLoginId) {
      updateObj[`data.${uPhone}`] = record;
    }
    await setDoc(presenceRef, updateObj, { merge: true });
  } catch (err) {
    if (checkAndMarkQuotaError(err)) return;
    try {
      const firestore = getFirestoreDb();
      if (!firestore) return;
      const presenceRef = doc(firestore, 'gcap_database', 'presence');
      const allPresence = cachedFirestoreDb?.presence || {};
      allPresence[uId] = record;
      await setDoc(presenceRef, { data: cleanForFirestore(allPresence) }, { merge: true });
    } catch (e) {
      checkAndMarkQuotaError(e);
      console.log('[FirestoreBridge] Presence update fallback error:', e);
    }
  }
}

/**
 * Force-sync the client-side Firestore cache with the latest central database state
 */
export function updateFirestoreBridgeCache(
  partial: Partial<FirestoreDatabaseState>,
  options?: { isFullSnapshot?: boolean }
) {
  if (!partial) return;

  if (!cachedFirestoreDb) {
    cachedFirestoreDb = loadOfflineDbFromLocalStorage() || {
      users: [],
      wallets: {},
      investments: [],
      transactions: [],
      plans: [],
      rules: null,
      liveConfig: null,
      bankDetails: {},
      treasury: null,
      treasuryLogs: [],
      messages: [],
      deletedUserIds: [],
      smsSettings: null,
      lastUpdated: new Date().toISOString()
    };
  }

  const isFull = Boolean(options?.isFullSnapshot);
  if (isFull) {
    hasFullFirestoreSnapshot = true;
  }

  // Scalar / object fields
  const nextDb: FirestoreDatabaseState = {
    ...cachedFirestoreDb,
    ...(partial.plans ? { plans: partial.plans } : {}),
    ...(partial.rules !== undefined ? { rules: partial.rules } : {}),
    ...(partial.liveConfig !== undefined ? { liveConfig: partial.liveConfig } : {}),
    ...(partial.treasury !== undefined ? { treasury: partial.treasury } : {}),
    ...(partial.treasuryLogs ? { treasuryLogs: partial.treasuryLogs } : {}),
    ...(partial.companyProfile !== undefined ? { companyProfile: partial.companyProfile } : {}),
    ...(partial.smsSettings !== undefined ? { smsSettings: partial.smsSettings } : {}),
    ...(partial.tallyState !== undefined ? { tallyState: partial.tallyState } : {}),
    ...(partial.deletedUserIds ? { deletedUserIds: partial.deletedUserIds } : {}),
    lastUpdated: partial.lastUpdated || cachedFirestoreDb.lastUpdated || new Date().toISOString(),
  };

  // Preserve full arrays when a partial (single-user) update arrives
  if (partial.users) {
    nextDb.users = isFull
      ? partial.users
      : mergeArrayItemsById(cachedFirestoreDb.users || [], partial.users, (u) => String(u?.id || ''));
  }
  if (partial.investments) {
    nextDb.investments = isFull
      ? partial.investments
      : mergeArrayItemsById(cachedFirestoreDb.investments || [], partial.investments, (i) => String(i?.id || ''));
  }
  if (partial.transactions) {
    nextDb.transactions = isFull
      ? partial.transactions
      : mergeArrayItemsById(
          cachedFirestoreDb.transactions || [],
          partial.transactions,
          (t) => String(t?.id || t?.referenceId || ''),
          (prev, inc) => {
            const prevFinal = prev.status === 'SUCCESS' || prev.status === 'REJECTED' || prev.status === 'FAILED';
            if (prevFinal && inc.status === 'PENDING') return { ...inc, ...prev };
            return { ...prev, ...inc };
          }
        ).sort((a, b) => {
          const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
          const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
          return tB - tA;
        });
  }
  if (partial.messages) {
    nextDb.messages = isFull
      ? partial.messages
      : mergeArrayItemsById(cachedFirestoreDb.messages || [], partial.messages, (m) => String(m?.id || ''));
  }

  cachedFirestoreDb = cleanDatabaseState(nextDb);

  // Deep-merge wallets
  if (partial.wallets) {
    Object.entries(partial.wallets).forEach(([k, w]) => {
      if (w) setAuthoritativeWallet(k, w);
    });
    cachedFirestoreDb.wallets = {
      ...cachedFirestoreDb.wallets,
      ...partial.wallets
    };
  }

  // Deep-merge bankDetails
  if (partial.bankDetails) {
    cachedFirestoreDb.bankDetails = {
      ...cachedFirestoreDb.bankDetails,
      ...partial.bankDetails
    };
  }

  // Save to offline backup
  saveOfflineDbToLocalStorage(cachedFirestoreDb);

  // Notify all registered listeners
  stateChangeListeners.forEach((listener) => {
    try {
      listener(cachedFirestoreDb!);
    } catch (e) {
      console.log('[FirestoreBridge] Error in update cache listener:', e);
    }
  });

  // Dispatch global browser event
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('firestore_state_updated', { detail: cachedFirestoreDb }));
  }
}

