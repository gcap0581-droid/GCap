import React, { useState, useEffect } from 'react';
import {
  X,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AppRules, InvestmentPlan, Language, Wallet } from '../types';
import { formatINR, formatGP, formatCP } from '../utils/storage';
import {
  FD_TENURE_TIERS,
  computeFixedDepositReturn,
  getFdRateForDuration,
} from '../utils/cycleTiming';

interface InvestModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: InvestmentPlan | null;
  wallet?: Wallet | null;
  companyBalance?: number;
  language: Language;
  rules?: AppRules;
  onInvestSuccess: (plan: InvestmentPlan, amount: number, autoSwappedCash?: number) => void;
  onOpenDeposit: () => void;
  onOpenSwap?: (direction?: 'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH') => void;
  initialAmount?: number;
}

export const InvestModal: React.FC<InvestModalProps> = ({
  isOpen,
  onClose,
  plan,
  wallet: rawWallet,
  companyBalance,
  language,
  rules,
  onInvestSuccess,
  onOpenDeposit,
  onOpenSwap,
  initialAmount,
}) => {
  const wallet: Wallet = rawWallet || {
    cashBalance: 0,
    gpBalance: 0,
    totalInvested: 0,
    totalEarned: 0,
    royaltyEarned: 0,
    cpBalance: 0,
    royaltyCpBalance: 0,
    pendingWithdrawals: 0,
    pendingDeposits: 0,
  };
  const isHi = language === 'hi';
  const [amount, setAmount] = useState<number>(5000);
  const [fdDurationDays, setFdDurationDays] = useState<number>(1825);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const gpRate = rules?.gpRatePerRupee && rules.gpRatePerRupee > 0 ? rules.gpRatePerRupee : 0.98;
  const gpToCpRate = rules?.gpToCpRate && rules.gpToCpRate > 0 ? rules.gpToCpRate : 1;

  useEffect(() => {
    if (plan) {
      if (initialAmount && initialAmount >= plan.minAmount && initialAmount <= plan.maxAmount) {
        setAmount(initialAmount);
      } else {
        setAmount(plan.minAmount);
      }
      if (plan.id === 'fixed-deposit') {
        const validDays = FD_TENURE_TIERS.some((t) => t.days === plan.durationDays)
          ? plan.durationDays
          : 1825;
        setFdDurationDays(validDays);
      }
    }
  }, [plan, initialAmount, isOpen]);

  if (!isOpen || !plan) return null;

  const isDailyDeposit = plan.id === 'daily-deposit';
  const isFixedDeposit = plan.id === 'fixed-deposit';
  const has6hCycle = !isDailyDeposit && !isFixedDeposit;

  const activeDurationDays = isFixedDeposit ? fdDurationDays : plan.durationDays;
  const fdAnnualRate = isFixedDeposit ? getFdRateForDuration(fdDurationDays) : plan.dailyRoiPercent;
  const fdCalc = isFixedDeposit ? computeFixedDepositReturn(amount, fdDurationDays, fdAnnualRate) : null;

  const totalDeposited = isDailyDeposit ? amount * plan.durationDays : amount;
  const totalMonths = isDailyDeposit ? Math.max(1, Math.round(plan.durationDays / 30)) : 1;
  const monthlyPooled = isDailyDeposit ? amount * 30 : amount;
  const monthlyRatePercent = isDailyDeposit ? plan.dailyRoiPercent / 12 : plan.dailyRoiPercent;
  const month1Interest = isDailyDeposit ? Math.round(((monthlyPooled * monthlyRatePercent) / 100) * 100) / 100 : 0;
  const dailyReturn = isFixedDeposit ? 0 : isDailyDeposit ? month1Interest : (amount * plan.dailyRoiPercent) / 100;
  const finalDayReturn = isDailyDeposit
    ? Math.round(((totalDeposited * monthlyRatePercent) / 100) * 100) / 100
    : dailyReturn;
  const rdTotalProfit = isDailyDeposit
    ? Math.round(
        Array.from({ length: totalMonths }, (_, idx) =>
          Math.round(((amount * (idx + 1) * 30 * monthlyRatePercent) / 100) * 100) / 100
        ).reduce((s, v) => s + v, 0) * 100
      ) / 100
    : 0;
  const totalProfit = isFixedDeposit
    ? (fdCalc?.totalProfit || 0)
    : isDailyDeposit
    ? rdTotalProfit
    : dailyReturn * plan.durationDays;
  const totalPayout = isFixedDeposit
    ? (fdCalc?.maturityAmount || amount)
    : Math.round((totalDeposited + totalProfit) * 100) / 100;

  const userGp = wallet.gpBalance || 0;
  const userCp = Math.max(0, Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0)) * 100) / 100);
  const hasSufficientGp = userGp >= amount;
  const gpShortfall = Math.max(0, Math.round((amount - userGp) * 100) / 100);
  const cpNeededForShortfall = gpShortfall > 0 ? Math.round((gpShortfall / gpRate) * 100) / 100 : 0;
  const canAutoSwap = !hasSufficientGp && userCp >= cpNeededForShortfall;
  const totalShortfallCp = Math.max(0, Math.round((cpNeededForShortfall - userCp) * 100) / 100);
  const hasSufficientTreasury = companyBalance === undefined || companyBalance >= amount;

  const handleConfirmInvestment = (shouldAutoSwap: boolean = false) => {
    setError('');

    if (amount < plan.minAmount) {
      const shortfall = plan.minAmount - amount;
      setError(
        isHi
          ? `न्यूनतम निवेश ${formatGP(plan.minAmount)} होना चाहिए। कृपया ${formatGP(shortfall)} और जोड़ें।`
          : `Minimum investment for this plan is ${formatGP(plan.minAmount)}. Please add ${formatGP(shortfall)} more.`
      );
      return;
    }
    if (amount > plan.maxAmount) {
      const excess = amount - plan.maxAmount;
      setError(
        isHi
          ? `अधिकतम निवेश ${formatGP(plan.maxAmount)} हो सकता है। कृपया ${formatGP(excess)} कम करें।`
          : `Maximum allowed investment for this plan is ${formatGP(plan.maxAmount)}. Please reduce by ${formatGP(excess)}.`
      );
      return;
    }

    if (!hasSufficientGp && !shouldAutoSwap) {
      setError(
        isHi
          ? `अपर्याप्त GP बैलेंस। आपके पास ${formatGP(userGp)} है। योजना के लिए ${formatGP(amount)} चाहिए।`
          : `Insufficient GP balance. You have ${formatGP(userGp)}. Required: ${formatGP(amount)}.`
      );
      return;
    }

    if (shouldAutoSwap && userCp < cpNeededForShortfall) {
      setError(
        isHi
          ? `मुख्य CP बैलेंस भी अपर्याप्त है। ${formatGP(gpShortfall)} के लिए ${formatCP(cpNeededForShortfall)} चाहिए। कृपया पहले ${formatINR(totalShortfallCp)} जमा करें।`
          : `Insufficient CP balance to swap (${formatCP(cpNeededForShortfall)} needed for ${formatGP(gpShortfall)}). Please deposit ${formatINR(totalShortfallCp)} first.`
      );
      return;
    }

    if (companyBalance !== undefined && companyBalance < amount) {
      setError(
        isHi
          ? `वर्तमान में इस स्लॉट के लिए दैनिक लिक्विडिटी सीमा पूरी हो चुकी है। कृपया थोड़ी देर बाद पुनः प्रयास करें या कम राशि चुनें।`
          : `Plan allocation capacity currently filled for this window. Please try a different amount or retry shortly.`
      );
      return;
    }

    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.6 },
      });

      const finalPlanSnapshot = isFixedDeposit
        ? { ...plan, durationDays: fdDurationDays, dailyRoiPercent: fdAnnualRate }
        : plan;
      onInvestSuccess(finalPlanSnapshot, amount, shouldAutoSwap ? cpNeededForShortfall : 0);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isHi ? 'GP से योजना में निवेश करें' : 'Confirm GP Plan Allocation'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isHi ? plan.nameHi : plan.name}
              </p>
            </div>
          </div>

          <button
            id="btn-close-invest"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {/* Plan Highlights */}
          <div className="bg-gradient-to-r from-emerald-950/40 via-slate-950 to-slate-950 p-4 rounded-xl border border-emerald-500/30 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-emerald-400 font-semibold block uppercase tracking-wider">
                {isFixedDeposit
                  ? (isHi ? 'FD वार्षिक ब्याज दर (GP)' : 'FD Annual Rate (GP)')
                  : isDailyDeposit
                  ? (isHi ? 'RD वार्षिक ब्याज दर (GP)' : 'RD Annual Interest Rate (GP)')
                  : (isHi ? 'दैनिक GP रिटर्न दर' : 'Daily GP ROI Rate')}
              </span>
              <span className="text-2xl font-extrabold text-white font-mono">
                {isFixedDeposit ? (
                  <>
                    {fdAnnualRate}% <span className="text-xs text-slate-400 font-normal">{isHi ? '/वार्षिक' : '/p.a.'}</span>
                  </>
                ) : isDailyDeposit ? (
                  <>
                    {plan.dailyRoiPercent}% <span className="text-xs text-slate-400 font-normal">{isHi ? '/वार्षिक (RD)' : '/p.a. (RD)'}</span>
                  </>
                ) : (
                  <>
                    {plan.dailyRoiPercent}% <span className="text-xs text-slate-400 font-normal">{isHi ? '/दिन (GP)' : '/day (GP)'}</span>
                  </>
                )}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-slate-400 font-medium block">
                {isHi ? 'अवधि' : 'Duration'}
              </span>
              <span className="text-base font-bold text-slate-200 font-mono">
                {isFixedDeposit
                  ? `${Math.round(activeDurationDays / 365)} ${isHi ? 'साल' : 'Yr'} (${activeDurationDays}d)`
                  : `${activeDurationDays} ${isHi ? 'दिन' : 'Days'}`}
              </span>
            </div>
          </div>

          {/* Fixed Deposit Tenure Tier Selector (1Y / 2Y / 3Y / 5Y) */}
          {isFixedDeposit && (
            <div>
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2">
                {isHi ? 'FD अवधि चुनें (Safety + Fixed Return):' : 'Select FD Tenure Tier:'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FD_TENURE_TIERS.map((tier) => {
                  const selected = fdDurationDays === tier.days;
                  return (
                    <button
                      key={tier.days}
                      id={`btn-fd-tier-${tier.days}`}
                      type="button"
                      onClick={() => setFdDurationDays(tier.days)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-gradient-to-r from-amber-500/25 to-emerald-500/20 border-amber-400 text-white shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>{isHi ? tier.labelHi : tier.labelEn}</span>
                        <span className="font-mono text-emerald-400">{tier.rate}%</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {tier.days} {isHi ? 'दिन' : 'Days'}{tier.isRecommended ? (isHi ? ' • ⭐ टॉप' : ' • Best') : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Amount Input in GP */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                {isDailyDeposit
                  ? (isHi ? 'दैनिक जमा राशि (GP में):' : 'Daily Deposit Amount (GP):')
                  : (isHi ? 'निवेश राशि चुनें (GP में):' : 'Select Investment Capital (GP):')}
              </label>
              <div className="text-xs text-slate-400 font-mono">
                {isHi ? 'सीमा:' : 'Limits:'} {formatGP(plan.minAmount)} – {plan.maxAmount >= 1000000000 ? (isHi ? 'असीमित' : 'Unlimited') : formatGP(plan.maxAmount)}
              </div>
            </div>

            <>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-extrabold text-amber-400">
                  GP
                </span>
                <input
                  id="input-invest-modal-amount"
                  type="number"
                  min={plan.minAmount}
                  max={plan.maxAmount}
                  step={isDailyDeposit ? 50 : 100}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl py-3 pl-11 pr-4 text-white font-mono text-xl font-bold focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2 mt-3">
                {Array.from(new Set([plan.minAmount, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 25000, 50000])).map((preset) => {
                  if (preset < plan.minAmount || preset > plan.maxAmount) return null;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                        amount === preset
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {formatGP(preset)}
                    </button>
                  );
                })}
              </div>
              {plan.id === 'daily-deposit' && (
                <div className="text-[11px] text-emerald-300/95 bg-emerald-950/40 p-2.5 rounded-lg border border-emerald-500/30 mt-2 space-y-1">
                  <div>
                    {isHi
                      ? `💡 RD नियम (GP): रोज़ ${formatGP(amount)} जमा करने पर 30 दिन में ${formatGP(monthlyPooled)} की मासिक RD किस्त बनेगी। 1 साल (360 दिन) में कुल ${formatGP(totalDeposited)} जमा होगा और लगभग ${formatGP(Math.round(totalPayout))} मिलेगा (${formatGP(Math.round(totalProfit))} फायदा)।`
                      : `💡 RD Rule (GP): Depositing ${formatGP(amount)}/day pools into ${formatGP(monthlyPooled)}/mo RD installment. Over 1Y (360d) total deposited ${formatGP(totalDeposited)} → ~${formatGP(Math.round(totalPayout))} payout (~${formatGP(Math.round(totalProfit))} profit).`}
                  </div>
                  <div className="text-amber-300 font-semibold">
                    {isHi
                      ? '🔒 निकासी नियम: 1 साल (360 दिन) पूर्ण होने पर एकत्रित GP को CP में बदलकर निकासी की जा सकेगी।'
                      : '🔒 Withdraw Rule: At 1-Year (360d) maturity, convert collected GP to CP for withdrawal.'}
                  </div>
                </div>
              )}
            </>
          </div>

          {/* Return Breakdown Calculations (in GP) */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2.5 text-xs">
            {isDailyDeposit && (
              <>
                <div className="flex justify-between text-slate-400">
                  <span>{isHi ? `1 महीने की RD किस्त (${formatGP(amount)} × 30 दिन):` : `1 Month RD Installment (${formatGP(amount)} × 30d):`}</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {formatGP(monthlyPooled)} / {isHi ? 'माह' : 'mo'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>{isHi ? `1 साल में कुल जमा (${plan.durationDays} दिन × ${formatGP(amount)}):` : `1 Year Total Deposit (${plan.durationDays}d × ${formatGP(amount)}):`}</span>
                  <span className="font-mono font-bold text-white">
                    {formatGP(totalDeposited)}
                  </span>
                </div>
              </>
            )}
            {!isFixedDeposit && (
              <div className="flex justify-between text-slate-400">
                <span>
                  {isDailyDeposit
                    ? (isHi ? `मासिक RD ब्याज (${plan.dailyRoiPercent}% वार्षिक / 12 माह):` : `Monthly RD Interest (${plan.dailyRoiPercent}% p.a. / 12):`)
                    : (isHi ? 'दैनिक रिटर्न (GP में):' : 'Daily Return Credited (GP):')}
                </span>
                <span className="font-mono font-bold text-emerald-400 text-right">
                  {isDailyDeposit
                    ? `+${formatGP(month1Interest)} → +${formatGP(finalDayReturn)} / ${isHi ? 'माह' : 'mo'}`
                    : `+${formatGP(dailyReturn)} / ${isHi ? 'दिन' : 'day'}`}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-400">
              <span>{isHi ? 'कुल शुद्ध फायदा (Net GP Profit):' : 'Total Net GP Profit:'}</span>
              <span className="font-mono font-bold text-amber-400">
                +{formatGP(totalProfit)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>{isHi ? 'निकासी रूपांतरण नियम:' : 'Withdrawal Conversion:'}</span>
              <span className="font-mono text-purple-300 text-right">
                {isHi ? `कलेक्टेड GP → CP (1 GP = ${gpToCpRate} CP)` : `Collected GP → CP (1 GP = ${gpToCpRate} CP)`}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-between font-bold text-white text-sm">
              <span>
                {isDailyDeposit
                  ? (isHi ? '1 साल बाद कुल GP वापसी:' : '1-Year Maturity Payout (GP):')
                  : isFixedDeposit
                  ? (isHi ? `${Math.round(activeDurationDays / 365)} साल बाद कुल GP वापसी:` : `${Math.round(activeDurationDays / 365)}-Year Maturity Payout (GP):`)
                  : (isHi ? 'कुल परिपक्वता वापसी (GP):' : 'Total Maturity Payout (GP):')}
              </span>
              <span className="font-mono text-emerald-400">
                {formatGP(totalPayout)}
              </span>
            </div>
          </div>

          {/* GP & Cash Balance Checker */}
          <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">
                {isHi ? 'आपका उपलब्ध GP बैलेंस:' : 'Your GP Balance:'}
              </span>
              <span className="font-mono font-bold text-amber-400 text-sm">
                {formatGP(userGp)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">
                {isHi ? `मुख्य CP बैलेंस (1 CP = ${gpRate} GP):` : `Main CP Balance (1 CP = ${gpRate} GP):`}
              </span>
              <span className="font-mono font-bold text-white text-sm">
                {formatCP(userCp)}
              </span>
            </div>

            {!hasSufficientGp && canAutoSwap && (
              <div className="pt-2 border-t border-slate-800 text-[11px] text-amber-300 flex items-center justify-between gap-2">
                <span>
                  {isHi
                    ? `⚠️ ${formatGP(gpShortfall)} की कमी है (स्वैप लागत: ${formatCP(cpNeededForShortfall)})।`
                    : `⚠️ Need ${formatGP(gpShortfall)} more (Auto-swap cost: ${formatCP(cpNeededForShortfall)}).`}
                </span>
                {onOpenSwap && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSwap('CASH_TO_GP');
                    }}
                    className="text-emerald-400 hover:text-emerald-300 underline font-semibold shrink-0 cursor-pointer"
                  >
                    {isHi ? 'स्वैप विंडो' : 'Open Swap'}
                  </button>
                )}
              </div>
            )}

            {!hasSufficientGp && !canAutoSwap && (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-rose-300 gap-2">
                <span>
                  {isHi
                    ? `अपर्याप्त फंड। ${formatGP(gpShortfall)} के लिए ${formatINR(totalShortfallCp)} और जोड़ें`
                    : `Insufficient funds. Deposit ${formatINR(totalShortfallCp)} more`}
                </span>
                <button
                  type="button"
                  id="btn-invest-quick-deposit"
                  onClick={() => {
                    onClose();
                    onOpenDeposit();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-sm shrink-0"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{isHi ? '+ पैसे जोड़ें' : '+ Deposit'}</span>
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {has6hCycle
                ? (isHi
                    ? `नियम: प्लान केवल GP से सक्रिय होते हैं व रिटर्न GP में जमा होता है। निकासी हेतु कलेक्ट GP को CP (1 GP = ${gpToCpRate} CP) में बदलना अनिवार्य है।`
                    : `Rule: Plans activate and accrue returns in GP. Convert collected GP to CP (1 GP = ${gpToCpRate} CP) before withdrawal.`)
                : isDailyDeposit
                ? (isHi
                    ? `RD नियम: रोज़ ${formatGP(amount)} जमा होकर 30 दिन की मासिक RD किस्त बनती है (${plan.dailyRoiPercent}% वार्षिक, 360 दिन में निकासी हेतु CP में बदलें)।`
                    : `RD Rule: Daily ${formatGP(amount)} deposits pool into 30-day Monthly RD installments (${plan.dailyRoiPercent}% p.a., matures at 360d).`)
                : (isHi
                    ? `FD नियम: ${Math.round(activeDurationDays / 365)} साल (${activeDurationDays} दिन) की अवधि पर ${fdAnnualRate}% वार्षिक ब्याज और परिपक्वता पर कुल ${formatGP(totalPayout)} प्राप्त होगा।`
                    : `FD Rule: ${Math.round(activeDurationDays / 365)}Y (${activeDurationDays}d) locks at guaranteed ${fdAnnualRate}% p.a. with ${formatGP(totalPayout)} maturity.`)}
            </span>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
              {isDailyDeposit
                ? (isHi ? 'दैनिक जमा (GP):' : 'Daily Stake (GP):')
                : (isHi ? 'प्लान मूल्य (GP):' : 'Plan Stake (GP):')}
            </span>
            <span className="text-lg font-mono font-bold text-amber-400 flex items-center gap-1">
              <span>{formatGP(amount)}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-cancel-invest"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              {isHi ? 'रद्द करें' : 'Cancel'}
            </button>

            {hasSufficientGp ? (
              <button
                type="button"
                id="btn-confirm-invest-gp"
                onClick={() => handleConfirmInvestment(false)}
                disabled={
                  amount < plan.minAmount ||
                  amount > plan.maxAmount ||
                  !hasSufficientTreasury ||
                  isProcessing
                }
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isProcessing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
                    <span>{isHi ? 'सक्रिय हो रहा है...' : 'Activating...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isHi ? '⭐ GP से प्लान लें' : 'Activate with GP'}</span>
                  </>
                )}
              </button>
            ) : canAutoSwap ? (
              <button
                type="button"
                id="btn-confirm-autoswap-invest"
                onClick={() => handleConfirmInvestment(true)}
                disabled={!hasSufficientTreasury || isProcessing}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-extrabold shadow-md shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isProcessing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
                    <span>{isHi ? 'स्वैप व एक्टिवेशन...' : 'Swapping & Activating...'}</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>{isHi ? `🔄 ${cpNeededForShortfall.toLocaleString('en-IN')} CP स्वैप करें व प्लान लें` : `Swap ${formatCP(cpNeededForShortfall)} & Invest`}</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                id="btn-deposit-fallback"
                onClick={() => {
                  onClose();
                  onOpenDeposit();
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-700/20 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{isHi ? 'पैसे जोड़ें (Deposit)' : 'Add Funds'}</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
