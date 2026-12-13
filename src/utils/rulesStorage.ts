import { AppRules } from '../types';
import { broadcastOtaUpdate } from './liveConfigStorage';

export const DEFAULT_ADMIN_TX_PASSWORD = 'adtra123';

export function getStoredAdminTxPassword(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('gcap_admin_tx_password');
    if (saved && saved.trim()) return saved.trim();
  }
  return DEFAULT_ADMIN_TX_PASSWORD;
}

export function setStoredAdminTxPassword(newPassword: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('gcap_admin_tx_password', newPassword.trim());
  }
}

export const DEFAULT_GCAP_RULES: AppRules = {
  platformName: 'GCAP GLOBAL ASSET PORTAL',
  adminTxPassword: 'adtra123',
  gpRatePerRupee: 0.98,
  gpToCpRate: 1,
  minDeposit: 10000,
  maxDeposit: 1000000000,
  minWithdrawal: 500,
  maxWithdrawalPerDay: 5000000,
  withdrawalFeePercent: 2,
  withdrawalTiming: '1st to 5th of every month (9:00 AM - 6:00 PM IST)',
  withdrawalTimingHi: 'प्रत्येक माह की 1 से 5 तारीख तक (सुबह 9:00 से शाम 6:00 बजे तक)',
  dailyPayoutCycle: 'Every 6 Hours (0.041% STP / 0.033% LTP)',
  dailyPayoutCycleHi: 'हर 6 घंटे में (0.041% STP / 0.033% LTP)',
  capitalReturnPolicy: '100%_AT_MATURITY',
  capitalReturnPolicyLabel: '100% Capital Refund At Plan Maturity',
  capitalReturnPolicyLabelHi: 'योजना परिपक्वता पर 100% मूलधन सुरक्षित वापसी',
  referralL1Percent: 5.0,
  referralL2Percent: 2.0,
  referralL3Percent: 1.0,
  isReferralEnabled: false,
  tdsPercent: 5.0,
  adminFeePercent: 0.02,
  shortTerm6hRate: 0.041,
  longTerm6hRate: 0.033,
  supportEmail: 'support@gcapopc.com',
  supportPhone: '+91 8603504808',
  adminWhatsAppNumber: '+91 8603504808',
  lastUpdated: '2026-09-29',
  companyUpiId: '8603504808@axisbank',
  companyBankAccountHolder: 'GCap OPC Private Limited',
  companyBankName: 'Axis Bank Ltd.',
  companyBankAccountNumber: '924010008662307',
  companyBankIfsc: 'UTIB0001219',
};

const RULES_STORAGE_KEY = 'gcap_platform_rules_v2';
export const REFERRAL_AUTH_KEY = 'gcap_rules_referral_state';

export function getStoredRules(): AppRules {
  try {
    let raw = typeof window !== 'undefined' ? localStorage.getItem(RULES_STORAGE_KEY) : null;
    if (!raw && typeof window !== 'undefined') {
      raw = localStorage.getItem('gcap_platform_rules_v1');
    }
    if (!raw) {
      return DEFAULT_GCAP_RULES;
    }
    const parsed = JSON.parse(raw);

    // If stale cached rules found (e.g. minDeposit < 10000 or HDFC bank), update minDeposit to 10000
    if (!parsed.minDeposit || parsed.minDeposit < 10000 || (parsed.companyBankName && parsed.companyBankName.includes('HDFC'))) {
      parsed.minDeposit = 10000;
    }

    let shortRate = parsed.shortTerm6hRate !== undefined ? Number(parsed.shortTerm6hRate) : DEFAULT_GCAP_RULES.shortTerm6hRate;
    let longRate = parsed.longTerm6hRate !== undefined ? Number(parsed.longTerm6hRate) : DEFAULT_GCAP_RULES.longTerm6hRate;

    // Auto-upgrade legacy 0.040 / 0.04 rate to 0.041 (0.164% daily)
    if (shortRate === 0.040 || shortRate === 0.04 || !shortRate) {
      shortRate = 0.041;
    }
    if (longRate === 0.032 || longRate === 0.0328 || !longRate) {
      longRate = 0.033;
    }

    // Authoritative check for referral enabled/disabled so stale remote snapshots or defaults never auto-start it
    let isReferral = false;
    const authorPref = typeof window !== 'undefined' ? localStorage.getItem(REFERRAL_AUTH_KEY) : null;
    if (authorPref !== null) {
      isReferral = authorPref === 'ENABLED' || authorPref === 'true';
    } else if (parsed.isReferralEnabled !== undefined) {
      isReferral = parsed.isReferralEnabled === true;
    }

    const rules: AppRules = {
      ...DEFAULT_GCAP_RULES,
      ...parsed,
      isReferralEnabled: isReferral,
      shortTerm6hRate: shortRate,
      longTerm6hRate: longRate,
    };
    if (rules.gpRatePerRupee === 1.0) {
      rules.gpRatePerRupee = 0.98;
    }
    if (!rules.gpToCpRate || Number(rules.gpToCpRate) <= 0) {
      rules.gpToCpRate = 1;
    }
    if (!rules.supportPhone || rules.supportPhone.includes('98000 12345') || rules.supportPhone.includes('9800012345') || rules.supportPhone.includes('8503504808')) {
      rules.supportPhone = '+91 8603504808';
    }

    // Save back to v2 storage key
    if (typeof window !== 'undefined') {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
    }

    return rules;
  } catch {
    return DEFAULT_GCAP_RULES;
  }
}

export function saveStoredRules(rules: AppRules, broadcast = false, syncToServer = false) {
  try {
    let shortRate = rules.shortTerm6hRate !== undefined ? Number(rules.shortTerm6hRate) : DEFAULT_GCAP_RULES.shortTerm6hRate;
    let longRate = rules.longTerm6hRate !== undefined ? Number(rules.longTerm6hRate) : DEFAULT_GCAP_RULES.longTerm6hRate;

    if (shortRate === 0.040 || shortRate === 0.04 || !shortRate) {
      shortRate = 0.041;
    }
    if (longRate === 0.032 || longRate === 0.0328 || !longRate) {
      longRate = 0.033;
    }

    const isReferral = rules.isReferralEnabled === true;
    if (typeof window !== 'undefined') {
      localStorage.setItem(REFERRAL_AUTH_KEY, isReferral ? 'ENABLED' : 'DISABLED');
    }

    const sanitizedRules: AppRules = {
      ...DEFAULT_GCAP_RULES,
      ...rules,
      gpToCpRate: rules.gpToCpRate && Number(rules.gpToCpRate) > 0 ? Number(rules.gpToCpRate) : 1,
      isReferralEnabled: isReferral,
      shortTerm6hRate: shortRate,
      longTerm6hRate: longRate,
    };

    if (typeof window !== 'undefined') {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(sanitizedRules));
      localStorage.setItem('gcap_platform_rules_v1', JSON.stringify(sanitizedRules));
    }
    if (syncToServer) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gcap_api_save_rules', { detail: sanitizedRules }));
      }
      import('../lib/firestoreBridge')
        .then((m) => m.saveRulesToFirestore(sanitizedRules))
        .catch((err) => console.log('Direct saveRulesToFirestore error:', err));
    }
    if (broadcast) {
      broadcastOtaUpdate(
        'RULES',
        'Platform Rules Live Updated',
        'प्लेटफ़ॉर्म नियम लाइव अपडेट हुए',
        `Min Deposit: ₹${sanitizedRules.minDeposit}, Min Withdrawal: ₹${sanitizedRules.minWithdrawal}`,
        `न्यूनतम जमा: ₹${sanitizedRules.minDeposit}, न्यूनतम निकासी: ₹${sanitizedRules.minWithdrawal}`
      );
    }
  } catch (err) {
    console.log('Failed to save rules:', err);
  }
}

export function resetRulesToDefault(): AppRules {
  saveStoredRules(DEFAULT_GCAP_RULES, true, true);
  return DEFAULT_GCAP_RULES;
}
