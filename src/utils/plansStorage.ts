import { InvestmentPlan } from '../types';
import { broadcastOtaUpdate } from './liveConfigStorage';
import { getStoredRules } from './rulesStorage';

export const INVESTMENT_PLANS: InvestmentPlan[] = [
  {
    id: 'short-term',
    name: 'Short Term Plan (641-Day Plan)',
    nameHi: 'शॉर्ट टर्म प्लान (641-Day Plan)',
    dailyRoiPercent: 0.164,
    durationDays: 641,
    minAmount: 100000,
    maxAmount: 1000000000,
    payoutFrequency: 'Daily',
    payoutFrequencyHi: 'हर 6 घंटे में 0.041% GP',
    risk: 'Low',
    tag: '641 Days • First 24h Lock • 0.041%/6h GP',
    tagHi: '641 दिन • पहले 24 घंटे का लॉक • हर 6h में 0.041% GP',
    badge: '⚡ 641-Day Short Term Plan (Min ₹1 Lakh)',
    description: 'Special 641-day Short Term investment plan. Deposit ₹100,000 to Unlimited. First 24 hours lock. Earn 0.041% of your investment amount every 6 hours as GP automatically credited.',
    descriptionHi: 'विशेष 641 दिवसीय शॉर्ट टर्म निवेश योजना। निवेश सीमा ₹1,00,000 से असीमित (Unlimited)। पहले 24 घंटे का लॉक। हर 6 घंटे में 0.041% GP स्वतः जमा।',
    features: [
      'न्यूनतम निवेश ₹1,00,000 से अधिकतम असीमित (Unlimited)',
      'परिपक्वता अवधि 641 दिन (पहले 24 घंटे का लॉक)',
      'हर 6 घंटे में 0.041% GP लाभ',
      'महीने की 1 से 5 तारीख तक निकासी',
    ],
    featuresHi: [
      'न्यूनतम निवेश ₹1,00,000 से अधिकतम असीमित (Unlimited)',
      'परिपक्वता अवधि 641 दिन (पहले 24 घंटे का लॉक)',
      'हर 6 घंटे में 0.041% GP लाभ',
      'महीने की 1 से 5 तारीख तक निकासी',
    ],
  },
  {
    id: 'long-term',
    name: 'Long Term Plan (365-Day & Royalty Plan)',
    nameHi: 'लॉन्ग टर्म प्लान (365-Day & Royalty Plan)',
    dailyRoiPercent: 0.132,
    durationDays: 365,
    minAmount: 10000,
    maxAmount: 100000,
    payoutFrequency: 'Daily',
    payoutFrequencyHi: 'हर 6 घंटे में 0.033% GP',
    risk: 'Low',
    tag: '365 Days • First 24h Lock • 0.033%/6h GP + Royalty',
    tagHi: '365 दिन • पहले 24 घंटे का लॉक • 0.033%/6h GP + रॉयल्टी पाथवे',
    badge: '👑 365-Day Long Term & Royalty Plan',
    description: 'Premier 365-day Long Term Plan with Royalty pathway. Deposit ₹10,000 to ₹100,000. First 24 hours lock. Earn 0.033% every 6 hours.',
    descriptionHi: 'प्रीमियम 365-दिवसीय लॉन्ग टर्म निवेश एवं रॉयल्टी योजना। निवेश ₹10,000 से ₹1,00,000 तक। पहले 24 घंटे का लॉक। हर 6 घंटे में 0.033% GP लाभ + रॉयल्टी पाथवे।',
    features: [
      'न्यूनतम निवेश ₹10,000 एवं अधिकतम ₹1,00,000',
      'अवधि 365 दिन (पहले 24 घंटे का लॉक) + 1461 दिन रॉयल्टी विकल्प',
      'हर 6 घंटे में 0.033% GP लाभ',
      'महीने की 1 से 5 तारीख तक निकासी',
    ],
    featuresHi: [
      'न्यूनतम निवेश ₹10,000 एवं अधिकतम ₹1,00,000',
      'अवधि 365 दिन (पहले 24 घंटे का लॉक) + 1461 दिन रॉयल्टी विकल्प',
      'हर 6 घंटे में 0.033% GP लाभ',
      'महीने की 1 से 5 तारीख तक निकासी',
    ],
  },
  {
    id: 'daily-deposit',
    name: 'Daily Deposit Plan (6-Month Plan)',
    nameHi: 'दैनिक जमा योजना (6-Month Daily Deposit)',
    dailyRoiPercent: 4.90,
    durationDays: 180,
    minAmount: 100,
    maxAmount: 1000,
    payoutFrequency: 'Daily',
    payoutFrequencyHi: 'कुल जमा पर रोज़ 4.90% ब्याज • 180 दिन लॉक',
    risk: 'Low',
    tag: '180 Days • Daily Deposit • 4.90% Daily Interest on Balance • Withdraw After 180 Days',
    tagHi: '180 दिन • दैनिक जमा • कुल जमा पर रोज़ 4.90% ब्याज • 180 दिन बाद निकासी',
    badge: '📅 Daily Deposit Plan (180 Days Lock)',
    description: 'Special 180-day Daily Deposit plan. Deposit daily (₹100–₹1,000/day). Each deposited amount starts earning +4.90% daily interest every 24 hours from its deposit time. Unpaid days show as Pending Dues and earn no extra interest until deposited (existing deposits keep growing). Withdraw button unlocks only after 180 days.',
    descriptionHi: 'विशेष 180-दिवसीय दैनिक जमा योजना। प्रतिदिन ₹100 से ₹1,000 जमा करें। जिस दिन किश्त जमा नहीं होगी, उसका ब्याज नहीं जुड़ेगा (केवल पहले से जमा राशि पर ही ब्याज बढ़ेगा) और स्क्रीन पर बकाया (Dues) दिखेगा; बाद में जमा करने के 24 घंटे बाद उस राशि पर ब्याज जुड़ने लगेगा। निकासी बटन 180 दिन बाद ही सक्रिय होगा।',
    features: [
      '180 दिन तक दैनिक जमा — बिना जमा दिन पर नया ब्याज नहीं जुड़ता, बकाया (Dues) दिखता है',
      'पहले से जमा राशि पर रोज़ 4.90% ब्याज जारी रहता है; बकाया जमा के 24h बाद उस पर भी ब्याज',
      'निकासी बटन केवल 180 दिन पूरे होने के बाद सक्रिय होगा',
    ],
    featuresHi: [
      '180 दिन तक दैनिक जमा — बिना जमा दिन पर नया ब्याज नहीं जुड़ता, बकाया (Dues) दिखता है',
      'पहले से जमा राशि पर रोज़ 4.90% ब्याज जारी रहता है; बकाया जमा के 24h बाद उस पर भी ब्याज',
      'निकासी बटन केवल 180 दिन पूरे होने के बाद सक्रिय होगा',
    ],
  },
  {
    id: 'fixed-deposit',
    name: 'Fixed Deposit Plan (731-Day Daily Yield Plan)',
    nameHi: 'सावधि जमा योजना - FD (731-Day Daily Yield Plan)',
    dailyRoiPercent: 0.137,
    durationDays: 731,
    minAmount: 5000,
    maxAmount: 50000000,
    payoutFrequency: 'Daily',
    payoutFrequencyHi: 'हर 24 घंटे में 0.137% दैनिक ब्याज • 731 दिन बाद निकासी',
    risk: 'Low',
    tag: '731 Days • Fixed Deposit • 0.137% Daily Interest on Capital • Withdraw After 731 Days',
    tagHi: '731 दिन • सावधि जमा (FD) • जमा राशि पर रोज़ 0.137% दैनिक ब्याज • 731 दिन बाद निकासी',
    badge: '🔒 Fixed Deposit Plan (731 Days Lock)',
    description: 'Premier 731-day Fixed Deposit plan. Deposit lump sum capital. Every 24 hours, +0.137% daily interest is added to your earnings amount. Strictly locked for 731 days; Withdraw button unlocks only after 731 days.',
    descriptionHi: 'प्रीमियम 731-दिवसीय सावधि जमा योजना। एकमुश्त राशि जमा करें। हर 24 घंटे बीतने पर जमा राशि का 0.137% दैनिक ब्याज आपकी अर्निंग राशि में जुड़ता रहेगा। निकासी का विकल्प केवल 731 दिन (2 वर्ष) पूरे होने के बाद ही सक्रिय होगा।',
    features: [
      '731 दिन (2 वर्ष) की अवधि • हर 24 घंटे में 0.137% दैनिक ब्याज अर्निंग में जुड़ता है',
      'प्रत्येक नए प्लान में 24 घंटे का लॉन्चिंग/एक्टिवेशन पीरियड',
      'निकासी का विकल्प केवल 731 दिन पूरे होने के बाद ही सक्रिय होगा',
    ],
    featuresHi: [
      '731 दिन (2 वर्ष) की अवधि • हर 24 घंटे में 0.137% दैनिक ब्याज अर्निंग में जुड़ता है',
      'प्रत्येक नए प्लान में 24 घंटे का लॉन्चिंग/एक्टिवेशन पीरियड',
      'निकासी का विकल्प केवल 731 दिन पूरे होने के बाद ही सक्रिय होगा',
    ],
  }
];

export const DEFAULT_PLANS = INVESTMENT_PLANS;
export const FALLBACK_INVESTMENT_PLANS = INVESTMENT_PLANS;


const PLANS_STORAGE_KEY = 'gcap_investment_plans_v5_roi040_033';

export function sanitizePlans(plans: InvestmentPlan[]): { sanitized: InvestmentPlan[]; changed: boolean } {
  let changed = false;
  const sanitized = plans.map((plan) => {
    if (plan.id === 'long-term' && plan.minAmount !== 10000) {
      changed = true;
      const defaultLongTerm = DEFAULT_PLANS.find((p) => p.id === 'long-term') || plan;
      return { ...defaultLongTerm };
    }
    if (plan.id === 'short-term' && plan.minAmount !== 100000) {
      changed = true;
      const defaultShortTerm = DEFAULT_PLANS.find((p) => p.id === 'short-term') || plan;
      return { ...defaultShortTerm };
    }
    // Upgrade stale 0.16% / 0.040% or 0.032% from older cached storage
    if (
      plan.id === 'short-term' &&
      (plan.dailyRoiPercent === 0.16 ||
        plan.dailyRoiPercent === 0.1644 ||
        plan.description?.includes('0.040%') ||
        plan.tagHi?.includes('0.040%') ||
        plan.featuresHi?.some((f) => f.includes('0.040%')))
    ) {
      changed = true;
      const defaultShort = DEFAULT_PLANS.find((p) => p.id === 'short-term') || plan;
      return { ...defaultShort };
    }
    if (
      plan.id === 'long-term' &&
      (plan.description?.includes('0.032%') || plan.featuresHi?.some((f) => f.includes('0.032%')))
    ) {
      changed = true;
      const defaultLong = DEFAULT_PLANS.find((p) => p.id === 'long-term') || plan;
      return { ...defaultLong };
    }
    if (
      plan.id === 'daily-deposit' &&
      (plan.description?.includes('30 days') ||
        plan.descriptionHi?.includes('30 दिन') ||
        plan.tagHi?.includes('30 दिन') ||
        plan.payoutFrequencyHi?.includes('30 दिन') ||
        !plan.descriptionHi?.includes('बकाया (Dues)'))
    ) {
      changed = true;
      const defaultDaily = DEFAULT_PLANS.find((p) => p.id === 'daily-deposit') || plan;
      return { ...defaultDaily };
    }
    return plan;
  });

  const hasShort = sanitized.some((p) => p.id === 'short-term');
  const hasLong = sanitized.some((p) => p.id === 'long-term');
  const hasDaily = sanitized.some((p) => p.id === 'daily-deposit');
  const hasFd = sanitized.some((p) => p.id === 'fixed-deposit');

  if (!hasShort) {
    const defaultShort = DEFAULT_PLANS.find((p) => p.id === 'short-term');
    if (defaultShort) {
      sanitized.push({ ...defaultShort });
      changed = true;
    }
  }
  if (!hasLong) {
    const defaultLong = DEFAULT_PLANS.find((p) => p.id === 'long-term');
    if (defaultLong) {
      sanitized.push({ ...defaultLong });
      changed = true;
    }
  }
  if (!hasDaily) {
    const defaultDaily = DEFAULT_PLANS.find((p) => p.id === 'daily-deposit');
    if (defaultDaily) {
      sanitized.push({ ...defaultDaily });
      changed = true;
    }
  }
  if (!hasFd) {
    const defaultFd = DEFAULT_PLANS.find((p) => p.id === 'fixed-deposit');
    if (defaultFd) {
      sanitized.push({ ...defaultFd });
      changed = true;
    }
  }

  return { sanitized, changed };
}

export function getStoredPlans(): InvestmentPlan[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(PLANS_STORAGE_KEY) : null;
    let parsed: InvestmentPlan[];
    if (!raw) {
      parsed = [...DEFAULT_PLANS];
    } else {
      parsed = JSON.parse(raw);
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      parsed = [...DEFAULT_PLANS];
    }
    const { sanitized, changed } = sanitizePlans(parsed);
    const finalPlans = changed ? sanitized : parsed;

    if (changed) {
      saveStoredPlans(sanitized, true, true);
    }

    // Dynamic override based on active rules set by Admin
    try {
      const activeRules = getStoredRules();
      if (activeRules) {
        return finalPlans.map((plan) => {
          if (plan.id === 'short-term' && activeRules.shortTerm6hRate !== undefined) {
            const shortRate = activeRules.shortTerm6hRate;
            return {
              ...plan,
              dailyRoiPercent: Math.round(shortRate * 4 * 10000) / 10000,
              tag: `${plan.durationDays} Days • First 24h Lock • ${shortRate.toFixed(3)}%/6h GP`,
              tagHi: `${plan.durationDays} दिन • पहले 24 घंटे का लॉक • हर 6h में ${shortRate.toFixed(3)}% GP`,
              payoutFrequencyHi: `हर 6 घंटे में ${shortRate.toFixed(3)}% GP`,
            };
          }
          if (plan.id === 'long-term' && activeRules.longTerm6hRate !== undefined) {
            const longRate = activeRules.longTerm6hRate;
            return {
              ...plan,
              dailyRoiPercent: longRate * 4,
              tag: `${plan.durationDays} Days • First 24h Lock • ${longRate.toFixed(3)}%/6h GP + Royalty`,
              tagHi: `${plan.durationDays} दिन • पहले 24 घंटे का लॉक • ${longRate.toFixed(3)}%/6h GP + रॉयल्टी पाथवे`,
              payoutFrequencyHi: `हर 6 घंटे में ${longRate.toFixed(3)}% GP`,
            };
          }
          return plan;
        });
      }
    } catch (e) {
      console.log('Dynamic plans ROI override failed:', e);
    }

    return finalPlans;
  } catch (err) {
    console.log('Failed to load plans from storage:', err);
    return DEFAULT_PLANS;
  }
}

export function saveStoredPlans(plans: InvestmentPlan[], broadcast = false, syncToServer = false): void {
  try {
    const { sanitized, changed } = sanitizePlans(plans);
    const finalPlans = sanitized;
    const finalSync = syncToServer || changed;

    if (typeof window !== 'undefined') {
      localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(finalPlans));
    }
    if (finalSync) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gcap_api_save_plans', { detail: finalPlans }));
      }
      import('../lib/firestoreBridge')
        .then((m) => m.savePlansToFirestore(finalPlans))
        .catch((err) => console.log('Background savePlansToFirestore error:', err));
    }
    if (broadcast || changed) {
      broadcastOtaUpdate(
        'PLANS',
        'Investment Plans Updated Live',
        'निवेश प्लान लाइव अपडेट हुए',
        `Active plans list updated (${finalPlans.length} plans available). Instant sync complete.`,
        `सक्रिय प्लान्स सूची अपडेट हुई (${finalPlans.length} प्लान्स उपलब्ध)। तत्काल सिंक पूर्ण।`
      );
    }
  } catch (err) {
    console.log('Failed to save plans to storage:', err);
  }
}

export function addPlan(newPlan: InvestmentPlan): InvestmentPlan[] {
  const plans = getStoredPlans();
  const updated = [...plans, newPlan];
  saveStoredPlans(updated, true, true);
  return updated;
}

export function updatePlan(updatedPlan: InvestmentPlan): InvestmentPlan[] {
  const plans = getStoredPlans();
  const index = plans.findIndex((p) => p.id === updatedPlan.id);
  if (index !== -1) {
    plans[index] = updatedPlan;
    saveStoredPlans(plans, true, true);
  }
  return plans;
}

export function deletePlan(planId: string): InvestmentPlan[] {
  const plans = getStoredPlans();
  const filtered = plans.filter((p) => p.id !== planId);
  saveStoredPlans(filtered, true, true);
  return filtered;
}

export function resetPlansToDefault(): InvestmentPlan[] {
  saveStoredPlans(DEFAULT_PLANS, true, true);
  return DEFAULT_PLANS;
}

