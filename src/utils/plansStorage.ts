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
    name: 'Daily Deposit Plan (1-Year RD)',
    nameHi: 'दैनिक जमा योजना - RD (1 साल की RD)',
    dailyRoiPercent: 6.67,
    durationDays: 360,
    minAmount: 50,
    maxAmount: 1000,
    payoutFrequency: 'Monthly',
    payoutFrequencyHi: 'रोज़ जमा → 30 दिन की मासिक RD किस्त • 1 साल (12 माह) बाद मूलधन+फायदा निकासी',
    risk: 'Low',
    tag: '360 Days (1-Year RD) • Daily ₹50–₹1,000 → Monthly RD Installment • ~₹18,650 on ₹50/day',
    tagHi: '360 दिन (1 साल RD) • रोज़ ₹50–₹1,000 जमा → महीने की RD किस्त • ₹50/दिन पर 1 साल बाद ~₹18,650',
    badge: '📅 Daily Deposit RD (1 Year • ₹50/दिन से शुरू)',
    description: '1-Year (360-Day / 12-Month) Recurring Deposit (RD) Plan. Deposit small amounts daily (₹50–₹1,000/day); every 30 days pools into 1 Monthly RD Installment (e.g., ₹50/day × 30 = ₹1,500/month → ₹18,000 deposited in 1 year → ~₹18,650 maturity payout = ~₹650 net profit at 6.67% p.a. RD simple interest).',
    descriptionHi: '1 साल (360 दिन / 12 माह) की Recurring Deposit (RD) योजना। रोज़ थोड़ा-थोड़ा पैसा जमा करें (₹50–₹1,000/दिन), हर 30 दिन जुड़कर महीने की RD किस्त बनती है। उदाहरण: रोज़ ₹50 जमा → 1 महीने में ₹1,500 RD किस्त → 1 साल में ₹18,000 जमा → 1 साल बाद ~₹18,650 मिलेगा (लगभग ₹650 शुद्ध फायदा)।',
    features: [
      'रोज़ थोड़ा-थोड़ा जमा करें (न्यूनतम ₹50/दिन – अधिकतम ₹1,000/दिन) → 30 दिन में 1 मासिक RD किस्त बनेगी',
      'उदाहरण: ₹50/दिन → 1 माह = ₹1,500 • 1 साल (360 दिन) में जमा = ₹18,000 → मिलेगा ~₹18,650 (+₹650 फायदा)',
      'ब्याज मासिक RD आधार (6.67% वार्षिक सरल ब्याज) पर केवल जमा मूलधन पर जुड़ता है और 1 साल पूरा होने पर कुल जमा + फायदा निकासी होता है',
    ],
    featuresHi: [
      'रोज़ थोड़ा-थोड़ा जमा करें (न्यूनतम ₹50/दिन – अधिकतम ₹1,000/दिन) → 30 दिन में 1 मासिक RD किस्त बनेगी',
      'उदाहरण: ₹50/दिन → 1 माह = ₹1,500 • 1 साल (360 दिन) में जमा = ₹18,000 → मिलेगा ~₹18,650 (+₹650 फायदा)',
      'ब्याज मासिक RD आधार (6.67% वार्षिक सरल ब्याज) पर केवल जमा मूलधन पर जुड़ता है और 1 साल पूरा होने पर कुल जमा + फायदा निकासी होता है',
    ],
  },
  {
    id: 'fixed-deposit',
    name: 'Fixed Deposit Plan (FD • 6.9%–7.5% p.a.)',
    nameHi: 'सावधि जमा योजना - FD (6.9%–7.5% वार्षिक)',
    dailyRoiPercent: 7.5,
    durationDays: 1825,
    minAmount: 5000,
    maxAmount: 50000000,
    payoutFrequency: 'At Maturity',
    payoutFrequencyHi: '1 साल: 6.9% • 2 साल: 7.0% • 3 साल: 7.1% • 5 साल: 7.5% वार्षिक (बड़े बैंकों से ज़्यादा)',
    risk: 'Low',
    tag: '1–5 Years FD • 1Y: 6.9% | 2Y: 7.0% | 3Y: 7.1% | 5Y: 7.5% p.a. • Safety + Fixed Return',
    tagHi: '1–5 साल FD • 1 साल: 6.9% | 2 साल: 7.0% | 3 साल: 7.1% | 5 साल: 7.5% वार्षिक • सुरक्षित फिक्स्ड रिटर्न',
    badge: '🔒 Fixed Deposit FD (5 साल @ 7.5% • बैंकों से ज़्यादा)',
    description: 'Safety + Fixed Return Fixed Deposit (FD) Plan with guaranteed bank-beating interest tiers: 1 Year (6.9% p.a.), 2 Years (7.0% p.a.), 3 Years (7.1% p.a.), and 5 Years (7.5% p.a. — higher than major banks). 100% principal protection with full principal + fixed return unlocked at maturity.',
    descriptionHi: 'सुरक्षा + फिक्स्ड रिटर्न (Safety + Fixed Return) सावधि जमा (FD) योजना। अवधि चुनें: 1 साल (6.9%), 2 साल (7.0%), 3 साल (7.1%) या 5 साल (7.5% वार्षिक — बड़े बैंकों से ज़्यादा ब्याज)। 100% सुरक्षित मूलधन और परिपक्वता पर पूरा मूलधन + फिक्स्ड ब्याज निकासी।',
    features: [
      'अवधि के अनुसार गारंटीड ब्याज: 1 साल = 6.9% | 2 साल = 7.0% | 3 साल = 7.1% | 5 साल = 7.5% वार्षिक',
      'Safety + Fixed Return: 5 साल के लिए 7.5% ब्याज बड़े बैंकों की FD से अधिक सुरक्षित रिटर्न',
      'न्यूनतम जमा ₹5,000 • अवधि पूर्ण होने पर 100% मूलधन + पूरा फिक्स्ड ब्याज निकासी योग्य',
    ],
    featuresHi: [
      'अवधि के अनुसार गारंटीड ब्याज: 1 साल = 6.9% | 2 साल = 7.0% | 3 साल = 7.1% | 5 साल = 7.5% वार्षिक',
      'Safety + Fixed Return: 5 साल के लिए 7.5% ब्याज बड़े बैंकों की FD से अधिक सुरक्षित रिटर्न',
      'न्यूनतम जमा ₹5,000 • अवधि पूर्ण होने पर 100% मूलधन + पूरा फिक्स्ड ब्याज निकासी योग्य',
    ],
  }
];

export const DEFAULT_PLANS = INVESTMENT_PLANS;
export const FALLBACK_INVESTMENT_PLANS = INVESTMENT_PLANS;


const PLANS_STORAGE_KEY = 'gcap_investment_plans_v8_fd_tiers';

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
      (plan.durationDays !== 360 ||
        plan.minAmount !== 50 ||
        plan.dailyRoiPercent !== 6.67 ||
        plan.payoutFrequency !== 'Monthly' ||
        !plan.descriptionHi?.includes('18,650'))
    ) {
      changed = true;
      const defaultDaily = DEFAULT_PLANS.find((p) => p.id === 'daily-deposit') || plan;
      return { ...defaultDaily };
    }
    if (
      plan.id === 'fixed-deposit' &&
      (plan.durationDays !== 1825 ||
        plan.dailyRoiPercent !== 7.5 ||
        plan.payoutFrequency !== 'At Maturity' ||
        !plan.tagHi?.includes('7.5%'))
    ) {
      changed = true;
      const defaultFd = DEFAULT_PLANS.find((p) => p.id === 'fixed-deposit') || plan;
      return { ...defaultFd };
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

