import { Wallet, ActiveInvestment, Transaction, BankAccountDetails, UserProfile } from '../types';
import { INVESTMENT_PLANS } from './plansStorage';
import {
  alignInvestmentCycleTimestamps,
  EARNING_RESET_CUTOFF_MS,
  CYCLE_EPOCH_BASE_AFTER_RESET_MS,
  getNextFixedCycleTimestamp,
  countElapsedFixedSlots,
  computeFixedDepositStatus,
} from './cycleTiming';
import { getStoredRules } from './rulesStorage';

const STORAGE_KEYS = {
  WALLET: 'inv_portal_wallet_v1',
  INVESTMENTS: 'inv_portal_investments_v1',
  TRANSACTIONS: 'inv_portal_transactions_v1',
  LAST_SIM_DATE: 'inv_portal_sim_date_v1',
};

const INITIAL_WALLET: Wallet = {
  cashBalance: 0,
  gpBalance: 0, // Fresh zero GP balance (strictly for plans)
  totalInvested: 0, // No active investments
  totalEarned: 0, // Zero collected plan GP
  royaltyEarned: 0, // Zero collected royalty GP
  cpBalance: 0, // Primary User CP Balance (deposits & withdrawals)
  earningCpBalance: 0, // Plan-earning CP portion (1st-5th rule)
  royaltyCpBalance: 0, // Converted royalty CP (6th-10th rule)
  pendingWithdrawals: 0,
  pendingDeposits: 0,
};

const INITIAL_INVESTMENTS: ActiveInvestment[] = [];

const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'WTH3260749976',
    referenceId: 'WTH3260749976',
    userId: 'usr-1790000000555',
    userLoginId: '7564841400',
    userName: 'Amit Kumar',
    userPhone: '+91 7564841400',
    type: 'WITHDRAWAL',
    amount: 818.4,
    grossAmount: 880.0,
    tdsPercent: 5.0,
    tdsAmount: 44.0,
    adminFeePercent: 2.0,
    adminFeeAmount: 17.6,
    netAmount: 818.4,
    status: 'SUCCESS',
    method: 'UPI: 7564841400@ptyes',
    destinationDetails: 'UPI: 7564841400@ptyes',
    withdrawalSource: 'EARNING',
    date: '5 Oct 2026, 03:18 pm',
    timestamp: 1791203880000,
    note: 'अर्निंग निकासी (शुद्ध: ₹818.40, TDS: -₹44.00, एडमिन: -₹17.60) [सफल]',
    noteHi: 'अर्निंग निकासी (शुद्ध: ₹818.40, TDS: -₹44.00, एडमिन: -₹17.60) [सफल]',
  },
];

export function mergeTransactionsSafely(incoming: Transaction[], existing: Transaction[]): Transaction[] {
  const map = new Map<string, Transaction>();
  
  (existing || []).forEach((t) => {
    if (!t) return;
    const key = t.id || t.referenceId;
    if (key) map.set(key, t);
  });

  (incoming || []).forEach((t) => {
    if (!t) return;
    const key = t.id || t.referenceId;
    if (key) {
      if (!map.has(key)) {
        map.set(key, t);
      } else {
        const local = map.get(key)!;
        map.set(key, { ...local, ...t });
      }
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const timeA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
    const timeB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
    return timeB - timeA;
  });
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export function doesRecordBelongToUser(
  userOrId: string | Partial<UserProfile> | null | undefined,
  record: { userId?: string; userLoginId?: string; userPhone?: string } | null | undefined
): boolean {
  if (!userOrId || !record) return false;

  const cleanDigits = (v: any) => String(v || '').replace(/[^0-9]/g, '');
  const getLast10 = (v: any) => {
    const d = cleanDigits(v);
    return d.length >= 10 ? d.slice(-10) : d;
  };

  let targetId = '';
  let targetLogin = '';
  let targetPhone10 = '';

  if (typeof userOrId === 'string') {
    const raw = userOrId.toLowerCase().trim();
    if (!raw) return false;
    targetId = raw;
    targetLogin = raw;
    targetPhone10 = getLast10(raw);
  } else {
    targetId = String(userOrId.id || '').toLowerCase().trim();
    targetLogin = String(userOrId.loginId || '').toLowerCase().trim();
    targetPhone10 = getLast10(userOrId.phone || userOrId.loginId || '');
  }

  const rUserId = String(record.userId || '').toLowerCase().trim();
  const rLoginId = String(record.userLoginId || '').toLowerCase().trim();
  const rPhone10 = getLast10(record.userPhone || '');

  // Strict guard: if BOTH sides carry canonical `usr-...` IDs and they differ, never match across users via stale loginId/phone
  if (targetId.startsWith('usr-') && rUserId.startsWith('usr-') && targetId !== rUserId) {
    return false;
  }

  if (targetId && rUserId && targetId === rUserId) return true;
  if (targetId && rUserId && targetId.replace(/^usr-/, '') === rUserId.replace(/^usr-/, '') && targetId.replace(/^usr-/, '').length >= 6) {
    return true;
  }
  if (targetLogin && rLoginId && targetLogin === rLoginId) return true;
  if (targetLogin && rUserId && targetLogin === rUserId) return true;
  if (targetId && rLoginId && targetId === rLoginId) return true;
  if (targetPhone10 && targetPhone10.length === 10 && rPhone10 && targetPhone10 === rPhone10) return true;
  if (targetPhone10 && targetPhone10.length === 10 && rLoginId === targetPhone10) return true;

  return false;
}

export function reconcileUserWallet(
  userOrId: string | Partial<UserProfile> | null | undefined,
  baseWallet?: Partial<Wallet> | null,
  allInvestments?: ActiveInvestment[],
  allTransactions?: Transaction[]
): Wallet {
  const existing = { ...INITIAL_WALLET, ...(baseWallet || {}) };
  const isAdminTarget =
    typeof userOrId === 'object' && userOrId !== null
      ? (userOrId.role === 'ADMIN' || String(userOrId.id || '').toLowerCase() === 'usr-admin-01' || String(userOrId.loginId || '').toLowerCase() === 'admin')
      : (String(userOrId || '').toLowerCase() === 'usr-admin-01' || String(userOrId || '').toLowerCase() === 'admin');

  if (isAdminTarget) {
    return {
      cashBalance: typeof existing.cashBalance === 'number' ? existing.cashBalance : 0,
      gpBalance: typeof existing.gpBalance === 'number' ? existing.gpBalance : 0,
      totalInvested: 0,
      totalEarned: 0,
      royaltyEarned: 0,
      cpBalance: typeof existing.cpBalance === 'number' ? existing.cpBalance : 0,
      earningCpBalance: 0,
      royaltyCpBalance: 0,
      pendingWithdrawals: typeof existing.pendingWithdrawals === 'number' ? existing.pendingWithdrawals : 0,
      pendingDeposits: typeof existing.pendingDeposits === 'number' ? existing.pendingDeposits : 0,
      totalWithdrawn: 0,
      ...(typeof existing.updatedAt === 'number' && existing.updatedAt > 0 ? { updatedAt: existing.updatedAt } : {}),
      ...(typeof existing.cpUpdatedAt === 'number' && existing.cpUpdatedAt > 0 ? { cpUpdatedAt: existing.cpUpdatedAt } : {}),
    };
  }

  const invSource = Array.isArray(allInvestments) ? allInvestments : getStoredInvestments();
  const txnSource = Array.isArray(allTransactions) ? allTransactions : getStoredTransactions();

  const invMap = new Map<string, ActiveInvestment>();
  for (const inv of invSource) {
    if (inv && inv.id && doesRecordBelongToUser(userOrId, inv)) {
      invMap.set(inv.id, inv);
    }
  }
  const userInvs = Array.from(invMap.values());

  const txnMap = new Map<string, Transaction>();
  for (const t of txnSource) {
    if (!t) continue;
    const key = t.id || t.referenceId;
    if (key && doesRecordBelongToUser(userOrId, t)) {
      txnMap.set(key, t);
    }
  }
  const userTxns = Array.from(txnMap.values());

  const totalInv = round2(
    userInvs
      .filter((i) => i.status !== 'COMPLETED')
      .reduce((sum, inv) => sum + (Number(inv.investedAmount) || 0), 0)
  );
  const grossNormalEarned = round2(
    userInvs
      .filter(
        (i) =>
          i.royaltyStage !== '1825D_ROYALTY' &&
          !(i.planId === 'daily-deposit' && (i.status === 'COMPLETED' || (i.status === 'ACTIVE' && !i.isMatured))) &&
          !(i.planId === 'fixed-deposit' && (i.status === 'COMPLETED' || (i.status === 'ACTIVE' && !i.isMatured)))
      )
      .reduce((sum, inv) => sum + (Number(inv.earnedSoFar ?? inv.totalEarnedSoFar ?? 0) || 0), 0)
  );
  const grossRoyaltyEarned = round2(
    userInvs
      .filter((i) => i.royaltyStage === '1825D_ROYALTY')
      .reduce((sum, inv) => sum + (Number(inv.earnedSoFar ?? inv.totalEarnedSoFar ?? 0) || 0), 0)
  );

  // Admin manual earning credits / referral bonuses (exclude cycle, daily-deposit, & FD maturity payouts already tracked on plans)
  const adminBonusEarned = round2(
    userTxns
      .filter((t) => {
        const ts = Number(t.timestamp || (t.date ? new Date(t.date).getTime() : 0));
        return (
          t.status === 'SUCCESS' &&
          ts >= EARNING_RESET_CUTOFF_MS &&
          (t.type === 'REFERRAL_BONUS' ||
            (t.type === 'RETURN_PAYOUT' &&
              !String(t.id || '').startsWith('txn-cyc-') &&
              !String(t.id || '').startsWith('txn-cyc-init-') &&
              !String(t.id || '').startsWith('txn-ddp-') &&
              !String(t.id || '').startsWith('txn-fd-')))
        );
      })
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
  );

  // Only deduct withdrawals made on/after the 6 Dec 2026 earning reset cutoff
  const activeWithdrawals = userTxns.filter((t) => {
    const ts = Number(t.timestamp || (t.date ? new Date(t.date).getTime() : 0));
    return t.type === 'WITHDRAWAL' && t.status !== 'REJECTED' && t.status !== 'FAILED' && ts >= EARNING_RESET_CUTOFF_MS;
  });

  let earningWithdrawn = 0;
  let royaltyWithdrawn = 0;
  let cashWithdrawn = 0;
  for (const w of activeWithdrawals) {
    const wAmt = Number(w.grossAmount || w.amount || 0);
    if (w.withdrawalSource === 'ROYALTY') {
      royaltyWithdrawn += wAmt;
    } else if (w.withdrawalSource === 'CASH') {
      cashWithdrawn += wAmt;
    } else {
      earningWithdrawn += wAmt;
    }
  }
  earningWithdrawn = round2(earningWithdrawn);
  royaltyWithdrawn = round2(royaltyWithdrawn);
  cashWithdrawn = round2(cashWithdrawn);

  const totalWithdrawn = round2(earningWithdrawn + royaltyWithdrawn + cashWithdrawn);
  const pendingWithdrawals = round2(
    userTxns
      .filter((t) => t.type === 'WITHDRAWAL' && t.status === 'PENDING')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
  );
  const pendingDeposits = round2(
    userTxns
      .filter((t) => t.type === 'DEPOSIT' && t.status === 'PENDING')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
  );

  // Reconcile GP -> CP conversions cleanly
  const gpToCpTxns = userTxns.filter((t) => {
    const ts = Number(t.timestamp || (t.date ? new Date(t.date).getTime() : 0));
    return t.type === 'SWAP_GP_TO_CP' && t.status !== 'REJECTED' && t.status !== 'FAILED' && ts >= EARNING_RESET_CUTOFF_MS;
  });

  let convertedEarningGp = 0;
  let creditedEarningCp = 0;
  let convertedRoyaltyGp = 0;
  let creditedRoyaltyCp = 0;
  for (const s of gpToCpTxns) {
    const gpUsed = Math.abs(Number(s.gpEarned ?? s.grossAmount ?? s.amount ?? 0));
    const cpGained = Number(s.amount || 0);
    if (s.withdrawalSource === 'ROYALTY') {
      convertedRoyaltyGp += gpUsed;
      creditedRoyaltyCp += cpGained;
    } else {
      convertedEarningGp += gpUsed;
      creditedEarningCp += cpGained;
    }
  }
  convertedEarningGp = round2(convertedEarningGp);
  creditedEarningCp = round2(creditedEarningCp);
  convertedRoyaltyGp = round2(convertedRoyaltyGp);
  creditedRoyaltyCp = round2(creditedRoyaltyCp);

  // Legacy withdrawals made before CP conversion was introduced still deduct cleanly without making CP negative
  const legacyEarningWithdrawn = Math.max(0, round2(earningWithdrawn - creditedEarningCp));
  const legacyRoyaltyWithdrawn = Math.max(0, round2(royaltyWithdrawn - creditedRoyaltyCp));

  // Unify deposits & main balance into cpBalance (migrate any legacy cashBalance cleanly once)
  const legacyCash = Math.max(0, round2(Number(existing.cashBalance || 0)));
  const rawCpBalance = Math.max(0, round2(Number(existing.cpBalance || 0) + legacyCash));
  const netLedgerEarningCp = Math.max(0, round2(creditedEarningCp - earningWithdrawn));
  const hasTrackedEarningCp = typeof (existing as any).earningCpBalance === 'number';
  const cpBalance = hasTrackedEarningCp
    ? rawCpBalance
    : Math.max(rawCpBalance, netLedgerEarningCp);
  const earningCpBalance = hasTrackedEarningCp
    ? Math.min(cpBalance, Math.max(0, round2(Number((existing as any).earningCpBalance || 0))))
    : Math.min(cpBalance, netLedgerEarningCp);

  const royaltyCpBalance = Math.max(0, round2(creditedRoyaltyCp - royaltyWithdrawn));

  const totalEarned = Math.max(0, round2(grossNormalEarned + adminBonusEarned - convertedEarningGp - legacyEarningWithdrawn));
  const royaltyEarned = Math.max(0, round2(grossRoyaltyEarned - convertedRoyaltyGp - legacyRoyaltyWithdrawn));
  const totalInvested = totalInv;

  return {
    cashBalance: 0,
    gpBalance: typeof existing.gpBalance === 'number' ? round2(existing.gpBalance) : INITIAL_WALLET.gpBalance,
    totalInvested,
    totalEarned,
    royaltyEarned,
    cpBalance,
    earningCpBalance,
    royaltyCpBalance,
    pendingWithdrawals: Math.max(pendingWithdrawals, typeof existing.pendingWithdrawals === 'number' ? round2(existing.pendingWithdrawals) : 0),
    pendingDeposits: Math.max(pendingDeposits, typeof existing.pendingDeposits === 'number' ? round2(existing.pendingDeposits) : 0),
    totalWithdrawn,
  };
}

export function computeAuthoritativeWallet(
  userId?: string,
  userProfile?: UserProfile | null,
  baseWalletOverride?: Partial<Wallet> | null,
  investmentsOverride?: ActiveInvestment[],
  transactionsOverride?: Transaction[]
): Wallet {
  try {
    const userKey = userId ? `inv_portal_wallet_${userId}` : null;
    const raw = userKey ? localStorage.getItem(userKey) : localStorage.getItem(STORAGE_KEYS.WALLET);

    let activeUser: UserProfile | null = userProfile || null;
    if (!activeUser) {
      try {
        const authRaw =
          typeof window !== 'undefined'
            ? (localStorage.getItem('gcap_active_session_v1') ||
               localStorage.getItem('gcap_current_user') ||
               localStorage.getItem('inv_portal_auth_user'))
            : null;
        if (authRaw) activeUser = JSON.parse(authRaw);
      } catch {}
    }

    const parsed = raw ? JSON.parse(raw) : {};
    const mergedBase = { ...parsed, ...(baseWalletOverride || {}) };
    const identity: string | Partial<UserProfile> =
      activeUser && (!userId || doesRecordBelongToUser(activeUser, { userId }))
        ? activeUser
        : (userId || activeUser || '');

    const wallet = reconcileUserWallet(
      identity,
      mergedBase,
      investmentsOverride,
      transactionsOverride
    );

    if (userKey) {
      localStorage.setItem(userKey, JSON.stringify(wallet));
    } else {
      localStorage.setItem(STORAGE_KEYS.WALLET, JSON.stringify(wallet));
    }

    return wallet;
  } catch {
    return INITIAL_WALLET;
  }
}

export function getStoredWallet(userId?: string): Wallet {
  return computeAuthoritativeWallet(userId);
}

export function setStoredWallet(wallet: Wallet, userId?: string) {
  try {
    let curUserId = '';
    const rawUser = localStorage.getItem('gcap_auth_user') || localStorage.getItem('inv_portal_auth_user');
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        curUserId = parsed?.id || '';
      } catch {
        // Ignore
      }
    }
    if (!userId || (curUserId && curUserId === userId)) {
      localStorage.setItem(STORAGE_KEYS.WALLET, JSON.stringify(wallet));
    }
    if (userId) {
      localStorage.setItem(`inv_portal_wallet_${userId}`, JSON.stringify(wallet));
    }
  } catch (err) {
    console.log('Failed to save wallet:', err);
  }
}

export function normalizeInvestmentsList(list: ActiveInvestment[]): ActiveInvestment[] {
  if (!Array.isArray(list)) return [];
  return list.map((inv) => {
    let item = { ...inv };

    // Preserve Daily Deposit (1-Year RD) and Fixed Deposit plans intact without Short/Long Term overrides
    if (item.planId === 'daily-deposit') {
      const isNewRd = item.interestSchedule === 'RD_MONTHLY';
      const activation = item.activationTimestamp || (item.startDate ? new Date(item.startDate).getTime() : Date.now());
      const duration = isNewRd ? Number(item.durationDays || 360) : 360;
      const totalMonths = Math.max(1, Math.round(duration / 30));
      const rate = isNewRd ? Number(item.dailyRoiPercent || 6.67) : 6.67;
      const monthlyRatePercent = rate / 12;
      const maturityTs = activation + duration * 86400 * 1000;
      const isMatured = Boolean(item.isMatured || (item.daysCompleted || 0) >= duration || Date.now() >= maturityTs);
      const rawHistory = Array.isArray(item.dailyDepositHistory) && item.dailyDepositHistory.length > 0
        ? item.dailyDepositHistory.map((h, idx) => ({
            ...h,
            day: Number(h.day || idx + 1),
            amount: Number(h.amount || 0),
            daysCovered: Number(h.daysCovered || 1),
            principalAfter: Number(h.principalAfter || item.investedAmount || 0),
            timestamp: Number(h.timestamp || activation),
            date: h.date || new Date(Number(h.timestamp || activation)).toISOString(),
            interestCyclesCredited: Number(h.interestCyclesCredited || 0),
          }))
        : [
            {
              day: 1,
              amount: Number(item.investedAmount || 0),
              daysCovered: Number(item.depositDaysCount || 1),
              principalAfter: Number(item.investedAmount || 0),
              timestamp: activation,
              date: new Date(activation).toISOString(),
              interestCyclesCredited: 0,
            },
          ];
      const totalPaidDays = rawHistory.reduce((sum, h) => sum + Number(h.daysCovered || 1), 0);
      const MONTH_MS = 30 * 86400 * 1000;
      const effectiveNow = Math.min(Date.now(), maturityTs);
      const elapsedMonths = isMatured
        ? totalMonths
        : Math.min(totalMonths, Math.max(0, Math.floor((effectiveNow - activation) / MONTH_MS)));
      const monthlySchedule = [];
      for (let m = 1; m <= elapsedMonths; m++) {
        const prevMonthEndTs = activation + (m - 1) * MONTH_MS;
        const monthEndTs = Math.min(maturityTs, activation + m * MONTH_MS);
        const monthPooledDeposit = Math.round(
          rawHistory
            .filter((entry) =>
              m === 1
                ? entry.timestamp <= monthEndTs
                : entry.timestamp > prevMonthEndTs && entry.timestamp <= monthEndTs
            )
            .reduce((sum, entry) => sum + Number(entry.amount || 0), 0) * 100
        ) / 100;
        const principalUpToMonth = rawHistory
          .filter((entry) => entry.timestamp <= monthEndTs)
          .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
        const roundedPrincipal = Math.round(Math.max(principalUpToMonth, 0) * 100) / 100;
        const interestAmount = Math.round(((roundedPrincipal * monthlyRatePercent) / 100) * 100) / 100;
        monthlySchedule.push({
          month: m,
          day: m * 30,
          monthPooledDeposit,
          principalAtMonthEnd: roundedPrincipal,
          ratePercent: rate,
          interestAmount,
          timestamp: monthEndTs,
          date: new Date(monthEndTs).toISOString(),
        });
      }
      const earned = Math.round(monthlySchedule.reduce((s, e) => s + e.interestAmount, 0) * 100) / 100;
      const nextInterestTs =
        elapsedMonths < totalMonths
          ? Math.min(maturityTs, activation + (elapsedMonths + 1) * MONTH_MS)
          : maturityTs;
      const dailyAmt = item.dailyInstallmentAmount || item.investedAmount || 50;

      return {
        ...item,
        durationDays: duration,
        dailyRoiPercent: rate,
        dailyInstallmentAmount: dailyAmt,
        monthlyInstallmentGoal: Math.round(dailyAmt * 30 * 100) / 100,
        depositDaysCount: Math.max(Number(item.depositDaysCount || 0), totalPaidDays, 1),
        interestSchedule: 'RD_MONTHLY',
        interestMonthsCredited: elapsedMonths,
        interestDaysCredited: elapsedMonths,
        monthlyInterestHistory: monthlySchedule,
        nextInterestTimestamp: nextInterestTs,
        dailyReturnAmount: Math.round(((item.investedAmount * monthlyRatePercent) / 100) * 100) / 100,
        earnedSoFar: earned,
        totalEarnedSoFar: earned,
        unclaimedEarnings: Math.max(0, Math.round((earned - Number(item.claimedSoFar || 0)) * 100) / 100),
        activationTimestamp: activation,
        isInitialLockCompleted: true,
        isMatured,
        certificateType: 'DDP_360D',
        dailyDepositHistory: rawHistory,
      };
    }

    if (item.planId === 'fixed-deposit') {
      const fdStatus = computeFixedDepositStatus(item);
      const earned = fdStatus.isMatured ? fdStatus.expectedProfit : fdStatus.accruedProfit;
      return {
        ...item,
        durationDays: fdStatus.durationDays,
        tenureYears: fdStatus.tenureYears,
        dailyRoiPercent: fdStatus.annualRate,
        dailyReturnAmount: Math.round((fdStatus.expectedProfit / fdStatus.durationDays) * 100) / 100,
        totalExpectedReturn: fdStatus.expectedProfit,
        daysCompleted: fdStatus.elapsedPlanDays,
        earnedSoFar: earned,
        totalEarnedSoFar: earned,
        unclaimedEarnings: Math.max(0, Math.round((earned - Number(item.claimedSoFar || 0)) * 100) / 100),
        activationTimestamp: fdStatus.activation,
        isInitialLockCompleted: true,
        isMatured: fdStatus.isMatured,
        interestSchedule: 'FD_COMPOUND',
        certificateType: 'FD_FIXED',
      };
    }
    
    // Auto-migrate: convert any investments under 100,000 (1 Lakh) that are misclassified as short-term to the 365-day long-term plan
    if (item.investedAmount < 100000 && (item.planId === 'short-term' || item.durationDays === 641 || (item.planUniqueId && item.planUniqueId.startsWith('STP-641D')))) {
      const shortCode = item.planUniqueId?.split('-').pop() || item.id.replace(/[^0-9]/g, '').slice(-5) || '89421';
      item.planId = "long-term";
      item.planName = "365-Day Long Term Royalty Asset Plan";
      item.planNameHi = "365-दिवसीय लॉन्ग टर्म रॉयल्टी प्लान";
      item.planUniqueId = `LTP-365D-${shortCode}`;
      item.durationDays = 365;
      item.dailyRoiPercent = 0.132;
      item.dailyReturnAmount = item.investedAmount * 0.132 / 100;
      item.totalExpectedReturn = (item.investedAmount * 0.132 / 100) * 365;
    }

    const activation = item.activationTimestamp || (item.startDate ? new Date(item.startDate).getTime() : Date.now());
    const lockedUntil = item.lockedUntilTimestamp || (activation + 24 * 3600 * 1000);
    const isLockDone = item.isInitialLockCompleted ?? (Date.now() >= lockedUntil);
    const cycleHours = item.cycleDurationHours || 6;
    
    const isShortTerm = (item.planId === 'short-term' || item.planId === 'SHORT_TERM_641D') && item.investedAmount >= 100000;
    const duration = isShortTerm ? 641 : 365;
    const investedAmount = item.investedAmount;

    // Load dynamic rates from rules with safe fallbacks
    let shortRate = 0.041;
    let longRate = 0.033;
    try {
      const activeRules = getStoredRules();
      if (activeRules && typeof activeRules.shortTerm6hRate === 'number') {
        shortRate = activeRules.shortTerm6hRate;
      }
      if (activeRules && typeof activeRules.longTerm6hRate === 'number') {
        longRate = activeRules.longTerm6hRate;
      }
    } catch (e) {
      console.log('Could not read dynamic rates inside normalizeInvestmentsList:', e);
    }

    // Dynamic rate calculation based on current Rules
    const cycleReturn = isShortTerm
      ? Math.round((investedAmount * shortRate) / 100 * 100) / 100
      : Math.round((investedAmount * longRate) / 100 * 100) / 100;

    let planUniqueId = item.planUniqueId || (isShortTerm 
      ? `STP-641D-${item.id.replace(/[^0-9]/g, '').slice(-5) || '89421'}`
      : `LTP-365D-${item.id.replace(/[^0-9]/g, '').slice(-5) || '72910'}`);

    if (!isShortTerm && planUniqueId.startsWith('STP-')) {
      planUniqueId = planUniqueId.replace(/^STP-\d+D-/, 'LTP-365D-').replace(/^STP-/, 'LTP-365D-');
    }

    if (!isShortTerm && planUniqueId.startsWith('LTP-375D-')) {
      planUniqueId = planUniqueId.replace(/^LTP-375D-/, 'LTP-365D-');
    }

    const alignedTiming = alignInvestmentCycleTimestamps({
      isInitialLockCompleted: isLockDone,
      lockedUntilTimestamp: lockedUntil,
      currentCycleStartTimestamp: item.currentCycleStartTimestamp,
      currentCycleEndTimestamp: item.currentCycleEndTimestamp,
    });

    const activeDailyRoi = Math.round((isShortTerm ? shortRate * 4 : longRate * 4) * 1000) / 1000;

    const isPreResetInv =
      lockedUntil < EARNING_RESET_CUTOFF_MS &&
      item.status === 'ACTIVE' &&
      item.planId !== 'daily-deposit' &&
      item.planId !== 'fixed-deposit';

    const postResetCycles = isPreResetInv && Date.now() >= lockedUntil
      ? countElapsedFixedSlots(getNextFixedCycleTimestamp(CYCLE_EPOCH_BASE_AFTER_RESET_MS), Date.now())
      : 0;
    const maxPostResetEarned = Math.round(postResetCycles * cycleReturn * 100) / 100;
    const rawCompletedBeforeCheck = Math.max(item.completedCyclesCount || 0, item.cyclesCompleted || 0);
    const rawEarnedBeforeCheck = Number(item.earnedSoFar ?? item.totalEarnedSoFar ?? 0);
    const exceedsPostResetCap =
      isPreResetInv &&
      (rawCompletedBeforeCheck > postResetCycles || rawEarnedBeforeCheck > maxPostResetEarned + 0.01);

    const needsResetBaseline =
      isPreResetInv &&
      (!item.earningResetAt || Number(item.earningResetAt) < EARNING_RESET_CUTOFF_MS || exceedsPostResetCap);

    let completedCycles = needsResetBaseline
      ? postResetCycles
      : rawCompletedBeforeCheck;

    const maxAllowedReturn = cycleReturn * 4 * (duration || 365);
    let dbEarned = needsResetBaseline
      ? maxPostResetEarned
      : (typeof item.earnedSoFar === 'number' && item.earnedSoFar >= 0 && item.earningResetAt && Number(item.earningResetAt) >= EARNING_RESET_CUTOFF_MS)
      ? item.earnedSoFar
      : (typeof item.earnedSoFar === 'number' && item.earnedSoFar > 0)
      ? item.earnedSoFar
      : (typeof item.totalEarnedSoFar === 'number' && item.totalEarnedSoFar > 0)
      ? item.totalEarnedSoFar
      : (completedCycles > 0 ? (completedCycles * cycleReturn) : 0);

    // Sanitize corrupted simulation data if dbEarned exceeds max possible return
    if (dbEarned > maxAllowedReturn) {
      dbEarned = Math.min(completedCycles > 0 ? (completedCycles * cycleReturn) : maxAllowedReturn, maxAllowedReturn);
    }
    const earnedSoFar = Math.round(dbEarned * 100) / 100;

    const claimedSoFar = needsResetBaseline ? 0 : (item.claimedSoFar || 0);
    const totalWithdrawn = needsResetBaseline ? 0 : (item.totalWithdrawn || 0);
    const unclaimedEarnings = needsResetBaseline
      ? earnedSoFar
      : (typeof item.unclaimedEarnings === 'number' && item.unclaimedEarnings >= 0)
      ? Math.round(item.unclaimedEarnings * 100) / 100
      : Math.max(0, Math.round((earnedSoFar - claimedSoFar) * 100) / 100);

    return {
      ...item,
      earningResetAt: Math.max(Number(item.earningResetAt || 0), EARNING_RESET_CUTOFF_MS),
      userLoginId: (item.userLoginId === '917808056040' ? '7808056040' : item.userLoginId),
      planUniqueId,
      investedAmount,
      durationDays: duration,
      dailyRoiPercent: activeDailyRoi,
      dailyReturnAmount: Math.round(cycleReturn * 4 * 100) / 100,
      totalExpectedReturn: Math.round(cycleReturn * 4 * duration * 100) / 100,
      earnedSoFar,
      totalEarnedSoFar: earnedSoFar,
      claimedSoFar,
      unclaimedEarnings,
      totalWithdrawn,
      activationTimestamp: activation,
      lockedUntilTimestamp: lockedUntil,
      isInitialLockCompleted: isLockDone,
      lockCongratulationsShown: item.lockCongratulationsShown ?? isLockDone,
      cycleDurationHours: cycleHours,
      currentCycleStartTimestamp: alignedTiming.currentCycleStartTimestamp,
      currentCycleEndTimestamp: alignedTiming.currentCycleEndTimestamp,
      completedCyclesCount: completedCycles,
      cyclesCompleted: completedCycles,
      cycleReturnAmount: cycleReturn,
      daysCompleted: item.daysCompleted || 0,
    };
  });
}

export function getStoredInvestments(): ActiveInvestment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.INVESTMENTS);
    if (!raw) {
      setStoredInvestments(INITIAL_INVESTMENTS);
      return normalizeInvestmentsList(INITIAL_INVESTMENTS);
    }
    const parsed: ActiveInvestment[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      setStoredInvestments(INITIAL_INVESTMENTS);
      return normalizeInvestmentsList(INITIAL_INVESTMENTS);
    }
    
    const normalized = normalizeInvestmentsList(parsed);
    if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
      setStoredInvestments(normalized);
    }
    return normalized;
  } catch {
    return normalizeInvestmentsList(INITIAL_INVESTMENTS);
  }
}

export function setStoredInvestments(investments: ActiveInvestment[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.INVESTMENTS, JSON.stringify(investments));
  } catch (err) {
    console.log('Failed to save investments:', err);
  }
}

export function filterUserInvestments(allInvestments: ActiveInvestment[], user: UserProfile | null): ActiveInvestment[] {
  const sourceList = (Array.isArray(allInvestments) && allInvestments.length > 0)
    ? allInvestments
    : getStoredInvestments();

  if (!user) return sourceList;
  if (user.role === 'ADMIN') return sourceList;

  const matched = sourceList.filter((i) => i && doesRecordBelongToUser(user, i));
  const uniqueMap = new Map<string, ActiveInvestment>();
  for (const inv of matched) {
    if (inv && inv.id) uniqueMap.set(inv.id, inv);
  }
  return Array.from(uniqueMap.values());
}

export function getStoredTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    if (!raw) {
      setStoredTransactions(INITIAL_TRANSACTIONS);
      return INITIAL_TRANSACTIONS;
    }
    const parsed: Transaction[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_TRANSACTIONS;
    let modified = false;
    const sanitized = parsed
      .filter((t) => {
        if (!t) return false;
        if (
          /^txn-ddp-.*-t\d+-c\d+/.test(String(t.id || '')) ||
          /^txn-ddp-m-.*-m\d+/.test(String(t.id || ''))
        ) {
          modified = true;
          return false;
        }
        return true;
      })
      .map((t) => {
        let uLogin = t.userLoginId;
        let note = t.note;
        let noteHi = t.noteHi;
        if (uLogin === '917808056040') {
          uLogin = '7808056040';
          modified = true;
        }
        if (note && note.includes('917808056040')) {
          note = note.replaceAll('917808056040', '7808056040');
          modified = true;
        }
        if (noteHi && noteHi.includes('917808056040')) {
          noteHi = noteHi.replaceAll('917808056040', '7808056040');
          modified = true;
        }
        return { ...t, userLoginId: uLogin, note, noteHi };
      });
    if (modified) {
      setStoredTransactions(sanitized);
    }
    return sanitized;
  } catch {
    return INITIAL_TRANSACTIONS;
  }
}

export function setStoredTransactions(txns: Transaction[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(txns));
  } catch (err) {
    console.log('Failed to save txns:', err);
  }
}

export function resetPortalData(): { wallet: Wallet; investments: ActiveInvestment[]; transactions: Transaction[] } {
  setStoredWallet(INITIAL_WALLET);
  setStoredInvestments(INITIAL_INVESTMENTS);
  setStoredTransactions(INITIAL_TRANSACTIONS);
  return {
    wallet: INITIAL_WALLET,
    investments: INITIAL_INVESTMENTS,
    transactions: INITIAL_TRANSACTIONS,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatGP(amount: number): string {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} GP`;
}

export function formatCP(amount: number): string {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} CP`;
}

const BANK_DETAILS_KEY_PREFIX = 'gcap_bank_details_v1_';

export function getStoredBankDetails(userId: string): BankAccountDetails | null {
  try {
    const raw = localStorage.getItem(BANK_DETAILS_KEY_PREFIX + userId);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredBankDetails(userId: string, details: BankAccountDetails): void {
  try {
    localStorage.setItem(BANK_DETAILS_KEY_PREFIX + userId, JSON.stringify(details));
  } catch (err) {
    console.log('Failed to save bank details:', err);
  }
}
