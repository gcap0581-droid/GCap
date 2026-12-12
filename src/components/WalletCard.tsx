import React from 'react';
import {
  Wallet as WalletIcon,
  ArrowUpRight,
  ArrowDownLeft,
  Sparkles,
  TrendingUp,
  Clock,
  ShieldCheck,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { Language, Wallet, AppRules, ActiveInvestment } from '../types';
import { formatINR, formatGP, formatCP } from '../utils/storage';

interface WalletCardProps {
  wallet?: Wallet | null;
  language: Language;
  rules?: AppRules;
  investments?: ActiveInvestment[];
  activeInvestmentsCount: number;
  unclaimedReturnsTotal: number;
  dailyProjectedTotal: number;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenSwap: (direction?: 'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH') => void;
  onOpenGpTransfer?: () => void;
  onClaimAllReturns: () => void;
}

export const WalletCard: React.FC<WalletCardProps> = ({
  wallet: rawWallet,
  language,
  rules,
  investments = [],
  activeInvestmentsCount,
  dailyProjectedTotal,
  onOpenDeposit,
  onOpenSwap,
  onOpenGpTransfer,
}) => {
  const isHi = language === 'hi';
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
  const gpRate = rules?.gpRatePerRupee && rules.gpRatePerRupee > 0 ? rules.gpRatePerRupee : 0.98;
  const gpToCpRate = rules?.gpToCpRate && rules.gpToCpRate > 0 ? rules.gpToCpRate : 1;
  const hasPendingApproval = (wallet.pendingDeposits || 0) > 0;
  const hasLongTermPlan = investments.some((i) => i.planId === 'long-term' || Boolean(i.royaltyStage));
  const collectedPlanGp = Math.max(0, wallet.totalEarned || 0);
  const collectedRoyaltyGp = hasLongTermPlan ? Math.max(0, wallet.royaltyEarned || 0) : 0;
  const totalCpBalance = Math.max(0, Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0)) * 100) / 100);
  const earningCpBalance = Math.min(totalCpBalance, Math.max(0, wallet.earningCpBalance ?? 0));
  const depositedMainCp = Math.max(0, Math.round((totalCpBalance - earningCpBalance) * 100) / 100);
  const withdrawableRoyaltyCp = hasLongTermPlan ? Math.max(0, wallet.royaltyCpBalance || 0) : 0;

  return (
    <div className="space-y-4">
      {/* Pending Deposit Verification Banner (Rule 2: Wait for approval) */}
      {hasPendingApproval && (
        <div className="bg-gradient-to-r from-amber-950/80 via-slate-900/90 to-amber-950/50 border border-amber-500/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl shadow-amber-950/30 backdrop-blur-xl animate-in fade-in">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/40 shadow-inner">
              <Clock className="w-6 h-6 animate-spin" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-amber-300 text-sm sm:text-base">
                  {isHi ? '⏳ सत्यापन प्रक्रियाधीन (Wait for approval):' : '⏳ Verification Pending (Wait for approval):'}
                </span>
                <span className="font-mono font-black text-white text-base sm:text-lg">
                  {formatINR(wallet.pendingDeposits || 0)}
                </span>
              </div>
              <p className="text-xs text-amber-200/90 mt-0.5 leading-relaxed">
                {isHi
                  ? 'कंपनी खाते में भेजी गई जमा राशि सत्यापन की प्रतीक्षा में है। बैंक पावती कन्फर्म होते ही यह राशि सीधे आपके मुख्य CP बैलेंस में क्रेडिट हो जाएगी।'
                  : 'Your bank transfer deposit is awaiting verification. Once confirmed, funds will credit directly to your main CP balance.'}
              </p>
            </div>
          </div>

          <div className="px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black shrink-0 self-start sm:self-auto shadow-sm">
            {isHi ? 'सत्यापन जारी (Wait for approval)' : 'Wait for approval'}
          </div>
        </div>
      )}

      {/* Daily Engine Notice */}
      <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-slate-950/90 border border-emerald-500/30 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm shadow-lg backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30 shadow-inner">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-white">
              {isHi ? 'CP मुख्य बैलेंस व GP प्लान प्रणाली सक्रिय:' : 'CP Main Balance & GP Plan System Active:'}
            </span>{' '}
            <span className="text-slate-300">
              {isHi
                ? `जोड़ा गया पैसा सीधे CP बैलेंस में जमा होता है और निकासी भी CP से होती है। GP केवल प्लान लेने व काम करने के लिए है (1 GP = ${gpToCpRate} CP)।`
                : `Added funds credit directly to CP balance and withdrawals run from CP. GP is strictly for working in plans (1 GP = ${gpToCpRate} CP).`}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-emerald-300 font-mono text-xs shrink-0 self-end sm:self-auto bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-700/50 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span className="font-bold">{`1 GP = ${gpToCpRate} CP`}</span>
        </div>
      </div>

      {/* Main Grid Metrics: 4 Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Main CP Balance (Deposits + Withdrawals) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-slate-900/95 via-slate-900/85 to-slate-950/95 border border-emerald-500/30 p-5 shadow-xl shadow-black/50 flex flex-col justify-between hover:border-emerald-500/50 transition-all duration-300 group">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none group-hover:bg-emerald-500/25 transition-all"></div>
          
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shadow-inner">
                  <WalletIcon className="w-4 h-4" />
                </div>
                <span>{isHi ? 'मुख्य CP बैलेंस' : 'Main CP Balance'}</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30 shadow-sm">
                {isHi ? 'जमा व निकासी' : 'Deposit & Payout'}
              </span>
            </div>

            <div className="mb-4">
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-display">
                {formatCP(totalCpBalance)}
              </div>
              {earningCpBalance > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-emerald-300/90 font-mono mt-1">
                  <span>{isHi ? `जमा: ${formatCP(depositedMainCp)}` : `Main: ${formatCP(depositedMainCp)}`}</span>
                  <span>•</span>
                  <span className="text-purple-300">{isHi ? `अर्निंग (1-5): ${formatCP(earningCpBalance)}` : `Earning (1-5): ${formatCP(earningCpBalance)}`}</span>
                </div>
              )}
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {isHi
                  ? 'यह आपका मुख्य बैलेंस है (₹1 = 1 CP)। यहाँ से बैंक निकासी करें या प्लान काम हेतु GP बनाएं।'
                  : 'Your primary balance (₹1 = 1 CP). Withdraw to bank or swap into GP for plans.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800/80">
            <button
              id="btn-card-deposit"
              onClick={onOpenDeposit}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-extrabold text-xs shadow-lg shadow-emerald-900/40 active:scale-95 transition-all cursor-pointer"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>{isHi ? '+ पैसे जोड़ें' : '+ Add CP'}</span>
            </button>
            <button
              id="btn-card-swap"
              onClick={() => onOpenSwap('CASH_TO_GP')}
              disabled={totalCpBalance <= 0}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-yellow-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-900/40 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>🔄 {isHi ? 'CP → GP' : 'CP → GP'}</span>
            </button>
          </div>
        </div>

        {/* Card 2: GP Balance (Strictly for Working in Plans) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-slate-900/95 via-slate-900/85 to-slate-950/95 border border-amber-500/40 p-5 shadow-xl shadow-black/50 flex flex-col justify-between hover:border-amber-400/60 transition-all duration-300 group">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-amber-500/20 rounded-full blur-3xl pointer-events-none group-hover:bg-amber-500/30 transition-all"></div>

          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-inner">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span>{isHi ? 'GP बैलेंस (प्लान हेतु)' : 'GP Balance (Plan Work)'}</span>
              </div>
              <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-full border border-amber-500/40 shadow-sm">
                1 CP = {gpRate} GP
              </span>
            </div>

            <div className="mb-4">
              <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 tracking-tight font-display flex items-center gap-2">
                <span>{(wallet.gpBalance || 0).toLocaleString('en-IN')}</span>
                <span className="text-xs font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-md border border-amber-500/30">GP</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {isHi
                  ? 'सिर्फ प्लान खरीदने व काम करने के लिए (सीधी निकासी नहीं)। निकासी के लिए CP में बदलें।'
                  : 'Strictly for plan purchases & work (not directly withdrawable). Convert to CP to withdraw.'}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] gap-2">
            <button
              id="btn-card-wallet-gp-to-cp"
              type="button"
              onClick={() => onOpenSwap('GP_TO_CASH')}
              disabled={(wallet.gpBalance || 0) <= 0}
              className="py-1.5 px-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 font-bold text-[11px] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isHi ? 'GP → CP' : 'GP → CP'}
            </button>
            {onOpenGpTransfer && (
              <button
                id="btn-card-gp-transfer"
                onClick={onOpenGpTransfer}
                className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <span>⇄ GP QR / Send</span>
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Active Capital Invested (in GP) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-slate-900/95 via-slate-900/85 to-slate-950/95 border border-cyan-500/30 p-5 shadow-xl shadow-black/50 flex flex-col justify-between hover:border-cyan-400/50 transition-all duration-300 group">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none group-hover:bg-cyan-500/25 transition-all"></div>

          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
                <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shadow-inner">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <span>{isHi ? 'सक्रिय निवेश (GP)' : 'Active Invested (GP)'}</span>
              </div>
              <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 rounded-full border border-cyan-500/30 shadow-sm">
                {activeInvestmentsCount} {isHi ? 'प्लान' : 'Plans'}
              </span>
            </div>

            <div className="mb-4">
              <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-display">
                {formatGP(wallet.totalInvested)}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-cyan-300/90 mt-1">
                <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  {isHi ? 'दैनिक रिटर्न:' : 'Daily Payout:'}{' '}
                  <strong className="text-white font-mono font-black">+{formatGP(dailyProjectedTotal)}/{isHi ? 'दिन' : 'day'}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>{isHi ? 'रिटर्न आवृत्ति:' : 'Payout:'}</span>
            <span className="text-cyan-300 font-bold bg-cyan-500/10 px-2 py-0.5 rounded-md border border-cyan-500/20">{isHi ? 'हर 6h • 24h में 4 बार' : 'Every 6h (4x/day)'}</span>
          </div>
        </div>

        {/* Card 4: Withdrawable CP & Collected Plan GP */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-slate-900/95 via-slate-900/85 to-slate-950/95 border border-purple-500/30 p-5 shadow-xl shadow-black/50 flex flex-col justify-between hover:border-purple-400/50 transition-all duration-300 group">
          <div className="absolute -top-12 -right-12 w-36 h-36 bg-purple-500/15 rounded-full blur-3xl pointer-events-none group-hover:bg-purple-500/25 transition-all"></div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
                <div className="p-2 rounded-xl bg-purple-500/15 text-purple-400 border border-purple-500/30 shadow-inner">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <span>{isHi ? 'निकासी CP व प्लान GP' : 'Withdrawable CP & Plan GP'}</span>
              </div>
              <span className="text-[10px] font-bold text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded-full border border-purple-500/30 shadow-sm">
                1 GP = {gpToCpRate} CP
              </span>
            </div>

            <div className="mb-3 space-y-2">
              {/* Converted Withdrawable CP Box */}
              <div className="flex items-center justify-between bg-slate-950/80 p-2.5 rounded-xl border border-emerald-500/30 shadow-inner">
                <div>
                  <span className="text-[10px] text-emerald-300 font-semibold block">
                    {isHi ? 'प्लान अर्निंग CP (1 से 5 तारीख):' : 'Plan Earning CP (1st–5th):'}
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-lg font-black font-display text-emerald-400">
                      {formatCP(earningCpBalance)}
                    </span>
                  </div>
                  {(withdrawableRoyaltyCp > 0 || collectedRoyaltyGp > 0) && (
                    <span className="text-[10px] text-amber-300 font-mono block mt-0.5">
                      {isHi ? `रॉयल्टी CP (6-10): ${formatCP(withdrawableRoyaltyCp)}` : `Royalty CP (6–10): ${formatCP(withdrawableRoyaltyCp)}`}
                    </span>
                  )}
                </div>
                <span className="text-[10px] px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold shrink-0">
                  CP OK
                </span>
              </div>

              {/* Collected Plan GP (Not Directly Withdrawable) */}
              <div className="flex items-center justify-between bg-slate-950/70 p-2.5 rounded-xl border border-amber-500/25 shadow-inner">
                <div>
                  <span className="text-[10px] text-slate-400 block">
                    {isHi ? 'प्लान अर्निंग GP (निकासी हेतु बदलें):' : 'Collected Plan GP (Convert first):'}
                  </span>
                  <span className="text-base font-black font-display text-purple-300">
                    {formatGP(collectedPlanGp)}
                  </span>
                  {collectedRoyaltyGp > 0 && (
                    <span className="text-[10px] text-amber-400 font-mono block mt-0.5">
                      {isHi ? `रॉयल्टी GP: ${formatGP(collectedRoyaltyGp)}` : `Royalty GP: ${formatGP(collectedRoyaltyGp)}`}
                    </span>
                  )}
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold shrink-0">
                  {isHi ? 'Direct बंद' : 'No Direct'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-800/80">
            <button
              id="btn-card-convert-gp-to-cp"
              type="button"
              onClick={() => onOpenSwap('GP_TO_CP')}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-purple-900/40 active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isHi ? '🔄 GP → CP बदलें (Withdraw हेतु)' : '🔄 Convert GP → CP'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
