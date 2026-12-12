// Global Synchronized Fixed Time Slabs for 6-Hour Cycles in IST (02:00 AM, 08:00 AM, 02:00 PM, 08:00 PM IST)
export const FIXED_CYCLE_HOURS = [2, 8, 14, 20] as const;

export const FIXED_SLAB_LABELS = [
  '02:00 AM',
  '08:00 AM',
  '02:00 PM',
  '08:00 PM'
] as const;

// IST offset from UTC in milliseconds (+5:30)
const IST_OFFSET_MS = 5.5 * 3600 * 1000;

/**
 * Given any timestamp (e.g. after 24h lock period ends),
 * finds the next upcoming fixed time slab milestone (8:00 AM, 2:00 PM, 8:00 PM, 2:00 AM IST).
 */
export function getNextFixedCycleTimestamp(fromTimestamp: number = Date.now()): number {
  // Convert UTC timestamp to IST Date representation using UTC methods
  const istDate = new Date(fromTimestamp + IST_OFFSET_MS);
  const y = istDate.getUTCFullYear();
  const m = istDate.getUTCMonth();
  const d = istDate.getUTCDate();

  const candidates: number[] = [];

  // Candidates today (IST)
  for (const hour of FIXED_CYCLE_HOURS) {
    const slotUtc = Date.UTC(y, m, d, hour, 0, 0, 0) - IST_OFFSET_MS;
    if (slotUtc > fromTimestamp) {
      candidates.push(slotUtc);
    }
  }

  // Candidates tomorrow (IST)
  for (const hour of FIXED_CYCLE_HOURS) {
    const slotUtc = Date.UTC(y, m, d + 1, hour, 0, 0, 0) - IST_OFFSET_MS;
    candidates.push(slotUtc);
  }

  candidates.sort((a, b) => a - b);
  return candidates[0];
}

/**
 * Returns the previous fixed cycle milestone before or equal to target timestamp.
 */
export function getPreviousFixedCycleTimestamp(targetTimestamp: number = Date.now()): number {
  const next = getNextFixedCycleTimestamp(targetTimestamp);
  return next - 6 * 3600 * 1000;
}

/**
 * Format timestamp into standard readable 12-hour slot name (e.g. "08:00 AM", "02:00 PM")
 */
export function formatFixedSlotTime(timestamp: number): string {
  if (!timestamp) return '08:00 AM';
  const istDate = new Date(timestamp + IST_OFFSET_MS);
  let hours = istDate.getUTCHours();
  const minutes = istDate.getUTCMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // hour '0' should be '12'
  const strHours = hours < 10 ? '0' + hours : hours;
  const strMinutes = minutes < 10 ? '0' + minutes : minutes;
  return `${strHours}:${strMinutes} ${ampm}`;
}

/**
 * Check and align an investment's cycle timestamp to the fixed global time slabs.
 */
export function alignInvestmentCycleTimestamps(inv: {
  isInitialLockCompleted?: boolean;
  lockedUntilTimestamp?: number;
  currentCycleStartTimestamp?: number;
  currentCycleEndTimestamp?: number;
}): { currentCycleStartTimestamp: number; currentCycleEndTimestamp: number } {
  const now = Date.now();
  
  if (!inv.isInitialLockCompleted) {
    const lockEnd = inv.lockedUntilTimestamp || (now + 24 * 3600 * 1000);
    const nextSlot = getNextFixedCycleTimestamp(lockEnd);
    return {
      currentCycleStartTimestamp: lockEnd,
      currentCycleEndTimestamp: nextSlot,
    };
  }

  // Preserve existing unexpired cycle timestamp
  const currentEnd = inv.currentCycleEndTimestamp || 0;
  if (currentEnd > now) {
    return {
      currentCycleStartTimestamp: inv.currentCycleStartTimestamp || (currentEnd - 6 * 3600 * 1000),
      currentCycleEndTimestamp: currentEnd,
    };
  }

  const nextSlot = getNextFixedCycleTimestamp(now);
  return {
    currentCycleStartTimestamp: nextSlot - 6 * 3600 * 1000,
    currentCycleEndTimestamp: nextSlot,
  };
}

// Global reset cutoff: 6 Dec 2026 00:00:00 IST (2026-12-05T18:30:00.000Z)
// Prior accumulated earnings and withdrawals before this timestamp are excluded from active cycle balances.
export const EARNING_RESET_CUTOFF_MS = Date.UTC(2026, 11, 5, 18, 30, 0, 0);

// Epoch base set just before 20:00 IST on 5 Dec 2026 so firstSlabStart = 20:00 IST (5 Dec)
// and Cycle #1 settles at 02:00 AM IST on 6 Dec 2026 (2026-12-05T20:30:00.000Z).
export const CYCLE_EPOCH_BASE_AFTER_RESET_MS = Date.UTC(2026, 11, 5, 14, 29, 0, 0);

/**
 * Count how many fixed cycle slots occurred between two timestamps.
 */
export function countElapsedFixedSlots(fromTimestamp: number, toTimestamp: number): number {
  if (!Number.isFinite(fromTimestamp) || !Number.isFinite(toTimestamp) || toTimestamp <= fromTimestamp) return 0;
  let count = 0;
  let cur = getNextFixedCycleTimestamp(fromTimestamp);
  const MAX_SLOTS = 20000;
  while (cur <= toTimestamp && count < MAX_SLOTS) {
    count++;
    cur = getNextFixedCycleTimestamp(cur + 1000);
  }
  return count;
}

export interface ReconcileResult {
  updatedInvestments: any[];
  hasChanges: boolean;
  walletDeltas: Record<string, { totalEarnedDelta: number; royaltyEarnedDelta: number }>;
  newTransactions: any[];
}

export const DAILY_DEPOSIT_MONTH_MS = 30 * 86400 * 1000;

export interface DailyDepositMonthlyEntry {
  month: number;
  day: number;
  monthPooledDeposit?: number;
  principalAtMonthEnd: number;
  ratePercent: number;
  interestAmount: number;
  timestamp: number;
  date: string;
}

export interface DailyDepositComputedStatus {
  durationDays: number;
  totalMonths: number;
  elapsedMonths: number;
  activation: number;
  maturityTs: number;
  rate: number;
  dailyInstallment: number;
  monthlyInstallmentGoal: number;
  yearlyPrincipalGoal: number;
  paidDaysCount: number;
  elapsedPlanDays: number;
  expectedScheduleDays: number;
  dueDays: number;
  dueAmount: number;
  activeEarningPrincipal: number;
  waiting24hPrincipal: number;
  activeDailyInterest: number;
  scheduledDailyInterest: number;
  projectedNextMonthInterest: number;
  completedMonthsInterest: number;
  monthlySchedule: DailyDepositMonthlyEntry[];
  nextInterestTimestamp: number;
  nextWaiting24hTimestamp: number | null;
  isMatured: boolean;
  normalizedHistory: Array<{
    day: number;
    amount: number;
    daysCovered: number;
    principalAfter: number;
    timestamp: number;
    date: string;
    method?: string;
    interestCyclesCredited: number;
  }>;
}

export function computeDailyDepositStatus(inv: any, now: number = Date.now()): DailyDepositComputedStatus {
  const isNewRd = inv?.interestSchedule === 'RD_MONTHLY';
  const durationDays = isNewRd ? Number(inv?.durationDays || 360) : 360;
  const totalMonths = Math.max(1, Math.round(durationDays / 30));
  const activation = Number(inv?.activationTimestamp || (inv?.startDate ? new Date(inv.startDate).getTime() : now));
  const maturityTs = activation + durationDays * 86400 * 1000;
  const rate = isNewRd ? Number(inv?.dailyRoiPercent || 6.67) : 6.67;
  const dailyInstallment = Number(inv?.dailyInstallmentAmount || inv?.investedAmount || 50);
  const monthlyInstallmentGoal = Math.round(dailyInstallment * 30 * 100) / 100;
  const yearlyPrincipalGoal = Math.round(dailyInstallment * durationDays * 100) / 100;

  const normalizedHistory = Array.isArray(inv?.dailyDepositHistory) && inv.dailyDepositHistory.length > 0
    ? inv.dailyDepositHistory.map((h: any, idx: number) => ({
        day: Number(h.day || idx + 1),
        amount: Number(h.amount || 0),
        daysCovered: Number(h.daysCovered || 1),
        principalAfter: Number(h.principalAfter || inv?.investedAmount || 0),
        timestamp: Number(h.timestamp || activation),
        date: h.date || new Date(Number(h.timestamp || activation)).toISOString(),
        method: h.method,
        interestCyclesCredited: Number(h.interestCyclesCredited || 0),
      }))
    : [
        {
          day: 1,
          amount: Number(inv?.investedAmount || 0),
          daysCovered: Number(inv?.depositDaysCount || 1),
          principalAfter: Number(inv?.investedAmount || 0),
          timestamp: activation,
          date: new Date(activation).toISOString(),
          interestCyclesCredited: Number(inv?.interestDaysCredited ?? inv?.daysCompleted ?? 0),
        },
      ];

  const paidDaysFromHistory = normalizedHistory.reduce((sum: number, h: any) => sum + Number(h.daysCovered || 1), 0);
  const paidDaysCount = Math.min(durationDays, Math.max(Number(inv?.depositDaysCount || 0), paidDaysFromHistory, 1));
  const elapsedPlanDays = Math.min(durationDays, Math.max(0, Math.floor((now - activation) / 86400000)));
  const expectedScheduleDays = Math.min(durationDays, elapsedPlanDays + 1);
  const dueDays = Math.max(0, expectedScheduleDays - paidDaysCount);
  const dueAmount = Math.round(dueDays * dailyInstallment * 100) / 100;
  const isMatured = Boolean(inv?.isMatured || elapsedPlanDays >= durationDays || now >= maturityTs);
  const effectiveNow = Math.min(now, maturityTs);

  // RD Rule: Daily deposits over each 30-day cycle pool into a Monthly RD Installment.
  // Interest is credited monthly at (annualRate / 12)% on cumulative deposited principal ONLY (never compounding prior interest).
  // For 6.67% p.a. and ₹50/day (₹1,500/month), 12 months sum to ₹650.34 profit -> ₹18,650.34 (~₹18,650) maturity.
  const elapsedMonths = isMatured
    ? totalMonths
    : Math.min(totalMonths, Math.max(0, Math.floor((effectiveNow - activation) / DAILY_DEPOSIT_MONTH_MS)));

  const monthlyRatePercent = rate / 12;
  const monthlySchedule: DailyDepositMonthlyEntry[] = [];
  for (let m = 1; m <= elapsedMonths; m++) {
    const prevMonthEndTs = activation + (m - 1) * DAILY_DEPOSIT_MONTH_MS;
    const monthEndTs = Math.min(maturityTs, activation + m * DAILY_DEPOSIT_MONTH_MS);
    const monthPooledDeposit = Math.round(
      normalizedHistory
        .filter((entry) =>
          m === 1
            ? entry.timestamp <= monthEndTs
            : entry.timestamp > prevMonthEndTs && entry.timestamp <= monthEndTs
        )
        .reduce((sum, entry) => sum + Number(entry.amount || 0), 0) * 100
    ) / 100;
    const principalUpToMonth = normalizedHistory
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

  const completedMonthsInterest = Math.round(
    monthlySchedule.reduce((sum, entry) => sum + entry.interestAmount, 0) * 100
  ) / 100;

  const totalDepositedPrincipal = Math.round(
    Math.max(
      Number(inv?.investedAmount || 0),
      normalizedHistory.reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
    ) * 100
  ) / 100;

  const projectedNextMonthInterest = Math.round(((totalDepositedPrincipal * monthlyRatePercent) / 100) * 100) / 100;
  const nextInterestTimestamp =
    elapsedMonths < totalMonths
      ? Math.min(maturityTs, activation + (elapsedMonths + 1) * DAILY_DEPOSIT_MONTH_MS)
      : maturityTs;

  return {
    durationDays,
    totalMonths,
    elapsedMonths,
    activation,
    maturityTs,
    rate,
    dailyInstallment,
    monthlyInstallmentGoal,
    yearlyPrincipalGoal,
    paidDaysCount,
    elapsedPlanDays,
    expectedScheduleDays,
    dueDays,
    dueAmount,
    activeEarningPrincipal: totalDepositedPrincipal,
    waiting24hPrincipal: 0,
    activeDailyInterest: projectedNextMonthInterest,
    scheduledDailyInterest: projectedNextMonthInterest,
    projectedNextMonthInterest,
    completedMonthsInterest,
    monthlySchedule,
    nextInterestTimestamp,
    nextWaiting24hTimestamp: null,
    isMatured,
    normalizedHistory,
  };
}

export interface FdTenureTier {
  years: number;
  days: number;
  rate: number;
  labelHi: string;
  labelEn: string;
  isRecommended?: boolean;
}

export const FD_TENURE_TIERS: FdTenureTier[] = [
  { years: 1, days: 365, rate: 6.9, labelHi: '1 साल', labelEn: '1 Year' },
  { years: 2, days: 730, rate: 7.0, labelHi: '2 साल', labelEn: '2 Years' },
  { years: 3, days: 1095, rate: 7.1, labelHi: '3 साल', labelEn: '3 Years' },
  { years: 5, days: 1825, rate: 7.5, labelHi: '5 साल', labelEn: '5 Years', isRecommended: true },
];

export function getFdRateForDuration(durationDays: number): number {
  const days = Math.max(1, Number(durationDays || 1825));
  if (days >= 1825) return 7.5;
  if (days >= 1095) return 7.1;
  if (days >= 730) return 7.0;
  return 6.9;
}

export function computeFixedDepositReturn(
  principal: number,
  durationDays: number = 1825,
  explicitRate?: number
) {
  const safePrincipal = Math.max(0, Number(principal || 0));
  const safeDays = Math.max(1, Number(durationDays || 1825));
  const years = safeDays / 365;
  const annualRate =
    explicitRate && explicitRate >= 6.9 && explicitRate <= 15
      ? explicitRate
      : getFdRateForDuration(safeDays);
  const maturityAmount =
    Math.round(safePrincipal * Math.pow(1 + annualRate / 400, 4 * years) * 100) / 100;
  const totalProfit = Math.round((maturityAmount - safePrincipal) * 100) / 100;

  const fullYears = Math.max(1, Math.ceil(years));
  const yearlySchedule = Array.from({ length: fullYears }, (_, idx) => {
    const yr = idx + 1;
    const yrFraction = yr <= years ? yr : years;
    const endBal =
      Math.round(safePrincipal * Math.pow(1 + annualRate / 400, 4 * yrFraction) * 100) / 100;
    const prevBal =
      idx === 0
        ? safePrincipal
        : Math.round(safePrincipal * Math.pow(1 + annualRate / 400, 4 * idx) * 100) / 100;
    const yearProfit = Math.round((endBal - prevBal) * 100) / 100;
    const cumProfit = Math.round((endBal - safePrincipal) * 100) / 100;
    return {
      year: yr,
      days: Math.min(safeDays, yr * 365),
      yearProfit,
      cumProfit,
      endBalance: endBal,
    };
  });

  return {
    years,
    durationDays: safeDays,
    annualRate,
    maturityAmount,
    totalProfit,
    yearlySchedule,
  };
}

export function computeFixedDepositStatus(inv: any, now: number = Date.now()) {
  const durationDays = Number(inv?.durationDays || 1825);
  const annualRate =
    inv?.interestSchedule === 'FD_COMPOUND' && inv?.dailyRoiPercent >= 6.9
      ? Number(inv.dailyRoiPercent)
      : getFdRateForDuration(durationDays);
  const activation = Number(
    inv?.activationTimestamp || (inv?.startDate ? new Date(inv.startDate).getTime() : now)
  );
  const maturityTs = activation + durationDays * 86400 * 1000;
  const elapsedPlanDays = Math.min(durationDays, Math.max(0, Math.floor((now - activation) / 86400000)));
  const remainingDays = Math.max(0, durationDays - elapsedPlanDays);
  const isMatured = Boolean(inv?.isMatured || elapsedPlanDays >= durationDays || now >= maturityTs);
  const principal = Number(inv?.investedAmount || 0);
  const fullCalc = computeFixedDepositReturn(principal, durationDays, annualRate);
  const elapsedCalc = isMatured
    ? fullCalc
    : computeFixedDepositReturn(principal, Math.max(0, elapsedPlanDays), annualRate);
  const accruedProfit = isMatured ? fullCalc.totalProfit : (elapsedPlanDays > 0 ? elapsedCalc.totalProfit : 0);

  return {
    durationDays,
    tenureYears: Math.round((durationDays / 365) * 10) / 10,
    annualRate,
    activation,
    maturityTs,
    elapsedPlanDays,
    remainingDays,
    isMatured,
    maturityAmount: fullCalc.maturityAmount,
    expectedProfit: fullCalc.totalProfit,
    accruedProfit,
  };
}

/**
 * Clamps any active short-term or long-term investment whose initial 24h lock ended before
 * the 6 Dec 2026 earning reset so stale pre-reset totals (e.g. 271 cycles / ₹11,111) can never
 * survive or win a merge even if earningResetAt was previously stamped.
 */
export function clampPostResetInvestment<T extends Record<string, any>>(
  inv: T,
  rules?: any | null,
  now: number = Date.now()
): T {
  if (!inv || inv.status !== 'ACTIVE') return inv;
  if (inv.planId === 'daily-deposit' || inv.planId === 'fixed-deposit') return inv;

  const lockEnd =
    inv.lockedUntilTimestamp ||
    ((inv.activationTimestamp || new Date(inv.startDate || 0).getTime()) + 24 * 3600 * 1000);
  if (!lockEnd || lockEnd >= EARNING_RESET_CUTOFF_MS) return inv;

  const rate =
    inv.planId === 'long-term'
      ? (rules?.longTerm6hRate !== undefined ? Number(rules.longTerm6hRate) : 0.033)
      : (rules?.shortTerm6hRate !== undefined ? Number(rules.shortTerm6hRate) : 0.041);
  const invAmt = Number(inv.investedAmount || 0);
  const cyclePayout = Math.round(((invAmt * rate) / 100) * 100) / 100;

  const firstSlabStart = getNextFixedCycleTimestamp(CYCLE_EPOCH_BASE_AFTER_RESET_MS);
  const maxPlanCycles = inv.planId === 'short-term' ? 2564 : 1460;
  const postResetCycles = Math.min(maxPlanCycles, countElapsedFixedSlots(firstSlabStart, now));
  const maxPostResetEarned = Math.round(postResetCycles * cyclePayout * 100) / 100;

  const currentCycles = Math.max(Number(inv.completedCyclesCount || 0), Number(inv.cyclesCompleted || 0));
  const currentEarned = Math.max(Number(inv.earnedSoFar || 0), Number(inv.totalEarnedSoFar || 0));
  const isPreResetFlag = !inv.earningResetAt || Number(inv.earningResetAt) < EARNING_RESET_CUTOFF_MS;
  const exceedsCap = currentCycles > postResetCycles || currentEarned > maxPostResetEarned + 0.01;

  if (!isPreResetFlag && !exceedsCap) {
    return inv;
  }

  const nextEnd = getNextFixedCycleTimestamp(Math.max(now, firstSlabStart));
  const nextStart = nextEnd - 6 * 3600 * 1000;

  return {
    ...inv,
    earningResetAt: Math.max(Number(inv.earningResetAt || 0), EARNING_RESET_CUTOFF_MS),
    isInitialLockCompleted: true,
    lockCongratulationsShown: true,
    completedCyclesCount: postResetCycles,
    cyclesCompleted: postResetCycles,
    cycleReturnAmount: cyclePayout,
    dailyRoiPercent: Math.round(rate * 4 * 1000) / 1000,
    dailyReturnAmount: Math.round(cyclePayout * 4 * 100) / 100,
    earnedSoFar: maxPostResetEarned,
    totalEarnedSoFar: maxPostResetEarned,
    unclaimedEarnings: maxPostResetEarned,
    claimedSoFar: 0,
    totalWithdrawn: 0,
    currentCycleStartTimestamp: nextStart,
    currentCycleEndTimestamp: nextEnd,
  };
}

/**
 * Universal mathematical self-healing cycle reconciler.
 * Guarantees that whether an app is offline, installed as PWA on mobile, closed for days,
 * or running on Vercel without a backend proxy, the exact number of 6-hour cycle returns
 * will ALWAYS be computed and credited based on IST fixed time slabs (02:00, 08:00, 14:00, 20:00).
 */
export function reconcileAllInvestmentsWithTime(
  investments: any[],
  rules: any | null,
  now: number = Date.now()
): ReconcileResult {
  if (!Array.isArray(investments) || investments.length === 0) {
    return { updatedInvestments: [], hasChanges: false, walletDeltas: {}, newTransactions: [] };
  }

  let hasChanges = false;
  const walletDeltas: Record<string, { totalEarnedDelta: number; royaltyEarnedDelta: number }> = {};
  const newTransactions: any[] = [];

  const updatedInvestments = investments.map((inv) => {
    if (!inv || inv.status !== 'ACTIVE') return inv;
    if (inv.planId === 'fixed-deposit') {
      const fdStatus = computeFixedDepositStatus(inv, now);
      const earned = fdStatus.isMatured ? fdStatus.expectedProfit : fdStatus.accruedProfit;
      const claimedSoFar = Number(inv.claimedSoFar || 0);
      const unclaimed = Math.max(0, Math.round((earned - claimedSoFar) * 100) / 100);
      const needsFdUpdate =
        inv.interestSchedule !== 'FD_COMPOUND' ||
        Number(inv.dailyRoiPercent) !== fdStatus.annualRate ||
        inv.daysCompleted !== fdStatus.elapsedPlanDays ||
        Boolean(inv.isMatured) !== fdStatus.isMatured ||
        Math.abs(Number(inv.earnedSoFar || 0) - earned) > 0.01 ||
        Math.abs(Number(inv.totalExpectedReturn || 0) - fdStatus.expectedProfit) > 0.01;

      if (fdStatus.isMatured && !inv.isMatured) {
        const txnId = `txn-fd-mat-${inv.id}`;
        newTransactions.push({
          id: txnId,
          userId: inv.userId,
          userLoginId: inv.userLoginId,
          userName: inv.userName,
          userPhone: inv.userPhone,
          type: 'RETURN_PAYOUT',
          amount: fdStatus.expectedProfit,
          date: new Date(fdStatus.maturityTs).toISOString(),
          timestamp: fdStatus.maturityTs,
          status: 'SUCCESS',
          referenceId: `FD${fdStatus.durationDays}${String(inv.id || '').slice(-6)}`,
          note: `Fixed Deposit (${fdStatus.tenureYears}Y / ${fdStatus.durationDays}d @ ${fdStatus.annualRate}% p.a.) matured! Fixed return: +${fdStatus.expectedProfit} GP (Total payout ${fdStatus.maturityAmount} GP)`,
          noteHi: `सावधि जमा FD (${fdStatus.tenureYears} साल / ${fdStatus.durationDays} दिन @ ${fdStatus.annualRate}% वार्षिक) परिपक्व! फिक्स्ड लाभ: +${fdStatus.expectedProfit} GP (कुल ${fdStatus.maturityAmount} GP)`,
        });
      }

      if (needsFdUpdate) {
        hasChanges = true;
        return {
          ...inv,
          durationDays: fdStatus.durationDays,
          tenureYears: fdStatus.tenureYears,
          dailyRoiPercent: fdStatus.annualRate,
          dailyReturnAmount: Math.round((fdStatus.expectedProfit / fdStatus.durationDays) * 100) / 100,
          totalExpectedReturn: fdStatus.expectedProfit,
          daysCompleted: fdStatus.elapsedPlanDays,
          earnedSoFar: earned,
          totalEarnedSoFar: earned,
          unclaimedEarnings: unclaimed,
          isMatured: fdStatus.isMatured,
          isInitialLockCompleted: true,
          interestSchedule: 'FD_COMPOUND',
          certificateType: 'FD_FIXED',
        };
      }
      return inv;
    }

    if (inv.planId === 'daily-deposit') {
      const status = computeDailyDepositStatus(inv, now);
      const expectedEarned = status.completedMonthsInterest;
      const prevEarned = Number(inv.earnedSoFar ?? inv.totalEarnedSoFar ?? 0);
      const prevCreditedMonths = Number(inv.interestMonthsCredited || 0);
      const needsRdReset =
        inv.interestSchedule !== 'RD_MONTHLY' ||
        inv.durationDays !== status.durationDays ||
        Number(inv.dailyRoiPercent) !== status.rate ||
        Math.abs(prevEarned - expectedEarned) > 0.01;

      if (status.elapsedMonths > prevCreditedMonths || needsRdReset) {
        for (const mEntry of status.monthlySchedule) {
          if (mEntry.interestAmount <= 0) continue;
          if (mEntry.month > prevCreditedMonths || needsRdReset) {
            const txnId = `txn-ddp-rd-${inv.id}-m${mEntry.month}`;
            newTransactions.push({
              id: txnId,
              userId: inv.userId,
              userLoginId: inv.userLoginId,
              userName: inv.userName,
              userPhone: inv.userPhone,
              type: 'RETURN_PAYOUT',
              amount: mEntry.interestAmount,
              date: mEntry.date,
              timestamp: mEntry.timestamp,
              status: 'SUCCESS',
              referenceId: `DDRD${String(mEntry.month).padStart(2, '0')}${String(inv.id || '').slice(-6)}`,
              note: `1-Year RD Month #${mEntry.month} Interest (${status.rate}% p.a. on ${mEntry.principalAtMonthEnd} GP cumulative RD principal): +${mEntry.interestAmount} GP (Unlocks at 360d maturity)`,
              noteHi: `दैनिक RD माह #${mEntry.month}/12 ब्याज (कुल जमा ${mEntry.principalAtMonthEnd} GP पर ${status.rate}% वार्षिक): +${mEntry.interestAmount} GP (1 साल / 360 दिन परिपक्वता पर निकासी)`,
            });
          }
        }
      }

      const metaChanged =
        needsRdReset ||
        inv.daysCompleted !== status.elapsedPlanDays ||
        Boolean(inv.isMatured) !== status.isMatured ||
        inv.nextInterestTimestamp !== status.nextInterestTimestamp ||
        inv.dailyReturnAmount !== status.projectedNextMonthInterest ||
        inv.pendingDueDays !== status.dueDays ||
        inv.pendingDueAmount !== status.dueAmount ||
        Number(inv.interestMonthsCredited || 0) !== status.elapsedMonths ||
        !Array.isArray(inv.dailyDepositHistory);

      if (metaChanged) {
        hasChanges = true;
        const claimedSoFar = Number(inv.claimedSoFar || 0);
        const unclaimed = Math.max(0, Math.round((expectedEarned - claimedSoFar) * 100) / 100);
        return {
          ...inv,
          durationDays: status.durationDays,
          dailyRoiPercent: status.rate,
          monthlyInstallmentGoal: status.monthlyInstallmentGoal,
          daysCompleted: status.elapsedPlanDays,
          depositDaysCount: status.paidDaysCount,
          interestSchedule: 'RD_MONTHLY',
          interestMonthsCredited: status.elapsedMonths,
          interestDaysCredited: status.elapsedMonths,
          monthlyInterestHistory: status.monthlySchedule,
          nextInterestTimestamp: status.nextInterestTimestamp,
          dailyReturnAmount: status.projectedNextMonthInterest,
          pendingDueDays: status.dueDays,
          pendingDueAmount: status.dueAmount,
          earnedSoFar: expectedEarned,
          totalEarnedSoFar: expectedEarned,
          unclaimedEarnings: unclaimed,
          isMatured: status.isMatured,
          isInitialLockCompleted: true,
          certificateType: 'DDP_360D',
          dailyDepositHistory: status.normalizedHistory,
        };
      }
      return inv;
    }

    let current6hRate = 0.041;
    if (inv.planId === 'long-term') {
      current6hRate = rules?.longTerm6hRate !== undefined ? rules.longTerm6hRate : 0.033;
    } else {
      current6hRate = rules?.shortTerm6hRate !== undefined ? rules.shortTerm6hRate : 0.041;
    }
    const cyclePayout = Math.round(((inv.investedAmount * current6hRate) / 100) * 100) / 100;
    const isRoyaltyPlan = inv.royaltyStage === '1825D_ROYALTY';

    const lockEnd = inv.lockedUntilTimestamp || ((inv.activationTimestamp || new Date(inv.startDate).getTime()) + 24 * 3600 * 1000);
    const isPreResetInv = lockEnd < EARNING_RESET_CUTOFF_MS;

    if (now >= lockEnd) {
      const effectiveStart = isPreResetInv
        ? Math.max(lockEnd, CYCLE_EPOCH_BASE_AFTER_RESET_MS)
        : lockEnd;
      const firstSlabStart = getNextFixedCycleTimestamp(effectiveStart);

      // Max cycles cap for safety (365 days = 1460 cycles, 641 days = 2564 cycles)
      const maxPlanCycles = inv.planId === 'short-term' ? 2564 : 1460;
      const rawEligibleCycles = Math.min(maxPlanCycles, countElapsedFixedSlots(firstSlabStart, now));
      const maxPostResetEarned = Math.round(rawEligibleCycles * cyclePayout * 100) / 100;

      const exceedsPostResetCap =
        isPreResetInv &&
        (Math.max(inv.completedCyclesCount || 0, inv.cyclesCompleted || 0) > rawEligibleCycles ||
          Number(inv.earnedSoFar || inv.totalEarnedSoFar || 0) > maxPostResetEarned + 0.01);

      const needsResetBaseline =
        isPreResetInv &&
        (!inv.earningResetAt || Number(inv.earningResetAt) < EARNING_RESET_CUTOFF_MS || exceedsPostResetCap);

      const currentCompleted = needsResetBaseline
        ? 0
        : Math.min(maxPlanCycles, inv.completedCyclesCount || inv.cyclesCompleted || 0);
      const totalEligibleCycles = isPreResetInv
        ? rawEligibleCycles
        : Math.min(maxPlanCycles, Math.max(currentCompleted, rawEligibleCycles));
      const expectedEarned = Math.round(totalEligibleCycles * cyclePayout * 100) / 100;

      const rawEarned = needsResetBaseline ? 0 : (inv.earnedSoFar || inv.totalEarnedSoFar || 0);
      const actualEarned = rawEarned > (maxPlanCycles * cyclePayout) ? expectedEarned : rawEarned;

      // UI Timer Logic: The next payout milestone is the next fixed slot after (now OR firstSlabStart)
      const nextEnd = getNextFixedCycleTimestamp(Math.max(now, firstSlabStart));
      const nextStart = nextEnd - 6 * 3600 * 1000;

      const missingCycles = Math.max(0, totalEligibleCycles - currentCompleted);
      const earningsDelta = Math.max(0, Math.round((expectedEarned - actualEarned) * 100) / 100);
      const isLockStateChanged = !inv.isInitialLockCompleted && now >= lockEnd;

      if (needsResetBaseline || missingCycles > 0 || earningsDelta > 0 || isLockStateChanged || inv.cycleReturnAmount !== cyclePayout) {
        hasChanges = true;

        const prevUnclaimed = needsResetBaseline ? 0 : (inv.unclaimedEarnings || 0);
        const updatedInv = {
          ...inv,
          earningResetAt: Math.max(Number(inv.earningResetAt || 0), EARNING_RESET_CUTOFF_MS),
          isInitialLockCompleted: true,
          lockCongratulationsShown: true,
          completedCyclesCount: totalEligibleCycles,
          cyclesCompleted: totalEligibleCycles,
          cycleReturnAmount: cyclePayout,
          dailyRoiPercent: Math.round(current6hRate * 4 * 1000) / 1000,
          dailyReturnAmount: Math.round(cyclePayout * 4 * 100) / 100,
          earnedSoFar: expectedEarned,
          totalEarnedSoFar: expectedEarned,
          claimedSoFar: needsResetBaseline ? 0 : (inv.claimedSoFar || 0),
          totalWithdrawn: needsResetBaseline ? 0 : (inv.totalWithdrawn || 0),
          unclaimedEarnings: Math.round((prevUnclaimed + earningsDelta) * 100) / 100,
          currentCycleStartTimestamp: nextStart,
          currentCycleEndTimestamp: nextEnd,
        };

        if (earningsDelta > 0) {
          const userKey = inv.userId || inv.userLoginId;
          if (userKey) {
            if (!walletDeltas[userKey]) {
              walletDeltas[userKey] = { totalEarnedDelta: 0, royaltyEarnedDelta: 0 };
            }
            if (isRoyaltyPlan) {
              walletDeltas[userKey].royaltyEarnedDelta += earningsDelta;
            } else {
              walletDeltas[userKey].totalEarnedDelta += earningsDelta;
            }
          }

          // Generate stable deterministic transactions for newly credited cycles
          for (let c = 1; c <= missingCycles; c++) {
            const cycleNum = currentCompleted + c;
            const txnId = `txn-cyc-r261206-${inv.id}-${cycleNum}`;
            const deterministicRef = 'CYC' + String(Math.abs((inv.id + '-r261206-' + cycleNum).split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0))).slice(-8).padStart(8, '0');
            newTransactions.push({
              id: txnId,
              userId: inv.userId,
              userLoginId: inv.userLoginId,
              userName: inv.userName,
              userPhone: inv.userPhone,
              type: 'RETURN_PAYOUT',
              amount: cyclePayout,
              date: new Date().toISOString(),
              timestamp: now,
              status: 'SUCCESS',
              referenceId: deterministicRef,
              note: isRoyaltyPlan
                ? `6-Hour Cycle #${cycleNum} return of +${cyclePayout} GP credited to Collected Royalty GP (${inv.planName})`
                : `6-Hour Cycle #${cycleNum} return of +${cyclePayout} GP credited to Collected Plan GP (${inv.planName})`,
              noteHi: isRoyaltyPlan
                ? `6 घंटे के चक्र #${cycleNum} का रिटर्न +${cyclePayout} GP स्वतः रॉयल्टी GP में जमा हुआ (${inv.planName})`
                : `6 घंटे के चक्र #${cycleNum} का रिटर्न +${cyclePayout} GP स्वतः प्लान अर्निंग GP में जमा हुआ (${inv.planName})`,
            });
          }
        }

        return updatedInv;
      }
      return inv;
    } else {
      // In 24h initial lock phase
      const firstSlabStart = getNextFixedCycleTimestamp(lockEnd);
      const firstPayoutReflection = getNextFixedCycleTimestamp(firstSlabStart);

      if (inv.currentCycleEndTimestamp !== firstPayoutReflection || !inv.earningResetAt) {
        hasChanges = true;
        return {
          ...inv,
          earningResetAt: Math.max(Number(inv.earningResetAt || 0), EARNING_RESET_CUTOFF_MS),
          isInitialLockCompleted: false,
          currentCycleStartTimestamp: lockEnd,
          currentCycleEndTimestamp: firstPayoutReflection,
        };
      }
    }

    return inv;
  });

  return { updatedInvestments, hasChanges, walletDeltas, newTransactions };
}
