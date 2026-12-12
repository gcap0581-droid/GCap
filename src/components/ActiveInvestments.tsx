import React, { useState, useEffect } from 'react';
import { Clock, TrendingUp, CheckCircle, Sparkles, Lock, ArrowRight, Zap, RefreshCw, AlertCircle, ShieldCheck, Search, Award, FileText, ArrowUpRight, DollarSign } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { ActiveInvestment, Language, AppRules, Wallet, Transaction } from '../types';
import { formatGP } from '../utils/storage';
import {
  formatFixedSlotTime,
  FIXED_SLAB_LABELS,
  EARNING_RESET_CUTOFF_MS,
  computeDailyDepositStatus,
  computeFixedDepositReturn,
  computeFixedDepositStatus,
} from '../utils/cycleTiming';

interface ActiveInvestmentsProps {
  investments: ActiveInvestment[];
  language: Language;
  rules?: AppRules | null;
  wallet?: Wallet | null;
  transactions?: Transaction[];
  onClaimReturn?: (investmentId: string) => void;
  onNavigateToPlans: () => void;
  onSimulateComplete24hLock?: (investmentId: string) => void;
  onSimulateComplete6hCycle?: (investmentId: string) => void;
  onSimulateMaturity641Days?: (investmentId: string) => void;
  onRenewPlan?: (investmentId: string) => void;
  onClaimMaturityClose?: (investmentId: string) => void;
  onViewCertificate?: (investment: ActiveInvestment) => void;

  // Daily Deposit Plan (1-Year / 360-Day Recurring Deposit — 6.67% p.a.) Props
  onPayDailyDepositInstallment?: (investmentId: string, daysToPay?: number) => void;
  onSimulateDailyDepositNextDay?: (investmentId: string) => void;
  onSimulateDailyDepositNextMonth?: (investmentId: string) => void;
  onSimulateDailyDepositMaturity180Days?: (investmentId: string) => void;

  // Long Term Plan & Royalty Props
  onTransitionToRoyalty1461D?: (investmentId: string) => void;
  onClaim1461DAndEnterRoyalty1825D?: (investmentId: string) => void;
  onClaimFinalRoyaltyMasterClose?: (investmentId: string) => void;
  onSimulateMaturity365Days?: (investmentId: string) => void;
  onSimulateMaturity1461Days?: (investmentId: string) => void;
  onSimulateMaturity1825Days?: (investmentId: string) => void;
}

function formatCountdown(ms: number): { hours: string; minutes: string; seconds: string; isZero: boolean } {
  if (ms <= 0) {
    return { hours: '00', minutes: '00', seconds: '00', isZero: true };
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    isZero: false,
  };
}

function formatDaysCountdown(ms: number): { days: number; hours: string; minutes: string; seconds: string } {
  if (ms <= 0) {
    return { days: 0, hours: '00', minutes: '00', seconds: '00' };
  }
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export const ActiveInvestments: React.FC<ActiveInvestmentsProps> = ({
  investments,
  language,
  rules,
  wallet,
  transactions,
  onClaimReturn,
  onNavigateToPlans,
  onSimulateComplete24hLock,
  onSimulateComplete6hCycle,
  onSimulateMaturity641Days,
  onRenewPlan,
  onClaimMaturityClose,
  onViewCertificate,
  onPayDailyDepositInstallment,
  onSimulateDailyDepositNextDay,
  onSimulateDailyDepositNextMonth,
  onSimulateDailyDepositMaturity180Days,
  onTransitionToRoyalty1461D,
  onClaim1461DAndEnterRoyalty1825D,
  onClaimFinalRoyaltyMasterClose,
  onSimulateMaturity365Days,
  onSimulateMaturity1461Days,
  onSimulateMaturity1825Days,
}) => {
  const isHi = language === 'hi';
  const [now, setNow] = useState<number>(Date.now());
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [scenarioOpenMap, setScenarioOpenMap] = useState<Record<string, boolean>>({});

  // Second-by-second decreasing clock ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Compute grand financial summary
  const totalActivePrincipal = investments
    .filter((inv) => inv.status === 'ACTIVE')
    .reduce((sum, inv) => sum + inv.investedAmount, 0);

  const totalEarnedSoFar = Math.round(investments.reduce((sum, inv) => {
    const invEarned = (typeof inv.earnedSoFar === 'number' && inv.earnedSoFar > 0)
      ? inv.earnedSoFar
      : (typeof inv.totalEarnedSoFar === 'number' && inv.totalEarnedSoFar > 0)
      ? inv.totalEarnedSoFar
      : 0;
    const isDailyDepositInv = inv.planId === 'daily-deposit';
    const isFixedDepositInv = inv.planId === 'fixed-deposit';
    if (isDailyDepositInv || isFixedDepositInv) {
      return sum + invEarned;
    }
    const isShort = (inv.planId === 'short-term' || inv.planId === 'SHORT_TERM_641D') && inv.investedAmount >= 100000;
    const shortTermRate = rules?.shortTerm6hRate !== undefined ? rules.shortTerm6hRate : 0.041;
    const longTermRate = rules?.longTerm6hRate !== undefined ? rules.longTerm6hRate : 0.033;
    const currentRate = !isShort || !!inv.royaltyStage ? longTermRate : shortTermRate;
    const cycleReturn = Math.round(((inv.investedAmount * currentRate) / 100) * 100) / 100;
    const completedCycles = Math.max(
      inv.completedCyclesCount || 0,
      inv.cyclesCompleted || 0
    );
    const calcEarned = completedCycles > 0 ? (completedCycles * (inv.cycleReturnAmount || cycleReturn)) : 0;
    return sum + Math.max(invEarned, calcEarned);
  }, 0) * 100) / 100;

  // Calculate actual remaining available earnings balance from wallet
  const walletEarnings = wallet && typeof wallet.totalEarned === 'number' ? wallet.totalEarned : null;

  // Calculate total withdrawals on/after 6 Dec 2026 reset cutoff
  const withdrawalTxnsSum = (transactions || [])
    .filter((t) => {
      const ts = Number(t?.timestamp || (t?.date ? new Date(t.date).getTime() : 0));
      return t && t.type === 'WITHDRAWAL' && t.status !== 'REJECTED' && t.status !== 'FAILED' && t.withdrawalSource !== 'CASH' && ts >= EARNING_RESET_CUTOFF_MS;
    })
    .reduce((sum, t) => sum + (t.grossAmount || t.amount || 0), 0);

  const invWithdrawnSum = investments.reduce((sum, inv) => sum + (inv.totalWithdrawn || 0), 0);
  const actualWithdrawn = Math.max(withdrawalTxnsSum, invWithdrawnSum);

  // Allocate withdrawals across plans when individual inv.totalWithdrawn is missing
  const allocatedWithdrawnByInvId = new Map<string, number>();
  let remAlloc = actualWithdrawn;
  investments.forEach((inv) => {
    const preset = Number(inv.totalWithdrawn || 0);
    if (preset > 0) {
      allocatedWithdrawnByInvId.set(inv.id, preset);
      remAlloc = Math.max(0, remAlloc - preset);
    }
  });
  investments.forEach((inv) => {
    if ((inv.totalWithdrawn || 0) > 0) return;
    const gross = Number(inv.earnedSoFar || inv.totalEarnedSoFar || 0);
    const alloc = Math.min(gross, remAlloc);
    allocatedWithdrawnByInvId.set(inv.id, Math.round(alloc * 100) / 100);
    remAlloc = Math.max(0, Math.round((remAlloc - alloc) * 100) / 100);
  });

  const netAvailableEarning = Math.max(0, Math.round((totalEarnedSoFar - actualWithdrawn) * 100) / 100);

  const totalWithdrawnSoFar = actualWithdrawn;

  // Filter investments by Plan ID search query
  const filteredInvestments = investments.filter((inv) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const planIdCode = (inv.planUniqueId || inv.id).toLowerCase();
    const planName = inv.planName.toLowerCase();
    const amountStr = inv.investedAmount.toString();
    return planIdCode.includes(q) || planName.includes(q) || amountStr.includes(q);
  });

  if (investments.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 mx-auto flex items-center justify-center mb-3">
          <Clock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-white mb-1">
          {isHi ? 'कोई सक्रिय निवेश नहीं है' : 'No Active Investments Yet'}
        </h3>
        <p className="text-xs text-slate-400 max-w-sm mx-auto mb-5">
          {isHi
            ? '641-दिनों के शॉर्ट टर्म प्लान में निवेश करें। पहले 24 घंटे का लॉक रहेगा और उसके बाद हर 6 घंटे में 0.041% GP अर्निंग स्वतः Total Earning में जमा होगी।'
            : 'Invest in 641-Day Short Term Plan. Locked for first 24 hours, followed by recurring 6-hour 0.041% GP earnings added to Total Earning.'}
        </p>
        <button
          id="btn-empty-invest-start"
          onClick={onNavigateToPlans}
          className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-700/20"
        >
          <TrendingUp className="w-4 h-4" />
          <span>{isHi ? 'योजनाएँ देखें और निवेश करें' : 'Explore Plans & Invest'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Plan ID Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-emerald-400" />
            <span>{isHi ? 'सक्रिय पोर्टफोलियो एवं यूनिक प्लान सर्च' : 'Active Portfolios & Unique Plan Search'}</span>
          </h2>
          <p className="text-xs text-slate-400">
            {isHi
              ? '641 दिवसीय शॉर्ट टर्म प्लान, 24h लॉक, 6h चक्र और परिपक्वता प्रमाणपत्र की सम्पूर्ण स्थिति।'
              : '641-Day Short Term Plan status, 24h activation lock, 6h cycles and maturity certificates.'}
          </p>
        </div>

        {/* Plan ID Realtime Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="input-search-plan-id"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isHi ? 'यूनिक प्लान ID (STP-641D-...) से खोजें' : 'Search by Unique Plan ID...'}
            className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition-all font-mono"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* COMPREHENSIVE FINANCIAL SUMMARY CARD (Req #7) */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              {isHi ? 'पोर्टफोलियो एवं अर्निंग समरी (Unified Financial Summary)' : 'Portfolio & Earning Ledger Summary'}
            </span>
          </div>
          <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-700">
            {investments.length} {isHi ? 'सक्रिय प्लान' : 'Plans Active'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
            <span className="text-[10px] text-slate-400 font-semibold block mb-0.5">
              {isHi ? 'सक्रिय मूलधन (Active GP):' : 'Active Principal (GP):'}
            </span>
            <span className="text-base font-black font-mono text-white">
              {formatGP(totalActivePrincipal)}
            </span>
          </div>

          <div className="bg-slate-950/80 p-3 rounded-xl border border-emerald-500/30">
            <span className="text-[10px] text-emerald-400 font-semibold block mb-0.5">
              {isHi ? 'लाइफटाइम संचयी लाभ (Gross GP):' : 'Lifetime Gross Earned:'}
            </span>
            <span className="text-base font-black font-mono text-emerald-400">
              +{formatGP(totalEarnedSoFar)}
            </span>
          </div>

          <div className="bg-slate-950/80 p-3 rounded-xl border border-rose-500/30">
            <span className="text-[10px] text-rose-400 font-semibold block mb-0.5">
              {isHi ? 'CP में बदला / निकाला गया:' : 'Converted / Withdrawn:'}
            </span>
            <span className="text-base font-black font-mono text-rose-400">
              -{formatGP(totalWithdrawnSoFar)}
            </span>
          </div>

          <div className="bg-slate-950/80 p-3 rounded-xl border border-amber-500/30">
            <span className="text-[10px] text-amber-400 font-semibold block mb-0.5">
              {isHi ? 'वर्तमान संचित GP (निकासी हेतु CP बदलें):' : 'Net Plan GP (Convert to CP):'}
            </span>
            <span className="text-base font-black font-mono text-amber-300">
              {formatGP(walletEarnings !== null ? walletEarnings : netAvailableEarning)}
            </span>
          </div>
        </div>
        <p className="text-[11px] text-amber-300/85 mt-2.5">
          {isHi
            ? 'ℹ️ सभी प्लान्स में निवेश और रिटर्न की गणना GP में होती है। निकासी (Withdrawal) करने के लिए पहले अपने कलेक्टेड GP को CP (Cash Points) में बदलें।'
            : 'ℹ️ All plan investments and earnings calculate in GP. To withdraw, convert your collected GP into CP (Cash Points) first.'}
        </p>
      </div>

      {/* DAILY DEPOSIT PENDING DUES ALERT BANNER */}
      {(() => {
        const ddpDuesList = investments
          .filter((inv) => inv.planId === 'daily-deposit' && inv.status === 'ACTIVE')
          .map((inv) => ({ inv, status: computeDailyDepositStatus(inv, now) }))
          .filter((x) => !x.status.isMatured && x.status.dueDays > 0);
        if (ddpDuesList.length === 0) return null;
        const totalDueDays = ddpDuesList.reduce((s, x) => s + x.status.dueDays, 0);
        const totalDueAmt = Math.round(ddpDuesList.reduce((s, x) => s + x.status.dueAmount, 0) * 100) / 100;
        return (
          <div className="bg-gradient-to-r from-rose-950/60 via-amber-950/40 to-slate-900 border border-rose-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-rose-200">
                  {isHi
                    ? `⚠️ दैनिक जमा (RD) बकाया (Pending Dues): ${totalDueDays} दिन • ${formatGP(totalDueAmt)}`
                    : `⚠️ Pending Daily RD Dues: ${totalDueDays} Day(s) • ${formatGP(totalDueAmt)}`}
                </h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {isHi
                    ? 'हर 30 दिन का रोज़ जमा जुड़कर महीने की RD किस्त बनता है (मासिक लक्ष्य: ' + formatGP(ddpDuesList[0].status.monthlyInstallmentGoal) + '/माह)। 1 साल (360 दिन) पूरा होने पर कुल जमा GP + पूरा फायदा अनलॉक होता है।'
                    : `Every 30 days of daily deposits pools into 1 Monthly RD installment (${formatGP(ddpDuesList[0].status.monthlyInstallmentGoal)}/mo goal). Principal + RD profit GP unlock after 1 Year (360d).`}
                </p>
              </div>
            </div>
            {onPayDailyDepositInstallment && ddpDuesList[0] && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPayDailyDepositInstallment(ddpDuesList[0].inv.id, 1)}
                  className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer transition-all"
                >
                  {isHi ? `1 दिन जमा करें (${formatGP(ddpDuesList[0].status.dailyInstallment)})` : `Pay 1 Due Day (${formatGP(ddpDuesList[0].status.dailyInstallment)})`}
                </button>
                {ddpDuesList[0].status.dueDays > 1 && (
                  <button
                    type="button"
                    onClick={() => onPayDailyDepositInstallment(ddpDuesList[0].inv.id, ddpDuesList[0].status.dueDays)}
                    className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition-all"
                  >
                    {isHi ? `पूरा ${ddpDuesList[0].status.dueDays} दिन जमा (${formatGP(ddpDuesList[0].status.dueAmount)})` : `Clear All ${ddpDuesList[0].status.dueDays}d (${formatGP(ddpDuesList[0].status.dueAmount)})`}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* PORTFOLIO CARDS GRID */}
      {filteredInvestments.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-400 text-xs">
          {isHi ? `कोई प्लान ID "${searchQuery}" से मेल नहीं खाता।` : `No plans match "${searchQuery}".`}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredInvestments.map((inv) => {
            const isDailyDeposit = inv.planId === 'daily-deposit';
            const isFixedDeposit = inv.planId === 'fixed-deposit';
            const has6hCycle = !isDailyDeposit && !isFixedDeposit;

            const isLockPhase = has6hCycle && !inv.isInitialLockCompleted && now < (inv.lockedUntilTimestamp || 0);
            const lockRemainingMs = Math.max(0, (inv.lockedUntilTimestamp || 0) - now);
            const lockClock = formatCountdown(lockRemainingMs);

            const cycleRemainingMs = Math.max(0, (inv.currentCycleEndTimestamp || 0) - now);
            const cycleClock = formatCountdown(cycleRemainingMs);

            const isShortTerm = (inv.planId === 'short-term' || inv.planId === 'SHORT_TERM_641D') && inv.investedAmount >= 100000;
            const isLongTerm = has6hCycle && (!isShortTerm || !!inv.royaltyStage);
            
            const shortTermRate = rules?.shortTerm6hRate !== undefined ? rules.shortTerm6hRate : 0.041;
            const longTermRate = rules?.longTerm6hRate !== undefined ? rules.longTerm6hRate : 0.033;
            const current6hRate = isLongTerm ? longTermRate : shortTermRate;
            
            const cyclePercentStr = `${current6hRate.toFixed(3)}%`;
            const cycleReturn = has6hCycle ? Math.round(((inv.investedAmount * current6hRate) / 100) * 100) / 100 : 0;
            const durationDays = isDailyDeposit
              ? (inv.interestSchedule === 'RD_MONTHLY' ? (inv.durationDays || 360) : 360)
              : isFixedDeposit
              ? (inv.durationDays || 1825)
              : isLongTerm
              ? 365
              : 641;
            const fdStatus = isFixedDeposit ? computeFixedDepositStatus(inv, now) : null;
            let planUniqueCode = inv.planUniqueId || (
              isDailyDeposit
                ? `DDP-${durationDays}D-${inv.id.slice(-5)}`
                : isFixedDeposit
                ? `FD-${durationDays}D-${inv.id.slice(-5)}`
                : isLongTerm
                ? `LTP-365D-${inv.id.slice(-5)}`
                : `STP-641D-${inv.id.slice(-5)}`
            );
            if (has6hCycle && isLongTerm && planUniqueCode.startsWith('STP-')) {
              planUniqueCode = planUniqueCode.replace(/^STP-\d+D-/, 'LTP-365D-').replace(/^STP-/, 'LTP-365D-');
            }
            if (has6hCycle && isLongTerm && planUniqueCode.startsWith('LTP-375D-')) {
              planUniqueCode = planUniqueCode.replace(/^LTP-375D-/, 'LTP-365D-');
            }
            const ddpMaturityTs = (inv.activationTimestamp || (inv.startDate ? new Date(inv.startDate).getTime() : now)) + durationDays * 86400 * 1000;
            const isMatured = isDailyDeposit
              ? Boolean(inv.isMatured || (inv.daysCompleted || 0) >= durationDays || now >= ddpMaturityTs)
              : isFixedDeposit
              ? Boolean(inv.isMatured || fdStatus?.isMatured || (inv.daysCompleted || 0) >= durationDays)
              : (inv.royaltyStage === '1825D_ROYALTY' ? (inv.royaltyDaysCompleted || 0) >= 1825 : (inv.daysCompleted || 0) >= durationDays) || inv.isMatured;
            const isCompleted = inv.status === 'COMPLETED';

            const rawCompleted = Math.max(
              inv.completedCyclesCount || 0,
              inv.cyclesCompleted || 0
            );

            const invEarned = (typeof inv.earnedSoFar === 'number' && inv.earnedSoFar > 0)
              ? inv.earnedSoFar
              : (typeof inv.totalEarnedSoFar === 'number' && inv.totalEarnedSoFar > 0)
              ? inv.totalEarnedSoFar
              : 0;

            const cyclePayout = has6hCycle ? (inv.cycleReturnAmount || cycleReturn) : 0;
            const cyclesFromEarned = cyclePayout > 0 ? Math.floor(invEarned / cyclePayout) : 0;
            const completedCycles = has6hCycle ? Math.max(rawCompleted, cyclesFromEarned) : 0;
            const planEarned = has6hCycle ? Math.round(completedCycles * cyclePayout * 100) / 100 : invEarned;
            const planWithdrawn = allocatedWithdrawnByInvId.get(inv.id) ?? (inv.totalWithdrawn || 0);
            const planNetEarnings = Math.max(0, Math.round((planEarned - planWithdrawn) * 100) / 100);

            const SIX_HOURS_MS = 6 * 3600 * 1000;
            const cycleProgressPct = Math.min(100, Math.max(0, Math.round(((SIX_HOURS_MS - cycleRemainingMs) / SIX_HOURS_MS) * 100)));
            const cyclesToday = completedCycles % 4;
            const dailyProgressPct = Math.min(100, Math.max(0, Math.round(((cyclesToday + (cycleProgressPct / 100)) / 4) * 100)));

            return (
              <div
                key={inv.id}
                className={`rounded-2xl p-5 shadow-xl relative overflow-hidden flex flex-col justify-between border transition-all ${
                  isCompleted
                    ? 'bg-slate-950 border-slate-800 opacity-80'
                    : isMatured
                    ? 'bg-gradient-to-br from-amber-950/40 via-slate-900 to-amber-950/20 border-amber-500/60 shadow-amber-950/30'
                    : inv.royaltyStage === '1825D_ROYALTY'
                    ? 'bg-gradient-to-br from-purple-950/30 via-slate-900 to-amber-950/20 border-amber-400/60 shadow-amber-950/30'
                    : isLockPhase
                    ? 'bg-slate-900 border-amber-500/40 shadow-amber-950/20'
                    : 'bg-slate-900 border-emerald-500/40 shadow-emerald-950/20'
                }`}
              >
                <div>
                  {/* Status & Plan Unique ID Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] uppercase font-mono font-extrabold tracking-wider px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          {planUniqueCode}
                        </span>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {inv.planName}
                        </span>
                        {inv.royaltyStage === '1825D_ROYALTY' && (
                          <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                            👑 1825D Royalty Reward Active
                          </span>
                        )}
                        {inv.royaltyStage === '1461D_LOCK' && (
                          <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                            👑 1461D Royalty Lock
                          </span>
                        )}
                        {inv.renewedCount && inv.renewedCount > 0 && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            🔄 Renewed x{inv.renewedCount}
                          </span>
                        )}
                      </div>
                      <div className="text-2xl font-black text-white font-mono mt-1.5">
                        {formatGP(inv.investedAmount)}
                        {inv.principalWithdrawnAt1461D && (
                          <span className="text-xs font-sans text-emerald-400 font-semibold block">
                            ({isHi ? 'मूलधन वापसी पूर्ण - केवल 5-वर्षीय अर्निंग चालू' : 'Principal Returned - 5Y Royalty Active'})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      {isCompleted ? (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1 bg-slate-800 text-slate-400 border border-slate-700">
                          <CheckCircle className="w-3 h-3 text-slate-400" />
                          <span>{isHi ? 'सफलतापूर्वक बंद (Closed)' : 'Completed & Closed'}</span>
                        </span>
                      ) : isMatured ? (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/50 animate-pulse">
                          <Award className="w-3.5 h-3.5 text-amber-400" />
                          <span>{isHi ? 'परिपक्वता पूर्ण (Matured)' : 'Matured'}</span>
                        </span>
                      ) : isLockPhase ? (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                          <Lock className="w-3 h-3" />
                          <span>{isHi ? '24h लॉक सक्रिय' : '24h Lock Active'}</span>
                        </span>
                      ) : !has6hCycle ? (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          <span>
                            {isDailyDeposit
                              ? (isHi ? '1 साल RD प्लान (सक्रिय)' : '1-Year RD Active')
                              : (isHi ? `FD लॉक सक्रिय (${fdStatus?.tenureYears || 5} साल @ ${fdStatus?.annualRate || 7.5}%)` : `FD Lock Active (${fdStatus?.tenureYears || 5}Y @ ${fdStatus?.annualRate || 7.5}%)`)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400" />
                          <span>{isHi ? '6h चक्र सक्रिय' : '6h Cycle Active'}</span>
                        </span>
                      )}

                      {has6hCycle ? (
                        <div className="text-xs font-mono font-bold text-emerald-400 mt-1">
                          +{cyclePercentStr}/6h (+{formatGP(cycleReturn)})
                        </div>
                      ) : isDailyDeposit ? (
                        <div className="text-xs font-mono font-bold text-emerald-400 mt-1">
                          {inv.dailyRoiPercent || 6.67}% / {isHi ? 'वार्षिक (RD GP)' : 'p.a. (RD GP)'}
                        </div>
                      ) : (
                        <div className="text-xs font-mono font-bold text-emerald-400 mt-1">
                          {fdStatus?.annualRate || 7.5}% {isHi ? 'वार्षिक • परिपक्वता:' : 'p.a. • Maturity:'} {formatGP(fdStatus?.maturityAmount || inv.investedAmount)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* MATURITY & ROYALTY SPECIAL ACTION PANELS */}
                  {isMatured && !isCompleted && (
                    <div className="my-3.5 p-4 rounded-2xl bg-gradient-to-r from-amber-950/60 via-amber-900/40 to-slate-900 border-2 border-amber-500/60 text-center space-y-3">
                      <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-sm">
                        <Award className="w-5 h-5 text-amber-400" />
                        <span>
                          {inv.royaltyStage === '1825D_ROYALTY'
                            ? (isHi ? '👑 1825-दिवसीय लाइफटाइम रॉयल्टी मास्टर पूर्ण!' : '👑 1825-Day Royalty Master Completed!')
                            : inv.royaltyStage === '1461D_LOCK'
                            ? (isHi ? '🎉 1461 दिन रॉयल्टी लॉक पूर्ण!' : '🎉 1461 Days Royalty Lock Matured!')
                            : isDailyDeposit
                            ? (isHi ? `🎉 ${durationDays} दिन दैनिक जमा योजना पूर्ण!` : `🎉 ${durationDays} Days Daily Deposit Matured!`)
                            : isFixedDeposit
                            ? (isHi ? `🎉 ${fdStatus?.tenureYears || 5} साल FD (${fdStatus?.annualRate || 7.5}% वार्षिक) पूर्ण!` : `🎉 ${fdStatus?.tenureYears || 5}-Year FD (${fdStatus?.annualRate || 7.5}% p.a.) Matured!`)
                            : isLongTerm
                            ? (isHi ? '🎉 365 दिन पूर्ण! विकल्प चुनें' : '🎉 365 Days Matured! Select Option')
                            : (isHi ? '🎉 641 दिन पूर्ण! परिपक्वता विकल्प चुनें' : '🎉 641 Days Matured! Select Action')}
                        </span>
                      </div>

                      <p className="text-xs text-slate-200">
                        {inv.royaltyStage === '1825D_ROYALTY'
                          ? (isHi
                              ? 'आपकी 5-वर्षीय रॉयल्टी अवधि पूर्ण हो चुकी है। अब आप शेष अर्निंग निकालकर प्लान क्लोज करें और ग्रैंड रॉयल्टी मास्टर सर्टिफिकेट प्राप्त करें।'
                              : 'Your 5-Year Royalty Reward period is complete. Claim final earnings and get Grand Royalty Master Certificate.')
                          : inv.royaltyStage === '1461D_LOCK'
                          ? (isHi
                              ? `आपका 1461-दिवसीय कार्यकाल पूर्ण हो गया है! आप अपना पूरा मूलधन (${formatGP(inv.investedAmount)}) + अर्निंग निकालकर 1825-दिवसीय लाइफटाइम रॉयल्टी में प्रवेश कर सकते हैं।`
                              : `1461 days lock complete! Claim full principal (${formatGP(inv.investedAmount)}) + yield and enter 1825-Day Lifetime Royalty Reward phase.`)
                          : isDailyDeposit
                          ? (isHi
                              ? `आपकी 1 साल (${durationDays} दिन / 12 माह) की RD अवधि पूर्ण हो चुकी है! अब आपका कुल जमा मूलधन (${formatGP(inv.investedAmount)}) + कुल RD फायदा (${formatGP(planNetEarnings)}) = ${formatGP(inv.investedAmount + planNetEarnings)} अनलॉक हो गया है (निकासी हेतु CP में बदलें)।`
                              : `Your 1-Year (${durationDays}-day / 12-month) RD term is complete! Total deposited principal (${formatGP(inv.investedAmount)}) + RD net profit (${formatGP(planNetEarnings)}) = ${formatGP(inv.investedAmount + planNetEarnings)} unlocked (convert GP to CP to withdraw).`)
                          : isFixedDeposit
                          ? (isHi
                              ? `आपकी ${fdStatus?.tenureYears || 5} साल (${durationDays} दिन @ ${fdStatus?.annualRate || 7.5}% वार्षिक) की FD अवधि पूर्ण हो चुकी है। मूलधन (${formatGP(inv.investedAmount)}) + फिक्स्ड ब्याज (${formatGP(fdStatus?.expectedProfit || planNetEarnings)}) = ${formatGP(fdStatus?.maturityAmount || (inv.investedAmount + planNetEarnings))} क्लेम करें और प्रमाणपत्र प्राप्त करें।`
                              : `Your ${fdStatus?.tenureYears || 5}-Year (${durationDays}d @ ${fdStatus?.annualRate || 7.5}% p.a.) Fixed Deposit term is complete. Claim Principal (${formatGP(inv.investedAmount)}) + Fixed Return (${formatGP(fdStatus?.expectedProfit || planNetEarnings)}) = ${formatGP(fdStatus?.maturityAmount || (inv.investedAmount + planNetEarnings))} and certificate.`)
                          : !has6hCycle
                          ? (isHi
                              ? `आपकी ${durationDays} दिनों की अवधि पूर्ण हो चुकी है। अब आप अपनी परिपक्वता राशि निकालकर प्रमाणपत्र प्राप्त कर सकते हैं।`
                              : `Your ${durationDays}-day term is complete. Claim your full maturity payout and certificate.`)
                          : isLongTerm
                          ? (isHi
                              ? `365 दिन की अवधि पूर्ण हो चुकी है। आप पूरा मूलधन + लाभ निकालकर क्लोज कर सकते हैं अथवा 1461-दिवसीय रॉयल्टी प्लान में स्थानांतरित हो सकते हैं।`
                              : `365 days term complete. Claim full principal & yield or transition into 1461-Day Royalty Plan.`)
                          : (isHi
                              ? `आपका ${durationDays} दिनों का कार्यकाल पूर्ण हो गया है। आप उसी ID (${planUniqueCode}) से रिन्यू कर सकते हैं या पूरा मूलधन + शेष लाभ निकालकर क्लोज सकते हैं।`
                              : `Your ${durationDays}-day term is complete. You may renew under the same Plan ID (${planUniqueCode}) or claim full maturity and close.`)}
                      </p>

                      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                        {/* 1825D Royalty Master Final Claim */}
                        {inv.royaltyStage === '1825D_ROYALTY' && onClaimFinalRoyaltyMasterClose && (
                          <button
                            id={`btn-royal-master-close-${inv.id}`}
                            onClick={() => onClaimFinalRoyaltyMasterClose(inv.id)}
                            className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/30"
                          >
                            <Award className="w-4 h-4" />
                            <span>{isHi ? '🏆 अर्निंग निकालें & रॉयल मास्टर प्रमाणपत्र पाएं' : '🏆 Claim Yield & Get Royal Master Certificate'}</span>
                          </button>
                        )}

                        {/* 1461D Royalty Lock Claim & Enter 1825D Royalty */}
                        {inv.royaltyStage === '1461D_LOCK' && onClaim1461DAndEnterRoyalty1825D && (
                          <button
                            id={`btn-royal-1461d-claim-${inv.id}`}
                            onClick={() => onClaim1461DAndEnterRoyalty1825D(inv.id)}
                            className="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-amber-500 hover:from-purple-500 hover:to-amber-400 text-white font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-purple-600/30"
                          >
                            <Award className="w-4 h-4 text-amber-300" />
                            <span>{isHi ? '👑 मूलधन निकालें & 1825-दिवसीय रॉयल्टी शुरू करें' : '👑 Claim Principal & Start 1825-Day Royalty'}</span>
                          </button>
                        )}

                        {/* 365D Long Term Plan Maturity Options */}
                        {isLongTerm && (inv.royaltyStage === '365D_INITIAL' || !inv.royaltyStage) && (
                          <>
                            {onTransitionToRoyalty1461D && (
                              <button
                                id={`btn-goto-royalty-1461d-${inv.id}`}
                                onClick={() => onTransitionToRoyalty1461D(inv.id)}
                                className="w-full sm:w-auto py-2 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-purple-600/30"
                              >
                                <Sparkles className="w-4 h-4 text-amber-300" />
                                <span>{isHi ? '👑 1461-दिवसीय रॉयल्टी प्लान में जाएं' : '👑 Enter 1461-Day Royalty Plan'}</span>
                              </button>
                            )}

                            {onClaimMaturityClose && (
                              <button
                                id={`btn-close-claim-365d-${inv.id}`}
                                onClick={() => onClaimMaturityClose(inv.id)}
                                className="w-full sm:w-auto py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-emerald-600/30"
                              >
                                <Award className="w-4 h-4 text-amber-300" />
                                <span>{isHi ? '🎁 पूरा मूलधन निकालें व प्रमाणपत्र पाएं' : '🎁 Claim & Get Certificate'}</span>
                              </button>
                            )}
                          </>
                        )}

                        {/* 641D Short Term & Non-6h Plans Options */}
                        {!isLongTerm && (
                          <>
                            {has6hCycle && onRenewPlan && (
                              <button
                                id={`btn-renew-plan-${inv.id}`}
                                onClick={() => onRenewPlan(inv.id)}
                                className="w-full sm:w-auto py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-indigo-600/30"
                              >
                                <RefreshCw className="w-4 h-4" />
                                <span>{isHi ? '🔄 इसी ID पर पुनः 641 दिन रिन्यू करें' : '🔄 Renew Plan (Same ID)'}</span>
                              </button>
                            )}

                            {onClaimMaturityClose && (
                              <button
                                id={`btn-close-claim-${inv.id}`}
                                onClick={() => onClaimMaturityClose(inv.id)}
                                className="w-full sm:w-auto py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-emerald-600/30"
                              >
                                <Award className="w-4 h-4 text-amber-300" />
                                <span>
                                  {isDailyDeposit
                                    ? (isHi ? `🟢 परिपक्वता क्लेम — कुल जमा (${formatGP(inv.investedAmount)}) + ब्याज (${formatGP(planNetEarnings)})` : `🟢 Claim Maturity — Principal (${formatGP(inv.investedAmount)}) + Interest`)
                                    : (isHi ? '🎁 पूरा मूलधन क्लेम करें व प्रमाणपत्र पाएं' : '🎁 Claim & Get Certificate')}
                                </span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MATURITY & WITHDRAW UNLOCKED BANNER FOR COMPLETED 1-YEAR (360D) RD DAILY DEPOSIT */}
                  {isDailyDeposit && isMatured && !isCompleted && onClaimMaturityClose && (
                    <div className="my-2 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-2 text-xs">
                      <span className="text-emerald-300 font-bold">
                        {isHi
                          ? `🟢 1 साल (${durationDays} दिन) RD पूर्ण! कुल जमा ${formatGP(inv.investedAmount)} + फायदा ${formatGP(planNetEarnings)} अनलॉक`
                          : `🟢 1-Year (${durationDays}d) RD Complete! Principal + Profit GP Unlocked`}
                      </span>
                      <span className="font-mono font-black text-white">
                        {formatGP(inv.investedAmount + planNetEarnings)}
                      </span>
                    </div>
                  )}

                  {/* DAILY DEPOSIT & FIXED DEPOSIT LIVE LOCK / INSTALLMENT TRACKER */}
                  {!isMatured && !isCompleted && !has6hCycle && (() => {
                    if (isDailyDeposit) {
                      const ddpStatus = computeDailyDepositStatus(inv, now);
                      const dailyAmt = ddpStatus.dailyInstallment;
                      const depositCount = ddpStatus.paidDaysCount;
                      const ddpRemainingMs = Math.max(0, ddpMaturityTs - now);
                      const ddpClock = formatDaysCountdown(ddpRemainingMs);
                      const nextIntMs = Math.max(0, ddpStatus.nextInterestTimestamp - now);
                      const nextIntClock = formatDaysCountdown(nextIntMs);
                      const canDepositMore = depositCount < durationDays;

                      return (
                        <div className="my-3.5 p-4 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 space-y-3 text-xs">
                          <div className="flex items-center justify-between gap-2 flex-wrap font-bold text-emerald-300">
                            <span className="flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-amber-400" />
                              <span>{isHi ? `दैनिक जमा RD (1 साल / ${ddpStatus.totalMonths} माह • ${ddpStatus.rate}% वार्षिक)` : `Daily Deposit RD (1Y / ${ddpStatus.totalMonths}M • ${ddpStatus.rate}% p.a.)`}</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-emerald-300 text-[11px] bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                {isHi ? `माह: ${ddpStatus.elapsedMonths}/${ddpStatus.totalMonths}` : `Mo: ${ddpStatus.elapsedMonths}/${ddpStatus.totalMonths}`}
                              </span>
                              <span className="font-mono text-amber-300 text-[11px] bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30">
                                {isHi ? `जमा: ${depositCount}/${durationDays} दिन` : `Paid: ${depositCount}/${durationDays}d`}
                              </span>
                            </div>
                          </div>

                          {/* PENDING DUES STATUS BOX */}
                          {ddpStatus.dueDays > 0 ? (
                            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 space-y-1">
                              <div className="flex items-center justify-between text-rose-200 font-black">
                                <span className="flex items-center gap-1.5">
                                  <AlertCircle className="w-4 h-4 text-rose-400" />
                                  <span>{isHi ? `बकाया किश्त (Pending Dues): ${ddpStatus.dueDays} दिन` : `Pending Dues: ${ddpStatus.dueDays} Day(s)`}</span>
                                </span>
                                <span className="font-mono text-rose-300 text-sm">
                                  {formatGP(ddpStatus.dueAmount)}
                                </span>
                              </div>
                              <p className="text-[10px] text-rose-200/80">
                                {isHi
                                  ? `दिन #${ddpStatus.expectedScheduleDays} तक ${ddpStatus.paidDaysCount} दिन जमा हुए हैं। हर 30 दिन जुड़कर ${formatGP(ddpStatus.monthlyInstallmentGoal)} की मासिक RD किस्त बनती है (${ddpStatus.rate}% वार्षिक सरल ब्याज केवल जमा GP मूलधन पर)।`
                                  : `${ddpStatus.paidDaysCount} of ${ddpStatus.expectedScheduleDays} days paid. Every 30 days pools into ${formatGP(ddpStatus.monthlyInstallmentGoal)}/mo RD installment (${ddpStatus.rate}% p.a. simple interest on deposited GP principal).`}
                              </p>
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-between text-[11px]">
                              <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{isHi ? 'आज तक का बकाया (Dues): शून्य' : 'Pending Dues: None'}</span>
                              </span>
                              <span className="font-mono font-bold text-emerald-300">0 GP (0 {isHi ? 'दिन' : 'd'})</span>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                              <span className="text-slate-400 block text-[10px]">
                                {isHi ? 'दैनिक किश्त / मासिक RD किस्त:' : 'Daily / Monthly RD Goal:'}
                              </span>
                              <span className="font-mono font-bold text-white">
                                {formatGP(dailyAmt)}/दिन → {formatGP(ddpStatus.monthlyInstallmentGoal)}/माह
                              </span>
                            </div>
                            <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                              <span className="text-slate-400 block text-[10px]">
                                {isHi ? `कुल जमा / अगला मासिक ब्याज:` : `Deposited / Next Mo Interest:`}
                              </span>
                              <span className="font-mono font-bold text-emerald-400">
                                {formatGP(inv.investedAmount)} • +{formatGP(ddpStatus.projectedNextMonthInterest)}
                              </span>
                            </div>
                          </div>

                          <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">
                              {isHi ? 'अर्जित कुल RD फायदा (केवल जमा GP पर):' : 'Earned RD Profit (On Deposited GP):'}
                            </span>
                            <span className="font-mono font-black text-amber-300">
                              +{formatGP(planNetEarnings)}
                            </span>
                          </div>

                          {ddpStatus.monthlySchedule.length > 0 && (
                            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                              <div className="text-[10px] font-bold text-slate-400">
                                {isHi ? `पूर्ण माह का मासिक RD रिकॉर्ड (${ddpStatus.rate}% वार्षिक / 12 माह):` : `Completed Monthly RD Ledger (${ddpStatus.rate}% p.a. / 12):`}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {ddpStatus.monthlySchedule.map((entry) => (
                                  <span
                                    key={entry.month}
                                    className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  >
                                    {isHi ? `माह ${entry.month}` : `M${entry.month}`} ({formatGP(entry.principalAtMonthEnd)}): +{formatGP(entry.interestAmount)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">
                              {isHi
                                ? `अगला मासिक (30-दिन) ब्याज क्रेडिट (माह #${Math.min(ddpStatus.totalMonths, ddpStatus.elapsedMonths + 1)}):`
                                : `Next Monthly (30-Day) Interest Credit:`}
                            </span>
                            <span className="font-mono font-bold text-emerald-300">
                              {nextIntClock.days}d {nextIntClock.hours}:{nextIntClock.minutes}:{nextIntClock.seconds}
                            </span>
                          </div>

                          <div className="bg-amber-950/25 p-2.5 rounded-xl border border-amber-500/30 flex items-center justify-between text-[11px]">
                            <span className="text-amber-200 font-semibold">
                              {isHi ? `⏳ 1 साल (${durationDays}-दिन) RD परिपक्वता अनलॉक:` : `⏳ 1-Year (${durationDays}-Day) RD Maturity Unlock:`}
                            </span>
                            <span className="font-mono font-black text-amber-300">
                              {ddpClock.days}d {ddpClock.hours}:{ddpClock.minutes}:{ddpClock.seconds}
                            </span>
                          </div>

                          <div className="flex flex-col gap-2 pt-1">
                            {onPayDailyDepositInstallment && canDepositMore && (
                              <div className="flex flex-col sm:flex-row gap-2">
                                {ddpStatus.dueDays > 0 ? (
                                  <>
                                    <button
                                      id={`btn-ddp-installment-${inv.id}`}
                                      type="button"
                                      onClick={() => onPayDailyDepositInstallment(inv.id, 1)}
                                      className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-amber-900/30 transition-all"
                                    >
                                      <DollarSign className="w-3.5 h-3.5" />
                                      <span>
                                        {isHi
                                          ? `➕ 1 दिन का बकाया जमा करें (${formatGP(dailyAmt)})`
                                          : `➕ Pay 1 Due Day (${formatGP(dailyAmt)})`}
                                      </span>
                                    </button>
                                    {ddpStatus.dueDays > 1 && (
                                      <button
                                        id={`btn-ddp-clear-all-${inv.id}`}
                                        type="button"
                                        onClick={() => onPayDailyDepositInstallment(inv.id, ddpStatus.dueDays)}
                                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-900/30 transition-all"
                                      >
                                        <CheckCircle className="w-3.5 h-3.5" />
                                        <span>
                                          {isHi
                                            ? `✅ पूरा ${ddpStatus.dueDays} दिन बकाया जमा (${formatGP(ddpStatus.dueAmount)})`
                                            : `✅ Clear All ${ddpStatus.dueDays}d (${formatGP(ddpStatus.dueAmount)})`}
                                        </span>
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  <button
                                    id={`btn-ddp-installment-${inv.id}`}
                                    type="button"
                                    onClick={() => onPayDailyDepositInstallment(inv.id, 1)}
                                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-900/30 transition-all"
                                  >
                                    <DollarSign className="w-3.5 h-3.5" />
                                    <span>
                                      {isHi
                                        ? `➕ दिन #${depositCount + 1} की RD किश्त जमा करें (${formatGP(dailyAmt)})`
                                        : `➕ Pay Day #${depositCount + 1} (${formatGP(dailyAmt)})`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}

                            <button
                              id={`btn-ddp-withdraw-locked-${inv.id}`}
                              type="button"
                              disabled
                              className="w-full py-2 px-3 rounded-xl bg-slate-800/80 text-slate-400 border border-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-not-allowed opacity-75"
                            >
                              <Lock className="w-3.5 h-3.5 text-amber-400" />
                              <span>
                                {isHi
                                  ? `🔒 निकासी बटन 1 साल (${durationDays} दिन) बाद सक्रिय (${Math.max(1, durationDays - ddpStatus.elapsedPlanDays)} दिन शेष)`
                                  : `🔒 Withdraw Active After ${durationDays}d (${Math.max(1, durationDays - ddpStatus.elapsedPlanDays)}d left)`}
                              </span>
                            </button>
                          </div>

                          {(onSimulateDailyDepositNextDay || onSimulateDailyDepositNextMonth || onSimulateDailyDepositMaturity180Days) && (
                            <div className="pt-2 border-t border-emerald-500/20 flex flex-wrap items-center justify-center gap-2">
                              {onSimulateDailyDepositNextDay && (
                                <button
                                  id={`btn-sim-ddp-day-${inv.id}`}
                                  type="button"
                                  onClick={() => onSimulateDailyDepositNextDay(inv.id)}
                                  className="py-1 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold border border-emerald-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <Zap className="w-3 h-3 text-emerald-400" />
                                  <span>{isHi ? '⚡ टेस्ट: +24h (+1 दिन)' : '⚡ Test: +24h (+1 Day)'}</span>
                                </button>
                              )}
                              {onSimulateDailyDepositNextMonth && (
                                <button
                                  id={`btn-sim-ddp-month-${inv.id}`}
                                  type="button"
                                  onClick={() => onSimulateDailyDepositNextMonth(inv.id)}
                                  className="py-1 px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[10px] font-bold border border-cyan-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <Clock className="w-3 h-3 text-cyan-400" />
                                  <span>{isHi ? '⚡ टेस्ट: +30 दिन (+1 माह RD)' : '⚡ Test: +30d (+1 Mo RD)'}</span>
                                </button>
                              )}
                              {onSimulateDailyDepositMaturity180Days && (
                                <button
                                  id={`btn-sim-ddp-180d-${inv.id}`}
                                  type="button"
                                  onClick={() => onSimulateDailyDepositMaturity180Days(inv.id)}
                                  className="py-1 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold border border-amber-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <Award className="w-3 h-3 text-amber-400" />
                                  <span>{isHi ? `⚡ टेस्ट: ${durationDays} दिन (1 साल RD पूरा करें)` : `⚡ Test: Complete ${durationDays}d (1Y RD)`}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    }

                    const fdClock = fdStatus ? formatDaysCountdown(Math.max(0, fdStatus.maturityTs - now)) : { days: 0, hours: '00', minutes: '00', seconds: '00' };
                    return (
                      <div className="my-3.5 p-4 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap font-bold text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {isHi
                                ? `सावधि जमा (FD) • ${fdStatus?.tenureYears || 5} साल (${fdStatus?.annualRate || 7.5}% वार्षिक)`
                                : `Fixed Deposit (FD) • ${fdStatus?.tenureYears || 5}Y (${fdStatus?.annualRate || 7.5}% p.a.)`}
                            </span>
                          </span>
                          <span className="font-mono text-amber-300 text-[11px] bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30">
                            {fdStatus?.annualRate || 7.5}% p.a. • {durationDays} {isHi ? 'दिन' : 'd'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                            <span className="text-slate-400 block text-[10px]">
                              {isHi ? 'गारंटीड परिपक्वता GP:' : 'Guaranteed Maturity (GP):'}
                            </span>
                            <span className="font-mono font-black text-emerald-400">
                              {formatGP(fdStatus?.maturityAmount || inv.investedAmount)}
                            </span>
                          </div>
                          <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                            <span className="text-slate-400 block text-[10px]">
                              {isHi ? 'कुल फिक्स्ड फायदा (GP):' : 'Fixed Return Profit (GP):'}
                            </span>
                            <span className="font-mono font-black text-amber-300">
                              +{formatGP(fdStatus?.expectedProfit || 0)}
                            </span>
                          </div>
                        </div>

                        <div className="bg-amber-950/25 p-2.5 rounded-xl border border-amber-500/30 flex items-center justify-between text-[11px]">
                          <span className="text-amber-200 font-semibold">
                            {isHi ? `⏳ FD परिपक्वता अनलॉक (${fdStatus?.tenureYears || 5} साल):` : `⏳ FD Maturity Unlock (${fdStatus?.tenureYears || 5}Y):`}
                          </span>
                          <span className="font-mono font-black text-amber-300">
                            {fdClock.days}d {fdClock.hours}:{fdClock.minutes}:{fdClock.seconds}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {isHi
                            ? `सुरक्षा + फिक्स्ड रिटर्न: ${formatGP(inv.investedAmount)} पर ${fdStatus?.annualRate || 7.5}% वार्षिक (बड़े बैंकों से अधिक) दर से ${fdStatus?.tenureYears || 5} साल बाद कुल ${formatGP(fdStatus?.maturityAmount || inv.investedAmount)} अनलॉक होगा।`
                            : `Safety + Fixed Return: Locked at ${fdStatus?.annualRate || 7.5}% p.a. (higher than major banks). Unlocks ${formatGP(fdStatus?.maturityAmount || inv.investedAmount)} after ${fdStatus?.tenureYears || 5} years.`}
                        </p>
                      </div>
                    );
                  })()}

                  {!isMatured && !isCompleted && has6hCycle && (
                    <>
                      {isLockPhase ? (
                        /* PHASE 1: 24-HOUR ACTIVATION LOCK COUNTDOWN CLOCK */
                        <div className="my-3.5 p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-center">
                          <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300 mb-2">
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isHi ? 'प्रारंभिक 24 घंटे का एक्टिवेशन लॉक टाइमर' : 'Initial 24-Hour Activation Lock'}</span>
                          </div>

                          <div className="flex items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black text-amber-400 tracking-wider my-2">
                            <div className="bg-slate-950/90 border border-amber-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {lockClock.hours}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'घंटे' : 'HRS'}
                              </span>
                            </div>
                            <span className="text-amber-500 animate-pulse">:</span>
                            <div className="bg-slate-950/90 border border-amber-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {lockClock.minutes}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'मिनट' : 'MIN'}
                              </span>
                            </div>
                            <span className="text-amber-500 animate-pulse">:</span>
                            <div className="bg-slate-950/90 border border-amber-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {lockClock.seconds}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'सेकंड' : 'SEC'}
                              </span>
                            </div>
                          </div>

                          <p className="text-[11px] text-amber-200/80 mt-2">
                            {isHi
                              ? `⏳ 24h लॉक पूर्ण होने पर निकटतम फिक्स्ड स्लॉट (${formatFixedSlotTime(inv.currentCycleEndTimestamp)}) पर ${cyclePercentStr} GP चक्र शुरू होगा।`
                              : `⏳ Next cycle syncs at nearest fixed slab (${formatFixedSlotTime(inv.currentCycleEndTimestamp)}) after 24h lock.`}
                          </p>
                          <div className="mt-2 text-[10px] text-amber-300/80 font-mono bg-amber-950/40 py-1 px-2 rounded-md border border-amber-500/20">
                            {isHi ? '🕒 4 दैनिक फिक्स्ड स्लॉट: 08:00 AM • 02:00 PM • 08:00 PM • 02:00 AM' : '🕒 4 Daily Fixed Slots: 08:00 AM • 02:00 PM • 08:00 PM • 02:00 AM'}
                          </div>

                          {onSimulateComplete24hLock && (
                            <div className="mt-3 pt-2.5 border-t border-amber-500/20 flex justify-center">
                              <button
                                id={`btn-sim-lock-${inv.id}`}
                                onClick={() => onSimulateComplete24hLock(inv.id)}
                                className="py-1.5 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold border border-amber-500/40 inline-flex items-center gap-1.5 cursor-pointer transition-all"
                              >
                                <Zap className="w-3 h-3 text-amber-400" />
                                <span>{isHi ? '⚡ टेस्ट: 24 घंटे लॉक अभी पूरा करें' : '⚡ Test: Fast-Forward 24h Lock'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* PHASE 2: 6-HOUR EARNING CYCLE COUNTDOWN CLOCK */
                        <div className="my-3.5 p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 text-center">
                          <div className="flex items-center justify-between text-xs font-bold text-emerald-300 mb-2">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                              <span>{isHi ? '6 घंटे का अर्निंग चक्र टाइमर' : '6-Hour Earning Cycle Timer'}</span>
                            </span>
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {isHi ? `चक्र #${(inv.completedCyclesCount || 0) + 1}` : `Cycle #${(inv.completedCyclesCount || 0) + 1}`}
                            </span>
                          </div>

                          <div className="flex items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black text-emerald-400 tracking-wider my-2">
                            <div className="bg-slate-950/90 border border-emerald-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {cycleClock.hours}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'घंटे' : 'HRS'}
                              </span>
                            </div>
                            <span className="text-emerald-500 animate-pulse">:</span>
                            <div className="bg-slate-950/90 border border-emerald-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {cycleClock.minutes}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'मिनट' : 'MIN'}
                              </span>
                            </div>
                            <span className="text-emerald-500 animate-pulse">:</span>
                            <div className="bg-slate-950/90 border border-emerald-500/30 px-3 py-1.5 rounded-xl shadow-inner">
                              {cycleClock.seconds}
                              <span className="block text-[9px] font-sans text-slate-400 font-normal mt-0.5">
                                {isHi ? 'सेकंड' : 'SEC'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-emerald-300/90 mt-2.5 px-2.5 bg-emerald-900/30 py-2 rounded-lg border border-emerald-500/20">
                            <div>
                              <span>{isHi ? `अगला ऑटो-क्रेडिट (${formatFixedSlotTime(inv.currentCycleEndTimestamp)} स्लॉट):` : `Next Auto Credit (${formatFixedSlotTime(inv.currentCycleEndTimestamp)} Slot):`}</span>
                              <div className="text-[10px] text-emerald-400/80 font-mono">
                                {isHi ? 'सभी यूज़र्स के लिए सिंक्रनाइज़्ड' : 'Synchronized for all users'}
                              </div>
                            </div>
                            <span className="font-mono font-extrabold text-white text-sm">+{formatGP(cycleReturn)}</span>
                          </div>

                          <div className="mt-2.5 grid grid-cols-4 gap-1 text-[9px] font-mono font-bold text-center">
                            {FIXED_SLAB_LABELS.map((slab) => {
                              const isCurrentTarget = formatFixedSlotTime(inv.currentCycleEndTimestamp) === slab;
                              return (
                                <div
                                  key={slab}
                                  className={`py-1 px-1 rounded border transition-all ${
                                    isCurrentTarget
                                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-md shadow-emerald-500/40 animate-pulse'
                                      : 'bg-slate-950/60 text-slate-400 border-slate-800'
                                  }`}
                                >
                                  {slab}
                                </div>
                              );
                            })}
                          </div>

                          {/* Animated Daily Payout Progress Bar */}
                          <div className="mt-3 bg-slate-950/80 p-3 rounded-xl border border-emerald-500/30 space-y-2 text-left shadow-lg">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                                <Zap className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
                                <span>{isHi ? 'दैनिक पेआउट चक्र प्रगति (Daily Payout Progress)' : 'Daily Payout Cycle Progress'}</span>
                              </span>
                              <span className="font-mono font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30 text-[10px]">
                                {cyclesToday}/4 {isHi ? 'चक्र' : 'Cycles'} ({dailyProgressPct}%)
                              </span>
                            </div>

                            {/* Animated Glowing Progress Bar Track */}
                            <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-emerald-500/30 relative p-0.5 shadow-inner">
                              <div
                                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-700 ease-out rounded-full relative overflow-hidden shadow-[0_0_15px_rgba(16,185,129,0.6)]"
                                style={{ width: `${dailyProgressPct}%` }}
                              >
                                <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.4)_50%,transparent_100%)] animate-[shimmer_1.5s_infinite]" />
                              </div>
                            </div>

                            <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                              <span>00:00 • 06:00 • 12:00 • 18:00</span>
                              <span className="text-emerald-400 font-bold">
                                {cyclesToday === 0 && cycleProgressPct > 0 
                                  ? (isHi ? 'चक्र 1 प्रगति पर...' : 'Cycle 1 Running...') 
                                  : `+${(cyclesToday * 0.041).toFixed(3)}% / 0.164% ${isHi ? 'क्रेडिट' : 'Credited'}`}
                              </span>
                            </div>
                          </div>

                          {/* Fast-Forward simulator buttons */}
                          <div className="mt-3 pt-2.5 border-t border-emerald-500/20 flex flex-wrap items-center justify-center gap-2">
                            {onSimulateComplete6hCycle && (
                              <button
                                id={`btn-sim-cycle-${inv.id}`}
                                onClick={() => onSimulateComplete6hCycle(inv.id)}
                                className="py-1 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold border border-emerald-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                              >
                                <Zap className="w-3 h-3 text-emerald-400" />
                                <span>{isHi ? '⚡ टेस्ट 6h चक्र' : '⚡ Test 6h Cycle'}</span>
                              </button>
                            )}

                            {!isLongTerm && onSimulateMaturity641Days && (
                              <button
                                id={`btn-sim-641d-${inv.id}`}
                                onClick={() => onSimulateMaturity641Days(inv.id)}
                                className="py-1 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold border border-amber-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                              >
                                <Award className="w-3 h-3 text-amber-400" />
                                <span>{isHi ? '⚡ टेस्ट 641 दिन परिपक्वता' : '⚡ Fast-Forward 641 Days'}</span>
                              </button>
                            )}

                            {isLongTerm && (inv.royaltyStage === '365D_INITIAL' || !inv.royaltyStage) && onSimulateMaturity365Days && (
                              <button
                                id={`btn-sim-365d-${inv.id}`}
                                onClick={() => onSimulateMaturity365Days(inv.id)}
                                className="py-1 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold border border-amber-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                              >
                                <Award className="w-3 h-3 text-amber-400" />
                                <span>{isHi ? '⚡ टेस्ट 365 दिन परिपक्वता' : '⚡ Fast-Forward 365 Days'}</span>
                              </button>
                            )}

                            {inv.royaltyStage === '1461D_LOCK' && onSimulateMaturity1461Days && (
                              <button
                                id={`btn-sim-1461d-${inv.id}`}
                                onClick={() => onSimulateMaturity1461Days(inv.id)}
                                className="py-1 px-2.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-[10px] font-bold border border-purple-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                              >
                                <Sparkles className="w-3 h-3 text-purple-400" />
                                <span>{isHi ? '⚡ टेस्ट 1461 दिन रॉयल्टी' : '⚡ Fast-Forward 1461 Days'}</span>
                              </button>
                            )}

                            {inv.royaltyStage === '1825D_ROYALTY' && onSimulateMaturity1825Days && (
                              <button
                                id={`btn-sim-1825d-${inv.id}`}
                                onClick={() => onSimulateMaturity1825Days(inv.id)}
                                className="py-1 px-2.5 rounded-lg bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-300 text-[10px] font-bold border border-yellow-500/40 inline-flex items-center gap-1 cursor-pointer transition-all"
                              >
                                <Award className="w-3 h-3 text-yellow-400" />
                                <span>{isHi ? '⚡ टेस्ट 1825 दिन रॉयल मास्टर' : '⚡ Fast-Forward 1825 Days'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* FINANCIAL METRICS BREAKDOWN (Req #7) */}
                  <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                    <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        {isHi ? 'कुल अर्जित GP:' : 'Total Earned:'}
                      </span>
                      <span className="font-mono font-bold text-emerald-400 text-xs sm:text-sm">
                        +{formatGP(planEarned)}
                      </span>
                    </div>

                    <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        {isHi ? 'CP बदला / निकाला:' : 'Converted / Out:'}
                      </span>
                      <span className="font-mono font-bold text-rose-400 text-xs sm:text-sm">
                        -{formatGP(planWithdrawn)}
                      </span>
                    </div>

                    <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        {isHi ? 'शेष प्लान GP:' : 'Net Remaining:'}
                      </span>
                      <span className="font-mono font-bold text-amber-300 text-xs sm:text-sm">
                        {formatGP(planNetEarnings)}
                      </span>
                    </div>
                  </div>



                  {/* Term Progress Bar */}
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-slate-400">
                      <span>{isHi ? `कार्यकाल स्थिति (${inv.daysCompleted || 0}/${durationDays} दिन):` : `Term Progress (${inv.daysCompleted || 0}/${durationDays} Days):`}</span>
                      <span className="font-mono font-bold text-emerald-400">{Math.min(100, Math.round(((inv.daysCompleted || 0) / durationDays) * 100))}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round(((inv.daysCompleted || 0) / durationDays) * 100))}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1">
                      <span>{isHi ? 'शुरू:' : 'Start:'} {inv.startDate ? (isNaN(new Date(inv.startDate).getTime()) ? inv.startDate : new Date(inv.startDate).toLocaleDateString(isHi ? 'hi-IN' : 'en-IN', { day: '2-digit', month: 'short', year: 'numeric' })) : '-'}</span>
                      <span>{isHi ? 'परिपक्वता:' : 'Maturity:'} {inv.endDate ? (isNaN(new Date(inv.endDate).getTime()) ? inv.endDate : new Date(inv.endDate).toLocaleDateString(isHi ? 'hi-IN' : 'en-IN', { day: '2-digit', month: 'short', year: 'numeric' })) : (inv.startDate && !isNaN(new Date(inv.startDate).getTime()) ? new Date(new Date(inv.startDate).getTime() + durationDays * 86400000).toLocaleDateString(isHi ? 'hi-IN' : 'en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-')}</span>
                    </div>
                  </div>

                  {/* USER FUTURE RETURN SCENARIO CALCULATOR (Req #8) */}
                  {(() => {
                    const ratePct = inv.dailyRoiPercent || (isLongTerm ? 0.132 : 0.164);
                    const rdAnnualRate = isDailyDeposit
                      ? (inv.interestSchedule === 'RD_MONTHLY' ? (inv.dailyRoiPercent || 6.67) : 6.67)
                      : ratePct;
                    const dailyUnit = inv.dailyInstallmentAmount || inv.investedAmount;
                    const calcDailyDepositProfit = (days: number) => {
                      const months = Math.floor(Math.max(0, days) / 30);
                      let totalInterest = 0;
                      for (let m = 1; m <= months; m++) {
                        const cumPrincipal = dailyUnit * 30 * m;
                        totalInterest += Math.round(((cumPrincipal * (rdAnnualRate / 12)) / 100) * 100) / 100;
                      }
                      return Math.round(totalInterest * 100) / 100;
                    };
                    const calcDailyDepositTotal = (days: number) =>
                      Math.round(((dailyUnit * days) + calcDailyDepositProfit(days)) * 100) / 100;

                    const dailyRet = isDailyDeposit || isFixedDeposit
                      ? 0
                      : isLongTerm
                      ? (inv.investedAmount * 0.132 / 100)
                      : (inv.dailyReturnAmount || (inv.investedAmount * 0.164 / 100));

                    const proj30d = isDailyDeposit
                      ? calcDailyDepositProfit(30)
                      : isFixedDeposit
                      ? computeFixedDepositReturn(inv.investedAmount, 30, fdStatus?.annualRate).totalProfit
                      : dailyRet * 30;
                    const proj90d = isDailyDeposit
                      ? calcDailyDepositProfit(90)
                      : isFixedDeposit
                      ? computeFixedDepositReturn(inv.investedAmount, 90, fdStatus?.annualRate).totalProfit
                      : dailyRet * 90;
                    const proj180d = isDailyDeposit
                      ? calcDailyDepositProfit(180)
                      : isFixedDeposit
                      ? computeFixedDepositReturn(inv.investedAmount, 180, fdStatus?.annualRate).totalProfit
                      : dailyRet * 180;
                    const projMaturity = isDailyDeposit
                      ? calcDailyDepositProfit(durationDays)
                      : isFixedDeposit
                      ? (fdStatus?.expectedProfit || computeFixedDepositReturn(inv.investedAmount, durationDays, fdStatus?.annualRate).totalProfit)
                      : dailyRet * durationDays;
                    const projTotalMaturityAmount = isDailyDeposit
                      ? calcDailyDepositTotal(durationDays)
                      : isFixedDeposit
                      ? (fdStatus?.maturityAmount || (inv.investedAmount + projMaturity))
                      : inv.investedAmount + projMaturity;
                    const isScenarioOpen = !!scenarioOpenMap[inv.id];

                    return (
                      <div className="mt-3">
                        <button
                          id={`btn-scenario-toggle-${inv.id}`}
                          onClick={() => setScenarioOpenMap(prev => ({ ...prev, [inv.id]: !prev[inv.id] }))}
                          className="w-full py-2 px-3 rounded-xl bg-purple-600/15 hover:bg-purple-600/25 text-purple-300 border border-purple-500/40 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-all shadow-md shadow-purple-950/20"
                        >
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-purple-400" />
                            <span>{isHi ? '🔮 भविष्य का अनुमानित रिटर्न सिनेरियो (Future Projection)' : '🔮 Future Return Scenario Projection'}</span>
                          </span>
                          <span className="text-[10px] bg-purple-500/20 px-2 py-0.5 rounded font-mono">
                            {isScenarioOpen ? '▲ Hide' : '▼ View'}
                          </span>
                        </button>

                        {isScenarioOpen && (
                          <div className="mt-2.5 p-4 rounded-xl bg-slate-950 border border-purple-500/30 space-y-3 animate-fadeIn">
                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{isHi ? `यूनिक प्लान (${planUniqueCode}) भविष्य का रिटर्न` : `Plan (${planUniqueCode}) Future Returns`}</span>
                              </span>
                              <span className="text-[10px] text-amber-400 font-mono font-bold">
                                {isHi ? 'सिमुलेशन सिनेरियो (No DB Change)' : 'Simulation Only'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                                <span className="text-[10px] text-slate-400 block">{isHi ? '1 महीना (30 दिन) बाद:' : 'After 1 Month (30d):'}</span>
                                <span className="font-mono font-bold text-emerald-400">+{formatGP(proj30d)}</span>
                              </div>
                              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                                <span className="text-[10px] text-slate-400 block">{isHi ? '3 महीने (90 दिन) बाद:' : 'After 3 Months (90d):'}</span>
                                <span className="font-mono font-bold text-emerald-400">+{formatGP(proj90d)}</span>
                              </div>
                              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                                <span className="text-[10px] text-slate-400 block">
                                  {isDailyDeposit
                                    ? (isHi ? '6 माह RD (मध्यावधि):' : 'Month 6 RD (Half-Year):')
                                    : (isHi ? '6 महीने (180 दिन) बाद:' : 'After 6 Months (180d):')}
                                </span>
                                <span className="font-mono font-bold text-emerald-400">+{formatGP(proj180d)}</span>
                              </div>
                              <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                                <span className="text-[10px] text-slate-400 block">{isHi ? `परिपक्वता (${durationDays} दिन) पर कुल:` : `At Full Maturity (${durationDays}d):`}</span>
                                <span className="font-mono font-black text-amber-300">{formatGP(projTotalMaturityAmount)}</span>
                              </div>
                            </div>

                            {/* Recharts Projected ROI Growth Line Chart */}
                            {(() => {
                              const chartData = isDailyDeposit
                                ? [
                                    { period: isHi ? 'प्रारंभ' : 'Start', returnVal: 0, totalVal: dailyUnit },
                                    { period: '30D', returnVal: Math.round(proj30d), totalVal: Math.round(dailyUnit * 30 + proj30d) },
                                    { period: '90D', returnVal: Math.round(proj90d), totalVal: Math.round(dailyUnit * 90 + proj90d) },
                                    { period: '180D', returnVal: Math.round(proj180d), totalVal: Math.round(dailyUnit * 180 + proj180d) },
                                    { period: `${durationDays}D`, returnVal: Math.round(projMaturity), totalVal: Math.round(projTotalMaturityAmount) },
                                  ]
                                : [
                                    { period: isHi ? 'प्रारंभ' : 'Start', returnVal: 0, totalVal: inv.investedAmount },
                                    { period: '30D', returnVal: Math.round(proj30d), totalVal: Math.round(inv.investedAmount + proj30d) },
                                    { period: '90D', returnVal: Math.round(proj90d), totalVal: Math.round(inv.investedAmount + proj90d) },
                                    { period: '180D', returnVal: Math.round(proj180d), totalVal: Math.round(inv.investedAmount + proj180d) },
                                    { period: `${durationDays}D`, returnVal: Math.round(projMaturity), totalVal: Math.round(projTotalMaturityAmount) },
                                  ];

                              return (
                                <div className="mt-3 bg-slate-900/80 p-3 rounded-xl border border-emerald-500/30 space-y-2">
                                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                                    <span className="flex items-center gap-1 text-emerald-400">
                                      <TrendingUp className="w-3.5 h-3.5" />
                                      <span>{isHi ? 'समय के साथ अनुमानित पोर्टफोलियो ग्रोथ चार्ट:' : 'Projected Portfolio Growth Chart:'}</span>
                                    </span>
                                    <span className="text-[10px] font-mono text-amber-300">
                                      {isHi ? 'ग्रोथ कर्व' : 'Growth Curve'}
                                    </span>
                                  </div>

                                  <div className="h-40 w-full pt-1">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <defs>
                                          <linearGradient id={`gradROI-${inv.id}`} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                          </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                                        <XAxis dataKey="period" stroke="#94a3b8" fontSize={10} tickLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k GP`} />
                                        <Tooltip
                                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '11px', color: '#fff' }}
                                          formatter={(val: any) => [formatGP(Number(val)), isHi ? 'कुल वैल्यू (GP)' : 'Total Portfolio Value (GP)']}
                                        />
                                        <Area type="monotone" dataKey="totalVal" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill={`url(#gradROI-${inv.id})`} />
                                      </AreaChart>
                                    </ResponsiveContainer>
                                  </div>
                                </div>
                              );
                            })()}

                            <p className="text-[10px] text-slate-400 italic text-center pt-1">
                              {isHi
                                ? '*(नोट: यह कैलकुलेशन केवल आपके इस विशिष्ट प्लान के भविष्य के अनुमानित रिटर्न को देखने के लिए एक सिनेरियो है। इससे आपके वास्तविक डेटाबेस या वॉलेट में कोई बदलाव नहीं होता है।)*'
                                : '*(Note: This is a scenario calculator to project future returns for this specific plan only. It does not modify your real database or wallet balance.)*'}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Footer Certificate & View Action */}
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{durationDays}D Lock Security</span>
                  </span>

                  {onViewCertificate && (
                    <button
                      id={`btn-cert-${inv.id}`}
                      onClick={() => onViewCertificate(inv)}
                      className="py-1 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/40 inline-flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Award className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isHi ? '📜 परिपक्वता प्रमाणपत्र देखें' : '📜 View Certificate'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
