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
  CompanyProfile,
  UserRole,
} from '../types';
import {
  normalizeInvestmentsList,
  getStoredInvestments,
  getStoredTransactions,
  computeAuthoritativeWallet,
  doesRecordBelongToUser,
  reconcileUserWallet,
} from './storage';
import { sanitizePlans } from './plansStorage';
import { apiFetch, isDirectServerHost } from './apiConfig';
import { EARNING_RESET_CUTOFF_MS, clampPostResetInvestment } from './cycleTiming';
import { recordDeletedUserId, isUserDeleted } from './authStorage';
import {
  fetchFullFirestoreState,
  getCachedFirestoreState,
  saveTransactionsToFirestore,
  deleteTransactionFromFirestore,
  saveInvestmentsToFirestore,
  saveWalletsToFirestore,
  savePlansToFirestore,
  saveRulesToFirestore,
  saveLiveConfigToFirestore,
  saveTreasuryToFirestore,
  saveBankDetailsToFirestore,
  saveMessagesToFirestore,
  markMessageReadInFirestore,
  dismissMessageInFirestore,
  fetchReadNotificationsFromFirestore,
  saveReadNotificationsToFirestore,
  updateFirestoreBridgeCache,
  markWriteQuotaExhausted,
  FirestoreDatabaseState,
} from '../lib/firestoreBridge';

// Helper to retrieve current active user session directly from localStorage safely
function getLocalCurrentUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('gcap_active_session_v1');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Helper to resolve user from multiple identifiers and generate all alias keys
export function findUserAndAllAliases(userId: string, users: UserProfile[]): { user: UserProfile | null, aliases: string[] } {
  const cleanId = String(userId || '').trim();
  const cleanDigits = cleanId.replace(/[^0-9]/g, "");
  const last10 = cleanDigits.slice(-10);

  // Combine provided users with the active session user to guarantee correct link even if users list is empty
  const activeUser = getLocalCurrentUser();
  const combinedUsers = [...(users || [])];
  if (activeUser && activeUser.id) {
    if (!combinedUsers.some(u => u.id === activeUser.id)) {
      combinedUsers.push(activeUser);
    }
  }

  const user = combinedUsers.find(
    (u) =>
      (u.id && u.id === cleanId) ||
      (u.loginId && u.loginId.toLowerCase() === cleanId.toLowerCase()) ||
      (cleanDigits && u.phone && u.phone.replace(/[^0-9]/g, "") === cleanDigits) ||
      (last10 && u.phone && u.phone.replace(/[^0-9]/g, "").slice(-10) === last10)
  );

  const aliases = new Set<string>();
  if (cleanId) aliases.add(cleanId);
  if (cleanDigits) aliases.add(cleanDigits);
  if (last10) aliases.add(last10);

  if (user) {
    if (user.id) {
      aliases.add(user.id);
      if (user.id.startsWith("usr-")) {
        aliases.add(user.id.replace("usr-", ""));
      }
    }
    if (user.loginId) aliases.add(user.loginId);
    if (user.phone) {
      const cleanP = user.phone.replace(/[^0-9]/g, "");
      if (cleanP) aliases.add(cleanP);
      if (cleanP.length >= 10) aliases.add(cleanP.slice(-10));
    }
  }

  // Explicitly purge 917808056040 and preserve 7808056040
  aliases.delete('917808056040');

  return { user: user || null, aliases: Array.from(aliases).filter(a => Boolean(a) && a !== '917808056040') };
}

// Helper to get a user's wallet with robust alias lookup and live authoritative reconciliation
export function getWalletForUser(
  userId: string,
  wallets: Record<string, Wallet>,
  users: UserProfile[],
  investments?: ActiveInvestment[],
  transactions?: Transaction[]
): Wallet {
  const { user, aliases } = findUserAndAllAliases(userId, users);
  let baseWallet: Wallet | null = null;
  if (wallets && typeof wallets === 'object') {
    for (const k of aliases) {
      if (k && wallets[k]) {
        baseWallet = wallets[k];
        break;
      }
    }
  }
  const targetIdentity = user || userId;
  return reconcileUserWallet(
    targetIdentity,
    baseWallet,
    investments,
    transactions
  );
}

// Helper to get all active/completed investments for a specific user using strict identity resolution
export function getUserInvestments(
  userOrId: string | UserProfile,
  investments: ActiveInvestment[] = [],
  users: UserProfile[] = []
): ActiveInvestment[] {
  const sourceList = (Array.isArray(investments) && investments.length > 0)
    ? investments
    : (typeof window !== 'undefined' ? normalizeInvestmentsList(getStoredInvestments()) : []);
  if (!Array.isArray(sourceList) || sourceList.length === 0) return [];

  let resolvedUser: string | UserProfile = userOrId;
  if (typeof userOrId === 'string') {
    const found = findUserAndAllAliases(userOrId, users).user;
    if (found) resolvedUser = found;
  }

  const matched = sourceList.filter((inv) => inv && doesRecordBelongToUser(resolvedUser, inv));

  // Deduplicate by inv.id to prevent duplicate plans showing up for any user
  const uniqueMap = new Map<string, ActiveInvestment>();
  for (const inv of matched) {
    if (inv && inv.id) uniqueMap.set(inv.id, inv);
  }
  return Array.from(uniqueMap.values());
}

// Helper to update a user's wallet across all aliases in the map
export function updateWalletForUserInMap(userId: string, wallets: Record<string, Wallet>, users: UserProfile[], updatedWallet: Wallet): Record<string, Wallet> {
  const { user, aliases } = findUserAndAllAliases(userId, users);
  const updated = { ...wallets };
  const keysToUpdate = new Set<string>(aliases);

  const cleanId = String(userId || '').trim().replace(/[^0-9a-zA-Z]/g, '').toLowerCase();
  const phoneDigits = user?.phone ? user.phone.replace(/[^0-9]/g, '') : '';
  const phone10 = phoneDigits.slice(-10);

  for (const key of Object.keys(wallets)) {
    const cleanKey = key.replace(/[^0-9a-zA-Z]/g, '').toLowerCase();
    if (
      (cleanId && (cleanKey === cleanId || cleanKey.endsWith(cleanId) || cleanId.endsWith(cleanKey))) ||
      (phone10 && phone10.length >= 6 && cleanKey.includes(phone10)) ||
      (phoneDigits && phoneDigits.length >= 6 && cleanKey.includes(phoneDigits))
    ) {
      keysToUpdate.add(key);
    }
  }

  keysToUpdate.forEach((k) => {
    if (k) {
      updated[k] = { ...updatedWallet };
    }
  });

  return updated;
}

export interface CentralStateResponse {
  success: boolean;
  user?: UserProfile;
  users?: UserProfile[];
  transactions: Transaction[];
  investments: ActiveInvestment[];
  wallet?: Wallet;
  wallets?: Record<string, Wallet>;
  plans?: InvestmentPlan[];
  rules?: AppRules;
  liveConfig?: LiveInterfaceConfig;
  treasury?: CompanyTreasury;
  treasuryLogs?: TreasuryLog[];
  bankDetails?: BankAccountDetails | Record<string, BankAccountDetails> | null;
  companyProfile?: CompanyProfile;
  messages?: AdminMessage[];
  lastUpdated: string;
  serverTime?: number;
}

const API_BASE = '/api';

export function formatDatabaseToCentralResponse(
  fs: any,
  userId?: string,
  role: UserRole = 'USER'
): CentralStateResponse | null {
  if (!fs) return null;

  const clampedInvestments = normalizeInvestmentsList(
    (fs.investments || []).map((i: any) => clampPostResetInvestment(i, fs.rules || null))
  );
  const cleanPlans = Array.isArray(fs.plans) ? sanitizePlans(fs.plans).sanitized : [];
  const cleanTxns = (fs.transactions || []).filter(
    (t: any) =>
      t &&
      !/^txn-ddp-.*-t\d+-c\d+/.test(String(t.id || '')) &&
      !/^txn-ddp-m-.*-m\d+/.test(String(t.id || ''))
  );

  if (role === 'ADMIN') {
    return {
      success: true,
      users: (fs.users || []).filter((u: any) => u && u.id),
      transactions: cleanTxns,
      investments: clampedInvestments,
      wallets: fs.wallets || {},
      plans: cleanPlans,
      rules: fs.rules || undefined,
      liveConfig: fs.liveConfig || undefined,
      treasury: fs.treasury || undefined,
      treasuryLogs: fs.treasuryLogs || [],
      bankDetails: fs.bankDetails || {},
      companyProfile: fs.companyProfile || undefined,
      messages: fs.messages || [],
      lastUpdated: fs.lastUpdated,
      serverTime: Date.now(),
    };
  } else {
    const { user: foundUser, aliases } = userId
      ? findUserAndAllAliases(userId, fs.users || [])
      : { user: null, aliases: [] };

    const targetIdentity = foundUser || userId || '';
    const userTxns = cleanTxns.filter((t: any) => {
      if (!t || !targetIdentity) return false;
      return doesRecordBelongToUser(targetIdentity, t);
    });
    const userInvestments = clampedInvestments.filter(
      (i: any) => i && targetIdentity && doesRecordBelongToUser(targetIdentity, i)
    );
    const userWallet = userId
      ? getWalletForUser(userId, fs.wallets || {}, fs.users || [], clampedInvestments, cleanTxns)
      : {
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
    const userBank = (userId && fs.bankDetails && fs.bankDetails[userId]) || null;
    const { aliases: msgAliases } = userId
      ? findUserAndAllAliases(userId, fs.users || [])
      : { aliases: [] };
    const lowerAliases = msgAliases.map((a) => a.toLowerCase());

    const hasInvestmentsForMsg = userInvestments.some((inv: any) => inv.status === 'ACTIVE');

    const userWalletForMsg = userId ? userWallet : null;
    const hasPositiveBalanceForMsg = userWalletForMsg
      ? (userWalletForMsg.cpBalance || 0) > 0 || (userWalletForMsg.cashBalance || 0) > 0 || (userWalletForMsg.gpBalance || 0) > 0
      : false;

    const userMsgs = (fs.messages || []).filter((m: any) => {
      if (!m) return false;
      if (m.targetType === 'ALL' || !m.targetType || m.targetUserId === 'ALL') return true;
      if (m.targetType === 'SINGLE') {
        const tId = (m.targetUserId || '').toLowerCase();
        const tLogin = (m.targetUserLoginId || '').toLowerCase();
        return lowerAliases.includes(tId) || lowerAliases.includes(tLogin);
      }
      if (m.targetType === 'INVESTORS') return hasInvestmentsForMsg;
      if (m.targetType === 'POSITIVE_BALANCE') return hasPositiveBalanceForMsg;
      if (m.targetType === 'SELECTED') {
        if (!Array.isArray(m.targetUserIds)) return false;
        const selectedList = m.targetUserIds.map((id: any) => String(id).toLowerCase());
        return lowerAliases.some((alias) => selectedList.includes(alias));
      }
      return false;
    });

    return {
      success: true,
      transactions: userTxns,
      investments: userInvestments,
      wallet: userWallet,
      plans: cleanPlans,
      rules: fs.rules || undefined,
      liveConfig: fs.liveConfig || undefined,
      bankDetails: userBank,
      companyProfile: fs.companyProfile || undefined,
      messages: userMsgs,
      lastUpdated: fs.lastUpdated,
      serverTime: Date.now(),
    };
  }
}

/**
 * Selects the authoritative wallet between API server state and live Firestore state.
 * Prevents an out-of-sync server (whose background tick bumps global lastUpdated) from
 * wiping out a CP balance credited on another server / in Firestore.
 */
function pickAuthoritativeWallet(
  userOrId: string | UserProfile,
  apiWallet: Wallet | null | undefined,
  fsWallet: Wallet | null | undefined,
  apiTxns: Transaction[] = [],
  fsTxns: Transaction[] = [],
  preferFs: boolean = true
): Wallet | null {
  if (!apiWallet && !fsWallet) return null;
  if (!apiWallet) return fsWallet || null;
  if (!fsWallet) return apiWallet;

  const apiCp = Number(apiWallet.cpBalance || 0) + Number(apiWallet.cashBalance || 0);
  const fsCp = Number(fsWallet.cpBalance || 0) + Number(fsWallet.cashBalance || 0);
  const apiCpTs = Number(apiWallet.cpUpdatedAt || apiWallet.updatedAt || 0);
  const fsCpTs = Number(fsWallet.cpUpdatedAt || fsWallet.updatedAt || 0);

  // 1. Explicit per-wallet timestamp wins whenever present and distinct
  if (apiCpTs !== fsCpTs && (apiCpTs > 0 || fsCpTs > 0)) {
    return fsCpTs > apiCpTs ? fsWallet : apiWallet;
  }

  // 2. If CP values differ without timestamps (legacy records), compare admin adjustment transactions
  if (apiCp !== fsCp) {
    const isAdminCpAdj = (t: Transaction) =>
      Boolean(
        t &&
          String(t.id || '').startsWith('txn-adm-adj-') &&
          t.status === 'SUCCESS' &&
          (t.withdrawalSource === 'CASH' || t.type === 'DEPOSIT' || t.type === 'SWAP_GP_TO_CP') &&
          doesRecordBelongToUser(userOrId, t)
      );

    const apiAdjs = (apiTxns || []).filter(isAdminCpAdj);
    const fsAdjs = (fsTxns || []).filter(isAdminCpAdj);
    const apiAdjIds = new Set(apiAdjs.map((t) => t.id));
    const fsAdjIds = new Set(fsAdjs.map((t) => t.id));

    const fsOnlyAdj = fsAdjs.filter((t) => !apiAdjIds.has(t.id));
    const apiOnlyAdj = apiAdjs.filter((t) => !fsAdjIds.has(t.id));

    if (fsOnlyAdj.length > 0 && apiOnlyAdj.length === 0) {
      return fsWallet;
    }
    if (apiOnlyAdj.length > 0 && fsOnlyAdj.length === 0) {
      return apiWallet;
    }
    if (fsOnlyAdj.length > 0 && apiOnlyAdj.length > 0) {
      const latestFs = Math.max(...fsOnlyAdj.map((t) => Number(t.timestamp || new Date(t.date || 0).getTime())));
      const latestApi = Math.max(...apiOnlyAdj.map((t) => Number(t.timestamp || new Date(t.date || 0).getTime())));
      return latestFs >= latestApi ? fsWallet : apiWallet;
    }

    // If API reports 0 CP while Firestore has positive CP backed by an admin credit txn, trust Firestore
    if (apiCp === 0 && fsCp > 0 && fsAdjs.some((t) => t.type === 'DEPOSIT' && Number(t.amount || 0) > 0)) {
      return fsWallet;
    }
    if (fsCp === 0 && apiCp > 0 && apiAdjs.some((t) => t.type === 'DEPOSIT' && Number(t.amount || 0) > 0)) {
      return apiWallet;
    }
  }

  return preferFs ? fsWallet : apiWallet;
}

/**
 * Fetch the latest real-time central database state.
 * If user is ADMIN, receives global platform state (all txns, all investments, all users, treasury).
 * If user is regular USER, receives user's transactions, investments, wallet, bank details, plus active plans & rules.
 */
export async function fetchCentralState(
  userId?: string,
  role: UserRole = 'USER'
): Promise<CentralStateResponse | null> {
  const params = new URLSearchParams();
  if (userId) params.append('userId', userId);
  params.append('role', role);
  params.append('t', Date.now().toString());

  // Always fetch BOTH current server API AND live Firebase Firestore in parallel so every URL/device stays 100% unified
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/central/state?${params.toString()}`, {
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    }).then(async (res) => (res.ok ? ((await res.json().catch(() => null)) as CentralStateResponse | null) : null)),
    fetchFullFirestoreState(),
  ]);

  const data = apiSettled.status === 'fulfilled' && apiSettled.value?.success ? apiSettled.value : null;
  const fsState = fsSettled.status === 'fulfilled' ? fsSettled.value : getCachedFirestoreState();
  const fsFormatted = fsState ? formatDatabaseToCentralResponse(fsState, userId, role) : null;

  if (data) {
    if ((data as any).firestoreWritePaused === false) {
      markWriteQuotaExhausted(false);
    }
    if (Array.isArray((data as any).deletedUserIds)) {
      (data as any).deletedUserIds.forEach((id: string) => recordDeletedUserId(id));
    }
    if (data.users && Array.isArray(data.users)) {
      data.users = data.users.filter((u: any) => u && u.id && !isUserDeleted(u));
    }
  }

  // Merge API state + Shared Firestore state so neither container can hide records written on another host
  if (data && fsFormatted) {
    const apiTs = data.lastUpdated ? new Date(data.lastUpdated).getTime() : 0;
    const fsTs = fsFormatted.lastUpdated ? new Date(fsFormatted.lastUpdated).getTime() : 0;
    const preferFs = fsTs >= apiTs;

    // Union transactions by id/referenceId, preferring final statuses over PENDING and filtering out legacy daily-deposit tranche payouts
    const txnMap = new Map<string, Transaction>();
    const addTxn = (t: Transaction) => {
      if (!t) return;
      const k = t.id || t.referenceId;
      if (!k) return;
      if (/^txn-ddp-.*-t\d+-c\d+/.test(String(k))) return;
      const prev = txnMap.get(k);
      if (!prev) {
        txnMap.set(k, t);
      } else {
        const prevFinal = prev.status === 'SUCCESS' || prev.status === 'REJECTED' || prev.status === 'FAILED';
        const incFinal = t.status === 'SUCCESS' || t.status === 'REJECTED' || t.status === 'FAILED';
        if (prevFinal && t.status === 'PENDING') return;
        if (incFinal && prev.status === 'PENDING') {
          txnMap.set(k, { ...prev, ...t });
        } else {
          const prevTime = Number(prev.timestamp || (prev.date ? new Date(prev.date).getTime() : 0));
          const incTime = Number(t.timestamp || (t.date ? new Date(t.date).getTime() : 0));
          txnMap.set(k, incTime >= prevTime ? { ...prev, ...t } : { ...t, ...prev });
        }
      }
    };
    (preferFs ? (data.transactions || []) : (fsFormatted.transactions || [])).forEach(addTxn);
    (preferFs ? (fsFormatted.transactions || []) : (data.transactions || [])).forEach(addTxn);
    const mergedTxns = Array.from(txnMap.values()).sort(
      (a, b) => (b.timestamp || new Date(b.date || 0).getTime()) - (a.timestamp || new Date(a.date || 0).getTime())
    );

    // Union investments by id, clamping any stale pre-reset inflation (e.g. 271 cycles / ₹11,111)
    const activeRulesForClamp = (preferFs && fsFormatted.rules) ? fsFormatted.rules : (data.rules || fsFormatted.rules || null);
    const invMap = new Map<string, ActiveInvestment>();
    const addInv = (rawInv: ActiveInvestment) => {
      if (!rawInv?.id) return;
      const inv = rawInv.planId === 'daily-deposit'
        ? normalizeInvestmentsList([rawInv])[0]
        : clampPostResetInvestment(rawInv, activeRulesForClamp);
      const prev = invMap.get(inv.id);
      if (!prev) {
        invMap.set(inv.id, inv);
      } else if (inv.planId === 'daily-deposit' || prev.planId === 'daily-deposit') {
        const prevHistLen = Array.isArray(prev.dailyDepositHistory) ? prev.dailyDepositHistory.length : 0;
        const incHistLen = Array.isArray(inv.dailyDepositHistory) ? inv.dailyDepositHistory.length : 0;
        const bestBase =
          incHistLen > prevHistLen ||
          Number(inv.investedAmount || 0) > Number(prev.investedAmount || 0) ||
          Number(inv.depositDaysCount || 0) > Number(prev.depositDaysCount || 0) ||
          inv.status === 'COMPLETED'
            ? { ...prev, ...inv }
            : { ...inv, ...prev };
        invMap.set(inv.id, normalizeInvestmentsList([bestBase])[0]);
      } else {
        const prevReset = Number(prev.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
        const incReset = Number(inv.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
        if (incReset && !prevReset) {
          invMap.set(inv.id, clampPostResetInvestment({ ...prev, ...inv }, activeRulesForClamp));
          return;
        }
        if (prevReset && !incReset) {
          invMap.set(inv.id, clampPostResetInvestment({ ...inv, ...prev }, activeRulesForClamp));
          return;
        }
        const maxCycles = Math.max(prev.completedCyclesCount || 0, inv.completedCyclesCount || 0);
        const maxEarned = Math.max(prev.earnedSoFar || 0, inv.earnedSoFar || 0);
        const maxWithdrawn = Math.max(prev.totalWithdrawn || 0, inv.totalWithdrawn || 0);
        invMap.set(
          inv.id,
          clampPostResetInvestment(
            {
              ...prev,
              ...inv,
              completedCyclesCount: maxCycles,
              cyclesCompleted: maxCycles,
              earnedSoFar: maxEarned,
              totalEarnedSoFar: maxEarned,
              totalWithdrawn: maxWithdrawn,
            },
            activeRulesForClamp
          )
        );
      }
    };
    (preferFs ? (data.investments || []) : (fsFormatted.investments || [])).forEach(addInv);
    (preferFs ? (fsFormatted.investments || []) : (data.investments || [])).forEach(addInv);
    const mergedInvs = Array.from(invMap.values());

    // Union messages by id preserving read/dismissed lists
    const msgMap = new Map<string, AdminMessage>();
    [...(data.messages || []), ...(fsFormatted.messages || [])].forEach((m) => {
      if (!m?.id) return;
      const prev = msgMap.get(m.id);
      if (!prev) {
        msgMap.set(m.id, m);
      } else {
        msgMap.set(m.id, {
          ...prev,
          ...m,
          readByUserIds: Array.from(new Set([...(prev.readByUserIds || []), ...(m.readByUserIds || [])])),
          dismissedByUserIds: Array.from(new Set([...(prev.dismissedByUserIds || []), ...(m.dismissedByUserIds || [])])),
        });
      }
    });
    const mergedMsgs = Array.from(msgMap.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const rawPlans = (preferFs && fsFormatted.plans?.length) ? fsFormatted.plans : (data.plans || fsFormatted.plans || []);
    const sanitizedMergedPlans = Array.isArray(rawPlans) && rawPlans.length > 0 ? sanitizePlans(rawPlans).sanitized : [];

    const merged: CentralStateResponse = {
      ...data,
      plans: sanitizedMergedPlans,
      rules: (preferFs && fsFormatted.rules) ? fsFormatted.rules : (data.rules || fsFormatted.rules),
      liveConfig: (preferFs && fsFormatted.liveConfig) ? fsFormatted.liveConfig : (data.liveConfig || fsFormatted.liveConfig),
      companyProfile: (preferFs && fsFormatted.companyProfile) ? fsFormatted.companyProfile : (data.companyProfile || fsFormatted.companyProfile),
      treasury: (() => {
        const apiTr = data.treasury;
        const fsTr = fsFormatted.treasury;
        if (apiTr && fsTr) {
          const apiTrTs = apiTr.lastUpdated ? new Date(apiTr.lastUpdated).getTime() : 0;
          const fsTrTs = fsTr.lastUpdated ? new Date(fsTr.lastUpdated).getTime() : 0;
          if (apiTrTs !== fsTrTs && (apiTrTs > 0 || fsTrTs > 0)) {
            return fsTrTs > apiTrTs ? fsTr : apiTr;
          }
          return preferFs ? fsTr : apiTr;
        }
        return fsTr || apiTr;
      })(),
      treasuryLogs: (() => {
        const lMap = new Map<string, TreasuryLog>();
        [...(data.treasuryLogs || []), ...(fsFormatted.treasuryLogs || [])].forEach((l) => {
          if (l?.id) lMap.set(l.id, l);
        });
        const combined = Array.from(lMap.values()).sort(
          (a: any, b: any) => (b.timestamp || new Date(b.date || 0).getTime()) - (a.timestamp || new Date(a.date || 0).getTime())
        );
        return combined.length > 0 ? combined : (preferFs ? (fsFormatted.treasuryLogs || []) : (data.treasuryLogs || []));
      })(),
      transactions: mergedTxns,
      investments: mergedInvs,
      messages: mergedMsgs,
      lastUpdated: preferFs ? fsFormatted.lastUpdated : data.lastUpdated,
    };

    if (role === 'ADMIN') {
      const userMap = new Map<string, UserProfile>();
      (data.users || []).forEach((u) => { if (u?.id && !isUserDeleted(u)) userMap.set(u.id, u); });
      (fsFormatted.users || []).forEach((u) => {
        if (u?.id && !isUserDeleted(u)) {
          const prev = userMap.get(u.id);
          userMap.set(u.id, prev ? (preferFs ? { ...prev, ...u } : { ...u, ...prev }) : u);
        }
      });
      merged.users = Array.from(userMap.values());
      const mergedWallets: Record<string, Wallet> = { ...(data.wallets || {}), ...(preferFs ? fsFormatted.wallets : {}) };
      for (const u of merged.users) {
        if (!u?.id || u.role === 'ADMIN') continue;
        const { aliases } = findUserAndAllAliases(u.id, merged.users);
        const apiUserW = aliases.map((k) => data.wallets?.[k]).find(Boolean) || data.wallets?.[u.id] || null;
        const fsUserW = aliases.map((k) => fsFormatted.wallets?.[k]).find(Boolean) || fsFormatted.wallets?.[u.id] || null;
        const chosenW = pickAuthoritativeWallet(
          u,
          apiUserW,
          fsUserW,
          data.transactions || [],
          fsFormatted.transactions || [],
          preferFs
        );
        const reconciled = reconcileUserWallet(u, chosenW, mergedInvs, mergedTxns);
        aliases.forEach((k) => {
          if (k) mergedWallets[k] = { ...reconciled };
        });
      }
      merged.wallets = mergedWallets;

      updateFirestoreBridgeCache(
        {
          users: merged.users,
          wallets: mergedWallets,
          investments: mergedInvs,
          transactions: mergedTxns,
          plans: merged.plans || [],
          rules: merged.rules || null,
          liveConfig: merged.liveConfig || null,
          bankDetails: (merged.bankDetails as Record<string, BankAccountDetails>) || {},
          treasury: merged.treasury || null,
          treasuryLogs: merged.treasuryLogs || [],
          messages: mergedMsgs,
          lastUpdated: merged.lastUpdated || new Date().toISOString(),
        },
        { isFullSnapshot: true }
      );
    } else if (userId) {
      const userObj = (fsState?.users || []).find((u) => u && (u.id === userId || u.loginId === userId)) || userId;
      const chosenUserWallet = pickAuthoritativeWallet(
        userObj,
        data.wallet || null,
        fsFormatted.wallet || null,
        data.transactions || [],
        fsFormatted.transactions || [],
        preferFs
      );
      const reconciledUserWallet = reconcileUserWallet(
        userObj,
        chosenUserWallet,
        mergedInvs,
        mergedTxns
      );
      merged.wallet = reconciledUserWallet;
      const { aliases } = findUserAndAllAliases(userId, fsState?.users || []);
      const walletsMap: Record<string, Wallet> = {};
      aliases.forEach((alias) => {
        if (alias) walletsMap[alias] = reconciledUserWallet;
      });
      updateFirestoreBridgeCache(
        {
          transactions: mergedTxns,
          investments: mergedInvs,
          wallets: walletsMap,
          bankDetails: merged.bankDetails ? { [userId]: merged.bankDetails as BankAccountDetails } : {},
          plans: merged.plans || [],
          rules: merged.rules || null,
          liveConfig: merged.liveConfig || null,
          messages: mergedMsgs,
          lastUpdated: merged.lastUpdated || new Date().toISOString(),
        },
        { isFullSnapshot: false }
      );
    }

    return merged;
  }

  if (data) {
    if (role === 'ADMIN') {
      updateFirestoreBridgeCache(
        {
          users: data.users || [],
          wallets: data.wallets || {},
          investments: data.investments || [],
          transactions: data.transactions || [],
          plans: data.plans || [],
          rules: data.rules || null,
          liveConfig: data.liveConfig || null,
          bankDetails: (data.bankDetails as Record<string, BankAccountDetails>) || {},
          treasury: data.treasury || null,
          treasuryLogs: data.treasuryLogs || [],
          messages: data.messages || [],
          lastUpdated: data.lastUpdated || new Date().toISOString(),
        },
        { isFullSnapshot: true }
      );
    } else if (userId) {
      const { aliases } = findUserAndAllAliases(userId, []);
      const walletsMap: Record<string, Wallet> = {};
      if (data.wallet) {
        aliases.forEach((alias) => {
          if (alias) walletsMap[alias] = data.wallet!;
        });
      }
      updateFirestoreBridgeCache(
        {
          transactions: data.transactions || [],
          investments: data.investments || [],
          wallets: walletsMap,
          bankDetails: data.bankDetails ? { [userId]: data.bankDetails as BankAccountDetails } : {},
          plans: data.plans || [],
          rules: data.rules || null,
          liveConfig: data.liveConfig || null,
          messages: data.messages || [],
          lastUpdated: data.lastUpdated || new Date().toISOString(),
        },
        { isFullSnapshot: false }
      );
    }
    return data;
  }

  if (fsFormatted) {
    return fsFormatted;
  }

  const cached = getCachedFirestoreState();
  if (cached) {
    const formatted = formatDatabaseToCentralResponse(cached, userId, role);
    if (formatted) return formatted;
  }

  return null;
}

/**
 * Post a new transaction (Deposit / Withdrawal / Investment / GP Swap) to BOTH Express API & Firebase Firestore
 */
export async function apiCreateTransaction(
  transaction: Transaction,
  userId: string,
  wallet?: Wallet
): Promise<{ success: boolean; transaction?: Transaction; wallet?: Wallet; error?: string }> {
  const newTxn: Transaction = {
    ...transaction,
    id: transaction.id || `txn-${Date.now()}`,
    userId,
    timestamp: transaction.timestamp || Date.now(),
    date: transaction.date || new Date().toISOString(),
  };

  const txNowTs = Date.now();
  const isCpAffectingTxn =
    newTxn.type === 'SWAP_GP' ||
    newTxn.type === 'SWAP_GP_TO_CP' ||
    newTxn.type === 'TRANSFER' ||
    newTxn.type === 'DEPOSIT' ||
    newTxn.type === 'ADMIN_ADD' ||
    newTxn.type === 'WITHDRAWAL' ||
    newTxn.type === 'REFERRAL_BONUS';
  const normalizedWallet: Wallet | undefined = wallet
    ? {
        ...wallet,
        updatedAt: Math.max(txNowTs, Number(wallet.updatedAt || 0)),
        ...(isCpAffectingTxn
          ? { cpUpdatedAt: Math.max(txNowTs, Number(wallet.cpUpdatedAt || 0)) }
          : wallet.cpUpdatedAt
          ? { cpUpdatedAt: wallet.cpUpdatedAt }
          : {}),
      }
    : undefined;

  const { aliases } = findUserAndAllAliases(userId, getCachedFirestoreState()?.users || []);
  const walletsMap: Record<string, Wallet> = {};
  if (normalizedWallet) {
    aliases.forEach((alias) => {
      if (alias) walletsMap[alias] = normalizedWallet;
    });
  }
  updateFirestoreBridgeCache(
    {
      transactions: [newTxn],
      ...(normalizedWallet ? { wallets: walletsMap } : {}),
    },
    { isFullSnapshot: false }
  );

  // Persist to BOTH server API and Firebase Firestore simultaneously
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction: newTxn, userId, wallet: normalizedWallet }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      await saveTransactionsToFirestore([newTxn]);
      if (normalizedWallet) {
        await saveWalletsToFirestore(walletsMap);
      }
      return true;
    })(),
  ]);

  const apiResult = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiResult && apiResult.success) {
    if (apiResult.wallet) {
      const apiWalletsMap: Record<string, Wallet> = {};
      aliases.forEach((alias) => {
        if (alias) apiWalletsMap[alias] = apiResult.wallet;
      });
      updateFirestoreBridgeCache({ wallets: apiWalletsMap }, { isFullSnapshot: false });
      saveWalletsToFirestore(apiWalletsMap).catch(() => {});
    }
    return apiResult;
  }

  const fsOk = fsSettled.status === 'fulfilled' && fsSettled.value === true;
  if (fsOk) {
    return { success: true, transaction: newTxn, wallet };
  }

  return { success: false, error: 'Database write failed' };
}

/**
 * Admin updates transaction status (e.g. APPROVE / REJECT deposit or withdrawal) across API & Firestore
 */
export async function apiUpdateTransaction(
  transaction: Transaction,
  adminId?: string
): Promise<{
  success: boolean;
  transaction?: Transaction;
  wallet?: Wallet;
  treasury?: CompanyTreasury;
  error?: string;
}> {
  updateFirestoreBridgeCache({ transactions: [transaction] }, { isFullSnapshot: false });

  const [apiSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/transactions/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction, adminId }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveTransactionsToFirestore([transaction]),
  ]);

  const apiResult = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiResult && apiResult.success) {
    const targetUserId = transaction.userId || '';
    const promises: Promise<any>[] = [];
    if (apiResult.wallet && targetUserId) {
      const { aliases } = findUserAndAllAliases(targetUserId, getCachedFirestoreState()?.users || []);
      const wMap: Record<string, Wallet> = {};
      aliases.forEach((a) => { if (a) wMap[a] = apiResult.wallet; });
      updateFirestoreBridgeCache({ wallets: wMap }, { isFullSnapshot: false });
      promises.push(saveWalletsToFirestore(wMap));
    }
    if (apiResult.treasury) {
      updateFirestoreBridgeCache({ treasury: apiResult.treasury }, { isFullSnapshot: false });
      promises.push(saveTreasuryToFirestore(apiResult.treasury));
    }
    await Promise.allSettled(promises);
    return apiResult;
  }

  // Direct Firestore fallback for Vercel
  try {
    const fs = await fetchFullFirestoreState();
    const currentTxns = fs?.transactions || [];
    const currentWallets = fs?.wallets || {};
    const currentTreasury: CompanyTreasury = fs?.treasury || {
      balance: 1000000,
      minAlertThreshold: 500000,
      totalInjected: 1000000,
      totalDeducted: 0,
      totalTransferredToUsers: 0,
      lastUpdated: new Date().toISOString(),
    };

    const targetUserId = transaction.userId || '';
    const existingTxn = currentTxns.find((t) => t.id === transaction.id);
    const userWallet: Wallet = targetUserId ? getWalletForUser(targetUserId, currentWallets, fs?.users || []) : {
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

    const isSuccess = (transaction.status as string) === 'SUCCESS';
    const wasSuccess = (existingTxn?.status as string) === 'SUCCESS';
    const isRejected = (transaction.status as string) === 'REJECTED' || (transaction.status as string) === 'FAILED';

    if (transaction.type === 'DEPOSIT' && isSuccess && !wasSuccess) {
      userWallet.cpBalance = (userWallet.cpBalance || 0) + Number(transaction.amount || 0);
      userWallet.pendingDeposits = Math.max(0, (userWallet.pendingDeposits || 0) - Number(transaction.amount || 0));
    } else if (transaction.type === 'DEPOSIT' && isRejected) {
      userWallet.pendingDeposits = Math.max(0, (userWallet.pendingDeposits || 0) - Number(transaction.amount || 0));
    } else if (transaction.type === 'WITHDRAWAL' && isSuccess && !wasSuccess) {
      userWallet.pendingWithdrawals = Math.max(0, (userWallet.pendingWithdrawals || 0) - Number(transaction.amount || 0));
      currentTreasury.balance = Math.max(0, currentTreasury.balance - Number(transaction.amount || 0));
      currentTreasury.totalTransferredToUsers = (currentTreasury.totalTransferredToUsers || 0) + Number(transaction.amount || 0);
    } else if (transaction.type === 'WITHDRAWAL' && isRejected && existingTxn?.status !== 'REJECTED') {
      const grossAmt = Number(transaction.grossAmount || existingTxn?.grossAmount || transaction.amount || 0);
      userWallet.pendingWithdrawals = Math.max(0, (userWallet.pendingWithdrawals || 0) - Number(transaction.amount || 0));
      if (transaction.withdrawalSource === 'ROYALTY') {
        userWallet.royaltyCpBalance = (userWallet.royaltyCpBalance || 0) + grossAmt;
      } else if (transaction.withdrawalSource === 'EARNING') {
        userWallet.cpBalance = (userWallet.cpBalance || 0) + grossAmt;
        userWallet.earningCpBalance = (userWallet.earningCpBalance || 0) + grossAmt;
      } else {
        userWallet.cpBalance = (userWallet.cpBalance || 0) + grossAmt;
      }
    }

    const updatedTxns = currentTxns.map((t) => (t.id === transaction.id ? { ...t, ...transaction } : t));
    if (targetUserId) {
      const updatedWallets = updateWalletForUserInMap(targetUserId, currentWallets, fs?.users || [], userWallet);
      await saveWalletsToFirestore(updatedWallets);
    }
    await saveTransactionsToFirestore(updatedTxns);
    await saveTreasuryToFirestore(currentTreasury);

    return { success: true, transaction, wallet: userWallet, treasury: currentTreasury };
  } catch (fsErr: any) {
    return { success: false, error: fsErr.message || 'Firestore write failed' };
  }
}

/**
 * Admin adds a manual transaction
 */
export async function apiAddTransaction(
  transaction: Transaction
): Promise<{ success: boolean; transaction?: Transaction; treasury?: CompanyTreasury; error?: string }> {
  updateFirestoreBridgeCache({ transactions: [transaction] }, { isFullSnapshot: false });

  const [apiSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/transactions/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveTransactionsToFirestore([transaction]),
  ]);

  const result = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (result && result.success) {
    if (result.treasury) {
      updateFirestoreBridgeCache({ treasury: result.treasury }, { isFullSnapshot: false });
      await saveTreasuryToFirestore(result.treasury).catch(() => {});
    }
    return result;
  }

  try {
    const fs = await fetchFullFirestoreState();
    let updatedTreasury = fs?.treasury;
    const amount = Number(transaction.amount || 0);
    if (transaction.status === 'SUCCESS' && (transaction.type === 'DEPOSIT' || transaction.type === 'ADMIN_ADD') && amount > 0 && fs?.treasury) {
      const prevBal = fs.treasury.balance || 0;
      const newBal = Math.max(0, prevBal - amount);
      updatedTreasury = {
        ...fs.treasury,
        balance: newBal,
        totalTransferredToUsers: (fs.treasury.totalTransferredToUsers || 0) + amount,
        totalDeducted: (fs.treasury.totalDeducted || 0) + amount,
      };
      await saveTreasuryToFirestore(updatedTreasury);
    }

    return { success: true, transaction, treasury: updatedTreasury };
  } catch (fsErr: any) {
    return { success: false, error: fsErr.message };
  }
}

/**
 * Admin deletes a transaction across both API and Firestore
 */
export async function apiDeleteTransaction(
  transactionId: string
): Promise<{ success: boolean; error?: string }> {
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/transactions/${transactionId}`, {
      method: 'DELETE',
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    deleteTransactionFromFirestore(transactionId),
  ]);

  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true };
  return { success: false, error: 'Failed to delete transaction' };
}

/**
 * User subscribes / creates a new ActiveInvestment across both API and Firestore
 */
export async function apiCreateInvestment(
  investment: ActiveInvestment,
  userId: string,
  wallet?: Wallet
): Promise<{ success: boolean; investment?: ActiveInvestment; wallet?: Wallet; error?: string }> {
  const { aliases } = findUserAndAllAliases(userId, getCachedFirestoreState()?.users || []);
  const wMap: Record<string, Wallet> = {};
  if (wallet) {
    aliases.forEach((a) => { if (a) wMap[a] = wallet; });
  }
  updateFirestoreBridgeCache(
    {
      investments: [investment],
      ...(wallet ? { wallets: wMap } : {}),
    },
    { isFullSnapshot: false }
  );

  const [apiSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/investments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ investment, userId, wallet }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      await saveInvestmentsToFirestore([investment]);
      if (wallet) await saveWalletsToFirestore(wMap);
    })(),
  ]);

  const result = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (result && result.success) {
    if (result.wallet) {
      const apiWMap: Record<string, Wallet> = {};
      aliases.forEach((a) => { if (a) apiWMap[a] = result.wallet; });
      updateFirestoreBridgeCache({ wallets: apiWMap }, { isFullSnapshot: false });
      await saveWalletsToFirestore(apiWMap).catch(() => {});
    }
    return result;
  }

  try {
    const fs = await fetchFullFirestoreState();
    const currentInvestments = fs?.investments || [];
    const currentWallets = fs?.wallets || {};
    const existingWallet = getWalletForUser(userId, currentWallets, fs?.users || []);
    let userWallet: Wallet = wallet ? { ...existingWallet, ...wallet } : { ...existingWallet };

    if (!wallet) {
      userWallet.gpBalance = Math.max(0, (userWallet.gpBalance || 0) - investment.investedAmount);
      userWallet.totalInvested = (userWallet.totalInvested || 0) + investment.investedAmount;
    }

    const updatedWallets = updateWalletForUserInMap(userId, currentWallets, fs?.users || [], userWallet);
    const updatedInvestments = [investment, ...currentInvestments.filter((i) => i.id !== investment.id)];

    await saveInvestmentsToFirestore(updatedInvestments);
    await saveWalletsToFirestore(updatedWallets);

    updateFirestoreBridgeCache({
      wallets: {
        [userId]: userWallet,
      },
    });

    return { success: true, investment, wallet: userWallet };
  } catch (fsErr: any) {
    return { success: false, error: fsErr.message };
  }
}

/**
 * Updates an existing investment (earnings collection, cycle advance, renewal, completion)
 */
export async function apiUpdateInvestment(
  investment: ActiveInvestment,
  walletUpdatesOrUserId?: Partial<Wallet> | string,
  userId?: string
): Promise<{ success: boolean; investment?: ActiveInvestment; wallet?: Wallet; error?: string }> {
  let resolvedWalletUpdates: Partial<Wallet> | undefined;
  let resolvedUserId: string | undefined = userId;

  if (typeof walletUpdatesOrUserId === 'string') {
    resolvedUserId = walletUpdatesOrUserId;
  } else if (walletUpdatesOrUserId && typeof walletUpdatesOrUserId === 'object') {
    resolvedWalletUpdates = walletUpdatesOrUserId;
  }

  updateFirestoreBridgeCache({ investments: [investment] }, { isFullSnapshot: false });

  const [apiSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/investments/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ investment, walletUpdates: resolvedWalletUpdates, userId: resolvedUserId }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveInvestmentsToFirestore([investment]),
  ]);

  const result = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (result && result.success) {
    if (resolvedUserId && result.wallet) {
      const { aliases } = findUserAndAllAliases(resolvedUserId, getCachedFirestoreState()?.users || []);
      const wMap: Record<string, Wallet> = {};
      aliases.forEach((a) => { if (a) wMap[a] = result.wallet; });
      await saveWalletsToFirestore(wMap).catch(() => {});
    }
    return result;
  }

  try {
    const fs = await fetchFullFirestoreState();
    let updatedWallet: Wallet | undefined;
    if (resolvedUserId && resolvedWalletUpdates && fs?.wallets) {
      const currentWallets = fs.wallets;
      const cur = getWalletForUser(resolvedUserId, currentWallets, fs?.users || []);
      updatedWallet = { ...cur, ...resolvedWalletUpdates };
      const updatedWallets = updateWalletForUserInMap(resolvedUserId, currentWallets, fs?.users || [], updatedWallet);
      await saveWalletsToFirestore(updatedWallets);
    }

    return { success: true, investment, wallet: updatedWallet };
  } catch (fsErr: any) {
    return { success: false, error: fsErr.message };
  }
}

export async function apiPayDailyDepositInstallment(
  investmentId: string,
  userId: string,
  amount: number,
  autoSwapCash: boolean = true,
  daysToPay: number = 1
): Promise<{
  success: boolean;
  investment?: ActiveInvestment;
  wallet?: Wallet;
  transaction?: Transaction;
  treasury?: CompanyTreasury;
  treasuryLog?: TreasuryLog;
  error?: string;
}> {
  try {
    const res = await apiFetch(`${API_BASE}/investments/daily-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ investmentId, userId, amount, daysToPay, autoSwapCash }),
    });
    const data = await res.json().catch(() => null);
    if (data && data.success) {
      if (data.investment) {
        updateFirestoreBridgeCache({ investments: [data.investment] }, { isFullSnapshot: false });
        saveInvestmentsToFirestore([data.investment]).catch(() => {});
      }
      if (data.transaction) {
        updateFirestoreBridgeCache({ transactions: [data.transaction] }, { isFullSnapshot: false });
        saveTransactionsToFirestore([data.transaction]).catch(() => {});
      }
      if (data.wallet && userId) {
        const { aliases } = findUserAndAllAliases(userId, getCachedFirestoreState()?.users || []);
        const wMap: Record<string, Wallet> = {};
        aliases.forEach((a) => { if (a) wMap[a] = data.wallet; });
        saveWalletsToFirestore(wMap).catch(() => {});
      }
      return data;
    }
    return { success: false, error: data?.error || 'Failed to submit daily deposit installment' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

/**
 * Admin saves updated investment plans to BOTH API & Firestore
 */
export async function apiSavePlans(
  plans: InvestmentPlan[]
): Promise<{ success: boolean; plans?: InvestmentPlan[]; error?: string }> {
  updateFirestoreBridgeCache({ plans }, { isFullSnapshot: false });
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/plans/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plans }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    savePlansToFirestore(plans),
  ]);
  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, plans };
  return { success: false, error: 'Failed to save plans' };
}

/**
 * Admin saves updated platform rules to BOTH API & Firestore
 */
export async function apiSaveRules(
  rules: AppRules
): Promise<{ success: boolean; rules?: AppRules; error?: string }> {
  updateFirestoreBridgeCache({ rules }, { isFullSnapshot: false });
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/rules/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rules }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveRulesToFirestore(rules),
  ]);
  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, rules };
  return { success: false, error: 'Failed to save rules' };
}

/**
 * Admin saves live interface config (announcements, QR, UPI, etc.) to BOTH API & Firestore
 */
export async function apiSaveLiveConfig(
  liveConfig: LiveInterfaceConfig
): Promise<{ success: boolean; liveConfig?: LiveInterfaceConfig; error?: string }> {
  updateFirestoreBridgeCache({ liveConfig }, { isFullSnapshot: false });
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/live-config/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveConfig }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveLiveConfigToFirestore(liveConfig),
  ]);
  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, liveConfig };
  return { success: false, error: 'Failed to save liveConfig' };
}

/**
 * Admin updates company treasury balance and logs in BOTH API & Firestore
 */
export async function apiUpdateTreasury(
  treasury: CompanyTreasury,
  log?: TreasuryLog | TreasuryLog[]
): Promise<{ success: boolean; treasury?: CompanyTreasury; logs?: TreasuryLog[]; error?: string }> {
  const logsArray = log ? (Array.isArray(log) ? log : [log]) : undefined;
  updateFirestoreBridgeCache({ treasury, ...(logsArray ? { treasuryLogs: logsArray } : {}) }, { isFullSnapshot: false });
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/treasury/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ treasury, log }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    saveTreasuryToFirestore(treasury, logsArray),
  ]);
  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, treasury, logs: logsArray };
  return { success: false, error: 'Failed to update treasury' };
}

/**
 * User saves bank / UPI details to BOTH API & Firestore
 */
export async function apiSaveBankDetails(
  userId: string,
  details: BankAccountDetails
): Promise<{ success: boolean; details?: BankAccountDetails; error?: string }> {
  updateFirestoreBridgeCache({ bankDetails: { [userId]: details } }, { isFullSnapshot: false });
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/bank-details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, details }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      const fs = await fetchFullFirestoreState();
      const currentBank = { ...(fs?.bankDetails || {}), [userId]: details };
      return await saveBankDetailsToFirestore(currentBank);
    })(),
  ]);
  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, details };
  return { success: false, error: 'Failed to save bank details' };
}

/**
 * Admin adjusts a user's wallet (Add amount, Deduct amount, or Direct balance set)
 */
export async function apiAdminAdjustUserWallet(
  userId: string,
  wallet: Partial<Wallet>,
  adjustment?: {
    type: 'ADD' | 'DEDUCT' | 'SET';
    targetWallet: 'cpBalance' | 'royaltyCpBalance' | 'cashBalance' | 'gpBalance' | 'totalEarned' | 'royaltyEarned' | 'pendingDeposits' | 'pendingWithdrawals';
    amount: number;
    reason?: string;
  },
  adminName?: string
): Promise<{ success: boolean; wallet?: Wallet; treasury?: CompanyTreasury; error?: string }> {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  try {
    const res = await apiFetch(`${API_BASE}/admin/user-wallet/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, wallet, adjustment, adminName }),
    });
    if (res.ok) {
      const result = await res.json().catch(() => null);
      if (result && result.success) {
        if (result.wallet) {
          const nowTs = Date.now();
          const stampedWallet: Wallet = {
            ...result.wallet,
            updatedAt: result.wallet.updatedAt || nowTs,
            cpUpdatedAt: result.wallet.cpUpdatedAt || nowTs,
          };
          result.wallet = stampedWallet;
          const cachedFs = getCachedFirestoreState();
          const { aliases } = findUserAndAllAliases(userId, cachedFs?.users || []);
          const aliasWallets: Record<string, Wallet> = {};
          aliases.forEach((a) => {
            if (a) aliasWallets[a] = stampedWallet;
          });
          updateFirestoreBridgeCache(
            {
              wallets: aliasWallets,
              ...(result.transaction ? { transactions: [result.transaction, ...(cachedFs?.transactions || []).filter((t: any) => t?.id !== result.transaction.id)] } : {}),
              ...(result.treasury ? { treasury: result.treasury } : {}),
            },
            { isFullSnapshot: false }
          );

          try {
            const fs = await fetchFullFirestoreState();
            const currentWallets = fs?.wallets || {};
            const updatedWallets = updateWalletForUserInMap(userId, currentWallets, fs?.users || [], stampedWallet);
            const saveOps: Promise<any>[] = [saveWalletsToFirestore(updatedWallets)];
            if (result.transaction) {
              const currentTxns = fs?.transactions || [];
              const mergedTxns = [result.transaction, ...currentTxns.filter((t: any) => t?.id !== result.transaction.id)];
              saveOps.push(saveTransactionsToFirestore(mergedTxns));
            }
            if (result.treasury) {
              saveOps.push(saveTreasuryToFirestore(result.treasury, result.treasuryLogs));
            }
            await Promise.allSettled(saveOps);
          } catch (fsSyncErr) {
            console.log('[apiAdminAdjustUserWallet] Direct Firestore sync warn:', fsSyncErr);
          }
        }
        return result;
      }
    }
  } catch (err: any) {
    console.log('[apiAdminAdjustUserWallet] API failed, using direct Firestore:', err);
  }

  try {
    const fs = await fetchFullFirestoreState();
    const currentWallets = fs?.wallets || {};
    const existing = getWalletForUser(userId, currentWallets, fs?.users || []);

    const nowTs = Date.now();
    const hasExplicitAdj = Boolean(adjustment && typeof adjustment.amount === 'number' && adjustment.amount !== 0);
    const hasExplicitCpChange =
      typeof wallet?.cpBalance === 'number' &&
      Math.abs(wallet.cpBalance - Number(existing.cpBalance || 0)) > 0.001;
    const finalWallet: Wallet = {
      ...existing,
      ...wallet,
      updatedAt: nowTs,
      cpUpdatedAt: (hasExplicitAdj || hasExplicitCpChange)
        ? nowTs
        : (wallet?.cpUpdatedAt || existing.cpUpdatedAt || 0),
    };
    let updatedTreasury = fs?.treasury;
    
    // Calculate net transfer to user and update treasury accordingly
    let netTransferToUser = 0;
    let createdTxn: Transaction | null = null;
    if (adjustment && typeof adjustment.amount === 'number' && adjustment.amount !== 0) {
      const amount = Number(adjustment.amount);
      const adjType = adjustment.type || 'ADD';
      const rawTarget = adjustment.targetWallet || 'cpBalance';
      const targetWallet = rawTarget === 'cashBalance' ? 'cpBalance' : rawTarget;
      const currentVal = (existing as any)[targetWallet] || 0;
      
      let calculatedVal = currentVal;
      if (adjType === 'ADD') {
        calculatedVal = currentVal + amount;
        netTransferToUser = amount;
      } else if (adjType === 'DEDUCT') {
        calculatedVal = Math.max(0, currentVal - amount);
        netTransferToUser = -amount;
      } else if (adjType === 'SET') {
        calculatedVal = Math.max(0, amount);
        netTransferToUser = amount - currentVal;
      }
      (finalWallet as any)[targetWallet] = calculatedVal;

      const userObj = (fs?.users || []).find((u: any) => u && (u.id === userId || u.loginId === userId));
      const reason = adjustment.reason?.trim() || 'Admin manual balance adjustment';
      const txnType = adjType === 'ADD'
        ? (targetWallet === 'royaltyCpBalance' ? 'SWAP_GP_TO_CP' : targetWallet === 'totalEarned' ? 'RETURN_PAYOUT' : 'DEPOSIT')
        : 'WITHDRAWAL';
      const wSource = (targetWallet === 'royaltyEarned' || targetWallet === 'royaltyCpBalance')
        ? 'ROYALTY'
        : targetWallet === 'cpBalance'
        ? 'CASH'
        : 'EARNING';
      createdTxn = {
        id: `txn-adm-adj-${nowTs}-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: userObj?.id || userId,
        userLoginId: userObj?.loginId || userId,
        userName: userObj?.name || 'User',
        userPhone: userObj?.phone || '',
        type: txnType,
        withdrawalSource: wSource,
        amount,
        ...(txnType === 'SWAP_GP_TO_CP' ? { gpEarned: 0, grossAmount: 0 } : {}),
        ...(txnType === 'WITHDRAWAL' ? { grossAmount: amount } : {}),
        date: new Date(nowTs).toISOString(),
        timestamp: nowTs,
        status: 'SUCCESS',
        referenceId: 'ADM' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Admin (${adminName || 'Super Admin'}) ${adjType === 'ADD' ? 'credited' : 'deducted'} ${amount} (${targetWallet}). Reason: ${reason}`,
        noteHi: `एडमिन द्वारा ${amount} ${adjType === 'ADD' ? 'जोड़ा (Credit)' : 'घटाया (Debit)'} गया। कारण: ${reason}`,
      };
    } else if (wallet && typeof wallet === 'object') {
      const cpDiff = typeof wallet.cpBalance === 'number' ? (wallet.cpBalance - (existing.cpBalance || 0)) : 0;
      const cashDiff = typeof wallet.cashBalance === 'number' ? (wallet.cashBalance - (existing.cashBalance || 0)) : 0;
      const gpDiff = typeof wallet.gpBalance === 'number' ? (wallet.gpBalance - (existing.gpBalance || 0)) : 0;
      const earnDiff = typeof wallet.totalEarned === 'number' ? (wallet.totalEarned - (existing.totalEarned || 0)) : 0;
      const royDiff = typeof wallet.royaltyEarned === 'number' ? (wallet.royaltyEarned - (existing.royaltyEarned || 0)) : 0;
      netTransferToUser = cpDiff + cashDiff + gpDiff + earnDiff + royDiff;
    }

    if (fs?.treasury && netTransferToUser !== 0) {
      const prevBal = fs.treasury.balance || 0;
      if (netTransferToUser > 0) {
        // Funds given to user -> Treasury decreases
        updatedTreasury = {
          ...fs.treasury,
          balance: Math.max(0, prevBal - netTransferToUser),
          totalTransferredToUsers: (fs.treasury.totalTransferredToUsers || 0) + netTransferToUser,
          totalDeducted: (fs.treasury.totalDeducted || 0) + netTransferToUser,
        };
      } else {
        // Funds deducted/reclaimed from user -> Treasury increases
        const reclaimAmt = Math.abs(netTransferToUser);
        updatedTreasury = {
          ...fs.treasury,
          balance: prevBal + reclaimAmt,
          totalAdded: (fs.treasury.totalAdded || 0) + reclaimAmt,
        };
      }
      await saveTreasuryToFirestore(updatedTreasury);
    }

    const updatedWallets = updateWalletForUserInMap(userId, currentWallets, fs?.users || [], finalWallet);
    await saveWalletsToFirestore(updatedWallets);
    if (createdTxn) {
      const currentTxns = fs?.transactions || [];
      await saveTransactionsToFirestore([createdTxn, ...currentTxns.filter((t: any) => t?.id !== createdTxn!.id)]);
    }

    return { success: true, wallet: finalWallet, treasury: updatedTreasury };
  } catch (fsErr: any) {
    return { success: false, error: fsErr.message };
  }
}

/**
 * Updates wallet on server (supports either (userId, wallet) or (wallet, userId))
 */
export async function apiUpdateWallet(
  arg1: string | Wallet,
  arg2?: string | Wallet
): Promise<{ success: boolean; wallet?: Wallet; error?: string }> {
  const userId = typeof arg1 === 'string' ? arg1 : (typeof arg2 === 'string' ? arg2 : '');
  const rawWallet = (typeof arg1 === 'object' ? arg1 : (typeof arg2 === 'object' ? arg2 : undefined)) as Wallet | undefined;

  if (!userId || !rawWallet) {
    return { success: false, error: 'Invalid wallet or userId' };
  }

  const cachedUsers = getCachedFirestoreState()?.users || [];
  const cachedWallets = getCachedFirestoreState()?.wallets || {};
  const prevW = cachedWallets[userId] || (cachedUsers.length > 0 ? getWalletForUser(userId, cachedWallets, cachedUsers) : undefined);
  const nowTs = Date.now();
  const prevCp = Number(prevW?.cpBalance || 0) + Number(prevW?.cashBalance || 0);
  const nextCp = Number(rawWallet.cpBalance || 0) + Number(rawWallet.cashBalance || 0);
  const prevCpTs = Number(prevW?.cpUpdatedAt || 0);
  const rawCpTs = Number(rawWallet.cpUpdatedAt || 0);
  const looksLikeStaleZeroOverwrite = prevCp > 0 && nextCp === 0 && rawCpTs <= prevCpTs;
  const safeRawWallet: Wallet = looksLikeStaleZeroOverwrite
    ? {
        ...rawWallet,
        cpBalance: prevW?.cpBalance ?? rawWallet.cpBalance,
        cashBalance: prevW?.cashBalance ?? rawWallet.cashBalance,
        earningCpBalance: prevW?.earningCpBalance ?? rawWallet.earningCpBalance,
        royaltyCpBalance: prevW?.royaltyCpBalance ?? rawWallet.royaltyCpBalance,
      }
    : rawWallet;
  const safeNextCp = Number(safeRawWallet.cpBalance || 0) + Number(safeRawWallet.cashBalance || 0);
  const cpChanged = Boolean(prevW) && Math.abs(safeNextCp - prevCp) > 0.001;
  const resolvedCpUpdatedAt = cpChanged
    ? nowTs
    : (safeRawWallet.cpUpdatedAt || prevW?.cpUpdatedAt || undefined);
  const wallet: Wallet = {
    ...safeRawWallet,
    updatedAt: nowTs,
    ...(typeof resolvedCpUpdatedAt === 'number' && resolvedCpUpdatedAt > 0
      ? { cpUpdatedAt: resolvedCpUpdatedAt }
      : {}),
  };

  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/wallet/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, wallet }),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      const fs = await fetchFullFirestoreState();
      const fsWallets = fs?.wallets || {};
      const fsPrev = getWalletForUser(userId, fsWallets, fs?.users || []);
      const fsPrevCp = Number(fsPrev?.cpBalance || 0) + Number(fsPrev?.cashBalance || 0);
      const fsPrevCpTs = Number(fsPrev?.cpUpdatedAt || 0);
      const wToSave: Wallet =
        fsPrevCp > 0 && safeNextCp === 0 && rawCpTs <= fsPrevCpTs
          ? {
              ...wallet,
              cpBalance: fsPrev.cpBalance,
              cashBalance: fsPrev.cashBalance,
              earningCpBalance: fsPrev.earningCpBalance,
              royaltyCpBalance: fsPrev.royaltyCpBalance,
              cpUpdatedAt: fsPrev.cpUpdatedAt || wallet.cpUpdatedAt,
            }
          : wallet;
      const updatedWallets = updateWalletForUserInMap(userId, fsWallets, fs?.users || [], wToSave);
      await saveWalletsToFirestore(updatedWallets);
      return true;
    })(),
  ]);

  const result = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (result && result.success) {
    const targetWallet = result.wallet || wallet;
    const { aliases } = findUserAndAllAliases(userId, getCachedFirestoreState()?.users || []);
    const walletsMap: Record<string, Wallet> = {};
    aliases.forEach((alias) => {
      if (alias) walletsMap[alias] = targetWallet;
    });
    updateFirestoreBridgeCache({ wallets: walletsMap }, { isFullSnapshot: false });
    await saveWalletsToFirestore(walletsMap).catch(() => {});
    return result;
  }

  if (fsSettled.status === 'fulfilled' && fsSettled.value) {
    const { aliases } = findUserAndAllAliases(userId, getCachedFirestoreState()?.users || []);
    const walletsMap: Record<string, Wallet> = {};
    aliases.forEach((alias) => {
      if (alias) walletsMap[alias] = wallet;
    });
    updateFirestoreBridgeCache({ wallets: walletsMap }, { isFullSnapshot: false });
    return { success: true, wallet };
  }
  return { success: false, error: 'Failed to update wallet' };
}

/**
 * Fetch messages from central database
 */
export async function apiFetchMessages(
  userId?: string,
  role: UserRole = 'USER'
): Promise<{ success: boolean; messages: AdminMessage[] }> {
  try {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);
    params.append('role', role);
    params.append('t', Date.now().toString());

    const res = await apiFetch(`${API_BASE}/messages?${params.toString()}`);
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.messages) return { success: true, messages: data.messages };
    }
  } catch (err) {
    console.log('[apiFetchMessages] API failed, using direct Firestore:', err);
  }

  try {
    const fs = await fetchFullFirestoreState();
    const allMsgs = fs?.messages || [];
    const isReqAdmin = role === 'ADMIN' || String(role).toUpperCase() === 'ADMIN';
    if (isReqAdmin) {
      return { success: true, messages: allMsgs };
    } else {
      const { aliases } = userId ? findUserAndAllAliases(userId, fs?.users || []) : { aliases: [] };
      const lowerAliases = aliases.map((a) => a.toLowerCase());
      const filtered = allMsgs.filter((m) => {
        if (!m) return false;
        if (m.targetType === 'ALL' || !m.targetType || m.targetUserId === 'ALL') return true;
        if (m.targetType === 'SINGLE') {
          const tId = (m.targetUserId || '').toLowerCase();
          const tLogin = (m.targetUserLoginId || '').toLowerCase();
          return lowerAliases.includes(tId) || lowerAliases.includes(tLogin);
        }
        if (m.targetType === 'SELECTED') {
          if (!Array.isArray(m.targetUserIds)) return false;
          const selectedList = m.targetUserIds.map((id: any) => String(id).toLowerCase());
          return lowerAliases.some((alias) => selectedList.includes(alias));
        }
        if (userId && (m.targetUserId === userId || (Array.isArray(m.targetUserIds) && m.targetUserIds.includes(userId)))) return true;
        return false;
      });
      return { success: true, messages: filtered };
    }
  } catch {
    return { success: false, messages: [] };
  }
}

/**
 * Admin broadcasts a message
 */
export async function apiSendAdminMessage(
  message: Partial<AdminMessage>
): Promise<{ success: boolean; message?: AdminMessage; error?: string }> {
  const newMsg: AdminMessage = {
    id: message.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: message.title || '',
    titleHi: message.titleHi || message.title || '',
    content: message.content || '',
    contentHi: message.contentHi || message.content || '',
    type: message.type || 'INFO',
    senderName: message.senderName || 'GCap Official Admin',
    targetType: message.targetType || 'ALL',
    targetUserId: message.targetUserId,
    targetUserLoginId: message.targetUserLoginId,
    targetUserName: message.targetUserName,
    targetUserIds: message.targetUserIds,
    priority: message.priority || 'NORMAL',
    category: message.category || 'ANNOUNCEMENT',
    showPopup: message.showPopup !== false,
    showAsPopup: message.showPopup !== false,
    createdAt: message.createdAt || new Date().toISOString(),
    timestamp: message.timestamp || Date.now(),
    expiresAt: message.expiresAt,
    readByUserIds: message.readByUserIds || [],
    dismissedByUserIds: message.dismissedByUserIds || [],
    actionLabel: message.actionLabel,
    actionUrl: message.actionUrl,
  };

  updateFirestoreBridgeCache({ messages: [newMsg] }, { isFullSnapshot: false });

  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/admin/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg),
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      const fs = await fetchFullFirestoreState().catch(() => null);
      const currentMsgs = fs?.messages || [];
      const updated = [newMsg, ...currentMsgs.filter((m: any) => m.id !== newMsg.id)];
      return await saveMessagesToFirestore(updated);
    })(),
  ]);

  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true, message: newMsg };
  return { success: false, error: 'Failed to send message' };
}

/**
 * Sync historical messages batch to the server
 */
export async function apiSyncAdminMessagesBatch(
  messagesList: AdminMessage[]
): Promise<{ success: boolean; syncedCount?: number; totalMessages?: number; error?: string }> {
  try {
    const res = await apiFetch(`${API_BASE}/admin/messages/sync-batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: messagesList }),
    });
    if (res.ok) {
      const result = await res.json().catch(() => null);
      if (result && result.success) return result;
    }
  } catch (err: any) {
    console.log('[apiSyncAdminMessagesBatch] API failed, syncing directly to Firestore:', err);
  }

  try {
    const fs = await fetchFullFirestoreState().catch(() => null);
    const currentMsgs = fs?.messages || [];
    
    // Dedupe and merge with local list
    const map = new Map<string, AdminMessage>();
    for (const m of currentMsgs) {
      if (m && m.id) map.set(m.id, m);
    }
    let added = 0;
    for (const m of messagesList) {
      if (m && m.id && !map.has(m.id)) {
        map.set(m.id, m);
        added++;
      }
    }
    const merged = Array.from(map.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    await saveMessagesToFirestore(merged).catch(() => {});
    return { success: true, syncedCount: added, totalMessages: merged.length };
  } catch (fsErr: any) {
    return { success: false, error: fsErr?.message || 'Failed to sync messages' };
  }
}

/**
 * Mark a message as read by user (persists to both Backend API and Firebase Firestore)
 */
export async function apiMarkMessageRead(
  messageId: string,
  userId: string
): Promise<{ success: boolean }> {
  const [apiRes, fsRes] = await Promise.allSettled([
    apiFetch(`${API_BASE}/messages/${messageId}/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    }).then((r) => (r.ok ? r.json() : { success: false })),
    markMessageReadInFirestore(messageId, userId),
  ]);

  const okApi = apiRes.status === 'fulfilled' && apiRes.value?.success;
  const okFs = fsRes.status === 'fulfilled' && fsRes.value;
  return { success: Boolean(okApi || okFs) };
}

/**
 * Dismiss a message popup for a user (persists to both Backend API and Firebase Firestore)
 */
export async function apiDismissMessagePopup(
  messageId: string,
  userId: string
): Promise<{ success: boolean }> {
  const [apiRes, fsRes] = await Promise.allSettled([
    apiFetch(`${API_BASE}/messages/${messageId}/dismiss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    }).then((r) => (r.ok ? r.json() : { success: false })),
    dismissMessageInFirestore(messageId, userId),
  ]);

  const okApi = apiRes.status === 'fulfilled' && apiRes.value?.success;
  const okFs = fsRes.status === 'fulfilled' && fsRes.value;
  return { success: Boolean(okApi || okFs) };
}

export const apiDismissMessage = apiDismissMessagePopup;

/**
 * Fetch and sync per-user read notification IDs from Firebase Firestore & Backend
 */
export async function apiFetchReadNotifIds(userId: string): Promise<string[]> {
  if (!userId) return [];
  const [fsRes, apiRes] = await Promise.allSettled([
    fetchReadNotificationsFromFirestore(userId),
    apiFetch(`${API_BASE}/notifications/read-state?userId=${encodeURIComponent(userId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.success && Array.isArray(d.readIds) ? d.readIds : [])),
  ]);
  const fsIds: string[] = fsRes.status === 'fulfilled' && Array.isArray(fsRes.value) ? fsRes.value : [];
  const apiIds: string[] = apiRes.status === 'fulfilled' && Array.isArray(apiRes.value) ? apiRes.value : [];
  return Array.from(new Set([...fsIds, ...apiIds])).filter(Boolean);
}

export async function apiSaveReadNotifIds(userId: string, readIds: string[]): Promise<boolean> {
  if (!userId || !Array.isArray(readIds) || readIds.length === 0) return false;
  const uniqueIds = Array.from(new Set(readIds)).filter(Boolean);
  const [fsRes, apiRes] = await Promise.allSettled([
    saveReadNotificationsToFirestore(userId, uniqueIds),
    apiFetch(`${API_BASE}/notifications/read-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, readIds: uniqueIds }),
    }).then((r) => r.ok),
  ]);
  return Boolean(
    (fsRes.status === 'fulfilled' && fsRes.value) ||
      (apiRes.status === 'fulfilled' && apiRes.value)
  );
}

/**
 * Admin deletes a message
 */
export async function apiDeleteAdminMessage(
  messageId: string
): Promise<{ success: boolean; error?: string }> {
  const [apiSettled, fsSettled] = await Promise.allSettled([
    apiFetch(`${API_BASE}/admin/messages/${messageId}`, {
      method: 'DELETE',
    }).then(async (r) => (r.ok ? r.json().catch(() => null) : null)),
    (async () => {
      const fs = await fetchFullFirestoreState();
      const currentMsgs = fs?.messages || [];
      const updated = currentMsgs.filter((m) => m.id !== messageId);
      return await saveMessagesToFirestore(updated);
    })(),
  ]);

  const apiRes = apiSettled.status === 'fulfilled' ? apiSettled.value : null;
  if (apiRes && apiRes.success) return apiRes;
  if (fsSettled.status === 'fulfilled' && fsSettled.value) return { success: true };
  return { success: false };
}

/**
 * Global API Event Listeners to break circular dependencies with storage modules
 */
if (typeof window !== 'undefined') {
  window.addEventListener('gcap_api_save_plans', (e: any) => {
    if (e.detail) {
      apiSavePlans(e.detail).catch(err => console.log('[CentralSync] Global save plans error:', err));
    }
  });

  window.addEventListener('gcap_api_save_rules', (e: any) => {
    if (e.detail) {
      apiSaveRules(e.detail).catch(err => console.log('[CentralSync] Global save rules error:', err));
    }
  });

  window.addEventListener('gcap_api_save_live_config', (e: any) => {
    if (e.detail) {
      apiSaveLiveConfig(e.detail).catch(err => console.log('[CentralSync] Global save live config error:', err));
    }
  });
}
