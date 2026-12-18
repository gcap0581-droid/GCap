import React, { useState, useEffect, useMemo } from 'react';
import { Calculator, ArrowRight, CalendarDays, ChevronDown, ChevronUp, Crown } from 'lucide-react';
import { AppRules, InvestmentPlan, Language } from '../types';
import { INVESTMENT_PLANS } from '../utils/plansStorage';
import { formatGP } from '../utils/storage';
import {
  FD_TENURE_TIERS,
  computeFixedDepositReturn,
  getFdRateForDuration,
} from '../utils/cycleTiming';

interface RoiCalculatorProps {
  language: Language;
  onSelectPlanAndAmount: (plan: InvestmentPlan, amount: number) => void;
  plans?: InvestmentPlan[];
  initialPlanId?: string;
  ctaMode?: 'INVEST' | 'LOGIN';
  rules?: AppRules;
  publicWebsiteMode?: boolean;
}

const AMOUNT_CANDIDATES = [
  50, 100, 200, 300, 500, 750, 1000, 2000, 3000, 5000, 10000, 25000, 50000, 75000,
  100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000,
];

const DURATION_CANDIDATES = [
  1, 7, 15, 30, 60, 90, 120, 180, 270, 360, 365, 545, 641, 730, 731, 1095, 1461, 1825,
];

function getAmountPresets(minAmt: number, maxAmt: number, isUnlimited: boolean): number[] {
  const effectiveCeiling = isUnlimited ? Math.max(minAmt * 50, 10000000) : maxAmt;
  const set = new Set<number>();
  set.add(minAmt);
  for (const val of AMOUNT_CANDIDATES) {
    if (val > minAmt && val < effectiveCeiling) {
      set.add(val);
    }
  }
  if (!isUnlimited && maxAmt > minAmt) {
    set.add(maxAmt);
  } else if (isUnlimited && effectiveCeiling > minAmt) {
    set.add(effectiveCeiling);
  }
  const sorted = Array.from(set).sort((a, b) => a - b);
  if (sorted.length <= 7) return sorted;

  // Pick min, max, and 5 evenly spaced intermediate milestones
  const picked: number[] = [sorted[0]];
  const step = (sorted.length - 1) / 6;
  for (let i = 1; i < 6; i++) {
    picked.push(sorted[Math.round(i * step)]);
  }
  picked.push(sorted[sorted.length - 1]);
  return Array.from(new Set(picked));
}

function getDurationPresets(maxDays: number): number[] {
  const set = new Set<number>();
  set.add(1);
  for (const d of DURATION_CANDIDATES) {
    if (d > 1 && d < maxDays) {
      set.add(d);
    }
  }
  if (maxDays >= 1) {
    set.add(maxDays);
  }
  const sorted = Array.from(set).sort((a, b) => a - b);
  if (sorted.length <= 7) return sorted;

  const picked: number[] = [sorted[0]];
  const step = (sorted.length - 1) / 6;
  for (let i = 1; i < 6; i++) {
    picked.push(sorted[Math.round(i * step)]);
  }
  picked.push(sorted[sorted.length - 1]);
  return Array.from(new Set(picked));
}

export const RoiCalculator: React.FC<RoiCalculatorProps> = ({
  language,
  onSelectPlanAndAmount,
  plans,
  initialPlanId,
  ctaMode = 'INVEST',
  rules,
  publicWebsiteMode = false,
}) => {
  const gpToCpRate = rules?.gpToCpRate && rules.gpToCpRate > 0 ? rules.gpToCpRate : 1;
  const isHi = language === 'hi';
  const availablePlans = useMemo(
    () => (plans && plans.length > 0 ? plans : INVESTMENT_PLANS),
    [plans]
  );

  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlanId || availablePlans[0]?.id || 'short-term'
  );

  const currentPlan = useMemo(
    () => availablePlans.find((p) => p.id === selectedPlanId) || availablePlans[0] || INVESTMENT_PLANS[0],
    [availablePlans, selectedPlanId]
  );

  const [amount, setAmount] = useState<number>(currentPlan.minAmount || 100000);
  const [customDays, setCustomDays] = useState<number>(currentPlan.durationDays || 641);
  const [includeRoyalty, setIncludeRoyalty] = useState<boolean>(false);
  const [royaltyDays, setRoyaltyDays] = useState<number>(365);
  const [showDayBreakdown, setShowDayBreakdown] = useState<boolean>(false);

  // Sync when initialPlanId prop changes (e.g. "Calculate in Tab 4" click)
  useEffect(() => {
    if (initialPlanId) {
      const target = availablePlans.find((p) => p.id === initialPlanId);
      if (target) {
        setSelectedPlanId(target.id);
        setAmount(target.minAmount);
        setCustomDays(Math.max(1, target.durationDays || 365));
        setIncludeRoyalty(false);
      }
    }
  }, [initialPlanId, availablePlans]);

  // Keep amount & days inside active plan bounds if plan config updates live
  useEffect(() => {
    const minAmt = Math.max(1, Number(currentPlan.minAmount) || 100);
    const maxAmt = Math.max(minAmt, Number(currentPlan.maxAmount) || minAmt);
    const maxPlanDays = Math.max(1, Number(currentPlan.durationDays) || 365);
    setAmount((prev) => {
      if (!prev || prev < minAmt) return minAmt;
      if (prev > maxAmt) return maxAmt;
      return prev;
    });
    setCustomDays((prev) => {
      if (!prev || prev < 1) return maxPlanDays;
      if (prev > maxPlanDays) return maxPlanDays;
      return prev;
    });
    if (currentPlan.id !== 'long-term') {
      setIncludeRoyalty(false);
    }
  }, [currentPlan]);

  const isDailyDeposit = currentPlan.id === 'daily-deposit';
  const isFixedDeposit = currentPlan.id === 'fixed-deposit';
  const isLongTerm = currentPlan.id === 'long-term';
  const has6hCycle = !isDailyDeposit && !isFixedDeposit;

  const minAmount = Math.max(1, Number(currentPlan.minAmount) || 100);
  const maxAmount = Math.max(minAmount, Number(currentPlan.maxAmount) || minAmount);
  const isUnlimitedMax = maxAmount >= 1000000000;
  const sliderMaxAmount = isUnlimitedMax ? Math.max(minAmount * 50, 10000000) : maxAmount;
  const amountStep =
    maxAmount <= 2000
      ? 50
      : maxAmount <= 100000
      ? 1000
      : maxAmount <= 2000000
      ? 5000
      : 10000;

  const minDays = 1;
  const maxDays = Math.max(1, Number(currentPlan.durationDays) || 365);

  const safeAmount = Math.max(minAmount, Math.min(amount, maxAmount));
  const safeSliderAmount = Math.min(safeAmount, sliderMaxAmount);
  const safeCustomDays = Math.max(minDays, Math.min(customDays || maxDays, maxDays));

  const showRoyalty = isLongTerm && safeCustomDays >= maxDays && includeRoyalty;
  const safeRoyaltyDays = showRoyalty ? Math.max(30, Math.min(royaltyDays, 1825)) : 0;

  const amountPresets = useMemo(
    () => getAmountPresets(minAmount, maxAmount, isUnlimitedMax),
    [minAmount, maxAmount, isUnlimitedMax]
  );

  const durationPresets = useMemo(() => getDurationPresets(maxDays), [maxDays]);

  let totalPrincipalInvested = safeAmount;
  let dailyReturn = 0;
  let finalDayReturn = 0;
  let monthlyReturnFirst = 0;
  let monthlyReturnFinal = 0;
  let completedMonths = 0;
  let cycleReturn = 0;
  let totalProfit = 0;
  let totalMaturity = 0;
  let totalRoiPercent = 0;

  const fdActiveRate = isFixedDeposit ? getFdRateForDuration(safeCustomDays) : currentPlan.dailyRoiPercent;

  if (isDailyDeposit) {
    const dailyDepositAmt = safeAmount;
    const totalDaysCount = safeCustomDays;
    totalPrincipalInvested = dailyDepositAmt * totalDaysCount;
    completedMonths = Math.floor(totalDaysCount / 30);
    const monthlyRatePercent = currentPlan.dailyRoiPercent / 12;
    monthlyReturnFirst = Math.round(((dailyDepositAmt * 30 * monthlyRatePercent) / 100) * 100) / 100;
    let sumMonthlyProfit = 0;
    let lastCompletedMonthInterest = 0;
    for (let m = 1; m <= completedMonths; m++) {
      const monthPrincipal = dailyDepositAmt * m * 30;
      const mInt = Math.round(((monthPrincipal * monthlyRatePercent) / 100) * 100) / 100;
      sumMonthlyProfit += mInt;
      lastCompletedMonthInterest = mInt;
    }
    monthlyReturnFinal = completedMonths > 0
      ? lastCompletedMonthInterest
      : monthlyReturnFirst;
    totalProfit = Math.round(sumMonthlyProfit * 100) / 100;
    totalMaturity = Math.round((totalPrincipalInvested + totalProfit) * 100) / 100;
    totalRoiPercent = totalPrincipalInvested > 0 ? (totalProfit / totalPrincipalInvested) * 100 : 0;
    dailyReturn = monthlyReturnFirst;
    finalDayReturn = monthlyReturnFinal;
    cycleReturn = 0;
  } else if (isFixedDeposit) {
    const fdCalc = computeFixedDepositReturn(safeAmount, safeCustomDays, fdActiveRate);
    totalPrincipalInvested = safeAmount;
    dailyReturn = Math.round((fdCalc.totalProfit / safeCustomDays) * 100) / 100;
    finalDayReturn = dailyReturn;
    cycleReturn = 0;
    totalProfit = fdCalc.totalProfit;
    totalMaturity = fdCalc.maturityAmount;
    totalRoiPercent = safeAmount > 0 ? (totalProfit / safeAmount) * 100 : 0;
  } else {
    totalPrincipalInvested = safeAmount;
    dailyReturn = (safeAmount * currentPlan.dailyRoiPercent) / 100;
    finalDayReturn = dailyReturn;
    cycleReturn = dailyReturn / 4;
    const totalDays = safeCustomDays + (showRoyalty ? safeRoyaltyDays : 0);
    totalProfit = Math.round(dailyReturn * totalDays * 100) / 100;
    totalMaturity = Math.round((safeAmount + totalProfit) * 100) / 100;
    totalRoiPercent = currentPlan.dailyRoiPercent * totalDays;
  }

  const royaltyProfit =
    isLongTerm && showRoyalty ? Math.round(dailyReturn * safeRoyaltyDays * 100) / 100 : 0;

  const isAmountOutOfRange = amount < minAmount || amount > maxAmount;

  return (
    <div className="bg-gradient-to-b from-slate-900/95 via-slate-950/90 to-slate-900/95 border border-blue-500/25 rounded-3xl p-5 sm:p-7 shadow-2xl shadow-black/50 backdrop-blur-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center border border-blue-500/30 shadow-inner">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-white font-display">
              {isHi ? 'GP रिटर्न कैलकुलेटर (ROI Calculator)' : 'Interactive GP ROI Calculator'}
            </h3>
            <p className="text-xs text-slate-400">
              {isHi
                ? `सभी प्लान GP में कैलकुलेट होते हैं (1 GP = ${gpToCpRate} CP निकासी कन्वर्ज़न)`
                : `All plan calculations run in GP (1 GP = ${gpToCpRate} CP withdrawal conversion)`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Input controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Plan Selector Buttons */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5">
              {isHi ? '1. निवेश योजना चुनें:' : '1. Select Investment Plan:'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {availablePlans.map((plan) => {
                const isSelected = plan.id === currentPlan.id;
                const pUnlimited = plan.maxAmount >= 1000000000;
                return (
                  <button
                    key={plan.id}
                    id={`btn-calc-plan-${plan.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(plan.id);
                      setCustomDays(Math.max(1, plan.durationDays || 365));
                      setAmount(plan.minAmount);
                      setIncludeRoyalty(false);
                    }}
                    className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-gradient-to-r from-amber-500/20 to-yellow-500/10 border-amber-500/60 text-white shadow-md shadow-amber-950/30'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-black truncate font-display">
                      {isHi ? plan.nameHi || plan.name : plan.name}
                    </div>
                    <div className="text-sm font-black text-emerald-400 font-mono mt-1">
                      {plan.id === 'fixed-deposit'
                        ? `6.9%–7.5% /${isHi ? 'वार्षिक FD' : 'p.a. FD'}`
                        : plan.id === 'daily-deposit'
                        ? `${plan.dailyRoiPercent}% /${isHi ? 'वार्षिक RD (12 माह)' : 'p.a. RD (12M)'}`
                        : publicWebsiteMode
                        ? (isHi ? `${plan.durationDays} दिन परिपक्वता प्लान` : `${plan.durationDays}D Maturity Term`)
                        : `${plan.dailyRoiPercent}% /${isHi ? 'दिन' : 'day'} (${(plan.dailyRoiPercent / 4).toFixed(3)}%/6h)`}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 font-medium flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {plan.id === 'fixed-deposit'
                          ? (isHi ? '1–5 साल (365–1825 दिन)' : '1–5Y (365–1825d)')
                          : `${plan.durationDays} ${isHi ? 'दिन' : 'Days'}`}
                      </span>
                      <span className="font-mono text-[10px] text-amber-300/90">
                        {formatGP(plan.minAmount)} – {pUnlimited ? (isHi ? 'असीमित' : 'Unlimited') : formatGP(plan.maxAmount)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amount Input, Slider & Plan-Specific Min/Max Presets */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                  {isDailyDeposit
                    ? publicWebsiteMode
                      ? (isHi ? '2. नियमित RD जमा GP दर्ज करें:' : '2. Regular RD Deposit (GP):')
                      : (isHi ? '2. दैनिक जमा GP दर्ज करें:' : '2. Daily Deposit Amount (GP):')
                    : (isHi ? '2. निवेश GP दर्ज करें:' : '2. Investment Amount (GP):')}
                </label>
                <span className="text-[11px] font-mono text-emerald-400/90">
                  {isHi ? 'सीमा:' : 'Limit:'} {formatGP(minAmount)} –{' '}
                  {isUnlimitedMax ? (isHi ? 'असीमित (Unlimited)' : 'Unlimited') : formatGP(maxAmount)}
                </span>
              </div>
              <div className="text-sm font-black text-amber-300 font-mono bg-slate-950/80 px-3.5 py-1 rounded-xl border border-slate-800 shadow-inner">
                {formatGP(safeAmount)}
              </div>
            </div>

            <div className="relative mb-2">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-amber-400">
                GP
              </span>
              <input
                type="number"
                min={minAmount}
                max={maxAmount}
                step={amountStep}
                value={amount || ''}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAmount(Number.isFinite(val) ? Math.min(val, maxAmount) : 0);
                }}
                onBlur={() => setAmount(safeAmount)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-white font-mono text-base font-bold focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {isAmountOutOfRange && (
              <p className="text-[11px] text-amber-400 mb-2 font-medium">
                {isHi
                  ? `* इस योजना के लिए राशि ${formatGP(minAmount)} से ${isUnlimitedMax ? 'असीमित' : formatGP(maxAmount)} के बीच होनी चाहिए।`
                  : `* Amount for this plan must be between ${formatGP(minAmount)} and ${isUnlimitedMax ? 'Unlimited' : formatGP(maxAmount)}.`}
              </p>
            )}

            <input
              type="range"
              min={minAmount}
              max={sliderMaxAmount}
              step={amountStep}
              value={safeSliderAmount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-emerald-500 border border-slate-800"
            />

            <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1.5">
              <span>Min: {formatGP(minAmount)}</span>
              <span>
                Max: {isUnlimitedMax ? (isHi ? `${formatGP(sliderMaxAmount)}+ (असीमित)` : `${formatGP(sliderMaxAmount)}+ (Unlimited)`) : formatGP(maxAmount)}
              </span>
            </div>

            {/* Dynamic Plan-Specific Quick Amount Presets */}
            <div className="flex flex-wrap gap-2 mt-3">
              {amountPresets.map((preset, idx) => {
                const isMinBadge = preset === minAmount;
                const isMaxBadge = !isUnlimitedMax && preset === maxAmount && maxAmount > minAmount;
                return (
                  <button
                    key={preset}
                    id={`btn-calc-preset-${preset}`}
                    type="button"
                    onClick={() => setAmount(preset)}
                    className={`px-3 py-1 text-xs rounded-xl font-mono font-bold transition-all cursor-pointer active:scale-95 ${
                      safeAmount === preset
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md shadow-emerald-500/25 font-black'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {formatGP(preset)}
                    {isMinBadge && idx === 0 ? (isHi ? ' (न्यूनतम)' : ' (Min)') : ''}
                    {isMaxBadge ? (isHi ? ' (अधिकतम)' : ' (Max)') : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Plan-Specific Duration Input, Slider & Presets */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                  {isHi ? '3. अवधि चुनें / दर्ज करें (दिन):' : '3. Select / Enter Duration (Days):'}
                </label>
                <span className="text-[11px] font-mono text-amber-400/90">
                  {isHi ? `प्लान अवधि: 1 से ${maxDays} दिन` : `Plan Duration: 1 to ${maxDays} Days`}
                </span>
              </div>
              <div className="text-sm font-black text-amber-400 font-mono bg-slate-950/80 px-3.5 py-1 rounded-xl border border-slate-800 shadow-inner">
                {safeCustomDays} {isHi ? 'दिन' : 'Days'}{' '}
                {safeCustomDays >= 365 ? `(${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')} ${isHi ? 'वर्ष' : 'Yr'})` : ''}
              </div>
            </div>

            <div className="relative mb-3">
              <CalendarDays className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="input-calc-days"
                type="number"
                min={minDays}
                max={maxDays}
                step={1}
                value={customDays || ''}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setCustomDays(Number.isNaN(val) ? 0 : Math.min(val, maxDays));
                }}
                onBlur={() => setCustomDays(safeCustomDays)}
                placeholder={isHi ? `1 से ${maxDays} दिन दर्ज करें` : `Enter 1 to ${maxDays} days`}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl py-2.5 pl-10 pr-16 text-white font-mono text-base font-bold focus:outline-none focus:border-amber-500 transition-colors"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                {isHi ? 'दिन' : 'Days'}
              </span>
            </div>

            <input
              type="range"
              min={minDays}
              max={maxDays}
              step={1}
              value={safeCustomDays}
              onChange={(e) => setCustomDays(Number(e.target.value))}
              className="w-full h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-amber-500 border border-slate-800"
            />

            <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1.5">
              <span>{minDays} {isHi ? 'दिन' : 'Day'}</span>
              <span>
                {maxDays} {isHi ? 'दिन (पूर्ण अवधि)' : 'Days (Full Term)'}
              </span>
            </div>

            {/* Dynamic Plan-Specific Quick Duration Presets */}
            {isFixedDeposit ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                {FD_TENURE_TIERS.map((tier) => (
                  <button
                    key={tier.days}
                    id={`btn-calc-days-${tier.days}`}
                    type="button"
                    onClick={() => setCustomDays(tier.days)}
                    className={`p-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer active:scale-95 border text-left ${
                      safeCustomDays === tier.days
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-300 font-black shadow-md shadow-amber-500/25'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{isHi ? tier.labelHi : tier.labelEn}</span>
                      <span className={safeCustomDays === tier.days ? 'text-slate-950 font-black' : 'text-emerald-400'}>
                        {tier.rate}%
                      </span>
                    </div>
                    <div className={`text-[10px] mt-0.5 ${safeCustomDays === tier.days ? 'text-slate-900' : 'text-slate-400'}`}>
                      {tier.days} {isHi ? 'दिन' : 'd'}{tier.isRecommended ? (isHi ? ' • बेस्ट' : ' • Best') : ''}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 mt-3">
                {durationPresets.map((days) => {
                  const isFullTerm = days === maxDays;
                  let label = isHi ? `${days} दिन` : `${days}D`;
                  if (days === 1) label = isHi ? '1 दिन' : '1D';
                  else if (days === 365 && !isFullTerm) label = isHi ? '1 साल (365 दिन)' : '1Y (365D)';
                  else if (isFullTerm) label = isHi ? `${days} दिन (पूर्ण)` : `${days}D (Full)`;

                  return (
                    <button
                      key={days}
                      id={`btn-calc-days-${days}`}
                      type="button"
                      onClick={() => setCustomDays(days)}
                      className={`px-3 py-1 text-xs rounded-xl font-mono font-bold transition-all cursor-pointer active:scale-95 ${
                        safeCustomDays === days
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black shadow-md shadow-amber-500/25'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Long Term Only: Optional Royalty Program Extension */}
          {isLongTerm && safeCustomDays >= maxDays && (
            <div className="bg-gradient-to-r from-amber-950/40 via-slate-900/90 to-amber-950/30 border border-amber-500/40 rounded-2xl p-4 space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>{isHi ? 'लॉन्ग टर्म रॉयल्टी विकल्प (1461 दिन तक)' : 'Long Term Royalty Option (Up to 1461D)'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIncludeRoyalty((prev) => !prev)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    includeRoyalty
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-amber-300 border border-amber-500/40 hover:bg-slate-800'
                  }`}
                >
                  {includeRoyalty
                    ? (isHi ? '✓ रॉयल्टी शामिल है' : '✓ Royalty Included')
                    : (isHi ? '+ रॉयल्टी जोड़ें' : '+ Add Royalty')}
                </button>
              </div>

              {showRoyalty && (
                <>
                  <div className="flex items-center justify-between text-xs text-amber-300">
                    <span>{isHi ? 'रॉयल्टी अवधि:' : 'Royalty Duration:'}</span>
                    <span className="font-mono font-black">
                      {safeRoyaltyDays} {isHi ? 'दिन' : 'Days'} (~{(safeRoyaltyDays / 365).toFixed(1)} {isHi ? 'वर्ष' : 'Yr'})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={1461}
                    step={1}
                    value={Math.min(safeRoyaltyDays, 1461)}
                    onChange={(e) => setRoyaltyDays(Number(e.target.value))}
                    className="w-full h-2.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-amber-500 border border-slate-800"
                  />
                  <div className="flex flex-wrap gap-2">
                    {[90, 180, 365, 730, 1095, 1461].map((rd) => (
                      <button
                        key={rd}
                        id={`btn-royalty-days-${rd}`}
                        type="button"
                        onClick={() => setRoyaltyDays(rd)}
                        className={`px-2.5 py-1 text-[11px] rounded-xl font-mono font-bold transition-all cursor-pointer ${
                          safeRoyaltyDays === rd
                            ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                            : 'bg-slate-900 hover:bg-slate-800 text-amber-200/90 border border-amber-500/30'
                        }`}
                      >
                        {rd === 365 ? '1Y' : rd === 730 ? '2Y' : rd === 1095 ? '3Y' : rd === 1461 ? '4Y (1461D)' : `${rd}D`}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right column: Result Output Card */}
        <div className="lg:col-span-5 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border border-amber-500/40 rounded-3xl p-5 sm:p-6 flex flex-col justify-between shadow-2xl shadow-black/60 relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>

          <div>
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
              <span className="text-xs text-slate-400 font-semibold">
                {isHi ? 'चयनित योजना:' : 'Selected Plan:'}
              </span>
              <span className="text-xs font-black text-amber-400 font-display text-right">
                {isHi ? currentPlan.nameHi || currentPlan.name : currentPlan.name}
              </span>
            </div>

            <div className="space-y-3.5 my-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">
                  {isHi ? 'कुल जमा मूलधन (GP):' : 'Total Invested Principal (GP):'}
                </span>
                <span className="font-mono font-black text-white text-sm text-right">
                  {formatGP(totalPrincipalInvested)} {isDailyDeposit ? `(${safeCustomDays} × ${formatGP(safeAmount)})` : ''}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">
                  {isDailyDeposit
                    ? (isHi ? 'मासिक RD किस्त (30 दिन जमा):' : 'Monthly Pooled RD (30d):')
                    : isFixedDeposit
                    ? (isHi ? 'FD वार्षिक ब्याज दर:' : 'FD Annual Interest Rate:')
                    : publicWebsiteMode
                    ? (isHi ? 'कुल परिपक्वता लाभ (GP):' : 'Estimated Maturity Gain (GP):')
                    : (isHi ? 'दैनिक GP रिटर्न:' : 'Daily GP Return:')}
                </span>
                <span className="font-mono font-black text-emerald-400 text-sm text-right">
                  {isDailyDeposit
                    ? `${formatGP(safeAmount * 30)} / ${isHi ? 'माह' : 'mo'} (${currentPlan.dailyRoiPercent}% ${isHi ? 'वार्षिक RD' : 'p.a.'})`
                    : isFixedDeposit
                    ? `${fdActiveRate}% / ${isHi ? 'वार्षिक (Safety + Fixed)' : 'p.a. (Safety + Fixed)'}`
                    : publicWebsiteMode
                    ? `+${formatGP(totalProfit)} (${totalRoiPercent.toFixed(1)}%)`
                    : `+${formatGP(dailyReturn)} / ${isHi ? 'दिन' : 'day'}`}
                </span>
              </div>

              {isFixedDeposit && (
                <div className="text-[11px] bg-emerald-950/40 p-2.5 rounded-2xl border border-emerald-500/30 text-emerald-200/95 leading-relaxed">
                  {isHi
                    ? `FD नियम (GP): 1 साल = 6.9% • 2 साल = 7.0% • 3 साल = 7.1% • 5 साल = 7.5% वार्षिक। चयनित अवधि: ${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')} साल (${fdActiveRate}% वार्षिक)।`
                    : `FD Rule (GP): 1Y = 6.9% • 2Y = 7.0% • 3Y = 7.1% • 5Y = 7.5% p.a. Active tier: ${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')}Y @ ${fdActiveRate}% p.a.`}
                </div>
              )}

              {isDailyDeposit && (
                <div className="text-[11px] bg-emerald-950/40 p-2.5 rounded-2xl border border-emerald-500/30 text-emerald-200/95 leading-relaxed">
                  {publicWebsiteMode
                    ? (isHi
                        ? `RD नियम (GP): ${formatGP(safeAmount * 30)} की मासिक RD किस्त। 1 साल (12 माह) में कुल ${formatGP(safeAmount * 360)} जमा होगा → लगभग ${formatGP(Math.round(safeAmount * 360 + Array.from({ length: 12 }, (_, idx) => Math.round(((safeAmount * (idx + 1) * 30 * (currentPlan.dailyRoiPercent / 12)) / 100) * 100) / 100).reduce((a, b) => a + b, 0)))} मिलेगा।`
                        : `RD Rule (GP): ${formatGP(safeAmount * 30)}/mo RD installment. Over 1Y (12M) deposit ${formatGP(safeAmount * 360)} → maturity ~${formatGP(Math.round(safeAmount * 360 + Array.from({ length: 12 }, (_, idx) => Math.round(((safeAmount * (idx + 1) * 30 * (currentPlan.dailyRoiPercent / 12)) / 100) * 100) / 100).reduce((a, b) => a + b, 0)))} (${currentPlan.dailyRoiPercent}% p.a.).`)
                    : (isHi
                        ? `RD नियम (GP): रोज़ ${formatGP(safeAmount)} जमा → 30 दिन में ${formatGP(safeAmount * 30)} की मासिक RD किस्त। 1 साल (360 दिन) में कुल ${formatGP(safeAmount * 360)} जमा होगा → लगभग ${formatGP(Math.round(safeAmount * 360 + Array.from({ length: 12 }, (_, idx) => Math.round(((safeAmount * (idx + 1) * 30 * (currentPlan.dailyRoiPercent / 12)) / 100) * 100) / 100).reduce((a, b) => a + b, 0)))} मिलेगा।`
                        : `RD Rule (GP): ${formatGP(safeAmount)}/day pools into ${formatGP(safeAmount * 30)}/mo RD installment. In 1Y (360d) deposit ${formatGP(safeAmount * 360)} → maturity ~${formatGP(Math.round(safeAmount * 360 + Array.from({ length: 12 }, (_, idx) => Math.round(((safeAmount * (idx + 1) * 30 * (currentPlan.dailyRoiPercent / 12)) / 100) * 100) / 100).reduce((a, b) => a + b, 0)))} (${currentPlan.dailyRoiPercent}% p.a.).`)}
                </div>
              )}

              {has6hCycle && !publicWebsiteMode && (
                <div className="flex items-center justify-between text-xs bg-emerald-950/50 p-2.5 rounded-2xl border border-emerald-500/30 shadow-inner">
                  <span className="text-emerald-300 font-bold">
                    {isHi ? 'हर 6 घंटे का GP रिटर्न:' : 'Every 6h GP Return:'}
                  </span>
                  <span className="font-mono font-black text-white text-sm">
                    +{formatGP(cycleReturn)} / 6h
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">{isHi ? 'निवेश अवधि:' : 'Duration Term:'}</span>
                <span className="font-mono font-bold text-slate-200">
                  {safeCustomDays} / {maxDays} {isHi ? 'दिन' : 'Days'}
                  {isDailyDeposit
                    ? ` (${completedMonths} ${isHi ? 'पूर्ण माह' : 'Full Mo'})`
                    : isFixedDeposit
                    ? ` (${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')} ${isHi ? 'साल' : 'Yr'})`
                    : ''}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">{isHi ? 'कुल शुद्ध GP मुनाफ़ा:' : 'Net GP Profit Earned:'}</span>
                <span className="font-mono font-black text-amber-400 text-sm">
                  +{formatGP(totalProfit)} ({totalRoiPercent.toFixed(2)}%)
                </span>
              </div>

              {showRoyalty && (
                <div className="flex items-center justify-between text-xs bg-amber-950/40 p-2.5 rounded-2xl border border-amber-500/40 shadow-inner">
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isHi ? `रॉयल्टी (${safeRoyaltyDays} दिन) GP मुनाफ़ा:` : `Royalty (${safeRoyaltyDays}D) GP Profit:`}</span>
                  </span>
                  <span className="font-mono font-black text-amber-400 text-sm">
                    +{formatGP(royaltyProfit)}
                  </span>
                </div>
              )}

              <div className="pt-3.5 border-t border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-200 font-bold block">
                    {isHi ? 'कुल परिपक्वता राशि (GP Maturity):' : 'Total Maturity Payout (GP):'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {isHi
                      ? `निकासी हेतु CP मूल्य: ~${(Math.round(totalProfit * gpToCpRate * 100) / 100).toLocaleString('en-IN')} CP (1 GP = ${gpToCpRate} CP)`
                      : `Withdrawal CP yield: ~${(Math.round(totalProfit * gpToCpRate * 100) / 100).toLocaleString('en-IN')} CP (1 GP = ${gpToCpRate} CP)`}
                  </span>
                </div>
                <div className="text-2xl font-black text-amber-300 font-mono">
                  {formatGP(totalMaturity)}
                </div>
              </div>
            </div>
          </div>

          <button
            id="btn-calc-invest-now"
            type="button"
            onClick={() =>
              onSelectPlanAndAmount(
                isFixedDeposit
                  ? { ...currentPlan, durationDays: safeCustomDays, dailyRoiPercent: fdActiveRate }
                  : currentPlan,
                safeAmount
              )
            }
            className="w-full mt-3 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-amber-950/40 transition-all cursor-pointer active:scale-95"
          >
            <span>
              {ctaMode === 'LOGIN'
                ? (isHi ? `लॉगिन करके ${formatGP(safeAmount)} से निवेश शुरू करें` : `Login & Invest ${formatGP(safeAmount)}`)
                : isDailyDeposit
                ? (isHi ? `अभी ${formatGP(safeAmount)} / दिन निवेश करें` : `Invest ${formatGP(safeAmount)}/day Now`)
                : (isHi ? `अभी ${formatGP(safeAmount)} निवेश करें` : `Invest ${formatGP(safeAmount)} Now`)}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Day-by-Day Detailed Calculation Table */}
      <div className="mt-5 pt-4 border-t border-slate-800/80">
        <button
          id="btn-toggle-day-breakdown"
          type="button"
          onClick={() => setShowDayBreakdown((prev) => !prev)}
          className="w-full py-2.5 px-4 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-700/80 text-xs font-bold text-slate-200 flex items-center justify-between transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-amber-400" />
            <span>
              {isDailyDeposit
                ? (isHi
                    ? `मासिक RD विवरण देखें (माह 1 से माह ${Math.max(1, completedMonths)} — हर 30 दिन की किस्त ${formatGP(safeAmount * 30)} • ${currentPlan.dailyRoiPercent}% वार्षिक)`
                    : `View Monthly RD Breakdown (Month 1 to Month ${Math.max(1, completedMonths)} — ${formatGP(safeAmount * 30)}/mo @ ${currentPlan.dailyRoiPercent}% p.a.)`)
                : isFixedDeposit
                ? (isHi
                    ? `वार्षिक FD रिटर्न विवरण देखें (${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')} साल • ${fdActiveRate}% वार्षिक फिक्स्ड ब्याज)`
                    : `View Yearly FD Return Breakdown (${(safeCustomDays / 365).toFixed(1).replace(/\.0$/, '')}Y @ ${fdActiveRate}% p.a.)`)
                : (isHi
                    ? `दिन के हिसाब से पूरा GP विवरण देखें (दिन 1 से दिन ${safeCustomDays} तक)`
                    : `View Day-by-Day GP Breakdown (Day 1 to Day ${safeCustomDays})`)}
            </span>
          </span>
          <span className="flex items-center gap-1 text-amber-400 font-mono">
            <span>{showDayBreakdown ? (isHi ? 'बंद करें' : 'Hide') : (isHi ? 'खोलें' : 'Show')}</span>
            {showDayBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showDayBreakdown && (
          <div className="mt-3 bg-slate-950/90 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="max-h-72 overflow-y-auto">
              {isDailyDeposit ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900 sticky top-0 z-10 border-b border-slate-800 text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'माह (दिन)' : 'Month (Day)'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'मासिक RD किस्त / कुल जमा' : 'Monthly RD / Principal'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? `RD ब्याज (${currentPlan.dailyRoiPercent}% वार्षिक)` : `RD Interest (${currentPlan.dailyRoiPercent}% p.a.)`}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'कुल फायदा' : 'Cumulative Profit'}</th>
                      <th className="py-2.5 px-3 font-bold text-right">{isHi ? 'कुल जमा + फायदा' : 'Total Balance'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {completedMonths === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-3 px-3 text-center text-amber-300 font-sans">
                          {isHi
                            ? `अभी ${safeCustomDays} दिन चुने गए हैं — पहली मासिक RD किस्त (${formatGP(safeAmount * 30)}) 30 दिन (1 माह) पूरे होने पर बनेगी और +${formatGP(monthlyReturnFirst)} ब्याज जुड़ेगा।`
                            : `${safeCustomDays} days selected — first Monthly RD installment (${formatGP(safeAmount * 30)}) completes at Day 30 (+${formatGP(monthlyReturnFirst)} interest).`}
                        </td>
                      </tr>
                    ) : (
                      Array.from({ length: completedMonths }, (_, idx) => {
                        const monthNum = idx + 1;
                        const monthlyRatePercent = currentPlan.dailyRoiPercent / 12;
                        const monthPrincipal = safeAmount * monthNum * 30;
                        const monthInterest = Math.round(((monthPrincipal * monthlyRatePercent) / 100) * 100) / 100;
                        const cumInterest = Math.round(
                          Array.from({ length: monthNum }, (__, j) => {
                            const p = safeAmount * (j + 1) * 30;
                            return Math.round(((p * monthlyRatePercent) / 100) * 100) / 100;
                          }).reduce((a, b) => a + b, 0) * 100
                        ) / 100;
                        const monthTotal = Math.round((monthPrincipal + cumInterest) * 100) / 100;

                        return (
                          <tr key={monthNum} className="hover:bg-slate-900/60 transition-colors">
                            <td className="py-2 px-3 text-slate-300 font-bold">
                              {isHi ? `माह ${monthNum} (दिन ${monthNum * 30})` : `Month ${monthNum} (Day ${monthNum * 30})`}
                            </td>
                            <td className="py-2 px-3 text-white">{formatGP(safeAmount * 30)} → {formatGP(monthPrincipal)}</td>
                            <td className="py-2 px-3 text-emerald-400">+{formatGP(monthInterest)}</td>
                            <td className="py-2 px-3 text-amber-400">+{formatGP(cumInterest)}</td>
                            <td className="py-2 px-3 text-right text-white font-bold">{formatGP(monthTotal)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : isFixedDeposit ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900 sticky top-0 z-10 border-b border-slate-800 text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'वर्ष (अवधि)' : 'Year (Days)'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'मूलधन (GP)' : 'Principal (GP)'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? `उस वर्ष का ब्याज (${fdActiveRate}%)` : `Year Interest (${fdActiveRate}%)`}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'कुल ब्याज' : 'Cumulative Profit'}</th>
                      <th className="py-2.5 px-3 font-bold text-right">{isHi ? 'कुल राशि' : 'Total Balance'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {computeFixedDepositReturn(safeAmount, safeCustomDays, fdActiveRate).yearlySchedule.map((row) => (
                      <tr key={row.year} className="hover:bg-slate-900/60 transition-colors">
                        <td className="py-2 px-3 text-slate-300 font-bold">
                          {isHi ? `साल ${row.year} (${row.days} दिन)` : `Year ${row.year} (${row.days}d)`}
                        </td>
                        <td className="py-2 px-3 text-white">{formatGP(safeAmount)}</td>
                        <td className="py-2 px-3 text-emerald-400">+{formatGP(row.yearProfit)}</td>
                        <td className="py-2 px-3 text-amber-400">+{formatGP(row.cumProfit)}</td>
                        <td className="py-2 px-3 text-right text-white font-bold">{formatGP(row.endBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900 sticky top-0 z-10 border-b border-slate-800 text-[11px] text-slate-400">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'दिन' : 'Day'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'जमा मूलधन' : 'Principal'}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'उस दिन का GP ब्याज' : "Day's Profit"}</th>
                      <th className="py-2.5 px-3 font-bold">{isHi ? 'कुल GP ब्याज' : 'Total Profit'}</th>
                      <th className="py-2.5 px-3 font-bold text-right">{isHi ? 'कुल GP राशि' : 'Total Balance'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {Array.from({ length: Math.min(safeCustomDays, 365) }, (_, idx) => {
                      const dayNum = idx + 1;
                      const dayPrincipal = safeAmount;
                      const dayInterest = dailyReturn;
                      const cumProfit = dailyReturn * dayNum;
                      const dayTotal = dayPrincipal + cumProfit;

                      return (
                        <tr key={dayNum} className="hover:bg-slate-900/60 transition-colors">
                          <td className="py-2 px-3 text-slate-300 font-bold">
                            {isHi ? `दिन ${dayNum}` : `Day ${dayNum}`}
                          </td>
                          <td className="py-2 px-3 text-white">{formatGP(dayPrincipal)}</td>
                          <td className="py-2 px-3 text-emerald-400">+{formatGP(dayInterest)}</td>
                          <td className="py-2 px-3 text-amber-400">+{formatGP(cumProfit)}</td>
                          <td className="py-2 px-3 text-right text-white font-bold">{formatGP(dayTotal)}</td>
                        </tr>
                      );
                    })}
                    {safeCustomDays > 365 && (
                      <tr className="bg-amber-950/20 font-bold">
                        <td className="py-2.5 px-3 text-amber-300">
                          {isHi ? `दिन ${safeCustomDays}` : `Day ${safeCustomDays}`}
                        </td>
                        <td className="py-2.5 px-3 text-white">{formatGP(totalPrincipalInvested)}</td>
                        <td className="py-2.5 px-3 text-emerald-400">
                          +{formatGP(finalDayReturn)}
                        </td>
                        <td className="py-2.5 px-3 text-amber-400">+{formatGP(totalProfit)}</td>
                        <td className="py-2.5 px-3 text-right text-amber-300">{formatGP(totalMaturity)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
