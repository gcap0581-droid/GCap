import React, { useState } from 'react';
import {
  Shield,
  ArrowRight,
  Zap,
  Star,
  Flame,
  Filter,
  Check,
} from 'lucide-react';
import { InvestmentPlan, Language } from '../types';
import { INVESTMENT_PLANS } from '../utils/plansStorage';
import { formatGP } from '../utils/storage';
import { getStoredRules } from '../utils/rulesStorage';

interface PlansListProps {
  language: Language;
  onSelectPlan: (plan: InvestmentPlan) => void;
  plans?: InvestmentPlan[];
  searchFilter?: string;
  onOpenGuides?: (guide?: 'SHORT_TERM' | 'LONG_TERM' | 'TDS_REFUND') => void;
}

export const PlansList: React.FC<PlansListProps> = ({
  language,
  onSelectPlan,
  plans,
  searchFilter = '',
  onOpenGuides,
}) => {
  const isHi = language === 'hi';
  const allPlans = plans && plans.length > 0 ? plans : INVESTMENT_PLANS;
  const [selectedDurationFilter, setSelectedDurationFilter] = useState<'all' | '641' | '365' | 'lifetime'>('all');
  const activeRules = getStoredRules();
  const gpRate = activeRules.gpRatePerRupee ?? 0.98;
  const gpToCpRate = activeRules.gpToCpRate ?? 1;

  // Filter based on search or duration filter
  const filteredPlans = allPlans.filter((plan) => {
    const matchesSearch =
      !searchFilter ||
      plan.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      plan.nameHi.toLowerCase().includes(searchFilter.toLowerCase()) ||
      plan.tag.toLowerCase().includes(searchFilter.toLowerCase()) ||
      plan.tagHi.toLowerCase().includes(searchFilter.toLowerCase()) ||
      plan.durationDays.toString().includes(searchFilter);

    if (!matchesSearch) return false;

    if (selectedDurationFilter === '641') return plan.durationDays === 641;
    if (selectedDurationFilter === '365') return plan.durationDays >= 365 && plan.durationDays < 641;
    if (selectedDurationFilter === 'lifetime') return plan.durationDays > 641 || plan.name.includes('Royalty');
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Category Showcase Header & Filter Ribbon */}
      <div className="bg-gradient-to-r from-slate-900/90 via-slate-950/95 to-slate-900/90 border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl shadow-black/40 backdrop-blur-xl space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-sm">
                {isHi ? 'सर्वश्रेष्ठ GP डील्स' : 'BEST GP DEALS'}
              </span>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center gap-2 font-display">
                <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
                <span>{isHi ? 'GP निवेश प्लान्स मार्केट' : 'GP Investment Plan Showcase'}</span>
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isHi
                ? `सभी प्लान GP में सक्रिय होते हैं व सारी गणना GP में होती है • निकासी के लिए कलेक्ट GP को CP (1 GP = ${gpToCpRate} CP) में बदलें`
                : `All plans purchase & calculate in GP • Convert collected GP to CP (1 GP = ${gpToCpRate} CP) for withdrawal`}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1.5 font-mono shadow-sm">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isHi ? '100% GP आधारित' : '100% GP System'}</span>
            </div>
          </div>
        </div>

        {/* Quick Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pt-2.5 border-t border-slate-800/80">
          <span className="text-[11px] text-slate-400 font-semibold mr-1 flex items-center gap-1 shrink-0">
            <Filter className="w-3.5 h-3.5 text-amber-400" />
            {isHi ? 'फ़िल्टर:' : 'Filter:'}
          </span>
          {[
            { id: 'all', label: isHi ? 'सभी दोनों प्लान्स' : 'All Plans' },
            { id: '641', label: isHi ? '⚡ शॉर्ट टर्म (641D)' : '⚡ Short Term (641D)' },
            { id: '365', label: isHi ? '👑 लॉन्ग टर्म (365D & रॉयल्टी)' : '👑 Long Term (365D & Royalty)' },
          ].map((filt) => (
            <button
              key={filt.id}
              onClick={() => setSelectedDurationFilter(filt.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer active:scale-95 ${
                selectedDurationFilter === filt.id
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-md shadow-amber-500/30 font-black'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
              }`}
            >
              {filt.label}
            </button>
          ))}

          <div className="h-4 w-px bg-slate-800 mx-1 shrink-0" />

          {/* PDF Guide Quick Buttons */}
          <button
            type="button"
            onClick={() => onOpenGuides && onOpenGuides('SHORT_TERM')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 active:scale-95 shadow-sm"
          >
            <span>📄 {isHi ? '641D गाइड PDF' : '641D Guide PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenGuides && onOpenGuides('TDS_REFUND')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 active:scale-95 shadow-sm"
          >
            <span>🏛️ {isHi ? 'TDS रिफंड PDF' : 'TDS Refund PDF'}</span>
          </button>
        </div>
      </div>

      {/* Grid of Investment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {filteredPlans.map((plan) => {
          const isFeatured = plan.id === 'long-term';
          const isDailyDeposit = plan.id === 'daily-deposit';
          const isFixedDeposit = plan.id === 'fixed-deposit';
          const has6hCycle = !isDailyDeposit && !isFixedDeposit;
          const totalMonths = Math.max(1, Math.round(plan.durationDays / 30));
          const fdTotalGrowthPct = isFixedDeposit
            ? (Math.pow(1 + (plan.dailyRoiPercent || 7.5) / 400, 4 * ((plan.durationDays || 1825) / 365)) - 1) * 100
            : 0;
          const totalRoi = isFixedDeposit
            ? fdTotalGrowthPct
            : isDailyDeposit
            ? ((plan.dailyRoiPercent / 12) * ((totalMonths + 1) / 2))
            : plan.dailyRoiPercent * plan.durationDays;
          const cycleRoi = (plan.dailyRoiPercent / 4).toFixed(3);

          return (
            <div
              key={plan.id}
              className={`relative rounded-3xl p-5 sm:p-6 flex flex-col justify-between transition-all duration-300 border group hover:-translate-y-1 ${
                isFeatured
                  ? 'bg-gradient-to-b from-slate-900/95 via-slate-950/90 to-slate-900/95 border-amber-500/40 shadow-2xl shadow-amber-950/20 ring-1 ring-amber-500/30'
                  : 'bg-gradient-to-b from-slate-900/95 via-slate-950/90 to-slate-900/95 border-slate-800/90 hover:border-emerald-500/40 shadow-xl'
              }`}
            >
              {/* Offer Ribbon & Live Badge */}
              <div className="flex items-center justify-between mb-3.5">
                <span className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 text-[10px] sm:text-[11px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md shadow-amber-950/30">
                  <Star className="w-3 h-3 fill-slate-950" />
                  {isHi ? plan.badge || 'लोकप्रिय डील' : plan.badge || 'BESTSELLER'}
                </span>

                <span className="text-[10px] text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold flex items-center gap-1 shadow-sm">
                  <Zap className="w-3 h-3 text-amber-400" />
                  {has6hCycle
                    ? (isHi ? 'हर 6h में GP रिटर्न' : '6h GP Payout')
                    : isDailyDeposit
                    ? (isHi ? '1 साल GP RD (12 माह)' : '1-Year GP RD (12M)')
                    : (isHi ? '1–5 साल GP FD (7.5% टॉप)' : '1–5Y GP FD (Up to 7.5%)')}
                </span>
              </div>

              <div>
                {/* Plan Title & Subtag */}
                <div className="mb-3.5">
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block font-mono">
                    {isHi ? plan.tagHi : plan.tag}
                  </span>
                  <h3 className="text-lg sm:text-xl font-black text-white mt-1 group-hover:text-amber-300 transition-colors font-display">
                    {isHi ? plan.nameHi : plan.name}
                  </h3>
                </div>

                {/* Price / ROI Showcase Box */}
                <div className="bg-slate-950/80 rounded-2xl p-4 border border-slate-800 mb-4 shadow-inner">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                        {isFixedDeposit
                          ? (isHi ? 'FD वार्षिक ब्याज दर (GP):' : 'FD Annual Rate (GP):')
                          : isDailyDeposit
                          ? (isHi ? 'RD वार्षिक ब्याज दर (GP):' : 'RD Annual Rate (GP):')
                          : (isHi ? 'दैनिक GP रिटर्न (ROI):' : 'Daily GP Earnings:')}
                      </div>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-3xl sm:text-4xl font-black text-emerald-400 font-mono tracking-tight">
                          {isFixedDeposit ? '6.9%–7.5%' : `${plan.dailyRoiPercent}%`}
                        </span>
                        <span className="text-xs text-slate-400 font-bold">
                          {isFixedDeposit
                            ? (isHi ? '/ वार्षिक (FD)' : '/ p.a. (FD)')
                            : isDailyDeposit
                            ? (isHi ? '/ वार्षिक (RD)' : '/ p.a. (RD)')
                            : (isHi ? '/ प्रतिदिन GP' : '/ Day GP')}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                        {isFixedDeposit
                          ? (isHi ? '5 साल कुल लाभ:' : '5Y Growth:')
                          : (isHi ? 'कुल संचयी लाभ:' : 'Total Growth:')}
                      </div>
                      <span className="text-lg sm:text-xl font-black text-amber-400 font-mono">
                        +{totalRoi.toFixed(isDailyDeposit || isFixedDeposit ? 2 : 1)}% GP
                      </span>
                    </div>
                  </div>

                  {/* Bullet details */}
                  <div className="grid grid-cols-2 gap-2 mt-3.5 pt-3.5 border-t border-slate-800/80 text-xs">
                    <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 shadow-sm">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        {isHi ? 'अवधि (Duration):' : 'Duration:'}
                      </span>
                      <span className="font-black text-white font-mono text-xs sm:text-sm">
                        {isDailyDeposit
                          ? (isHi ? `${plan.durationDays} दिन (1 साल RD)` : `${plan.durationDays} Days (1Y RD)`)
                          : isFixedDeposit
                          ? (isHi ? '1–5 साल (365–1825 दिन)' : '1–5 Years (365–1825d)')
                          : `${plan.durationDays} ${isHi ? 'दिन' : 'Days'}`}
                      </span>
                    </div>

                    {has6hCycle ? (
                      <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 shadow-sm">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {isHi ? '6 घंटे का GP चक्र:' : '6-Hour GP Return:'}
                        </span>
                        <span className="font-black text-emerald-400 font-mono text-xs sm:text-sm">
                          +{cycleRoi}% GP / 6h
                        </span>
                      </div>
                    ) : isDailyDeposit ? (
                      <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 shadow-sm">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {isHi ? 'RD प्रणाली:' : 'RD Pooling:'}
                        </span>
                        <span className="font-black text-emerald-400 font-mono text-xs sm:text-sm">
                          {isHi ? 'रोज़ GP → 30 दिन मासिक RD' : 'Daily GP → 30d Monthly RD'}
                        </span>
                      </div>
                    ) : (
                      <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 shadow-sm">
                        <span className="text-[10px] text-slate-400 block font-medium">
                          {isHi ? 'FD ब्याज दर स्लैब:' : 'FD Rate Slabs:'}
                        </span>
                        <span className="font-black text-emerald-400 font-mono text-[11px]">
                          1Y:6.9% • 2Y:7% • 3Y:7.1% • 5Y:7.5%
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Investment Price Range Bar (in GP) */}
                <div className="space-y-2 text-xs mb-4 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80 shadow-sm">
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="font-medium">{isHi ? 'न्यूनतम निवेश (Min GP):' : 'Min Stake (GP):'}</span>
                    <span className="font-mono font-black text-amber-300 text-sm">
                      {formatGP(plan.minAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="font-medium">{isHi ? 'अधिकतम निवेश (Max GP):' : 'Max Stake (GP):'}</span>
                    <span className="font-mono font-black text-amber-300 text-sm">
                      {plan.maxAmount >= 1000000000 ? (isHi ? 'असीमित GP' : 'Unlimited GP') : formatGP(plan.maxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400 pt-1.5 border-t border-slate-800/50">
                    <span className="font-medium">{isHi ? 'निकासी रूपांतरण:' : 'Withdrawal Flow:'}</span>
                    <span className="font-bold text-purple-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-purple-400" />
                      {isHi ? `GP → CP (1 GP = ${gpToCpRate} CP)` : `GP → CP (1 GP = ${gpToCpRate} CP)`}
                    </span>
                  </div>
                </div>

                {/* Key Benefits List */}
                <ul className="space-y-2 text-xs text-slate-300 border-t border-slate-800/80 pt-3.5 mb-5">
                  {(isHi ? plan.featuresHi : plan.features).map((feat, idx) => {
                    const dynamicFeat = feat.replace(/1\s*GP\s*=\s*₹1(\s*INR)?/gi, `₹1 = ${gpRate} GP | 1 GP = ${gpToCpRate} CP`);
                    return (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{dynamicFeat}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Instant Invest Button */}
              <button
                id={`btn-plan-invest-${plan.id}`}
                onClick={() => onSelectPlan(plan)}
                className={`w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xl active:scale-95 ${
                  isFeatured
                    ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-amber-500/25'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/25'
                }`}
              >
                <span>{isHi ? '⚡ GP से निवेश करें (Buy Deal)' : '⚡ Invest with GP (Buy Deal)'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
