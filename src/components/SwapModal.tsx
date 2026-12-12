import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Coins,
  TrendingUp,
  Sparkles,
  Award,
  ArrowRightLeft,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Language, Wallet, AppRules, ActiveInvestment } from '../types';
import { formatGP, formatCP } from '../utils/storage';

export type SwapDirection = 'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH';

interface SwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallet?: Wallet | null;
  language: Language;
  rules?: AppRules;
  investments?: ActiveInvestment[];
  initialDirection?: SwapDirection;
  onSwapSuccess: (
    outputOrCash: number,
    inputOrGp: number,
    direction?: SwapDirection,
    gpSource?: 'EARNING' | 'ROYALTY'
  ) => void;
}

export const SwapModal: React.FC<SwapModalProps> = ({
  isOpen,
  onClose,
  wallet: rawWallet,
  language,
  rules,
  investments = [],
  initialDirection = 'CASH_TO_GP',
  onSwapSuccess,
}) => {
  const wallet: Wallet = rawWallet || {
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
  };
  const isHi = language === 'hi';
  const gpRate = rules?.gpRatePerRupee && rules.gpRatePerRupee > 0 ? rules.gpRatePerRupee : 0.98;
  const gpToCpRate = rules?.gpToCpRate && rules.gpToCpRate > 0 ? rules.gpToCpRate : 1;

  const [direction, setDirection] = useState<SwapDirection>(initialDirection);
  const [gpSource, setGpSource] = useState<'EARNING' | 'ROYALTY'>('EARNING');

  const isBuyGp = direction === 'CASH_TO_GP' || direction === 'CP_TO_GP';
  const hasLongTermPlan = investments.some((i) => i.planId === 'long-term' || Boolean(i.royaltyStage));
  const totalUserCp = Math.max(0, Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0)) * 100) / 100);
  const earningCpPortion = Math.min(totalUserCp, Math.max(0, wallet.earningCpBalance ?? 0));
  const collectedPlanGp = Math.max(0, wallet.totalEarned || 0);
  const collectedRoyaltyGp = hasLongTermPlan ? Math.max(0, wallet.royaltyEarned || 0) : 0;
  const hasRoyaltyGp = hasLongTermPlan && collectedRoyaltyGp > 0;

  useEffect(() => {
    if (isOpen) {
      setDirection(initialDirection || 'CASH_TO_GP');
      if (hasLongTermPlan && collectedPlanGp <= 0 && collectedRoyaltyGp > 0) {
        setGpSource('ROYALTY');
      } else {
        setGpSource('EARNING');
      }
    }
  }, [isOpen, initialDirection, hasLongTermPlan, collectedPlanGp, collectedRoyaltyGp]);

  const maxAvailable = isBuyGp
    ? totalUserCp
    : direction === 'GP_TO_CP'
    ? gpSource === 'ROYALTY'
      ? collectedRoyaltyGp
      : collectedPlanGp
    : wallet.gpBalance || 0;

  const [amountInput, setAmountInput] = useState<string>(String(Math.min(maxAvailable, 1000)));
  const amount = parseFloat(amountInput) || 0;
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const maxVal =
      direction === 'CASH_TO_GP' || direction === 'CP_TO_GP'
        ? totalUserCp
        : direction === 'GP_TO_CP'
        ? gpSource === 'ROYALTY'
          ? collectedRoyaltyGp
          : collectedPlanGp
        : wallet.gpBalance || 0;
    if (direction === 'GP_TO_CP') {
      setAmountInput(maxVal > 0 ? String(maxVal) : '0');
    } else {
      setAmountInput(maxVal > 0 ? String(Math.min(maxVal, 1000)) : '0');
    }
    setError('');
  }, [direction, gpSource, isOpen]);

  if (!isOpen) return null;

  const quickAmounts = isBuyGp
    ? [500, 1000, 2000, 5000, 10000].filter((a) => a <= maxAvailable)
    : direction === 'GP_TO_CP'
    ? [100, 500, 1000, 5000, 10000].filter((a) => a <= maxAvailable)
    : [500, 1000, 5000, 10000, 50000].filter((a) => a <= maxAvailable);

  const calculatedOutput = isBuyGp
    ? Math.round((amount || 0) * gpRate * 100) / 100
    : Math.round((amount || 0) * gpToCpRate * 100) / 100;

  const remainingInput = Math.max(0, Math.round((maxAvailable - (amount || 0)) * 100) / 100);

  const newMainCpBalance = isBuyGp
    ? Math.max(0, Math.round((totalUserCp - (amount || 0)) * 100) / 100)
    : direction === 'GP_TO_CASH'
    ? Math.round((totalUserCp + calculatedOutput) * 100) / 100
    : totalUserCp;

  const newGpBalance = isBuyGp
    ? Math.round(((wallet.gpBalance || 0) + calculatedOutput) * 100) / 100
    : direction === 'GP_TO_CASH'
    ? Math.max(0, Math.round(((wallet.gpBalance || 0) - (amount || 0)) * 100) / 100)
    : wallet.gpBalance || 0;

  const currentCpForPlan =
    gpSource === 'ROYALTY' ? wallet.royaltyCpBalance || 0 : earningCpPortion;
  const newCpBalance =
    direction === 'GP_TO_CP'
      ? Math.round((currentCpForPlan + calculatedOutput) * 100) / 100
      : currentCpForPlan;

  const handleSwap = () => {
    setError('');
    if (amount <= 0) {
      setError(isHi ? 'कृपया मान्य कन्वर्ट राशि दर्ज करें।' : 'Please enter a valid conversion amount.');
      return;
    }
    if (amount > maxAvailable) {
      setError(
        isHi
          ? `अपर्याप्त बैलेंस। आपके पास केवल ${isBuyGp ? formatCP(maxAvailable) : formatGP(maxAvailable)} उपलब्ध है।`
          : `Insufficient balance. You only have ${isBuyGp ? formatCP(maxAvailable) : formatGP(maxAvailable)} available.`
      );
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.6 },
      });

      if (direction === 'GP_TO_CP') {
        onSwapSuccess(calculatedOutput, amount, 'GP_TO_CP', gpSource);
      } else if (direction === 'GP_TO_CASH') {
        onSwapSuccess(calculatedOutput, amount, 'GP_TO_CASH');
      } else {
        onSwapSuccess(amount, calculatedOutput, 'CASH_TO_GP');
      }
      onClose();
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isHi ? 'एक्सचेंज / कन्वर्ट केंद्र (CP ↔ GP)' : 'CP & GP Exchange Center'}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                  1 CP = {gpRate} GP
                </span>
                <span className="text-[11px] font-mono text-purple-300 font-bold bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">
                  1 GP = {gpToCpRate} CP
                </span>
              </div>
            </div>
          </div>

          <button
            id="btn-close-swap"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Direction Selector */}
        <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1.5 border-b border-slate-800/80">
          <button
            type="button"
            id="btn-swap-dir-cash-gp"
            onClick={() => setDirection('CASH_TO_GP')}
            className={`py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              isBuyGp
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isHi ? 'CP → GP (प्लान हेतु)' : 'CP → GP (Plans)'}
          </button>
          <button
            type="button"
            id="btn-swap-dir-gp-cp"
            onClick={() => setDirection('GP_TO_CP')}
            className={`py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              direction === 'GP_TO_CP'
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isHi ? '🔄 Plan GP → CP' : '🔄 Plan GP → CP'}
          </button>
          <button
            type="button"
            id="btn-swap-dir-gp-cash"
            onClick={() => setDirection('GP_TO_CASH')}
            className={`py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              direction === 'GP_TO_CASH'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isHi ? 'वॉलेट GP → CP' : 'Wallet GP → CP'}
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Live Exchange Rate Info Card */}
          <div className="p-3.5 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${
                direction === 'GP_TO_CP'
                  ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              }`}>
                {direction === 'GP_TO_CP' ? <ArrowRightLeft className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-300 block">
                  {direction === 'GP_TO_CP'
                    ? (isHi ? 'GP से CP निकासी कन्वर्ज़न दर' : 'GP to CP Withdrawal Conversion Rate')
                    : isBuyGp
                    ? (isHi ? 'प्लान कार्य हेतु CP → GP दर' : 'CP → GP Plan Work Rate')
                    : (isHi ? 'वॉलेट GP → मुख्य CP एक्सचेंज दर' : 'Wallet GP → Main CP Exchange Rate')}
                </span>
                <div className="text-sm font-black font-mono text-white flex items-center gap-1.5">
                  {isBuyGp ? (
                    <>
                      <span>1 CP</span>
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">{gpRate} GP</span>
                    </>
                  ) : direction === 'GP_TO_CP' ? (
                    <>
                      <span>1 GP</span>
                      <ArrowRight className="w-3.5 h-3.5 text-purple-400" />
                      <span className="text-purple-300">{gpToCpRate} CP</span>
                    </>
                  ) : (
                    <>
                      <span>1 GP</span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-400">{gpToCpRate} CP</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shrink-0 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              {isHi ? 'एडमिन लाइव दर' : 'Admin Live Rate'}
            </span>
          </div>

          {direction === 'GP_TO_CP' && (
            <div className="p-3 bg-purple-950/30 border border-purple-500/35 rounded-xl text-[11px] text-purple-200 leading-relaxed space-y-1.5">
              <div className="font-bold text-purple-300">
                {isHi
                  ? '💡 GP सीधे निकासी नहीं होता — पहले CP में बदलें'
                  : '💡 GP cannot be withdrawn directly — convert Collected GP to CP first'}
              </div>
              <p className="text-slate-300">
                {hasLongTermPlan
                  ? (isHi
                      ? 'प्लान से इकट्ठा हुआ GP जब आप CP में बदलते हैं, तभी वह आपके निकासी पृष्ठ (Withdrawal Center) में निकासी के लिए दिखाई देता है (अर्निंग 1-5 तारीख, लॉन्ग टर्म रॉयल्टी 6-10 तारीख)।'
                      : 'Only converted CP appears as withdrawable balance in the Withdrawal Center according to plan date windows (Earnings: 1st–5th, Long-Term Royalty: 6th–10th).')
                  : (isHi
                      ? 'प्लान से इकट्ठा हुआ GP जब आप CP में बदलते हैं, तभी वह आपके निकासी पृष्ठ (Withdrawal Center) में आपके प्लान की निर्धारित निकासी तारीख पर दिखाई देता है।'
                      : 'Only converted CP appears as withdrawable balance in the Withdrawal Center according to your active plan withdrawal dates.')}
              </p>
            </div>
          )}

          {/* Source Selection when GP_TO_CP */}
          {direction === 'GP_TO_CP' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                id="btn-gp-cp-source-earning"
                onClick={() => setGpSource('EARNING')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  gpSource === 'EARNING'
                    ? 'bg-purple-950/40 border-purple-500 shadow'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span className="flex items-center gap-1 font-semibold text-purple-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    {isHi ? 'कलेक्ट प्लान GP (1–5 तारीख)' : 'Collected Plan GP (1–5th)'}
                  </span>
                </div>
                <div className="text-base font-black font-mono text-white">
                  {formatGP(collectedPlanGp)}
                </div>
                <div className="text-[10px] text-purple-300/90 font-mono mt-0.5">
                  {isHi ? 'अर्निंग CP:' : 'Earning CP:'} {formatCP(earningCpPortion)}
                </div>
              </button>

              {hasLongTermPlan && (hasRoyaltyGp || (wallet.royaltyCpBalance || 0) > 0) ? (
                <button
                  type="button"
                  id="btn-gp-cp-source-royalty"
                  onClick={() => setGpSource('ROYALTY')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    gpSource === 'ROYALTY'
                      ? 'bg-amber-950/40 border-amber-500 shadow'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span className="flex items-center gap-1 font-semibold text-amber-300">
                      <Award className="w-3.5 h-3.5" />
                      {isHi ? 'कलेक्ट रॉयल्टी GP (6–10 तारीख)' : 'Collected Royalty GP (6–10th)'}
                    </span>
                  </div>
                  <div className="text-base font-black font-mono text-amber-300">
                    {formatGP(collectedRoyaltyGp)}
                  </div>
                  <div className="text-[10px] text-amber-200/90 font-mono mt-0.5">
                    {isHi ? 'रॉयल्टी CP:' : 'Royalty CP:'} {formatCP(wallet.royaltyCpBalance || 0)}
                  </div>
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-slate-800/80 bg-slate-950/50 flex flex-col justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">
                    {isHi ? 'निकासी योग्य अर्निंग CP' : 'Withdrawable Earning CP'}
                  </span>
                  <span className="text-base font-black font-mono text-emerald-400 mt-1">
                    {formatCP(earningCpPortion)}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5">
                    {isHi ? '1-5 तारीख को निकासी योग्य' : 'Withdrawable 1st–5th'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Balance overview for CP -> GP & Wallet GP -> CP */}
          {direction !== 'GP_TO_CP' && (
            <div className="grid grid-cols-2 gap-3">
              <div className={`p-3 bg-slate-950/60 rounded-xl border ${isBuyGp ? 'border-emerald-500/30' : 'border-slate-800'}`}>
                <span className="text-[11px] text-slate-400 block font-medium">
                  {isHi ? 'मुख्य CP बैलेंस (Main)' : 'Main CP Balance'}
                </span>
                <span className="text-lg font-bold font-mono text-white mt-1 block">
                  {formatCP(totalUserCp)}
                </span>
              </div>
              <div className={`p-3 bg-slate-950/60 rounded-xl border ${direction === 'GP_TO_CASH' ? 'border-amber-500/30' : 'border-slate-800'}`}>
                <span className="text-[11px] text-slate-400 block font-medium">
                  {isHi ? 'GP बैलेंस (प्लान हेतु)' : 'GP Balance (For Plans)'}
                </span>
                <span className="text-lg font-bold font-mono text-amber-400 mt-1 block flex items-center gap-1">
                  <Coins className="w-4 h-4 text-amber-400" />
                  {formatGP(wallet.gpBalance || 0)}
                </span>
              </div>
            </div>
          )}

          {/* Amount Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-semibold text-slate-300">
                {isBuyGp
                  ? (isHi ? 'बदले जाने वाले CP (CP → GP):' : 'Convert CP to Plan GP:')
                  : direction === 'GP_TO_CP'
                  ? (isHi ? 'CP में बदलने के लिए प्लान GP दर्ज करें:' : 'Collected Plan GP to Convert to CP:')
                  : (isHi ? 'मुख्य CP में बदलने हेतु वॉलेट GP दर्ज करें:' : 'Convert Wallet GP to Main CP:')}
              </label>
              <button
                type="button"
                onClick={() => setAmountInput(String(maxAvailable))}
                className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
              >
                {isHi ? `पूरा 100% (${isBuyGp ? formatCP(maxAvailable) : formatGP(maxAvailable)})` : 'Max 100%'}
              </button>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs font-bold">
                {isBuyGp ? 'CP' : 'GP'}
              </span>
              <input
                id="input-swap-amount"
                type="number"
                step="any"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError('');
                }}
                placeholder={isHi ? 'संख्या दर्ज करें' : 'Enter amount'}
                className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-slate-700/80 rounded-xl text-white font-mono font-bold text-lg focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Quick Chips */}
            {quickAmounts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickAmounts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(q));
                      setError('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                      amount === q
                        ? direction === 'GP_TO_CP'
                          ? 'bg-purple-500 text-white font-bold'
                          : isBuyGp
                          ? 'bg-emerald-500 text-slate-950 font-bold'
                          : 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {isBuyGp ? `${q.toLocaleString('en-IN')} CP` : `${q.toLocaleString('en-IN')} GP`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Swap Breakdown */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span>
                {isBuyGp
                  ? (isHi ? 'मुख्य CP बैलेंस से कटेगा:' : 'Deduct Main CP:')
                  : direction === 'GP_TO_CP'
                  ? (isHi ? 'कलेक्टेड प्लान GP से कटेगा:' : 'Convert Collected GP:')
                  : (isHi ? 'वॉलेट GP से कटेगा:' : 'Deduct Wallet GP:')}
              </span>
              <span className="font-mono font-bold text-rose-400">
                {isBuyGp ? `-${formatCP(amount || 0)}` : `-${formatGP(amount || 0)}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <div className="flex items-center gap-1.5">
                <span>
                  {isBuyGp
                    ? (isHi ? 'प्लान GP प्राप्त होगा:' : 'Receive Plan GP:')
                    : direction === 'GP_TO_CP'
                    ? (isHi ? 'निकासी योग्य CP प्राप्त होगा:' : 'Receive Withdrawable CP:')
                    : (isHi ? 'मुख्य CP प्राप्त होगा:' : 'Receive Main CP:')}
                </span>
                <span className="text-[10px] text-amber-400/80 font-mono">
                  (@ {isBuyGp ? `1 CP = ${gpRate} GP` : `1 GP = ${gpToCpRate} CP`})
                </span>
              </div>
              <span className="font-mono font-bold text-emerald-400">
                {isBuyGp ? `+${formatGP(calculatedOutput)}` : `+${formatCP(calculatedOutput)}`}
              </span>
            </div>

            {direction === 'GP_TO_CP' ? (
              <>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between font-semibold">
                  <span className="text-slate-400">{isHi ? 'बचा हुआ कलेक्टेड GP:' : 'Remaining Collected GP:'}</span>
                  <span className="font-mono text-white">{formatGP(remainingInput)}</span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-400">
                    {gpSource === 'ROYALTY'
                      ? (isHi ? 'नया रॉयल्टी CP बैलेंस:' : 'New Royalty CP Balance:')
                      : (isHi ? 'नया निकासी योग्य अर्निंग CP:' : 'New Earning CP Balance:')}
                  </span>
                  <span className="font-mono text-purple-300 font-bold">{formatCP(newCpBalance)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between font-semibold">
                  <span className="text-slate-400">{isHi ? 'बचा हुआ मूल बैलेंस:' : 'Remaining Input Balance:'}</span>
                  <span className="font-mono text-white">
                    {isBuyGp ? formatCP(remainingInput) : formatGP(remainingInput)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-400">{isHi ? 'नया मुख्य CP बैलेंस:' : 'New Main CP Balance:'}</span>
                  <span className="font-mono text-emerald-400">{formatCP(newMainCpBalance)}</span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-400">{isHi ? 'नया कुल GP बैलेंस:' : 'New GP Balance:'}</span>
                  <span className="font-mono text-amber-400">{formatGP(newGpBalance)}</span>
                </div>
              </>
            )}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Swap Button */}
          <button
            id="btn-confirm-swap"
            type="button"
            onClick={handleSwap}
            disabled={isProcessing || amount <= 0 || amount > maxAvailable}
            className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg ${
              isBuyGp
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/20'
                : direction === 'GP_TO_CP'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-500/25'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-amber-500/20'
            }`}
          >
            {isProcessing ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>
                  {isBuyGp
                    ? (isHi ? `🔄 ${formatGP(calculatedOutput)} प्राप्त करें` : `Convert to ${formatGP(calculatedOutput)}`)
                    : direction === 'GP_TO_CP'
                    ? (isHi ? `🔄 ${formatCP(calculatedOutput)} में बदलें` : `Convert to ${formatCP(calculatedOutput)}`)
                    : (isHi ? `🔄 ${formatCP(calculatedOutput)} मुख्य CP में जोड़ें` : `Convert to ${formatCP(calculatedOutput)}`)}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
