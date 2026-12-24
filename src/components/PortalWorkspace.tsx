import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense, lazy } from 'react';
import confetti from 'canvas-confetti';
const GpTransferModal = lazy(() => import('./GpTransferModal').then((m) => ({ default: m.GpTransferModal })));
import {
  Wallet,
  ActiveInvestment,
  Transaction,
  Language,
  ViewMode,
  InvestmentPlan,
  AppRules,
  UserProfile,
  CompanyTreasury,
  TreasuryLog,
  BackupRecord,
  LiveInterfaceConfig,
  WithdrawalSource,
  DesktopCategoryTab,
  AdminMessage,
  CompanyProfile,
  BankAccountDetails,
  SmsSettings,
} from '../types';
import {
  getStoredWallet,
  setStoredWallet,
  computeAuthoritativeWallet,
  mergeTransactionsSafely,
  getStoredInvestments,
  setStoredInvestments,
  getStoredTransactions,
  setStoredTransactions,
  resetPortalData,
  formatINR,
  formatGP,
  formatCP,
  filterUserInvestments,
  normalizeInvestmentsList,
  setStoredBankDetails,
  doesRecordBelongToUser,
  reconcileUserWallet,
} from '../utils/storage';
import {
  getNextFixedCycleTimestamp,
  formatFixedSlotTime,
  countElapsedFixedSlots,
  reconcileAllInvestmentsWithTime,
  computeDailyDepositStatus,
  computeFixedDepositReturn,
  computeFixedDepositStatus,
  clampPostResetInvestment,
  EARNING_RESET_CUTOFF_MS,
} from '../utils/cycleTiming';
import { getStoredRules, saveStoredRules, resetRulesToDefault } from '../utils/rulesStorage';
import { getStoredCompanyProfile, saveStoredCompanyProfile, mergeCompanyProfiles, DEFAULT_COMPANY_PROFILE } from '../utils/companyStorage';
import { getCurrentUser, logoutUser, syncServerUsersToLocal, getAllUsers, adminUpdateUserAsync, sendUserHeartbeat, AUTH_USER_KEY } from '../utils/authStorage';
import {
  getStoredPlans,
  saveStoredPlans,
  addPlan,
  updatePlan,
  deletePlan,
  resetPlansToDefault,
  sanitizePlans,
} from '../utils/plansStorage';
import {
  getStoredTreasury,
  setStoredTreasury,
  getStoredTreasuryLogs,
  setStoredTreasuryLogs,
  adminAddCompanyBalance,
  adminDeductCompanyBalance,
  deductForUserInvestment,
  deductForUserDepositApproval,
  addForUserDepositApproval,
  deductForUserPayout,
  resetTreasuryToDefault,
  addAdminFeeGp,
  convertAdminFeeGpToRupees,
  DEFAULT_ALERT_THRESHOLD,
  INITIAL_TREASURY,
  INITIAL_LOGS,
} from '../utils/treasuryStorage';
import {
  getStoredBackups,
  createBackupSnapshot,
  deleteBackup,
  restoreBackup,
  checkAndRunMidnightAutoBackup,
  getCurrentSystemPayload,
} from '../utils/backupStorage';
import {
  getStoredLiveConfig,
  saveStoredLiveConfig,
  resetLiveConfigToDefault,
  subscribeToOtaUpdates,
} from '../utils/liveConfigStorage';
import {
  fetchCentralState,
  getWalletForUser,
  findUserAndAllAliases,
  apiCreateTransaction,
  apiUpdateTransaction,
  apiAddTransaction,
  apiDeleteTransaction,
  apiCreateInvestment,
  apiUpdateInvestment,
  apiPayDailyDepositInstallment,
  apiSavePlans,
  apiSaveRules,
  apiSaveLiveConfig,
  apiUpdateTreasury,
  apiUpdateWallet,
  apiAdminAdjustUserWallet,
  apiFetchMessages,
  apiSendAdminMessage,
  apiMarkMessageRead,
  apiDismissMessage,
  apiDeleteAdminMessage,
  apiSyncAdminMessagesBatch,
  apiFetchReadNotifIds,
  apiSaveReadNotifIds,
} from '../utils/centralSync';
import {
  subscribeToFirestoreState,
  saveInvestmentsToFirestore,
  saveTransactionsToFirestore,
  saveWalletsToFirestore,
  saveCompanyProfileToFirestore,
  getCachedFirestoreState,
  updateFirestoreBridgeCache,
  subscribeReadNotificationsFromFirestore,
} from '../lib/firestoreBridge';
import { subscribeToRealtimeEvents, playRealtimeChime } from '../utils/realtimeSync';
import { apiFetch } from '../utils/apiConfig';
import { INVESTMENT_PLANS } from '../utils/plansStorage';
import { createDepositWhatsAppAlert, createWithdrawalWhatsAppAlert, sendWhatsAppAlert } from '../utils/whatsappHelper';
import { Navbar } from './Navbar';
import { WalletCard } from './WalletCard';
import { RoiCalculator } from './RoiCalculator';
import { PlansList } from './PlansList';
import { TransactionsTable } from './TransactionsTable';
import { AndroidFrame } from './AndroidFrame';
import { LiveAnnouncementBanner } from './LiveAnnouncementBanner';
import { DesktopCategoryNav } from './DesktopCategoryNav';
import { EcommerceBanner } from './EcommerceBanner';
import { CelebrationBannerCard } from './CelebrationBannerCard';
import { getIstTodayInfo, isUserBirthday } from '../utils/celebrationHelper';
import { NavigationDrawer } from './NavigationDrawer';
import { audioAnnouncer } from '../utils/audioAnnouncer';

const ActiveInvestments = lazy(() => import('./ActiveInvestments').then((m) => ({ default: m.ActiveInvestments })));
const DepositModal = lazy(() => import('./DepositModal').then((m) => ({ default: m.DepositModal })));
const WithdrawModal = lazy(() => import('./WithdrawModal').then((m) => ({ default: m.WithdrawModal })));
const SwapModal = lazy(() => import('./SwapModal').then((m) => ({ default: m.SwapModal })));
const InvestModal = lazy(() => import('./InvestModal').then((m) => ({ default: m.InvestModal })));
const RulesModal = lazy(() => import('./RulesModal').then((m) => ({ default: m.RulesModal })));
const ReferralModal = lazy(() => import('./ReferralModal').then((m) => ({ default: m.ReferralModal })));
const AdminPanel = lazy(() => import('./AdminPanel').then((m) => ({ default: m.AdminPanel })));
const LockCongratulationsModal = lazy(() => import('./LockCongratulationsModal').then((m) => ({ default: m.LockCongratulationsModal })));
const MaturityCertificateModal = lazy(() => import('./MaturityCertificateModal').then((m) => ({ default: m.MaturityCertificateModal })));
const PaymentVoucherModal = lazy(() => import('./PaymentVoucherModal').then((m) => ({ default: m.PaymentVoucherModal })));
const UserMessagePopupModal = lazy(() => import('./UserMessagePopupModal').then((m) => ({ default: m.UserMessagePopupModal })));
const NotificationCenterModal = lazy(() => import('./NotificationCenterModal').then((m) => ({ default: m.NotificationCenterModal })));
const ProfileModal = lazy(() => import('./ProfileModal').then((m) => ({ default: m.ProfileModal })));
const GuidesModal = lazy(() => import('./GuidesModal').then((m) => ({ default: m.GuidesModal })));
const UserAgreementModal = lazy(() => import('./UserAgreementModal').then((m) => ({ default: m.UserAgreementModal })));
const UserManualModal = lazy(() => import('./UserManualModal').then((m) => ({ default: m.UserManualModal })));
const SuspendedUserModal = lazy(() => import('./SuspendedUserModal').then((m) => ({ default: m.SuspendedUserModal })));
const YouTubePromoStudioModal = lazy(() => import('./YouTubePromoStudioModal').then((m) => ({ default: m.YouTubePromoStudioModal })));
const SocialMediaHubModal = lazy(() => import('./SocialMediaHubModal').then((m) => ({ default: m.SocialMediaHubModal })));
const YouTubeChannelModal = lazy(() => import('./YouTubeChannelModal').then((m) => ({ default: m.YouTubeChannelModal })));
const GCapEbookReader = lazy(() => import('./GCapEbookReader').then((m) => ({ default: m.GCapEbookReader })));

const PageLoader = () => (
  <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center gap-3 text-slate-400">
    <div className="w-10 h-10 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
    <span className="text-xs font-bold tracking-wider uppercase text-emerald-400/90">GCap Capital...</span>
  </div>
);
import {
  TrendingUp,
  ShieldCheck,
  Zap,
  RotateCcw,
  Sparkles,
  ArrowRight,
  HelpCircle,
  Database,
  CheckCircle2,
  FileText,
  Gift,
  Sliders,
  Award,
  Radio,
  ArrowLeft,
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

function dedupeAdminMessages(list: AdminMessage[]): AdminMessage[] {
  if (!Array.isArray(list)) return [];
  const map = new Map<string, AdminMessage>();
  for (const m of list) {
    if (m && m.id) {
      const existing = map.get(m.id);
      if (!existing) {
        map.set(m.id, m);
      } else {
        const mergedRead = Array.from(
          new Set([
            ...(Array.isArray(existing.readByUserIds) ? existing.readByUserIds : []),
            ...(Array.isArray(m.readByUserIds) ? m.readByUserIds : []),
          ])
        );
        const mergedDismissed = Array.from(
          new Set([
            ...(Array.isArray(existing.dismissedByUserIds) ? existing.dismissedByUserIds : []),
            ...(Array.isArray(m.dismissedByUserIds) ? m.dismissedByUserIds : []),
          ])
        );
        map.set(m.id, {
          ...existing,
          ...m,
          readByUserIds: mergedRead,
          dismissedByUserIds: mergedDismissed,
        });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

function mergeIncomingMessagesPreservingRead(
  incoming: AdminMessage[],
  prev: AdminMessage[]
): AdminMessage[] {
  const prevMap = new Map<string, AdminMessage>();
  for (const p of prev || []) {
    if (p && p.id) prevMap.set(p.id, p);
  }
  const merged = (incoming || [])
    .filter((m) => m && m.id)
    .map((m) => {
      const old = prevMap.get(m.id);
      if (!old) return m;
      return {
        ...m,
        readByUserIds: Array.from(
          new Set([
            ...(Array.isArray(old.readByUserIds) ? old.readByUserIds : []),
            ...(Array.isArray(m.readByUserIds) ? m.readByUserIds : []),
          ])
        ),
        dismissedByUserIds: Array.from(
          new Set([
            ...(Array.isArray(old.dismissedByUserIds) ? old.dismissedByUserIds : []),
            ...(Array.isArray(m.dismissedByUserIds) ? m.dismissedByUserIds : []),
          ])
        ),
      };
    });
  return dedupeAdminMessages(merged);
}

export interface PortalWorkspaceProps {
  initialUser: UserProfile;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onLoggedOut: () => void;
  onSessionExpired?: () => void;
  onNavigateToWebsite: () => void;
}

export const PortalWorkspace: React.FC<PortalWorkspaceProps> = ({
  initialUser,
  language,
  onLanguageChange: setLanguage,
  viewMode,
  onViewModeChange: setViewMode,
  onLoggedOut,
  onSessionExpired,
  onNavigateToWebsite: navigateToWebsite,
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => initialUser || getCurrentUser());
  const [impersonatedByAdmin, setImpersonatedByAdmin] = useState<UserProfile | null>(null);
  const [adminViewMode, setAdminViewMode] = useState<'ADMIN_HUB' | 'INVESTOR_VIEW'>(() =>
    (initialUser?.role === 'ADMIN' ? 'ADMIN_HUB' : 'INVESTOR_VIEW')
  );

  useEffect(() => {
    if (initialUser && !impersonatedByAdmin && (!currentUser || currentUser.id !== initialUser.id)) {
      setCurrentUser(initialUser);
    }
  }, [initialUser]);

  useEffect(() => {
    if (currentUser && !impersonatedByAdmin && currentUser.status === 'PENDING_APPROVAL') {
      if (onSessionExpired) onSessionExpired();
      else onLoggedOut();
    }
  }, [currentUser?.status, impersonatedByAdmin, onSessionExpired, onLoggedOut]);

  // Active User Live Presence Heartbeat & Responsive Presence Loop:
  // Instantly marks online when user is viewing or touching the app, with robust multi-layer pings
  useEffect(() => {
    const heartbeatUser = impersonatedByAdmin || currentUser;
    if (!heartbeatUser || !heartbeatUser.id) return;

    let lastPingAt = 0;
    const markOnline = (force = false) => {
      const now = Date.now();
      if (!force && now - lastPingAt < 4000) return;
      lastPingAt = now;

      // 1. Ping Express backend /api/auth/heartbeat (handles live presence & SSE broadcast cleanly)
      apiFetch('/api/auth/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: heartbeatUser.id,
          loginId: heartbeatUser.loginId,
          phone: heartbeatUser.phone,
          name: heartbeatUser.name,
        }),
      }).catch(() => {});
    };

    // Mark online shortly after mount so it doesn't compete with initial render
    const initialPingTimer = setTimeout(() => markOnline(true), 500);

    // Repeat active heartbeat every 45 seconds while window is visible (matches server 120s online window)
    const heartbeatInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        markOnline(false);
      }
    }, 45000);

    const handleForeground = () => markOnline(false);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markOnline(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleForeground);
    window.addEventListener('touchstart', handleForeground, { passive: true });
    window.addEventListener('click', handleForeground, { passive: true });

    return () => {
      clearTimeout(initialPingTimer);
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleForeground);
      window.removeEventListener('touchstart', handleForeground);
      window.removeEventListener('click', handleForeground);
    };
  }, [currentUser?.id, impersonatedByAdmin?.id]);

  const [wallet, setWallet] = useState<Wallet | null>(() => (currentUser?.id ? getStoredWallet(currentUser.id) : null));
  const [rawInvestments, setRawInvestments] = useState<ActiveInvestment[]>(() => {
    return normalizeInvestmentsList(getStoredInvestments());
  });
  const investments = useMemo(() => normalizeInvestmentsList(rawInvestments), [rawInvestments]);
  const setInvestments = useCallback((val: ActiveInvestment[] | ((prev: ActiveInvestment[]) => ActiveInvestment[])) => {
    setRawInvestments((prev) => {
      const incoming = typeof val === 'function' ? val(prev) : val;
      if (!Array.isArray(incoming)) return [];
      if (!Array.isArray(prev) || prev.length === 0) return normalizeInvestmentsList(incoming);

      const prevMap = new Map<string, ActiveInvestment>();
      prev.forEach((inv) => {
        if (inv && inv.id) prevMap.set(inv.id, inv);
      });

      const activeRules = getStoredRules();
      const merged = incoming.map((rawItem) => {
        if (!rawItem || !rawItem.id) return rawItem;
        const item = clampPostResetInvestment(rawItem, activeRules);
        const rawExisting = prevMap.get(item.id);
        if (!rawExisting) return item;
        const existing = clampPostResetInvestment(rawExisting, activeRules);

        const prevReset = Number(existing.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
        const incReset = Number(item.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
        if (incReset && !prevReset) {
          return clampPostResetInvestment({ ...existing, ...item }, activeRules);
        }
        if (prevReset && !incReset) {
          return clampPostResetInvestment({ ...item, ...existing }, activeRules);
        }

        // Monotonic guarantee: never roll back post-reset cycles completed or earned return
        const completedCyclesCount = Math.max(
          existing.completedCyclesCount || existing.cyclesCompleted || 0,
          item.completedCyclesCount || item.cyclesCompleted || 0
        );
        const earnedSoFar = Math.max(
          existing.earnedSoFar || existing.totalEarnedSoFar || 0,
          item.earnedSoFar || item.totalEarnedSoFar || 0
        );
        return clampPostResetInvestment(
          {
            ...item,
            ...existing,
            completedCyclesCount,
            cyclesCompleted: completedCyclesCount,
            earnedSoFar,
            totalEarnedSoFar: earnedSoFar,
            unclaimedEarnings: Math.max(existing.unclaimedEarnings || 0, item.unclaimedEarnings || 0),
          },
          activeRules
        );
      });

      return normalizeInvestmentsList(merged);
    });
  }, []);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [plans, setPlans] = useState<InvestmentPlan[]>(getStoredPlans());
  const [rules, setRules] = useState<AppRules | null>(null);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(() => getStoredCompanyProfile());

  useEffect(() => {
    const handleProfileUpdated = (e: any) => {
      if (e?.detail) {
        setCompanyProfile(e.detail);
      }
    };
    const handleStorageChange = (e: StorageEvent) => {
      if ((e.key === 'gcap_corporate_company_profile_v2' || e.key === 'gcap_corporate_company_profile_v1') && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setCompanyProfile(parsed);
        } catch {}
      }
    };
    const handleFirestoreStateUpdated = (e: any) => {
      if (e?.detail?.companyProfile) {
        setCompanyProfile(e.detail.companyProfile);
      }
    };
    window.addEventListener('gcap_company_profile_updated', handleProfileUpdated);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('firestore_state_updated', handleFirestoreStateUpdated);
    return () => {
      window.removeEventListener('gcap_company_profile_updated', handleProfileUpdated);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('firestore_state_updated', handleFirestoreStateUpdated);
    };
  }, []);

  useEffect(() => {
    const handleUserUpdate = (e: any) => {
      const updated = e?.detail || getCurrentUser();
      if (updated && currentUser && (updated.id === currentUser.id || updated.loginId === currentUser.loginId)) {
        setCurrentUser((prev) => (prev ? { ...prev, ...updated } : updated));
      }
    };
    window.addEventListener('app_current_user_updated', handleUserUpdate);
    return () => window.removeEventListener('app_current_user_updated', handleUserUpdate);
  }, [currentUser?.id, currentUser?.loginId]);
  const [treasury, setTreasury] = useState<CompanyTreasury | null>(() => getStoredTreasury());
  const [treasuryLogs, setTreasuryLogs] = useState<TreasuryLog[]>(() => getStoredTreasuryLogs());
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [smsSettings, setSmsSettings] = useState<SmsSettings | null>(null);
  const [liveConfig, setLiveConfig] = useState<LiveInterfaceConfig | null>(null);
  const [congratulationsInvestment, setCongratulationsInvestment] = useState<ActiveInvestment | null>(null);
  const [selectedCertificateInvestment, setSelectedCertificateInvestment] = useState<ActiveInvestment | null>(null);
  const [mobileTab, setMobileTab] = useState<string>('dashboard');
  const [adminMobileTab, setAdminMobileTab] = useState<
    'OVERVIEW' | 'MESSAGES' | 'INVESTMENTS' | 'TREASURY' | 'COMPANY_PROFILE' | 'COMPANY_SEAL' | 'COMPANY_LOGO' | 'BACKUP' | 'PLANS' | 'USERS' | 'TRANSACTIONS' | 'OTA' | 'DEDUCTIONS' | 'CURRENT_ACTIVITY' | 'LEDGER' | 'WHATSAPP_HUB' | 'ROI_CALCULATOR' | 'EBOOK' | 'BRANCH_TEAM'
  >('OVERVIEW');
  const [desktopTab, setDesktopTab] = useState<DesktopCategoryTab>('dashboard');
  const desktopContentTopRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (desktopTab !== 'dashboard' && desktopContentTopRef.current) {
      requestAnimationFrame(() => {
        desktopContentTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [desktopTab]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState<boolean>(false);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isAgreementOpen, setIsAgreementOpen] = useState<boolean>(false);
  const [isUserManualOpen, setIsUserManualOpen] = useState<boolean>(false);
  const [isEbookOpen, setIsEbookOpen] = useState<boolean>(false);
  const [isSocialHubOpen, setIsSocialHubOpen] = useState<boolean>(false);
  const [isYouTubeChannelOpen, setIsYouTubeChannelOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<AdminMessage[]>(() => {
    try {
      const raw = localStorage.getItem('gcap_admin_messages_backup');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return dedupeAdminMessages(parsed);
      }
    } catch {}
    return [];
  });

  // Save messages to local storage backup whenever updated
  useEffect(() => {
    if (Array.isArray(messages) && messages.length > 0) {
      try {
        localStorage.setItem('gcap_admin_messages_backup', JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  const [activePopupMessage, setActivePopupMessage] = useState<AdminMessage | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);

  const isHi = language === 'hi';

  // Canonical wallet representation for all rendering views across the portal
  const displayWallet = wallet;

  // Midnight Auto-Backup Lifecycle
  useEffect(() => {
    const initialBackupTimer = setTimeout(() => {
      const initialBackup = checkAndRunMidnightAutoBackup();
      if (initialBackup) {
        setBackups(getStoredBackups());
      }
    }, 2000);

    // Interval to check every 30 seconds if midnight is reached
    const timer = setInterval(() => {
      const autoSnapshot = checkAndRunMidnightAutoBackup();
      if (autoSnapshot.ran && autoSnapshot.record) {
        setBackups(getStoredBackups());
        showToast(
          isHi ? '🌙 12:00 AM ऑटोमैटिक बैकअप सफल!' : '🌙 Midnight Auto-Backup Completed!',
          isHi
            ? `दिनांक ${autoSnapshot.record.backupDate} का संपूर्ण डेटा बैकअप सुरक्षित कर लिया गया है।`
            : `Snapshot for ${autoSnapshot.record.backupDate} has been safely archived.`
        );
      }
    }, 30000);

    return () => {
      clearTimeout(initialBackupTimer);
      clearInterval(timer);
    };
  }, []);

  // Real-time Live In-App OTA & Remote Config Synchronizer
  useEffect(() => {
    const unsubscribe = subscribeToOtaUpdates((payload) => {
      setLiveConfig(getStoredLiveConfig());
      if (payload.type === 'RULES') {
        setRules(getStoredRules());
      } else if (payload.type === 'PLANS') {
        setPlans(getStoredPlans());
      } else if (payload.type === 'TREASURY') {
        setTreasury(getStoredTreasury());
        setTreasuryLogs(getStoredTreasuryLogs());
      } else if (payload.type === 'INTERFACE') {
        setLiveConfig(getStoredLiveConfig());
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Synchronize plans whenever rules change to ensure new cycle rates are immediately applied
  useEffect(() => {
    if (rules) {
      setPlans(getStoredPlans());
    }
  }, [rules]);

  // Immediate State Sync on App Launch & Foreground Resume:
  // When logged in, syncWithCentralDb already fetches central state, so this hook avoids duplicate API calls and focuses on public boot sync + time reconciliation.
  useEffect(() => {
    let isCancelled = false;

    const runTimeReconciliation = () => {
      if (isCancelled) return;
      try {
        const currentInvs = getStoredInvestments();
        if (!currentInvs || currentInvs.length === 0) return;
        const activeRules = getStoredRules();
        const res = reconcileAllInvestmentsWithTime(currentInvs, activeRules, Date.now());
        if (res.hasChanges) {
          const myInvs = currentUser && currentUser.role !== 'ADMIN'
            ? filterUserInvestments(res.updatedInvestments, currentUser)
            : res.updatedInvestments;
          setInvestments((prev) => (JSON.stringify(prev) !== JSON.stringify(myInvs) ? myInvs : prev));
          setStoredInvestments(myInvs);
          saveInvestmentsToFirestore(res.updatedInvestments).catch(console.log);

          res.updatedInvestments.forEach((inv) => {
            const oldInv = currentInvs.find((i) => i.id === inv.id);
            if (!oldInv || JSON.stringify(oldInv) !== JSON.stringify(inv)) {
              apiUpdateInvestment(inv, currentUser?.id).catch(console.log);
            }
          });

          if (currentUser) {
            const userKey = currentUser.id;
            const cleanPhone10 = currentUser.phone ? currentUser.phone.replace(/[^0-9]/g, '').slice(-10) : '';
            const delta = res.walletDeltas[userKey] || res.walletDeltas[currentUser.loginId] || (cleanPhone10 ? res.walletDeltas[cleanPhone10] : null);
            if (delta && (delta.totalEarnedDelta > 0 || delta.royaltyEarnedDelta > 0)) {
              setWallet((prev) => {
                if (!prev) return prev;
                const updatedWallet = {
                  ...prev,
                  totalEarned: Math.round(((prev.totalEarned || 0) + delta.totalEarnedDelta) * 100) / 100,
                  royaltyEarned: Math.round(((prev.royaltyEarned || 0) + delta.royaltyEarnedDelta) * 100) / 100,
                };
                setStoredWallet(updatedWallet, currentUser.id);
                // Earnings are persisted via apiUpdateInvestment/apiCreateTransaction; never push full stale wallet from cycle tick
                return updatedWallet;
              });
            }
          }

          if (res.newTransactions && res.newTransactions.length > 0) {
            res.newTransactions.forEach((txn) => {
              apiCreateTransaction(txn, txn.userId).catch(console.log);
            });
            setTransactions((prev) => {
              const existingIds = new Set((prev || []).map((t) => t.id));
              const trulyNew = res.newTransactions.filter((t) => !existingIds.has(t.id));
              if (trulyNew.length === 0) return prev;
              const updated = [...trulyNew, ...(prev || [])];
              setStoredTransactions(updated);
              return updated;
            });
          }
        }
      } catch (recErr) {
        console.log('[StateSync] Reconcile error:', recErr);
      }
    };

    const syncAppState = async () => {
      if (currentUser?.id) {
        // Logged-in central fetch is handled by syncWithCentralDb; only reconcile time here
        runTimeReconciliation();
        return;
      }
      try {
        const state = await fetchCentralState(undefined, 'USER');
        if (!isCancelled && state && state.success) {
          if (state.plans && state.plans.length > 0) {
            const { sanitized, changed } = sanitizePlans(state.plans);
            setPlans((prev) => (JSON.stringify(prev) !== JSON.stringify(sanitized) ? sanitized : prev));
            saveStoredPlans(sanitized, changed, changed);
          }
          if (state.rules) {
            setRules((prev) => (JSON.stringify(prev) !== JSON.stringify(state.rules) ? state.rules : prev));
            saveStoredRules(state.rules);
          }
          if ((state as any).companyProfile) {
            const serverProfile = (state as any).companyProfile;
            setCompanyProfile((prev) => (JSON.stringify(prev) !== JSON.stringify(serverProfile) ? serverProfile : prev));
            saveStoredCompanyProfile(serverProfile);
          }
          if (state.liveConfig) {
            setLiveConfig((prev) => (JSON.stringify(prev) !== JSON.stringify(state.liveConfig) ? state.liveConfig : prev));
            saveStoredLiveConfig(state.liveConfig);
          }
          if ((state as any).smsSettings) {
            setSmsSettings((state as any).smsSettings);
          }
          if (state.treasury) {
            setTreasury(state.treasury);
            setStoredTreasury(state.treasury);
          }
        }
      } catch (err) {
        console.log('[StateSync] Launch sync error:', err);
      } finally {
        if (!isCancelled) {
          runTimeReconciliation();
        }
      }
    };

    syncAppState();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAppState();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Only subscribe to realtime events here when logged out (logged-in listener is in syncWithCentralDb)
    const unsubscribeRealtime = currentUser?.id
      ? () => {}
      : subscribeToRealtimeEvents((event) => {
          if (
            event.type === 'PLANS_UPDATED' ||
            event.type === 'RULES_UPDATED' ||
            event.type === 'LIVE_CONFIG_UPDATED' ||
            event.type === 'STATE_CHANGED'
          ) {
            syncAppState();
          }
        });

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      unsubscribeRealtime();
    };
  }, [currentUser?.id]);

  // Direct Firebase Firestore Real-Time Global Listener (Bi-directional Live Sync)
  // Ensures Vercel, AI Studio, GitHub, and mobile app are 100% synchronized instantly without any server barrier
  useEffect(() => {
    const unsubscribeFirestore = subscribeToFirestoreState((fs) => {
      if (!fs) return;

      // 1. Synchronize Global Plans, Rules, LiveConfig
      if (fs.plans && fs.plans.length > 0) {
        const { sanitized, changed } = sanitizePlans(fs.plans);
        setPlans((prev) => (JSON.stringify(prev) !== JSON.stringify(sanitized) ? sanitized : prev));
        saveStoredPlans(sanitized, changed, changed);
      }
      if (fs.rules) {
        setRules((prev) => (JSON.stringify(prev) !== JSON.stringify(fs.rules) ? fs.rules : prev));
        saveStoredRules(fs.rules);
      }
      if (fs.liveConfig) {
        setLiveConfig((prev) => (JSON.stringify(prev) !== JSON.stringify(fs.liveConfig) ? fs.liveConfig : prev));
        saveStoredLiveConfig(fs.liveConfig);
      }
      if (fs.companyProfile) {
        const cleanFsProfile = (fs.companyProfile.pan === 'AABCG1234F' || (fs.companyProfile.registeredAddress && fs.companyProfile.registeredAddress.includes('Grand Plaza')))
          ? DEFAULT_COMPANY_PROFILE
          : fs.companyProfile;
        const merged = mergeCompanyProfiles(getStoredCompanyProfile(), cleanFsProfile);
        setCompanyProfile((prev) => (JSON.stringify(prev) !== JSON.stringify(merged) ? merged : prev));
        saveStoredCompanyProfile(merged);
      }

      if (fs.users && Array.isArray(fs.users) && fs.users.length > 0) {
        syncServerUsersToLocal(fs.users);
      }

      if (currentUser) {
        const cleanDigits = String(currentUser.phone || '').replace(/[^0-9]/g, '');
        const phone10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
        const matchedFsUser = Array.isArray(fs.users)
          ? fs.users.find(
              (u) =>
                u &&
                (u.id === currentUser.id ||
                  (currentUser.loginId && u.loginId && u.loginId.toLowerCase() === currentUser.loginId.toLowerCase()) ||
                  (phone10 && u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === phone10))
            )
          : undefined;
        const fsBankMap = fs.bankDetails && typeof fs.bankDetails === 'object' ? fs.bankDetails : {};
        const resolvedBank =
          matchedFsUser?.bankDetails ||
          fsBankMap[currentUser.id] ||
          (currentUser.loginId ? fsBankMap[currentUser.loginId] : undefined) ||
          (phone10 ? fsBankMap[phone10] : undefined) ||
          (currentUser.phone ? fsBankMap[currentUser.phone] : undefined);

        if (resolvedBank && typeof resolvedBank === 'object') {
          setStoredBankDetails(currentUser.id, resolvedBank);
        }

        if (matchedFsUser || resolvedBank) {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const mergedUser: UserProfile = {
              ...prev,
              ...(matchedFsUser || {}),
              bankDetails: resolvedBank || matchedFsUser?.bankDetails || prev.bankDetails,
              address: matchedFsUser?.address || prev.address || '',
            };
            const isAdminAcc = mergedUser.id === 'usr-admin-01' || (mergedUser.role === 'ADMIN' && (mergedUser.loginId || '').toLowerCase() === 'admin');
            const digits = String(mergedUser.phone || '').replace(/[^0-9]/g, '').slice(-10);
            if (isAdminAcc && (!digits || digits === '9800012345' || digits === '8503504808')) {
              mergedUser.phone = '+91 8603504808';
            }
            const prevComparable = { ...prev, isOnline: undefined, lastActiveAt: undefined };
            const nextComparable = { ...mergedUser, isOnline: undefined, lastActiveAt: undefined };
            if (JSON.stringify(prevComparable) !== JSON.stringify(nextComparable)) {
              localStorage.setItem('gcap_current_user', JSON.stringify(mergedUser));
              return mergedUser;
            }
            return prev;
          });
        }
      }

      // 2. Synchronize Role Data
      if (!impersonatedByAdmin && currentUser?.role === 'ADMIN') {
        if (fs.transactions && Array.isArray(fs.transactions)) {
          setTransactions((prev) => {
            if (!Array.isArray(prev) || prev.length === 0) {
              setStoredTransactions(fs.transactions);
              return fs.transactions;
            }
            const map = new Map<string, Transaction>();
            (prev || []).forEach((t) => {
              const k = t?.id || t?.referenceId;
              if (k) map.set(k, t);
            });
            fs.transactions.forEach((t: Transaction) => {
              const k = t?.id || t?.referenceId;
              if (k) {
                if (!map.has(k)) {
                  map.set(k, t);
                } else {
                  const existing = map.get(k)!;
                  const tTs = t.timestamp || (t.date ? new Date(t.date).getTime() : 0);
                  const eTs = existing.timestamp || (existing.date ? new Date(existing.date).getTime() : 0);
                  if (tTs > eTs || (t.status && existing.status === 'PENDING' && t.status !== 'PENDING')) {
                    map.set(k, { ...existing, ...t });
                  }
                }
              }
            });
            const merged = Array.from(map.values()).sort(
              (a, b) => (b.timestamp || new Date(b.date || 0).getTime()) - (a.timestamp || new Date(a.date || 0).getTime())
            );
            setStoredTransactions(merged);
            return merged;
          });
        }
        if (fs.investments && Array.isArray(fs.investments)) {
          const activeRules = fs.rules || getStoredRules();
          setInvestments((prev) => {
            if (!Array.isArray(prev) || prev.length === 0) {
              const clamped = fs.investments.map((x: ActiveInvestment) => clampPostResetInvestment(x, activeRules));
              setStoredInvestments(clamped);
              return clamped;
            }
            const map = new Map<string, ActiveInvestment>();
            (prev || []).forEach((i) => {
              if (i?.id) map.set(i.id, clampPostResetInvestment(i, activeRules));
            });
            fs.investments.forEach((rawInc: ActiveInvestment) => {
              if (rawInc?.id) {
                const i = clampPostResetInvestment(rawInc, activeRules);
                if (!map.has(i.id)) {
                  map.set(i.id, i);
                } else {
                  const existing = map.get(i.id)!;
                  const prevReset = Number(existing.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
                  const incReset = Number(i.earningResetAt || 0) >= EARNING_RESET_CUTOFF_MS;
                  if (incReset && !prevReset) {
                    map.set(i.id, clampPostResetInvestment({ ...existing, ...i }, activeRules));
                  } else if (prevReset && !incReset) {
                    map.set(i.id, clampPostResetInvestment({ ...i, ...existing }, activeRules));
                  } else {
                    const higherEarned = Math.max(existing.earnedSoFar || 0, i.earnedSoFar || 0);
                    const higherWithdrawn = Math.max(existing.totalWithdrawn || 0, i.totalWithdrawn || 0);
                    map.set(
                      i.id,
                      clampPostResetInvestment(
                        { ...existing, ...i, earnedSoFar: higherEarned, totalEarnedSoFar: higherEarned, totalWithdrawn: higherWithdrawn },
                        activeRules
                      )
                    );
                  }
                }
              }
            });
            const merged = Array.from(map.values());
            setStoredInvestments(merged);
            return merged;
          });
        }
        if (fs.treasury) {
          const fsTs = fs.treasury?.lastUpdated ? new Date(fs.treasury.lastUpdated).getTime() : 0;
          setTreasury((prev) => {
            const prevTs = prev?.lastUpdated ? new Date(prev.lastUpdated).getTime() : 0;
            const fsBal = Number(fs.treasury.balance || 0);
            const prevBal = Number(prev?.balance || 0);
            if (!prev || fsTs > prevTs || fsBal >= prevBal) {
              if (typeof window !== 'undefined') {
                localStorage.setItem('gcap_company_treasury_v1', JSON.stringify(fs.treasury));
              }
              return fs.treasury;
            }
            return prev;
          });
        }
        if (fs.treasuryLogs) {
          setTreasuryLogs((prev) => {
            // Check if treasury logs from server have newer or equal updates
            const fsLatest = fs.treasuryLogs[0];
            const localLatest = prev[0];
            const fsTs = fsLatest?.timestamp || (fsLatest?.date ? new Date(fsLatest.date).getTime() : 0);
            const localTs = localLatest?.timestamp || (localLatest?.date ? new Date(localLatest.date).getTime() : 0);
            if (!prev || prev.length === 0 || fsTs >= localTs) {
              if (typeof window !== 'undefined') {
                localStorage.setItem('gcap_treasury_logs_v1', JSON.stringify(fs.treasuryLogs));
              }
              return fs.treasuryLogs;
            }
            return prev;
          });
        }
        if (fs.messages && Array.isArray(fs.messages)) {
          setMessages((prev) => mergeIncomingMessagesPreservingRead(fs.messages, prev));
        }
        if (currentUser?.id && fs.readNotifications && Array.isArray(fs.readNotifications[currentUser.id])) {
          mergeReadIdsIntoState(fs.readNotifications[currentUser.id]);
        }
      } else if (currentUser) {
        // Regular User
        if (fs.bankDetails && fs.bankDetails[currentUser.id]) {
          const myBank = fs.bankDetails[currentUser.id];
          currentUser.bankDetails = myBank;
          setStoredBankDetails(currentUser.id, myBank);
        }
        let latestMyTxns = transactions;
        let latestMyInvs = investments;

        if (fs.transactions) {
          const myTxns = fs.transactions.filter((t) => t && doesRecordBelongToUser(currentUser, t));
          latestMyTxns = mergeTransactionsSafely(myTxns, transactions);
          setTransactions((prev) => {
            const merged = mergeTransactionsSafely(myTxns, prev);
            setStoredTransactions(merged);
            return JSON.stringify(prev) !== JSON.stringify(merged) ? merged : prev;
          });
        }
        if (fs.investments) {
          const myInvs = filterUserInvestments(fs.investments, currentUser);
          latestMyInvs = myInvs;
          setInvestments((prev) => (JSON.stringify(prev) !== JSON.stringify(myInvs) ? myInvs : prev));
          setStoredInvestments(myInvs);
        }
        const combinedUsers = fs.users && fs.users.length > 0 ? fs.users : [currentUser];
        const { aliases } = findUserAndAllAliases(currentUser.id, combinedUsers);
        const fsMatchedWallet = aliases
          .map((a) => (a && fs.wallets ? fs.wallets[a] : undefined))
          .find(Boolean);
        if (fsMatchedWallet || fs.investments || fs.transactions) {
          const authW = computeAuthoritativeWallet(
            currentUser.id,
            currentUser,
            fsMatchedWallet || null,
            latestMyInvs,
            latestMyTxns
          );
          setWallet((prev) => (JSON.stringify(prev) !== JSON.stringify(authW) ? authW : prev));
        }
        if (fs.messages && Array.isArray(fs.messages)) {
          const myMsgs = fs.messages.filter((m) => {
            if (!m) return false;
            if (m.targetType === 'ALL' || !m.targetType || m.targetUserId === 'ALL') return true;
            if (m.targetUserId === currentUser.id || (Array.isArray(m.targetUserIds) && m.targetUserIds.includes(currentUser.id))) return true;
            return isMessageForCurrentUser(m);
          });
          setMessages((prev) => mergeIncomingMessagesPreservingRead(myMsgs, prev));
        }
        if (fs.readNotifications && Array.isArray(fs.readNotifications[currentUser.id])) {
          mergeReadIdsIntoState(fs.readNotifications[currentUser.id]);
        }
      }
    });

    return () => {
      unsubscribeFirestore();
    };
  }, [currentUser?.id, currentUser?.role, impersonatedByAdmin?.id]);

  // Global Real-Time Central Database Synchronizer for Logged-In User & Admin
  // Ensures: "Duniya me kahi bhi kuch koi user ya admin kare wo sab kuch turant main database me update ho aur panel per change show ho"
  useEffect(() => {
    if (!currentUser?.id) return;
    let isCancelled = false;
    let isCentralSyncInFlight = false;

    const syncWithCentralDb = async () => {
      if (isCentralSyncInFlight) return;
      isCentralSyncInFlight = true;
      try {
        const primarySyncId = currentUser.id;
        const effectiveRole = impersonatedByAdmin ? 'USER' : currentUser.role;
        const state = await fetchCentralState(primarySyncId, effectiveRole);
        if (isCancelled || !state || !state.success) return;

        // Sync Current User Profile in real-time to preserve dismissed modals and custom profile fields across devices
        if (state.user) {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const mergedUser: UserProfile = {
              ...prev,
              ...state.user,
              bankDetails: state.user.bankDetails || prev.bankDetails,
              address: state.user.address || prev.address || '',
            };
            const isAdminAcc = mergedUser.id === 'usr-admin-01' || (mergedUser.role === 'ADMIN' && (mergedUser.loginId || '').toLowerCase() === 'admin');
            const digits = String(mergedUser.phone || '').replace(/[^0-9]/g, '').slice(-10);
            if (isAdminAcc && (!digits || digits === '9800012345' || digits === '8503504808')) {
              mergedUser.phone = '+91 8603504808';
            }
            const prevFiltered = { ...prev, isOnline: undefined, lastActiveAt: undefined };
            const nextFiltered = { ...mergedUser, isOnline: undefined, lastActiveAt: undefined };
            const isDifferent = JSON.stringify(prevFiltered) !== JSON.stringify(nextFiltered);
            if (isDifferent) {
              localStorage.setItem('gcap_current_user', JSON.stringify(mergedUser));
              return mergedUser;
            }
            return prev;
          });
        }

        // Sync Global Plans, Rules, LiveConfig
        if (state.plans && state.plans.length > 0) {
          const { sanitized, changed } = sanitizePlans(state.plans);
          setPlans((prev) => (JSON.stringify(prev) !== JSON.stringify(sanitized) ? sanitized : prev));
          saveStoredPlans(sanitized, changed, changed);
        }
        if (state.rules) {
          setRules((prev) => (JSON.stringify(prev) !== JSON.stringify(state.rules) ? state.rules : prev));
          saveStoredRules(state.rules);
        }
        if (state.liveConfig) {
          setLiveConfig((prev) => (JSON.stringify(prev) !== JSON.stringify(state.liveConfig) ? state.liveConfig : prev));
          saveStoredLiveConfig(state.liveConfig);
        }
        if ((state as any).smsSettings) {
          setSmsSettings((state as any).smsSettings);
        }
        if (state.companyProfile) {
          const cleanStateProfile = (state.companyProfile.pan === 'AABCG1234F' || (state.companyProfile.registeredAddress && state.companyProfile.registeredAddress.includes('Grand Plaza')))
            ? DEFAULT_COMPANY_PROFILE
            : state.companyProfile;
          const merged = mergeCompanyProfiles(getStoredCompanyProfile(), cleanStateProfile);
          setCompanyProfile((prev) => (JSON.stringify(prev) !== JSON.stringify(merged) ? merged : prev));
          saveStoredCompanyProfile(merged);
        }

        if (state.treasury) {
          setTreasury((prev) => (JSON.stringify(prev) !== JSON.stringify(state.treasury) ? state.treasury : prev));
          setStoredTreasury(state.treasury);
        }

        if (state.users && Array.isArray(state.users) && state.users.length > 0) {
          syncServerUsersToLocal(state.users);
        }

        // Resolve bankDetails whether API returned a single object or a map by userId
        const resolveStateBank = (): BankAccountDetails | undefined => {
          const raw = state.bankDetails as any;
          if (!raw || typeof raw !== 'object') return undefined;
          if ('accountNumber' in raw || 'bankName' in raw || 'upiId' in raw || 'ifscCode' in raw) {
            return raw as BankAccountDetails;
          }
          const cleanDigits = String(currentUser.phone || '').replace(/[^0-9]/g, '');
          const phone10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
          return (
            raw[currentUser.id] ||
            (currentUser.loginId ? raw[currentUser.loginId] : undefined) ||
            (phone10 ? raw[phone10] : undefined) ||
            (currentUser.phone ? raw[currentUser.phone] : undefined)
          );
        };
        const resolvedStateBank = resolveStateBank();
        if (resolvedStateBank) {
          setStoredBankDetails(currentUser.id, resolvedStateBank);
        }

        if (!state.user && Array.isArray(state.users) && state.users.length > 0) {
          const cleanDigits = String(currentUser.phone || '').replace(/[^0-9]/g, '');
          const phone10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
          const matchedStateUser = state.users.find(
            (u) =>
              u &&
              (u.id === currentUser.id ||
                (currentUser.loginId && u.loginId && u.loginId.toLowerCase() === currentUser.loginId.toLowerCase()) ||
                (phone10 && u.phone && u.phone.replace(/[^0-9]/g, '').slice(-10) === phone10))
          );
          if (matchedStateUser || resolvedStateBank) {
            setCurrentUser((prev) => {
              if (!prev) return prev;
              const mergedUser: UserProfile = {
                ...prev,
                ...(matchedStateUser || {}),
                bankDetails: resolvedStateBank || matchedStateUser?.bankDetails || prev.bankDetails,
                address: matchedStateUser?.address || prev.address || '',
              };
              const isAdminAcc = mergedUser.id === 'usr-admin-01' || (mergedUser.role === 'ADMIN' && (mergedUser.loginId || '').toLowerCase() === 'admin');
              const digits = String(mergedUser.phone || '').replace(/[^0-9]/g, '').slice(-10);
              if (isAdminAcc && (!digits || digits === '9800012345' || digits === '8503504808')) {
                mergedUser.phone = '+91 8603504808';
              }
              const prevFiltered = { ...prev, isOnline: undefined, lastActiveAt: undefined };
              const nextFiltered = { ...mergedUser, isOnline: undefined, lastActiveAt: undefined };
              if (JSON.stringify(prevFiltered) !== JSON.stringify(nextFiltered)) {
                localStorage.setItem('gcap_current_user', JSON.stringify(mergedUser));
                return mergedUser;
              }
              return prev;
            });
          }
        } else if (resolvedStateBank) {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            if (JSON.stringify(prev.bankDetails) !== JSON.stringify(resolvedStateBank)) {
              const updated = { ...prev, bankDetails: resolvedStateBank };
              localStorage.setItem('gcap_current_user', JSON.stringify(updated));
              return updated;
            }
            return prev;
          });
        }

        // Sync Role-Specific State
        const isCompanyView = Boolean(!impersonatedByAdmin && adminViewMode === 'ADMIN_HUB' && (currentUser.role === 'ADMIN' || currentUser.role === 'STAFF'));
        if (isCompanyView) {
          if (state.transactions && Array.isArray(state.transactions)) {
            setTransactions((prev) => {
              const map = new Map<string, Transaction>();
              (prev || []).forEach((t) => { if (t?.id) map.set(t.id, t); });
              state.transactions.forEach((t: Transaction) => {
                if (t?.id) map.set(t.id, { ...map.get(t.id), ...t });
              });
              const merged = Array.from(map.values()).sort(
                (a, b) => (b.timestamp || new Date(b.date || 0).getTime()) - (a.timestamp || new Date(a.date || 0).getTime())
              );
              setStoredTransactions(merged);
              return merged;
            });
          }
          if (state.investments) {
            setInvestments((prev) => (JSON.stringify(prev) !== JSON.stringify(state.investments) ? state.investments : prev));
            setStoredInvestments(state.investments);
          }
          if (state.treasuryLogs) {
            setTreasuryLogs((prev) => (JSON.stringify(prev) !== JSON.stringify(state.treasuryLogs) ? state.treasuryLogs : prev));
          }
          if (state.messages && Array.isArray(state.messages)) {
            setMessages((prev) => mergeIncomingMessagesPreservingRead(state.messages, prev));
          }
        } else {
          // Regular User or Admin viewing Personal Investor Panel
          let latestTxns: Transaction[] | undefined;
          let latestInvs: ActiveInvestment[] | undefined;

          if (state.transactions && Array.isArray(state.transactions)) {
            const myTxns = state.transactions.filter((t) => t && doesRecordBelongToUser(currentUser, t));
            latestTxns = myTxns;
            setTransactions((prev) => {
              const merged = mergeTransactionsSafely(myTxns, prev);
              setStoredTransactions(merged);
              return JSON.stringify(prev) !== JSON.stringify(merged) ? merged : prev;
            });
          }
          if (state.investments) {
            const myInvs = filterUserInvestments(state.investments, currentUser);
            latestInvs = myInvs;
            setInvestments((prev) => (JSON.stringify(prev) !== JSON.stringify(myInvs) ? myInvs : prev));
            setStoredInvestments(myInvs);
          }
          if (state.wallet || latestInvs || latestTxns) {
            const authW = computeAuthoritativeWallet(
              currentUser.id,
              currentUser,
              state.wallet || null,
              latestInvs,
              latestTxns
            );
            setWallet((prev) => (JSON.stringify(prev) !== JSON.stringify(authW) ? authW : prev));
          }
          if (state.bankDetails) {
            const bDetails = state.bankDetails as BankAccountDetails;
            currentUser.bankDetails = bDetails;
            setStoredBankDetails(currentUser.id, bDetails);
          }
          if (state.messages && Array.isArray(state.messages)) {
            setMessages((prev) => mergeIncomingMessagesPreservingRead(state.messages, prev));
          }
        }
      } catch {
        // Smooth error recovery
      } finally {
        isCentralSyncInFlight = false;
      }
    };

    // Run immediately, then poll every 60s when visible (SSE + Firestore handle instant pushes)
    syncWithCentralDb();
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        syncWithCentralDb();
      }
    }, 60000);

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        syncWithCentralDb();
      }
    };
    document.addEventListener('visibilitychange', handleResume);

    let debounceTimer: any = null;
    const debouncedSync = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncWithCentralDb();
      }, 600);
    };

    // Instant SSE Real-Time Sync on financial/state activity (skip presence-only heartbeat churn)
    const unsubscribeRealtime = subscribeToRealtimeEvents((event) => {
      if (event.type === 'USER_STATUS_CHANGED') {
        return;
      }
      if (event.type === 'WALLET_UPDATED' && event.wallet && currentUser) {
        const rawTarget = String(event.userId || "").trim();
        const targetPhone10 = rawTarget.replace(/[^0-9]/g, "").slice(-10);
        const curId = currentUser.id;
        const curLoginId = currentUser.loginId;
        const curPhone10 = currentUser.phone ? currentUser.phone.replace(/[^0-9]/g, "").slice(-10) : "";
        const isMatch = Boolean(
          rawTarget && (
            rawTarget === curId ||
            rawTarget === curLoginId ||
            (targetPhone10 && curPhone10 && targetPhone10 === curPhone10)
          )
        );
        if (isMatch) {
          setWallet((prev) => {
            const nextW = event.wallet as Wallet;
            if (!prev) {
              setStoredWallet(nextW, currentUser.id);
              return nextW;
            }
            const prevTs = Number(prev.cpUpdatedAt || prev.updatedAt || 0);
            const nextTs = Number(nextW.cpUpdatedAt || nextW.updatedAt || 0);
            if (prevTs > 0 && nextTs < prevTs) {
              return prev;
            }
            const prevCp = Number(prev.cpBalance || 0) + Number(prev.cashBalance || 0);
            const nextCp = Number(nextW.cpBalance || 0) + Number(nextW.cashBalance || 0);
            if (nextCp === 0 && prevCp > 0 && nextTs === 0) {
              return prev;
            }
            setStoredWallet(nextW, currentUser.id);
            return nextW;
          });
        }
      }
      debouncedSync();
    });

    return () => {
      isCancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResume);
      unsubscribeRealtime();
    };
  }, [currentUser?.id, currentUser?.role, impersonatedByAdmin?.id]);

  // Message Helper: Check if a message matches current user
  const isMessageForCurrentUser = useCallback((msg: AdminMessage) => {
    if (!msg) return false;
    // Admins send messages to users; Admin is never the intended recipient of admin announcements
    if (currentUser?.role === 'ADMIN') return false;

    // Broadcast for everyone
    if (msg.targetType === 'ALL' || !msg.targetType || msg.targetUserId === 'ALL') return true;

    // If user is not logged in, only ALL messages apply
    if (!currentUser) return false;

    const uId = String(currentUser.id || '').toLowerCase();
    const uLogin = String(currentUser.loginId || '').toLowerCase();
    const uPhone = String(currentUser.phone || '').toLowerCase();
    const uDigits = uPhone.replace(/[^0-9]/g, '');
    const uLast10 = uDigits.length >= 10 ? uDigits.slice(-10) : uDigits;

    const aliasList = [uId, uLogin, uPhone, uDigits, uLast10].filter(Boolean);

    if (msg.targetType === 'SINGLE') {
      const tId = String(msg.targetUserId || '').toLowerCase();
      const tLogin = String(msg.targetUserLoginId || '').toLowerCase();
      const tDigits = tId.replace(/[^0-9]/g, '');
      const tLast10 = tDigits.length >= 10 ? tDigits.slice(-10) : tDigits;

      const directMatch = aliasList.some(
        (a) => a === tId || a === tLogin || (a.startsWith('usr-') && a.replace('usr-', '') === tId)
      );
      const phoneMatch = Boolean(uLast10 && tLast10 && uLast10 === tLast10);
      return directMatch || phoneMatch;
    }
    if (msg.targetType === 'SELECTED') {
      if (!Array.isArray(msg.targetUserIds)) return false;
      const targetIds = msg.targetUserIds.map((s) => String(s).toLowerCase());
      return aliasList.some((alias) =>
        targetIds.some((t) => t === alias || (uLast10 && t.includes(uLast10)))
      );
    }
    if (msg.targetType === 'INVESTORS') {
      return investments.length > 0;
    }
    if (msg.targetType === 'POSITIVE_BALANCE') {
      return (wallet?.cpBalance || 0) > 0 || (wallet?.cashBalance || 0) > 0 || (wallet?.gpBalance || 0) > 0 || (wallet?.totalEarned || 0) > 0;
    }
    return true;
  }, [currentUser, investments.length, wallet?.cpBalance, wallet?.cashBalance, wallet?.gpBalance, wallet?.totalEarned]);

  // Helper to fire mobile/browser native push notification
  const triggerDevicePushNotification = useCallback((title: string, body: string, msgObj?: AdminMessage) => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notif = new Notification(title, {
          body: body,
          icon: '/icon.svg',
          badge: '/icon-192.svg',
          tag: msgObj?.id || `msg-push-${Date.now()}`,
        } as any);
        notif.onclick = () => {
          try {
            window.focus();
          } catch {}
          if (msgObj) {
            setActivePopupMessage(msgObj);
          } else {
            setIsNotificationsOpen(true);
          }
        };
      } catch (err) {
        console.log('[Push Notification] Error:', err);
      }
    }
  }, []);

  const activePopupMessageRef = useRef(activePopupMessage);
  useEffect(() => {
    activePopupMessageRef.current = activePopupMessage;
  }, [activePopupMessage]);

  // Real-time messages fetch and synchronization
  const refreshMessages = useCallback(async () => {
    try {
      const isReqAdmin = currentUser?.role === 'ADMIN' || (desktopTab as string) === 'admin' || String(desktopTab).startsWith('admin');
      const reqRole = isReqAdmin ? 'ADMIN' : (currentUser?.role || 'USER');
      const res = await apiFetchMessages(currentUser?.id, reqRole as any);
      if (res && Array.isArray(res.messages)) {
        const uniqueList = dedupeAdminMessages(res.messages);
        if (currentUser?.role === 'ADMIN') {
          setMessages((prev) => mergeIncomingMessagesPreservingRead(uniqueList, prev));
        } else {
          if (uniqueList.length > 0) {
            setMessages((prev) => mergeIncomingMessagesPreservingRead(uniqueList, prev));
          } else if (res.messages.length === 0) {
            setMessages([]);
          }
        }
      }
    } catch (err) {
      console.log('[Messages] Fetch error:', err);
    }
  }, [currentUser?.id, currentUser?.role, desktopTab]);

  useEffect(() => {
    refreshMessages();
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        refreshMessages();
      }
    }, 120000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  // Automatically sync historical messages from local storage backup to server database & Firestore on Admin startup
  const hasSyncedHistoricalMessages = useRef<boolean>(false);
  const shownToastTxnIdsRef = useRef<Set<string>>((() => {
    try {
      const raw = localStorage.getItem('gcap_announced_txn_ids_v1');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return new Set(arr);
      }
    } catch {}
    return new Set<string>();
  })());
  const isInitialTxnLoadRef = useRef<boolean>(true);

  // Dedicated Transaction Notification Watcher for Admin:
  // "Admin ko sirf paisa jana aur nikalne ka notification aya. Jaise koi Paisa dale ya peisa niklane ka request dale. Matlab ki sirf transition ka hi"
  useEffect(() => {
    if (currentUser?.role !== 'ADMIN') return;
    if (!Array.isArray(transactions) || transactions.length === 0) return;

    if (isInitialTxnLoadRef.current) {
      // First load: seed all existing transaction IDs so Admin doesn't get flooded with past history
      transactions.forEach((t) => {
        if (t?.id) shownToastTxnIdsRef.current.add(t.id);
      });
      isInitialTxnLoadRef.current = false;
      try {
        localStorage.setItem('gcap_announced_txn_ids_v1', JSON.stringify(Array.from(shownToastTxnIdsRef.current)));
      } catch {}
      return;
    }

    // Subsequent updates: detect newly added transactions of type DEPOSIT or WITHDRAWAL created recently (< 60 seconds ago)
    for (const t of transactions) {
      if (!t || !t.id) continue;
      if (shownToastTxnIdsRef.current.has(t.id)) continue;

      const txnTime = t.timestamp || (t.date ? new Date(t.date).getTime() : Date.now());
      if (Date.now() - txnTime > 60000) {
        shownToastTxnIdsRef.current.add(t.id);
        continue;
      }

      shownToastTxnIdsRef.current.add(t.id);
      try {
        localStorage.setItem('gcap_announced_txn_ids_v1', JSON.stringify(Array.from(shownToastTxnIdsRef.current)));
      } catch {}

      // ONLY notify for money in / money out (DEPOSIT / WITHDRAWAL)
      if (t.type === 'DEPOSIT' || t.type === 'WITHDRAWAL' || (t.type as string) === 'WITHDRAW') {
        const isDeposit = t.type === 'DEPOSIT';
        const userIdentifier = t.userName || t.userPhone || t.userLoginId || (isHi ? 'यूज़र' : 'User');
        const amtStr = `₹${Number(t.amount || 0).toLocaleString('en-IN')}`;

        const title = isDeposit
          ? (isHi ? '💰 नया पैसा जमा अनुरोध (Deposit Request)' : '💰 New Deposit Request')
          : (isHi ? '💸 नया पैसा निकासी अनुरोध (Withdrawal Request)' : '💸 New Withdrawal Request');

        const desc = isDeposit
          ? (isHi ? `यूज़र ${userIdentifier} ने ${amtStr} जमा करने का अनुरोध भेजा है। एडमिन पैनल में अप्रूव करें।` : `User ${userIdentifier} requested deposit of ${amtStr}.`)
          : (isHi ? `यूज़र ${userIdentifier} ने ${amtStr} निकासी का अनुरोध भेजा है।` : `User ${userIdentifier} requested withdrawal of ${amtStr}.`);

        playRealtimeChime('info');
        showToast(title, desc);

        // Voice announcement
        if (isDeposit) {
          audioAnnouncer.speak(`एडमिन जी! ${amtStr} रुपये का नया पैसा जमा अनुरोध आया है।`, isHi ? 'hi' : 'en');
        } else {
          audioAnnouncer.speak(`एडमिन जी! ${amtStr} रुपये का नया पैसा निकासी अनुरोध आया है।`, isHi ? 'hi' : 'en');
        }

        // Native device push notification
        triggerDevicePushNotification(title, desc);
      }
    }
  }, [transactions, currentUser?.role, isHi, triggerDevicePushNotification]);

  useEffect(() => {
    if (currentUser?.role === 'ADMIN' && !hasSyncedHistoricalMessages.current) {
      try {
        const raw = localStorage.getItem('gcap_admin_messages_backup');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            hasSyncedHistoricalMessages.current = true;
            console.log('[GCap Sync] Detected local admin message backup. Syncing historical messages to server...', parsed.length);
            apiSyncAdminMessagesBatch(parsed)
              .then((syncRes) => {
                if (syncRes && syncRes.success) {
                  console.log('[GCap Sync] Successfully restored historical messages to central database!', syncRes.syncedCount);
                  // Refresh messages to reflect changes
                  refreshMessages();
                }
              })
              .catch((err) => {
                console.log('[GCap Sync] Failed to sync historical messages batch:', err);
              });
          }
        }
      } catch (e) {
        console.log('[GCap Sync] Error loading historical messages for sync:', e);
      }
    }
  }, [currentUser, refreshMessages]);

  // Real-time SSE listener for instant admin messages to reflect on ANY screen
  useEffect(() => {
    const unsub = subscribeToRealtimeEvents((event) => {
      const isMsgEvent =
        event.type === 'ADMIN_MESSAGE' ||
        (event.type === 'STATE_CHANGED' && (event as any).type === 'MESSAGE_CREATED');

      if (isMsgEvent) {
        const payloadMsg: AdminMessage | undefined =
          event.adminMessage ||
          (event as any).message ||
          ((event as any).id && (event as any).title ? (event as any) : undefined);

        if (payloadMsg && payloadMsg.id) {
          setMessages((prev) => {
            const exists = prev.some((m) => m.id === payloadMsg.id);
            const list = exists ? prev.map((m) => (m.id === payloadMsg.id ? payloadMsg : m)) : [payloadMsg, ...prev];
            return dedupeAdminMessages(list);
          });

          // Show immediate popup modal if message is targeted to current user (or broadcast)
          const isTargeted = isMessageForCurrentUser(payloadMsg);
          if (isTargeted) {
            const dismissedList = currentUser?.dismissedPopupMsgIds || [];
            const isDismissed =
              dismissedList.includes(payloadMsg.id) ||
              (currentUser &&
                Array.isArray(payloadMsg.dismissedByUserIds) &&
                payloadMsg.dismissedByUserIds.includes(currentUser.id));

            // Keep notifications stored in the Notification Center; do NOT pop up automatically on screen
            const msgTitle = isHi && payloadMsg.titleHi ? payloadMsg.titleHi : payloadMsg.title;
            const msgBody = isHi && payloadMsg.contentHi ? payloadMsg.contentHi : payloadMsg.content;
            const isAlreadyRead =
              readNotifIdsRef.current.has(payloadMsg.id) ||
              (currentUser && Array.isArray(payloadMsg.readByUserIds) && payloadMsg.readByUserIds.includes(currentUser.id)) ||
              dismissedList.includes(payloadMsg.id) ||
              (currentUser && Array.isArray(payloadMsg.dismissedByUserIds) && payloadMsg.dismissedByUserIds.includes(currentUser.id));

            if (!isAlreadyRead) {
              playRealtimeChime('info');
              triggerDevicePushNotification(
                `📢 ${msgTitle || (isHi ? 'कंपनी की आधिकारिक सूचना' : 'GCap Official Notice')}`,
                msgBody || (isHi ? 'कंपनी की तरफ से नया संदेश आया है। पढ़ने के लिए टैप करें।' : 'New official notice received. Tap to read.'),
                payloadMsg
              );
            }
          }
        }
      }
    });

    return () => {
      unsub();
    };
  }, [currentUser, isMessageForCurrentUser, isHi, triggerDevicePushNotification]);

  // Persistent tracking of read notification IDs (scoped per user + synced with Firebase Firestore)
  const getReadStorageKey = useCallback((uid?: string) => (uid ? `gcap_read_notif_ids_v1_${uid}` : 'gcap_read_notif_ids_v1'), []);

  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => {
    const set = new Set<string>();
    if (typeof window === 'undefined') return set;
    try {
      if (currentUser?.id) {
        const scoped = localStorage.getItem(`gcap_read_notif_ids_v1_${currentUser.id}`);
        if (scoped) {
          JSON.parse(scoped).forEach((id: string) => id && set.add(id));
        } else {
          const legacy = localStorage.getItem('gcap_read_notif_ids_v1');
          if (legacy) JSON.parse(legacy).forEach((id: string) => id && set.add(id));
        }
      }
    } catch {}
    return set;
  });

  const readNotifIdsRef = useRef<Set<string>>(readNotifIds);
  useEffect(() => {
    readNotifIdsRef.current = readNotifIds;
  }, [readNotifIds]);

  const mergeReadIdsIntoState = useCallback(
    (incomingIds: string[]) => {
      if (!Array.isArray(incomingIds) || incomingIds.length === 0) return;
      setReadNotifIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const id of incomingIds) {
          if (id && !next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        if (!changed) return prev;
        try {
          if (currentUser?.id) {
            localStorage.setItem(getReadStorageKey(currentUser.id), JSON.stringify(Array.from(next)));
          }
        } catch {}
        return next;
      });
    },
    [currentUser?.id, getReadStorageKey]
  );

  // Sync read notification IDs from Firebase Firestore & backend on login/reload and in real-time
  useEffect(() => {
    const uid = currentUser?.id;
    if (!uid) return;
    let cancelled = false;

    const localSeed = new Set<string>();
    try {
      const scoped = localStorage.getItem(getReadStorageKey(uid));
      if (scoped) {
        JSON.parse(scoped).forEach((id: string) => id && localSeed.add(id));
      } else {
        const legacy = localStorage.getItem('gcap_read_notif_ids_v1');
        if (legacy) JSON.parse(legacy).forEach((id: string) => id && localSeed.add(id));
      }
    } catch {}

    // Reset state to this user's local storage + dismissed IDs immediately, then hydrate from Firebase
    const dismissedSeed = Array.isArray(currentUser?.dismissedPopupMsgIds) ? currentUser.dismissedPopupMsgIds : [];
    dismissedSeed.forEach((id) => id && localSeed.add(id));
    setReadNotifIds(localSeed);

    apiFetchReadNotifIds(uid).then((remoteIds) => {
      if (cancelled) return;
      if (remoteIds.length > 0) {
        mergeReadIdsIntoState(remoteIds);
      }
      // Also push any local-only read IDs up to Firebase so other browsers/URLs stay in sync
      const localOnly = Array.from(localSeed).filter((id) => !remoteIds.includes(id));
      if (localOnly.length > 0) {
        apiSaveReadNotifIds(uid, Array.from(new Set([...remoteIds, ...localSeed]))).catch(() => {});
      }
    });

    const unsubReadFs = subscribeReadNotificationsFromFirestore(uid, (fsReadIds) => {
      if (!cancelled && Array.isArray(fsReadIds) && fsReadIds.length > 0) {
        mergeReadIdsIntoState(fsReadIds);
      }
    });

    return () => {
      cancelled = true;
      unsubReadFs();
    };
  }, [currentUser?.id, getReadStorageKey, mergeReadIdsIntoState]);

  // Also capture any readByUserIds / dismissedByUserIds coming from server messages into readNotifIds
  useEffect(() => {
    const uid = currentUser?.id;
    if (!uid || !Array.isArray(messages) || messages.length === 0) return;
    const fromMsgs: string[] = [];
    for (const m of messages) {
      if (!m || !m.id) continue;
      if (
        (Array.isArray(m.readByUserIds) && m.readByUserIds.includes(uid)) ||
        (Array.isArray(m.dismissedByUserIds) && m.dismissedByUserIds.includes(uid))
      ) {
        fromMsgs.push(m.id);
      }
    }
    if (fromMsgs.length > 0) {
      mergeReadIdsIntoState(fromMsgs);
    }
  }, [messages, currentUser?.id, mergeReadIdsIntoState]);

  // User-facing visible messages & Admin transaction notification feed
  const userVisibleMessages = useMemo(() => {
    if (currentUser?.role === 'ADMIN') {
      // Admin Notifications: Show pending user deposit & withdrawal transaction alerts
      const adminAlerts: AdminMessage[] = [];

      const pendingDeposits = transactions.filter((t) => t.type === 'DEPOSIT' && t.status === 'PENDING');
      for (const d of pendingDeposits) {
        const notifId = `notif-dep-${d.id}`;
        const isRead = readNotifIds.has(notifId);
        const refStr = d.referenceId || d.note || 'N/A';
        adminAlerts.push({
          id: notifId,
          title: `💰 Deposit Request: ₹${d.amount.toLocaleString()}`,
          titleHi: `💰 डिपॉजिट का नया अनुरोध: ₹${d.amount.toLocaleString()}`,
          content: `User: ${d.userName || d.userId || 'User'} submitted deposit request. Ref/UTR: ${refStr}. Please approve in Admin Panel.`,
          contentHi: `यूज़र ${d.userName || d.userId || 'यूज़र'} ने ₹${d.amount.toLocaleString()} जमा (Deposit) हेतु अनुरोध भेजा है। UTR/संदर्भ: ${refStr}।`,
          createdAt: d.date || new Date().toISOString(),
          timestamp: new Date(d.date || Date.now()).getTime(),
          category: 'ALERT',
          priority: 'URGENT',
          targetType: 'ALL',
          showPopup: false,
          senderName: 'User Transaction System',
          readByUserIds: isRead && currentUser?.id ? [currentUser.id] : [],
        });
      }

      const pendingWithdrawals = transactions.filter((t) => t.type === 'WITHDRAWAL' && t.status === 'PENDING');
      for (const w of pendingWithdrawals) {
        const notifId = `notif-wth-${w.id}`;
        const isRead = readNotifIds.has(notifId);
        const destStr = w.destinationDetails || w.method || w.note || 'UPI/Bank';
        adminAlerts.push({
          id: notifId,
          title: `🏦 Withdrawal Request: ₹${w.amount.toLocaleString()}`,
          titleHi: `🏦 निकासी का नया अनुरोध: ₹${w.amount.toLocaleString()}`,
          content: `User: ${w.userName || w.userId || 'User'} requested withdrawal of ₹${w.amount.toLocaleString()}. Destination: ${destStr}.`,
          contentHi: `यूज़र ${w.userName || w.userId || 'यूज़र'} ने ₹${w.amount.toLocaleString()} निकासी (Withdrawal) का अनुरोध भेजा है। विवरण: ${destStr}।`,
          createdAt: w.date || new Date().toISOString(),
          timestamp: new Date(w.date || Date.now()).getTime(),
          category: 'ALERT',
          priority: 'URGENT',
          targetType: 'ALL',
          showPopup: false,
          senderName: 'User Transaction System',
          readByUserIds: isRead && currentUser?.id ? [currentUser.id] : [],
        });
      }

      // Completed / Approved Transactions (Money In & Money Out History)
      const recentCompleted = transactions
        .filter((t) => (t.type === 'DEPOSIT' || t.type === 'WITHDRAWAL' || (t.type as string) === 'WITHDRAW') && t.status !== 'PENDING')
        .slice(0, 30);
      for (const t of recentCompleted) {
        const notifId = `notif-done-${t.id}`;
        const isRead = readNotifIds.has(notifId);
        const isDep = t.type === 'DEPOSIT';
        const isApprove = t.status === 'APPROVED' || t.status === 'SUCCESS';
        adminAlerts.push({
          id: notifId,
          title: isDep ? `✅ Deposit Credited: ₹${t.amount.toLocaleString('en-IN')}` : `💸 Withdrawal Sent: ₹${t.amount.toLocaleString('en-IN')}`,
          titleHi: isDep ? `✅ पैसा जमा सफल: ₹${t.amount.toLocaleString('en-IN')}` : `💸 निकासी ट्रांसफर सफल: ₹${t.amount.toLocaleString('en-IN')}`,
          content: `User: ${t.userName || t.userPhone || 'User'}. Status: ${isApprove ? 'Approved' : t.status}. Ref: ${t.referenceId || 'N/A'}.`,
          contentHi: `यूज़र: ${t.userName || t.userPhone || 'यूज़र'}। स्थिति: ${isApprove ? 'स्वीकृत/ट्रांसफर' : t.status}। संदर्भ: ${t.referenceId || 'N/A'}।`,
          createdAt: t.date || new Date().toISOString(),
          timestamp: new Date(t.date || Date.now()).getTime(),
          category: 'ALERT',
          priority: 'NORMAL',
          targetType: 'ALL',
          showPopup: false,
          senderName: 'Transaction Ledger',
          readByUserIds: isRead && currentUser?.id ? [currentUser.id] : [],
        });
      }

      return adminAlerts.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }

    const list = dedupeAdminMessages(messages);
    return list
      .filter((m) => {
        if (!currentUser) return false;
        return isMessageForCurrentUser(m);
      })
      .map((m) => {
        if (currentUser && readNotifIds.has(m.id)) {
          return {
            ...m,
            readByUserIds: Array.isArray(m.readByUserIds)
              ? m.readByUserIds.includes(currentUser.id)
                ? m.readByUserIds
                : [...m.readByUserIds, currentUser.id]
              : [currentUser.id],
          };
        }
        return m;
      });
  }, [messages, currentUser, isMessageForCurrentUser, transactions, readNotifIds]);

  const unreadMessagesCount = userVisibleMessages.filter((m) => {
    if (!currentUser) return false;
    if (readNotifIds.has(m.id)) return false;
    if (Array.isArray(currentUser.dismissedPopupMsgIds) && currentUser.dismissedPopupMsgIds.includes(m.id)) return false;
    if (Array.isArray(m.dismissedByUserIds) && m.dismissedByUserIds.includes(currentUser.id)) return false;
    return !(Array.isArray(m.readByUserIds) && m.readByUserIds.includes(currentUser.id));
  }).length;

  // Automatically pop up special Festival & Birthday Auto-Wish messages once per user (strictly for TODAY's IST date)
  useEffect(() => {
    if (!currentUser || currentUser.role === 'ADMIN') return;
    const istToday = getIstTodayInfo();
    const currentYear = istToday.ymd.slice(0, 4);

    // If an open celebration popup belongs to yesterday, close it automatically
    if (activePopupMessageRef.current) {
      const openId = activePopupMessageRef.current.id || '';
      const isOpenFest = openId.startsWith('auto-fest-');
      const isOpenBday = openId.startsWith('auto-bday-');
      if (
        (isOpenFest && openId !== `auto-fest-${istToday.ymd}`) ||
        (isOpenBday && !isUserBirthday(currentUser, istToday.dateKey))
      ) {
        setActivePopupMessage(null);
      } else {
        return;
      }
    }

    const celebMsg = userVisibleMessages.find((m) => {
      if (!m || !m.id) return false;
      const isFestToday = m.id === `auto-fest-${istToday.ymd}`;
      const isBdayToday =
        m.id.startsWith(`auto-bday-${currentYear}-`) &&
        isUserBirthday(currentUser, istToday.dateKey);
      if (!isFestToday && !isBdayToday) return false;
      if (readNotifIds.has(m.id)) return false;
      if (Array.isArray(currentUser.dismissedPopupMsgIds) && currentUser.dismissedPopupMsgIds.includes(m.id)) return false;
      if (Array.isArray(m.dismissedByUserIds) && m.dismissedByUserIds.includes(currentUser.id)) return false;
      if (Array.isArray(m.readByUserIds) && m.readByUserIds.includes(currentUser.id)) return false;
      return true;
    });
    if (celebMsg) {
      setActivePopupMessage(celebMsg);
      playRealtimeChime('info');
    }
  }, [userVisibleMessages, currentUser, readNotifIds]);

  const handleSendAdminMessage = async (msg: Partial<AdminMessage>): Promise<boolean> => {
    try {
      const res = await apiSendAdminMessage({
        ...msg,
        senderName: currentUser?.name || 'GCap Master Admin',
      });
      if (res.success && res.message) {
        setMessages((prev) => dedupeAdminMessages([res.message!, ...prev]));
        showToast(
          isHi ? '📢 संदेश सफलतापूर्वक भेजा गया!' : '📢 Message Broadcasted!',
          isHi ? 'यूज़र्स की स्क्रीन पर तुरंत पॉपअप व नोटिफिकेशन में दिखेगा।' : 'Delivered live to user screens and notification centers.'
        );
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteAdminMessage = async (msgId: string): Promise<boolean> => {
    const res = await apiDeleteAdminMessage(msgId);
    const success = !!res?.success;
    if (success) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      if (activePopupMessage?.id === msgId) {
        setActivePopupMessage(null);
      }
      showToast(
        isHi ? '🗑️ संदेश हटाया गया' : '🗑️ Message Deleted',
        isHi ? 'संदेश सूची से हटा दिया गया है।' : 'Removed from system.'
      );
    }
    return success;
  };

  const handleMarkMessageAsRead = async (msgId: string) => {
    if (currentUser && msgId) {
      const next = new Set(readNotifIdsRef.current);
      next.add(msgId);
      const nextArr = Array.from(next);
      setReadNotifIds(next);
      try {
        localStorage.setItem(getReadStorageKey(currentUser.id), JSON.stringify(nextArr));
      } catch {}

      apiSaveReadNotifIds(currentUser.id, nextArr).catch(() => {});
      if (!msgId.startsWith('notif-')) {
        apiMarkMessageRead(msgId, currentUser.id).catch(() => {});
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                readByUserIds: Array.isArray(m.readByUserIds)
                  ? m.readByUserIds.includes(currentUser.id)
                    ? m.readByUserIds
                    : [...m.readByUserIds, currentUser.id]
                  : [currentUser.id],
              }
            : m
        )
      );
    }
  };

  const handleDismissPopupMessage = async () => {
    if (activePopupMessage) {
      const msgId = activePopupMessage.id;
      handleMarkMessageAsRead(msgId);

      if (currentUser) {
        const currentList = currentUser.dismissedPopupMsgIds || [];
        if (!currentList.includes(msgId)) {
          const updatedList = [...currentList, msgId];
          const updatedUser = { ...currentUser, dismissedPopupMsgIds: updatedList };
          setCurrentUser(updatedUser);
          localStorage.setItem('gcap_current_user', JSON.stringify(updatedUser));
          adminUpdateUserAsync(currentUser.id, { dismissedPopupMsgIds: updatedList }).catch(console.log);
        }
        if (!msgId.startsWith('notif-')) {
          await apiDismissMessage(msgId, currentUser.id);
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  dismissedByUserIds: Array.isArray(m.dismissedByUserIds)
                    ? m.dismissedByUserIds.includes(currentUser.id)
                      ? m.dismissedByUserIds
                      : [...m.dismissedByUserIds, currentUser.id]
                    : [currentUser.id],
                }
              : m
          )
        );
      }
    }
    setActivePopupMessage(null);
  };

  const handleMarkAsReadAndClosePopup = async () => {
    if (activePopupMessage) {
      await handleMarkMessageAsRead(activePopupMessage.id);
      await handleDismissPopupMessage();
    }
  };

  const handleMarkAllMessagesAsRead = async () => {
    if (currentUser) {
      const next = new Set(readNotifIdsRef.current);
      userVisibleMessages.forEach((m) => m?.id && next.add(m.id));
      const nextArr = Array.from(next);
      setReadNotifIds(next);
      try {
        localStorage.setItem(getReadStorageKey(currentUser.id), JSON.stringify(nextArr));
      } catch {}

      apiSaveReadNotifIds(currentUser.id, nextArr).catch(() => {});
      for (const msg of userVisibleMessages) {
        if (msg?.id && !msg.id.startsWith('notif-') && !msg.readByUserIds?.includes(currentUser.id)) {
          apiMarkMessageRead(msg.id, currentUser.id).catch(console.log);
        }
      }
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          readByUserIds: Array.isArray(m.readByUserIds)
            ? m.readByUserIds.includes(currentUser.id)
              ? m.readByUserIds
              : [...m.readByUserIds, currentUser.id]
            : [currentUser.id],
        }))
      );
    }
  };

  const handleUpdateLiveConfig = (newConfig: LiveInterfaceConfig) => {
    saveStoredLiveConfig(newConfig);
    setLiveConfig(newConfig);
    apiSaveLiveConfig(newConfig).catch(console.log);
    showToast(
      isHi ? 'लाइव इन-ऐप OTA अपडेट्स ब्रॉडकास्ट किए गए!' : 'Live In-App OTA Broadcast Sent!',
      isHi
        ? `वर्ज़न ${newConfig.appVersion} के नए इंटरफ़ेस नियम सभी यूज़र्स के पास तुरंत लाइव हो चुके हैं।`
        : `Version ${newConfig.appVersion} changes are now live across all active devices without reinstall.`
    );
  };

  const handleResetLiveConfig = () => {
    const def = resetLiveConfigToDefault();
    setLiveConfig(def);
    apiSaveLiveConfig(def).catch(console.log);
    showToast(
      isHi ? 'डिफ़ॉल्ट लाइव कॉन्फ़िग बहाल हुई' : 'Default Live Config Restored',
      isHi ? 'मूल इंटरफ़ेस व ब्रॉडकास्ट सेटिंग्स रीसेट हो गईं।' : 'Standard live settings restored.'
    );
  };

  // Admin Company Treasury Balance Actions
  const handleAdminAddCompanyBalance = (
    amount: number,
    reason: string,
    reasonHi: string,
    refId?: string
  ) => {
    const { treasury: newTreasury, log } = adminAddCompanyBalance(
      amount,
      reason,
      reasonHi,
      currentUser?.id || 'adm-master',
      refId
    );
    setTreasury(newTreasury);
    setTreasuryLogs((prev) => [log, ...prev]);
    showToast(
      isHi ? 'कंपनी मुख्य बैलेंस बढ़ाया गया!' : 'Company Treasury Credited!',
      isHi
        ? `+${formatINR(amount)} जोड़े गए। वर्तमान मुख्य बैलेंस: ${formatINR(newTreasury.balance)}`
        : `+${formatINR(amount)} added. Current reserve balance: ${formatINR(newTreasury.balance)}`
    );
  };

  const handleAdminDeductCompanyBalance = (
    amount: number,
    reason: string,
    reasonHi: string,
    refId?: string
  ) => {
    const { treasury: newTreasury, log } = adminDeductCompanyBalance(
      amount,
      reason,
      reasonHi,
      currentUser?.id || 'adm-master',
      refId
    );
    setTreasury(newTreasury);
    setTreasuryLogs((prev) => [log, ...prev]);

    if (newTreasury.balance <= DEFAULT_ALERT_THRESHOLD) {
      showToast(
        isHi ? '⚠️ क्रिटिकल अलर्ट: कंपनी बैलेंस कम!' : '⚠️ Critical Alert: Low Treasury Balance!',
        isHi
          ? `कंपनी का बैलेंस ₹${newTreasury.balance.toLocaleString('en-IN')} पर आ गया है (सीमा: ₹5,00,000)। कृपया तुरंत मुख्य बैलेंस बढ़ाएं!`
          : `Treasury dropped to ₹${newTreasury.balance.toLocaleString('en-IN')} (Threshold: ₹500,000). Please replenish immediately!`,
        'info'
      );
    } else {
      showToast(
        isHi ? 'कंपनी मुख्य बैलेंस घटाया गया!' : 'Company Treasury Debited!',
        isHi
          ? `-${formatINR(amount)} घटाए गए। शेष बैलेंस: ${formatINR(newTreasury.balance)}`
          : `-${formatINR(amount)} deducted. Remaining reserve balance: ${formatINR(newTreasury.balance)}`
      );
    }
  };

  const handleQuickAddCompanyBalance = (amount: number) => {
    handleAdminAddCompanyBalance(
      amount,
      'Quick Reserve Top-up by Super Admin',
      'सुपर एडमिन द्वारा त्वरित रिज़र्व टॉप-अप'
    );
  };

  const handleResetTreasury = () => {
    const { treasury: def } = resetTreasuryToDefault();
    setTreasury(def);
    setTreasuryLogs(getStoredTreasuryLogs());
    showToast(
      isHi ? 'कंपनी ट्रेजरी रीसेट हुई' : 'Treasury Reset',
      isHi ? 'कंपनी मुख्य बैलेंस ₹50,00,000 पर बहाल कर दिया गया है।' : 'Company balance reset to ₹5,000,000.'
    );
  };

  const handleConvertAdminFeeGpToRupees = (
    gpAmount: number,
    destination: 'TREASURY' | 'ADMIN_WALLET'
  ) => {
    const actor = currentUser?.name || 'Super Admin';
    const res = convertAdminFeeGpToRupees(gpAmount, 1.0, destination, actor);
    if (!res.success) {
      alert(res.error || (isHi ? 'रूपांतरण विफल।' : 'Conversion failed.'));
      return;
    }
    setTreasury(res.treasury);
    setTreasuryLogs(getStoredTreasuryLogs());
    apiUpdateTreasury(res.treasury).catch(console.log);

    if (destination === 'ADMIN_WALLET' && currentUser) {
      const currentAdminGp = wallet?.gpBalance || 0;
      const updatedAdminWallet: Wallet = {
        ...wallet,
        cashBalance: (wallet?.cashBalance || 0) + res.rupeesAmount,
        gpBalance: currentAdminGp >= gpAmount ? currentAdminGp - gpAmount : currentAdminGp,
      };
      setWallet(updatedAdminWallet);
      setStoredWallet(updatedAdminWallet);
      apiUpdateWallet(updatedAdminWallet, currentUser.id).catch(console.log);
    }

    confetti({ particleCount: 80, spread: 80 });
    showToast(
      isHi ? '💸 शुल्क GP सफलतापूर्वक रुपया में कनवर्ट हुआ!' : '💸 Fee GP Converted to Rupees Successfully!',
      isHi
        ? `${gpAmount.toFixed(2)} GP से ₹${res.rupeesAmount.toLocaleString('en-IN')} रुपया बनाकर ${
            destination === 'ADMIN_WALLET' ? 'एडमिन पर्सनल वॉलेट' : 'कंपनी मुख्य ट्रेजरी'
          } में जोड़ दिया गया है!`
        : `${gpAmount.toFixed(2)} GP converted to ₹${res.rupeesAmount.toLocaleString('en-IN')} and added to ${
            destination === 'ADMIN_WALLET' ? 'Admin Wallet' : 'Company Treasury'
          }!`
    );
  };

  // Admin Plan Actions
  const handleAdminAddPlan = (newPlan: InvestmentPlan) => {
    const updated = addPlan(newPlan);
    setPlans(updated);
    apiSavePlans(updated).catch(console.log);
    showToast(
      isHi ? 'नया प्लान सफलतापूर्वक जोड़ा गया!' : 'New plan created successfully!',
      isHi ? `${newPlan.name} अब निवेशकों के लिए सक्रिय है।` : `${newPlan.name} is now live.`
    );
  };

  const handleAdminUpdatePlan = (updatedPlan: InvestmentPlan) => {
    const updated = updatePlan(updatedPlan);
    setPlans(updated);
    apiSavePlans(updated).catch(console.log);

    // Synchronize 6-hour rate to active platform rules
    if (updatedPlan.id === 'short-term' && typeof updatedPlan.dailyRoiPercent === 'number') {
      const short6h = Math.round((updatedPlan.dailyRoiPercent / 4) * 1000) / 1000;
      const newRules: AppRules = { ...rules, shortTerm6hRate: short6h };
      setRules(newRules);
      saveStoredRules(newRules, true, true);
    } else if (updatedPlan.id === 'long-term' && typeof updatedPlan.dailyRoiPercent === 'number') {
      const long6h = Math.round((updatedPlan.dailyRoiPercent / 4) * 1000) / 1000;
      const newRules: AppRules = { ...rules, longTerm6hRate: long6h };
      setRules(newRules);
      saveStoredRules(newRules, true, true);
    }

    const isNon6hPlan = updatedPlan.id === 'daily-deposit' || updatedPlan.id === 'fixed-deposit';
    showToast(
      isHi ? 'प्लान अपडेट हो गया!' : 'Plan updated successfully!',
      isNon6hPlan
        ? (isHi ? `${updatedPlan.nameHi || updatedPlan.name} का डेटा पूरे सिस्टम में अपडेट हो गया है।` : `${updatedPlan.name} synchronized across all platforms.`)
        : (isHi ? `${updatedPlan.name} का डेटा व 6h रेट पूरे सिस्टम में अपडेट हो गया है।` : `${updatedPlan.name} and 6h rate synchronized across all platforms.`)
    );
  };

  const handleAdminDeletePlan = (planId: string) => {
    const updated = deletePlan(planId);
    setPlans(updated);
    apiSavePlans(updated).catch(console.log);
    showToast(
      isHi ? 'प्लान हटा दिया गया!' : 'Plan deleted!',
      isHi ? 'प्लान को सफलतापूर्वक हटाया गया।' : 'The plan was successfully deleted.'
    );
  };

  const handleAdminResetPlans = () => {
    const defaults = resetPlansToDefault();
    setPlans(defaults);
    apiSavePlans(defaults).catch(console.log);
    showToast(
      isHi ? 'डिफ़ॉल्ट प्लान्स बहाल हुए' : 'Default plans restored',
      isHi ? 'सभी मूल निवेश योजनाएं रीसेट हो गई हैं।' : 'Standard schemes restored.'
    );
  };

  // Admin Transaction Actions
  const handleAdminAddTransaction = (newTxn: Transaction) => {
    const updated = [newTxn, ...transactions];
    setTransactions(updated);
    setStoredTransactions(updated);
    apiAddTransaction(newTxn)
      .then((res) => {
        if (res && res.treasury) {
          setTreasury(res.treasury);
          setStoredTreasury(res.treasury);
        }
      })
      .catch(console.log);

    if (newTxn.status === 'SUCCESS') {
      if (newTxn.type === 'DEPOSIT' || newTxn.type === 'ADMIN_ADD') {
        const deductRes = deductForUserDepositApproval(
          newTxn.amount,
          newTxn.userName || 'Investor User',
          newTxn.referenceId || newTxn.id
        );
        setTreasury(deductRes.treasury);
        setTreasuryLogs(getStoredTreasuryLogs());

        if (currentUser && (currentUser.id === newTxn.userId || (currentUser.phone && newTxn.userPhone && currentUser.phone.includes(newTxn.userPhone.slice(-10))))) {
          const isAdminWallet = currentUser.role === 'ADMIN';
          const updatedWallet: Wallet = isAdminWallet
            ? { ...wallet, cashBalance: (wallet.cashBalance || 0) + newTxn.amount }
            : { ...wallet, cpBalance: (wallet.cpBalance || 0) + newTxn.amount };
          setWallet(updatedWallet);
          setStoredWallet(updatedWallet);
        }
      } else if (newTxn.type === 'WITHDRAW' || newTxn.type === 'ADMIN_DEDUCT') {
        if (currentUser && (currentUser.id === newTxn.userId || (currentUser.phone && newTxn.userPhone && currentUser.phone.includes(newTxn.userPhone.slice(-10))))) {
          const isAdminWallet = currentUser.role === 'ADMIN';
          const nextCp = Math.max(0, (wallet.cpBalance || 0) - newTxn.amount);
          const updatedWallet: Wallet = isAdminWallet
            ? { ...wallet, cashBalance: Math.max(0, (wallet.cashBalance || 0) - newTxn.amount) }
            : {
                ...wallet,
                cpBalance: nextCp,
                earningCpBalance: Math.min(nextCp, Math.max(0, wallet.earningCpBalance ?? 0)),
              };
          setWallet(updatedWallet);
          setStoredWallet(updatedWallet);
        }
      }
    }
    showToast(
      isHi ? 'लेन-देन रिकॉर्ड दर्ज हुआ' : 'Transaction recorded',
      isHi ? `₹${newTxn.amount} का नया रिकॉर्ड जोड़ा गया।` : `Transaction for ₹${newTxn.amount} added.`
    );
  };

  const handleAdminUpdateTransaction = (updatedTxn: Transaction) => {
    const prevTxn = transactions.find((t) => t.id === updatedTxn.id);
    const updated = transactions.map((t) => (t.id === updatedTxn.id ? updatedTxn : t));
    setTransactions(updated);
    setStoredTransactions(updated);

    // Update central database immediately with target user ID
    apiUpdateTransaction(updatedTxn, updatedTxn.userId)
      .then((res) => {
        if (res && res.treasury) {
          setTreasury(res.treasury);
          setStoredTreasury(res.treasury);
        }
      })
      .catch(console.log);

    // Rule Step 1: Deposit Payment Approved -> Admin Company Main Balance INCREASES (+amount)
    if (prevTxn && prevTxn.status === 'PENDING' && (updatedTxn.status === 'APPROVED' || updatedTxn.status === 'APPROVED_PENDING_TRANSFER') && (updatedTxn.type === 'DEPOSIT' || updatedTxn.type === 'ADMIN_ADD')) {
      const depositRes = addForUserDepositApproval(
        updatedTxn.amount,
        updatedTxn.userName || currentUser?.name || 'Investor User',
        updatedTxn.referenceId || updatedTxn.id
      );
      setTreasury(depositRes.treasury);
      setTreasuryLogs(getStoredTreasuryLogs());
      apiUpdateTreasury(depositRes.treasury).catch(console.log);

      try {
        sendWhatsAppAlert(createDepositWhatsAppAlert({ ...updatedTxn, status: 'APPROVED' }, updatedTxn.userName, updatedTxn.userPhone));
      } catch (waErr) {
        console.log('Deposit Approval WhatsApp error:', waErr);
      }

      showToast(
        isHi ? '✅ पेमेंट स्वीकार हुआ (WhatsApp भेजा गया)!' : '✅ Payment Approved & WhatsApp Sent!',
        isHi
          ? `कंपनी मुख्य बैलेंस में +₹${updatedTxn.amount.toLocaleString('en-IN')} जुड़े। यूज़र को व्हाट्सएप संदेश भेजा गया।`
          : `+₹${updatedTxn.amount.toLocaleString('en-IN')} added. WhatsApp alert dispatched to user.`
      );
      return;
    }

    // Rule Step 2: Deposit Funds Transferred -> Admin Balance DECREASES (-amount), User Wallet INCREASES (+amount)
    if (prevTxn && (prevTxn.status === 'APPROVED' || prevTxn.status === 'APPROVED_PENDING_TRANSFER') && updatedTxn.status === 'SUCCESS' && (updatedTxn.type === 'DEPOSIT' || updatedTxn.type === 'ADMIN_ADD')) {
      // 1. Deduct transferred funds from Company Main Balance
      const payoutResult = deductForUserPayout(
        updatedTxn.amount,
        `Deposit Transfer to User: ₹${updatedTxn.amount.toLocaleString('en-IN')} -> ${updatedTxn.userName} (Txn: ${updatedTxn.id})`,
        `यूज़र को डिपॉजिट ट्रांसफर: ₹${updatedTxn.amount.toLocaleString('en-IN')} -> ${updatedTxn.userName} (Txn: ${updatedTxn.id})`,
        updatedTxn.userName || 'Investor'
      );
      setTreasury(payoutResult.treasury);
      setTreasuryLogs(getStoredTreasuryLogs());
      apiUpdateTreasury(payoutResult.treasury).catch(console.log);

      // 2. Credit to target user's CP balance happens atomically via apiUpdateTransaction above
      // Update local wallet if current user session matches
      if (currentUser && (currentUser.id === updatedTxn.userId)) {
        const updatedWallet: Wallet = {
          ...wallet!,
          cpBalance: (wallet?.cpBalance || 0) + updatedTxn.amount,
          pendingDeposits: Math.max(0, (wallet?.pendingDeposits || 0) - updatedTxn.amount),
        };
        setWallet(updatedWallet);
        setStoredWallet(updatedWallet);
      }

      // Voice announcement
      audioAnnouncer.announceDepositApproved({
        userName: updatedTxn.userName,
        amount: updatedTxn.amount,
        language: isHi ? 'hi' : 'en',
      });

      try {
        sendWhatsAppAlert(createDepositWhatsAppAlert({ ...updatedTxn, status: 'SUCCESS' }, updatedTxn.userName, updatedTxn.userPhone));
      } catch (waErr) {
        console.log('Deposit Transfer WhatsApp error:', waErr);
      }

      showToast(
        isHi ? '🚀 यूज़र के CP बैलेंस में फंड ट्रांसफर सफल व WhatsApp भेजा गया!' : '🚀 CP Funds Transferred & WhatsApp Dispatched!',
        isHi
          ? `यूज़र ${updatedTxn.userName} के मुख्य CP बैलेंस में +${formatCP(updatedTxn.amount)} जमा हुए और व्हाट्सएप पुष्टि भेजी गई।`
          : `${formatCP(updatedTxn.amount)} credited directly to user Main CP Balance and WhatsApp alert sent.`
      );
      return;
    }

    // Direct Step 1+2 fallback (If status directly set from PENDING -> SUCCESS)
    if ((!prevTxn || prevTxn.status === 'PENDING') && updatedTxn.status === 'SUCCESS' && (updatedTxn.type === 'DEPOSIT' || updatedTxn.type === 'ADMIN_ADD')) {
      // Direct approval & transfer in 1 step: apiUpdateTransaction credits user CP balance atomically
      if (currentUser && (currentUser.id === updatedTxn.userId)) {
        const updatedWallet: Wallet = {
          ...wallet!,
          cpBalance: (wallet?.cpBalance || 0) + updatedTxn.amount,
          pendingDeposits: Math.max(0, (wallet?.pendingDeposits || 0) - updatedTxn.amount),
        };
        setWallet(updatedWallet);
        setStoredWallet(updatedWallet);
      }

      audioAnnouncer.announceDepositApproved({
        userName: updatedTxn.userName,
        amount: updatedTxn.amount,
        language: isHi ? 'hi' : 'en',
      });

      try {
        sendWhatsAppAlert(createDepositWhatsAppAlert({ ...updatedTxn, status: 'SUCCESS' }, updatedTxn.userName, updatedTxn.userPhone));
      } catch (waErr) {
        console.log('Direct Deposit WhatsApp error:', waErr);
      }

      showToast(
        isHi ? '✅ डिपॉजिट स्वीकृत व CP बैलेंस में जमा (WhatsApp भेजा गया)!' : '✅ Deposit Approved & Credited to CP Balance!',
        isHi
          ? `यूज़र ${updatedTxn.userName} के मुख्य CP बैलेंस में +${formatCP(updatedTxn.amount)} जमा हुए।`
          : `+${formatCP(updatedTxn.amount)} credited directly to Main CP Balance and WhatsApp alert sent.`
      );
      return;
    } 
    
    // Rule: Withdrawal Approval (Step 1: PENDING -> APPROVED)
    else if (prevTxn && prevTxn.status === 'PENDING' && (updatedTxn.status === 'APPROVED' || updatedTxn.status === 'APPROVED_PENDING_TRANSFER') && updatedTxn.type === 'WITHDRAWAL') {
      try {
        sendWhatsAppAlert(createWithdrawalWhatsAppAlert({ ...updatedTxn, status: 'APPROVED' }, updatedTxn.userName, updatedTxn.userPhone));
      } catch (waErr) {
        console.log('Withdrawal Approval WhatsApp error:', waErr);
      }
      showToast(
        isHi ? '✅ निकासी स्वीकृत व WhatsApp भेजा गया!' : '✅ Withdrawal Approved & WhatsApp Dispatched!',
        isHi ? `यूज़र ${updatedTxn.userName} की निकासी स्वीकृत हुई।` : `Withdrawal approved for ${updatedTxn.userName}.`
      );
      return;
    }

    // Rule: Withdrawal Transfer / Success (Step 2 or Direct PENDING -> SUCCESS)
    else if ((!prevTxn || prevTxn.status !== 'SUCCESS') && updatedTxn.status === 'SUCCESS' && updatedTxn.type === 'WITHDRAWAL') {
      const amount = updatedTxn.grossAmount || updatedTxn.amount;
      const payoutResult = deductForUserPayout(
        amount,
        `Withdrawal Approval: ₹${amount.toLocaleString('en-IN')} -> ${updatedTxn.method} (Txn: ${updatedTxn.id})`,
        `निकासी अप्रूवल: ₹${amount.toLocaleString('en-IN')} -> ${updatedTxn.method} (Txn: ${updatedTxn.id})`,
        updatedTxn.userName || 'Investor'
      );
      setTreasury(payoutResult.treasury);
      setTreasuryLogs(getStoredTreasuryLogs());
      apiUpdateTreasury(payoutResult.treasury).catch(console.log);

      // Voice announcement for withdrawal approval
      audioAnnouncer.announceWithdrawalApproved({
        userName: updatedTxn.userName,
        amount: updatedTxn.amount,
        language: isHi ? 'hi' : 'en',
      });

      // Automatically send official withdrawal payout WhatsApp receipt to the user
      try {
        const userPayoutAlert = createWithdrawalWhatsAppAlert(
          {
            ...updatedTxn,
            status: 'SUCCESS',
          },
          updatedTxn.userName,
          updatedTxn.userPhone
        );
        sendWhatsAppAlert(userPayoutAlert);
      } catch (waErr) {
        console.log('Auto WhatsApp payout alert error:', waErr);
      }

      showToast(
        isHi ? '✅ निकासी ट्रांसफर सफल व WhatsApp वाउचर भेजा गया!' : '✅ Withdrawal Transferred & WhatsApp Voucher Dispatched!',
        isHi
          ? `यूज़र ${updatedTxn.userName} की ₹${amount.toLocaleString('en-IN')} की निकासी ट्रांसफर हुई और व्हाट्सएप वाउचर भेजा गया।`
          : `Withdrawal for ₹${amount.toLocaleString('en-IN')} transferred and WhatsApp voucher dispatched.`
      );
      return;
    } 
    
    // Rule: Rejection Handling
    else if (prevTxn && prevTxn.status === 'PENDING' && updatedTxn.status === 'REJECTED') {
      if (updatedTxn.type === 'WITHDRAWAL') {
        const refundAmount = updatedTxn.grossAmount || updatedTxn.amount;
        const source = updatedTxn.withdrawalSource || 'EARNING';

        // Refund in DB is already handled atomically by apiUpdateTransaction above
        if (currentUser && (currentUser.id === updatedTxn.userId)) {
          const updatedWallet = { ...wallet! };
          if (source === 'ROYALTY') {
            updatedWallet.royaltyCpBalance = (wallet?.royaltyCpBalance || 0) + refundAmount;
          } else if (source === 'EARNING') {
            updatedWallet.cpBalance = (wallet?.cpBalance || 0) + refundAmount;
            updatedWallet.earningCpBalance = (wallet?.earningCpBalance || 0) + refundAmount;
          } else {
            updatedWallet.cpBalance = (wallet?.cpBalance || 0) + refundAmount;
          }
          setWallet(updatedWallet);
          setStoredWallet(updatedWallet);
        }
        
        showToast(
          isHi ? '❌ निकासी अस्वीकृत (रिफंड)' : '❌ Withdrawal Rejected (Refunded)',
          isHi ? 'निकासी अनुरोध अस्वीकृत किया गया और राशि वापस यूज़र CP बैलेंस में जोड़ दी गई।' : 'Withdrawal request rejected and amount refunded to user CP balance.',
          'info'
        );
      } else if (updatedTxn.type === 'DEPOSIT') {
        // Pending deduction in DB is handled atomically by apiUpdateTransaction above
        if (currentUser && (currentUser.id === updatedTxn.userId)) {
          const updatedWallet = {
            ...wallet!,
            pendingDeposits: Math.max(0, (wallet?.pendingDeposits || 0) - updatedTxn.amount),
          };
          setWallet(updatedWallet);
          setStoredWallet(updatedWallet);
        }
        showToast(
          isHi ? '❌ डिपॉजिट अस्वीकृत' : '❌ Deposit Rejected',
          isHi ? 'डिपॉजिट अनुरोध अस्वीकृत किया गया।' : 'Deposit request has been marked rejected.',
          'info'
        );
      }
      return;
    }

    showToast(
      isHi ? 'लेन-देन रिकॉर्ड अपडेट हुआ' : 'Transaction record updated',
      isHi ? `स्थिति: ${updatedTxn.status}` : `Status: ${updatedTxn.status}`
    );
  };

  const handleAdminDeleteTransaction = (txnId: string) => {
    const updated = transactions.filter((t) => t.id !== txnId);
    setTransactions(updated);
    setStoredTransactions(updated);
    apiDeleteTransaction(txnId).catch(console.log);
    showToast(
      isHi ? 'लेन-देन रिकॉर्ड हटाया गया' : 'Record deleted',
      isHi ? 'लेन-देन इतिहास से हटाया गया।' : 'Transaction removed from ledger.'
    );
  };

  // Backup & Restore Handlers
  const handleRunMidnightBackupNow = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const newSnapshot = createBackupSnapshot(
      getCurrentSystemPayload(),
      'MIDNIGHT_AUTO',
      todayStr,
      `12:00 AM Midnight Auto-Backup (${todayStr})`,
      `रात 12:00 बजे का ऑटोमैटिक बैकअप (${todayStr})`,
      'Admin triggered 12:00 AM Midnight Auto-Backup engine manually.'
    );
    setBackups(getStoredBackups());
    showToast(
      isHi ? '🌙 12:00 AM बैकअप तुरंत निष्पादित हुआ!' : '🌙 Midnight Auto-Backup Executed!',
      isHi
        ? `दिनांक ${newSnapshot.backupDate} का संपूर्ण डेटा स्नैपशॉट सुरक्षित कर लिया गया है।`
        : `Complete platform state snapshot for ${newSnapshot.backupDate} has been saved.`
    );
  };

  const handleCreateManualSnapshot = (customDate?: string, note?: string) => {
    const targetDate = customDate || new Date().toISOString().split('T')[0];
    const newSnapshot = createBackupSnapshot(
      getCurrentSystemPayload(),
      'ADMIN_MANUAL',
      targetDate,
      `Admin Manual Snapshot (${targetDate})`,
      `एडमिन मैनुअल स्नैपशॉट (${targetDate})`,
      note || 'Manual dated checkpoint created by Super Admin.'
    );
    setBackups(getStoredBackups());
    showToast(
      isHi ? 'नया स्नैपशॉट सफलतापूर्वक दर्ज!' : 'Snapshot Created Successfully!',
      isHi
        ? `दिनांक ${newSnapshot.backupDate} का बैकअप सुरक्षित हो गया।`
        : `Snapshot for ${newSnapshot.backupDate} saved.`
    );
  };

  const handleRestoreBackup = (backupToRestore: BackupRecord) => {
    const success = restoreBackup(backupToRestore);
    if (success) {
      // Synchronize all live React states with the restored payload
      const p = backupToRestore.payload;
      setWallet(p.wallet);
      setInvestments(p.investments);
      setTransactions(p.transactions);
      setPlans(p.plans);
      setRules(p.rules);
      setTreasury(p.treasury);
      setTreasuryLogs(p.treasuryLogs);

      showToast(
        isHi ? 'प्रोजेक्ट डेटा सफलतापूर्वक रिस्टोर हुआ!' : 'System Restored Successfully!',
        isHi
          ? `दिनांक ${backupToRestore.backupDate} की स्थिति बहाल कर दी गई है (कंपनी मुख्य बैलेंस: ${formatINR(p.treasury?.balance || 0)})`
          : `System restored to snapshot of ${backupToRestore.backupDate} (Company Treasury: ${formatINR(p.treasury?.balance || 0)})`
      );
    } else {
      showToast(
        isHi ? 'रिस्टोर विफल रहा' : 'Restore Failed',
        isHi ? 'डेटा पार्सिंग में त्रुटि हुई।' : 'An error occurred while parsing the backup payload.',
        'info'
      );
    }
  };

  const handleDeleteBackup = (backupId: string) => {
    const updated = deleteBackup(backupId);
    setBackups(updated);
    showToast(
      isHi ? 'बैकअप रिकॉर्ड हटाया गया' : 'Backup Deleted',
      isHi ? 'चयनित बैकअप स्नैपशॉट हटा दिया गया।' : 'The selected backup snapshot has been removed.'
    );
  };

  // Modals state
  const [isSuspendedModalOpen, setIsSuspendedModalOpen] = useState<boolean>(false);
  const [suspendedActionTitle, setSuspendedActionTitle] = useState<string>('');

  const checkSuspendedAction = useCallback((actionFn: () => void, actionTitle?: string) => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      if (actionTitle) setSuspendedActionTitle(actionTitle);
      setIsSuspendedModalOpen(true);
      return false;
    }
    actionFn();
    return true;
  }, [currentUser]);

  const [isDepositOpen, setIsDepositOpen] = useState<boolean>(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState<boolean>(false);
  const [isSwapOpen, setIsSwapOpen] = useState<boolean>(false);
  const [swapDirection, setSwapDirection] = useState<'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH'>('CP_TO_GP');
  const openSwapModal = (dir: 'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH' = 'CP_TO_GP') =>
    checkSuspendedAction(() => {
      setSwapDirection(dir);
      setIsSwapOpen(true);
    }, isHi ? 'जीपी स्वैप (GP Swap)' : 'GP Swap');
  const [isInvestOpen, setIsInvestOpen] = useState<boolean>(false);
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [isReferralOpen, setIsReferralOpen] = useState<boolean>(false);
  const [isGuidesOpen, setIsGuidesOpen] = useState<boolean>(false);
  const [initialGuide, setInitialGuide] = useState<'SHORT_TERM' | 'LONG_TERM' | 'TDS_REFUND'>('SHORT_TERM');

  const handleOpenGuides = (guide: 'SHORT_TERM' | 'LONG_TERM' | 'TDS_REFUND' = 'SHORT_TERM') => {
    setInitialGuide(guide);
    setIsGuidesOpen(true);
  };
  const [selectedPlan, setSelectedPlan] = useState<InvestmentPlan | null>(null);
  const [initialInvestAmount, setInitialInvestAmount] = useState<number>(5000);

  // Voucher Modal state
  const [selectedVoucherTxn, setSelectedVoucherTxn] = useState<Transaction | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState<boolean>(false);
  const [isGpTransferOpen, setIsGpTransferOpen] = useState<boolean>(false);
  const [isYouTubeStudioOpen, setIsYouTubeStudioOpen] = useState<boolean>(false);

  const handleExecuteGpTransfer = (recipientLoginIdOrPhone: string, amount: number): boolean => {
    if (!currentUser) return false;
    if (currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'जीपी ट्रांसफर' : 'GP Transfer');
      setIsSuspendedModalOpen(true);
      return false;
    }
    const cleanInput = recipientLoginIdOrPhone.trim();
    if (!cleanInput) {
      alert(isHi ? 'कृपया प्राप्तकर्ता की आईडी या फोन नंबर दर्ज करें।' : 'Please enter recipient ID or phone.');
      return false;
    }

    const allUsersList = getAllUsers();
    const { user: recipient } = findUserAndAllAliases(cleanInput, allUsersList);

    if (!recipient) {
      alert(isHi ? `प्राप्तकर्ता यूज़र (${recipientLoginIdOrPhone}) नहीं मिला। कृपया सही ID या मोबाइल नंबर दर्ज करें।` : `Recipient user (${recipientLoginIdOrPhone}) not found. Please check ID or mobile number.`);
      return false;
    }

    if (recipient.id === currentUser.id || recipient.loginId.toLowerCase() === currentUser.loginId.toLowerCase()) {
      alert(isHi ? 'आप स्वयं को GP ट्रांसफर नहीं कर सकते।' : 'You cannot transfer GP to yourself.');
      return false;
    }

    const fee = amount * 0.02; // 2% admin fee
    const totalDeducted = amount + fee;

    if ((wallet.gpBalance || 0) < totalDeducted) {
      alert(isHi ? `अपर्याप्त GP बैलेंस। (कुल आवश्यक: ${totalDeducted.toFixed(2)} GP, जिसमें 2% एडमिन चार्ज शामिल है)` : `Insufficient GP balance (Total required: ${totalDeducted.toFixed(2)} GP including 2% admin fee).`);
      return false; // Transfer failed -> 0 GP deducted from sender
    }

    try {
      const state = getCachedFirestoreState();

      // Find Admin User for 2% Admin Fee Credit directly into Admin Personal Wallet
      const adminUser = allUsersList.find(u => u.role === 'ADMIN' || u.loginId === 'admin') || (currentUser.role === 'ADMIN' ? currentUser : null);

      // 1. Updated Sender Wallet
      let senderGpBalance = (wallet.gpBalance || 0) - totalDeducted;
      if (adminUser && adminUser.id === currentUser.id) {
        // If Admin is sender, fee returns to Admin personal wallet
        senderGpBalance += fee;
      }
      const updatedSenderWallet: Wallet = {
        ...wallet,
        gpBalance: Math.max(0, senderGpBalance),
      };

      // 2. Updated Recipient Wallet
      const recipientStoredWallet = getWalletForUser(recipient.id, state?.wallets || {}, allUsersList);
      const updatedRecipientWallet: Wallet = {
        ...recipientStoredWallet,
        gpBalance: (recipientStoredWallet.gpBalance || 0) + amount,
      };

      // 3. Updated Admin Personal Wallet (if sender is not Admin)
      let updatedAdminWallet: Wallet | null = null;
      if (adminUser && adminUser.id !== currentUser.id) {
        const adminStoredWallet = getWalletForUser(adminUser.id, state?.wallets || {}, allUsersList);
        updatedAdminWallet = {
          ...adminStoredWallet,
          gpBalance: (adminStoredWallet.gpBalance || 0) + fee,
        };
      }

      // Apply Local State & Persist to Database API
      setWallet(updatedSenderWallet);
      setStoredWallet(updatedSenderWallet);

      apiUpdateWallet(updatedSenderWallet, currentUser.id).catch(console.log);
      apiUpdateWallet(updatedRecipientWallet, recipient.id).catch(console.log);
      if (adminUser && updatedAdminWallet) {
        apiUpdateWallet(updatedAdminWallet, adminUser.id).catch(console.log);
      }

      // Update Firestore Cache
      const cacheWallets: Record<string, Wallet> = {
        ...(state?.wallets || {}),
        [currentUser.id]: updatedSenderWallet,
        [currentUser.loginId]: updatedSenderWallet,
        [recipient.id]: updatedRecipientWallet,
        [recipient.loginId]: updatedRecipientWallet,
      };
      if (adminUser && updatedAdminWallet) {
        cacheWallets[adminUser.id] = updatedAdminWallet;
        cacheWallets[adminUser.loginId] = updatedAdminWallet;
      }
      updateFirestoreBridgeCache({ wallets: cacheWallets });

      // Transactions Recording
      const senderTxn: Transaction = {
        id: `txn-p2p-send-${Date.now()}`,
        userId: currentUser.id,
        userLoginId: currentUser.loginId,
        userName: currentUser.name,
        userPhone: currentUser.phone || '',
        type: 'TRANSFER',
        amount: amount,
        gpEarned: amount,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        referenceId: 'GPTRX' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Transferred ${amount} GP to ${recipient.name} (${recipient.loginId}). Admin Fee: ${fee.toFixed(2)} GP (2%)`,
        noteHi: `${amount} GP ${recipient.name} (${recipient.loginId}) को ट्रांसफर किया गया। एडमिन चार्ज: ${fee.toFixed(2)} GP`,
        adminFeeAmount: fee,
        adminFeePercent: 2,
      };

      const recipientTxn: Transaction = {
        id: `txn-p2p-recv-${Date.now()}`,
        userId: recipient.id,
        userLoginId: recipient.loginId,
        userName: recipient.name,
        userPhone: recipient.phone || '',
        type: 'TRANSFER',
        amount: amount,
        gpEarned: amount,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        referenceId: senderTxn.referenceId,
        note: `Received ${amount} GP from ${currentUser.name} (${currentUser.loginId})`,
        noteHi: `${currentUser.name} (${currentUser.loginId}) से ${amount} GP प्राप्त हुए`,
      };

      const updatedTxns = [senderTxn, recipientTxn, ...transactions];
      setTransactions(updatedTxns);
      setStoredTransactions(updatedTxns);

      apiCreateTransaction(senderTxn, currentUser.id, updatedSenderWallet).catch(console.log);
      apiCreateTransaction(recipientTxn, recipient.id, updatedRecipientWallet).catch(console.log);

      // Create Admin Fee Transaction Record if Admin is separate
      if (adminUser && updatedAdminWallet) {
        const adminFeeTxn: Transaction = {
          id: `txn-admin-fee-${Date.now()}`,
          userId: adminUser.id,
          userLoginId: adminUser.loginId,
          userName: adminUser.name || 'Admin',
          type: 'TRANSFER',
          amount: fee,
          date: new Date().toISOString(),
          timestamp: Date.now(),
          status: 'SUCCESS',
          referenceId: senderTxn.referenceId,
          note: `Received 2% Admin Fee (${fee.toFixed(2)} GP) from P2P Transfer (${currentUser.loginId} ➔ ${recipient.loginId})`,
          noteHi: `P2P ट्रांसफर (${currentUser.loginId} ➔ ${recipient.loginId}) से 2% एडमिन चार्ज (${fee.toFixed(2)} GP) पर्सनल वॉलेट में प्राप्त हुआ`,
        };
        apiCreateTransaction(adminFeeTxn, adminUser.id, updatedAdminWallet).catch(console.log);
      }

      // Also log Fee GP collection in Treasury Ledger
      addAdminFeeGp(
        fee,
        `P2P GP Transfer Fee (2%) from ${currentUser.loginId} to ${recipient.loginId}`,
        `P2P GP ट्रांसफर शुल्क (2%) - ${currentUser.loginId} ➔ ${recipient.loginId}`,
        currentUser.name || 'System'
      );
      setTreasury(getStoredTreasury());
      setTreasuryLogs(getStoredTreasuryLogs());

      confetti({ particleCount: 70, spread: 70 });
      showToast(
        isHi ? '✅ GP सफलतापूर्वक ट्रांसफर हुआ!' : '✅ GP Transferred Successfully!',
        isHi
          ? `${amount} GP ${recipient.name} को भेजे गए। 2% एडमिन चार्ज (${fee.toFixed(2)} GP) एडमिन पर्सनल वॉलेट में जमा हुआ।`
          : `${amount} GP sent to ${recipient.name}. 2% fee (${fee.toFixed(2)} GP) credited to Admin Personal Wallet.`
      );

      return true;
    } catch (err) {
      console.log('GP Transfer Error:', err);
      alert(isHi ? 'GP ट्रांसफर के दौरान त्रुटि हुई। कोई GP नहीं काटा गया।' : 'An error occurred during GP transfer. No GP was deducted.');
      return false; // Error -> 0 GP deducted
    }
  };

  // Simulation state
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ title: string; desc: string; type: 'success' | 'info' } | null>(null);

  const showToast = (title: string, desc: string, type: 'success' | 'info' = 'success') => {
    setToastMessage({ title, desc, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Real-time Event Listener for instant Audio Chime & Admin Live Notifications:
  // "Admin ko sirf paisa jana aur nikalne ka notification aya. Jaise koi Paisa dale ya peisa niklane ka request dale. Matlab ki sirf transition ka hi"
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = subscribeToRealtimeEvents((_event) => {
      // Handled cleanly by transaction watcher state reconciliation
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser?.id, currentUser?.role, isHi, triggerDevicePushNotification]);

  const handleLogout = () => {
    const uid = impersonatedByAdmin?.id || currentUser?.id;
    setImpersonatedByAdmin(null);
    logoutUser(uid);
    try {
      localStorage.removeItem('gcap_last_active_ts');
      sessionStorage.removeItem(AUTH_USER_KEY);
    } catch {}
    setCurrentUser(null);
    onLoggedOut();
  };

  const handleOpenUserPanel = useCallback((targetUser: UserProfile) => {
    if (!targetUser || !targetUser.id) return;
    const adminSource = impersonatedByAdmin || (currentUser?.role === 'ADMIN' ? currentUser : null);
    if (!adminSource) return;

    setImpersonatedByAdmin(adminSource);

    // Immediately compute target user's wallet & filter investments/transactions with strict matching
    const allStoredInvs = normalizeInvestmentsList(getStoredInvestments());
    const sourceInvs = allStoredInvs.length >= investments.length ? allStoredInvs : investments;
    const targetInvs = filterUserInvestments(sourceInvs, targetUser);
    setRawInvestments(targetInvs);

    const allStoredTxns = getStoredTransactions();
    const sourceTxns = allStoredTxns.length >= transactions.length ? allStoredTxns : transactions;
    const targetTxns = sourceTxns.filter((t) => t && doesRecordBelongToUser(targetUser, t));
    setTransactions(targetTxns);

    let cachedBaseWallet: Partial<Wallet> | null = null;
    try {
      const phoneDigits = String(targetUser.phone || '').replace(/[^0-9]/g, '');
      const phone10 = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits;
      const aliasKeys = [targetUser.id, targetUser.loginId, phone10].filter(Boolean) as string[];
      for (const k of aliasKeys) {
        const raw = localStorage.getItem(`inv_portal_wallet_${k}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            cachedBaseWallet = parsed;
            break;
          }
        }
      }
    } catch {}

    const targetWallet = reconcileUserWallet(targetUser, cachedBaseWallet, targetInvs, targetTxns);
    setWallet(targetWallet);
    setStoredWallet(targetWallet, targetUser.id);

    setAdminViewMode('INVESTOR_VIEW');
    setDesktopTab('dashboard');
    setMobileTab('dashboard');
    setCurrentUser(targetUser);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showToast(
      isHi ? `🚀 ${targetUser.name} का पैनल खुल गया` : `🚀 Opened ${targetUser.name}'s Panel`,
      isHi
        ? `आप अभी ${targetUser.name} (${targetUser.loginId}) का यूज़र डैशबोर्ड देख रहे हैं।`
        : `Now viewing ${targetUser.name} (${targetUser.loginId}) user dashboard.`
    );
  }, [impersonatedByAdmin, currentUser, investments, transactions, isHi]);

  const handleReturnToAdminPanel = useCallback(() => {
    if (!impersonatedByAdmin) return;
    const adminUser = impersonatedByAdmin;
    setImpersonatedByAdmin(null);
    setCurrentUser(adminUser);
    setAdminViewMode('ADMIN_HUB');
    setAdminMobileTab('USERS');
    setWallet(getStoredWallet(adminUser.id));
    setRawInvestments(normalizeInvestmentsList(getStoredInvestments()));
    setTransactions(getStoredTransactions());
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    showToast(
      isHi ? '🛡️ एडमिन पैनल पर वापस आ गए' : '🛡️ Returned to Admin Panel',
      isHi ? 'एडमिन कंट्रोल हब फिर से सक्रिय है।' : 'Admin Control Hub is active again.'
    );
  }, [impersonatedByAdmin, isHi]);

  const handleGoHome = useCallback(() => {
    setDesktopTab('dashboard');
    setMobileTab('dashboard');
    setAdminMobileTab('OVERVIEW');
    setAdminViewMode('INVESTOR_VIEW');
    setIsDepositOpen(false);
    setIsWithdrawOpen(false);
    setIsSwapOpen(false);
    setIsInvestOpen(false);
    setIsRulesOpen(false);
    setIsReferralOpen(false);
    setIsProfileOpen(false);
    setIsMenuDrawerOpen(false);
    setIsNotificationsOpen(false);
    setIsAgreementOpen(false);
    setIsUserManualOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // =========================================================================
  // USER REQUIREMENT: AUTO-LOGOUT AFTER 3 MINUTES OF INACTIVITY
  // (If user does not interact with the app for 3 minutes, automatically log out)
  // =========================================================================
  useEffect(() => {
    if (!currentUser) return;

    const INACTIVITY_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes
    let timerId: ReturnType<typeof setTimeout>;

    const updateLastActive = () => {
      try {
        localStorage.setItem('gcap_last_active_ts', String(Date.now()));
      } catch {}
    };

    const triggerAutoLogout = () => {
      const uid = currentUser?.id;
      logoutUser(uid);
      setCurrentUser(null);
      try {
        localStorage.removeItem('gcap_last_active_ts');
        sessionStorage.removeItem(AUTH_USER_KEY);
      } catch {}
      showToast(
        isHi ? '⏳ 3 मिनट की निष्क्रियता के कारण स्वतः लॉगआउट' : '⏳ Auto Logged Out (3m Inactivity)',
        isHi
          ? '3 मिनट तक कोई गतिविधि न होने या ऐप बंद/बैकग्राउंड में रहने के कारण सुरक्षा कारणों से आपका खाता स्वतः लॉगआउट हो गया है।'
          : 'Your session has ended automatically due to 3 minutes of inactivity.'
      );
      if (onSessionExpired) {
        onSessionExpired();
      } else {
        onLoggedOut();
      }
    };

    const checkInactivity = () => {
      const lastTsRaw = localStorage.getItem('gcap_last_active_ts');
      const lastTs = lastTsRaw ? parseInt(lastTsRaw, 10) : Date.now();
      const elapsed = Date.now() - lastTs;
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        triggerAutoLogout();
      } else {
        clearTimeout(timerId);
        const remaining = INACTIVITY_TIMEOUT_MS - elapsed;
        timerId = setTimeout(triggerAutoLogout, Math.max(1000, remaining));
      }
    };

    const handleUserInteraction = () => {
      updateLastActive();
      clearTimeout(timerId);
      timerId = setTimeout(triggerAutoLogout, INACTIVITY_TIMEOUT_MS);
    };

    // Initial checks
    const lastTsRaw = localStorage.getItem('gcap_last_active_ts');
    if (lastTsRaw) {
      const elapsed = Date.now() - parseInt(lastTsRaw, 10);
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        triggerAutoLogout();
        return;
      }
    }
    updateLastActive();
    checkInactivity();

    const activityEvents = ['touchstart', 'click', 'keydown', 'pointerdown'];

    activityEvents.forEach((ev) => {
      window.addEventListener(ev, handleUserInteraction, { passive: true });
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      } else {
        updateLastActive();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearTimeout(timerId);
      activityEvents.forEach((ev) => {
        window.removeEventListener(ev, handleUserInteraction);
      });
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [currentUser, isHi]);

  // =========================================================================
  // REAL-TIME USER PRESENCE (Heartbeat, Activity & Instant Offline Beacon)
  // =========================================================================
  useEffect(() => {
    if (!currentUser?.id) return;

    // Send heartbeat immediately on load/login
    sendUserHeartbeat(currentUser.id);

    // Heartbeat every 60 seconds when visible to keep Online status active without triggering rate limits
    const hbInterval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        sendUserHeartbeat(currentUser.id);
      }
    }, 60000);

    let lastActivityPing = Date.now();
    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastActivityPing > 45000) {
        lastActivityPing = now;
        sendUserHeartbeat(currentUser.id);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendUserHeartbeat(currentUser.id);
      }
    };

    const sendOfflineBeacon = () => {
      try {
        if (navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify({ userId: currentUser.id })], { type: 'application/json' });
          navigator.sendBeacon('/api/auth/offline', blob);
        } else {
          fetch('/api/auth/offline', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id }),
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Ignore beacon errors
      }
    };

    const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((ev) => {
      window.addEventListener(ev, handleUserActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', sendOfflineBeacon);

    return () => {
      clearInterval(hbInterval);
      activityEvents.forEach((ev) => {
        window.removeEventListener(ev, handleUserActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', sendOfflineBeacon);
    };
  }, [currentUser?.id]);

  // Save changes to localStorage
  useEffect(() => {
    setStoredWallet(wallet);
  }, [wallet]);

  useEffect(() => {
    setStoredInvestments(investments);
  }, [investments]);

  useEffect(() => {
    setStoredTransactions(transactions);
  }, [transactions]);

  // Derived metrics
  const userOwnedInvestments = useMemo(
    () => (currentUser ? filterUserInvestments(investments, currentUser) : investments),
    [investments, currentUser]
  );
  const activeInvestmentsList = investments.filter((i) => i.status === 'ACTIVE');
  const unclaimedReturnsTotal = investments.reduce((acc, curr) => acc + (curr.unclaimedEarnings || 0), 0);
  const dailyProjectedTotal = activeInvestmentsList.reduce((acc, curr) => acc + curr.dailyReturnAmount, 0);

  // Handlers
  const handleDepositSuccess = (amount: number, method: string, referenceId: string) => {
    if (!wallet) return;
    // Deposit Rule 1 & 2:
    // Amount is submitted to company account and held in pending state until admin approves
    const updatedWallet: Wallet = {
      ...wallet,
      pendingDeposits: (wallet.pendingDeposits || 0) + amount,
    };
    const newTx: Transaction = {
      id: `txn-${Date.now()}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'DEPOSIT',
      amount,
      date: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'PENDING',
      method,
      referenceId,
      note: `Deposit of ${formatINR(amount)} to Company A/C (UTR: ${referenceId}) [Wait for approval]`,
      noteHi: `कंपनी खाते में ${formatINR(amount)} जमा (UTR: ${referenceId}) [एडमिन अप्रूवल की प्रतीक्षा]`,
    };

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    const updatedTxns = [newTx, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiCreateTransaction(newTx, currentUser.id, updatedWallet).catch(console.log);
      apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
    }

    // Trigger Personalized Audio Voice Announcement (plays in background)
    audioAnnouncer.announceDeposit({
      userName: currentUser?.name || 'Investor',
      amount: amount,
      language: isHi ? 'hi' : 'en',
    });

    showToast(
      isHi ? '⏳ जमा अनुरोध दर्ज (Wait for approval)' : '⏳ Deposit Submitted for Approval',
      isHi
        ? `₹${amount.toLocaleString('en-IN')} (${formatCP(amount)}) का अनुरोध दर्ज हुआ (UTR: ${referenceId})। एडमिन अप्रूवल के बाद यह राशि सीधे आपके मुख्य CP बैलेंस में क्रेडिट होगी।`
        : `Deposit of ₹${amount.toLocaleString('en-IN')} (${formatCP(amount)}) (UTR: ${referenceId}) is awaiting admin verification. Funds will credit directly to your Main CP Balance upon approval.`
    );
  };

  // Deposit Rule 3 & 4:
  // User can swap CP <-> GP (GP is strictly for plan work) or convert collected plan GP -> CP for withdrawal
  const handleSwapSuccess = (
    swapAmount: number,
    gpAmount: number,
    direction: 'CASH_TO_GP' | 'CP_TO_GP' | 'GP_TO_CP' | 'GP_TO_CASH' = 'CP_TO_GP',
    gpSource: 'EARNING' | 'ROYALTY' = 'EARNING'
  ) => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'जीपी स्वैप (GP Swap)' : 'GP Swap');
      setIsSuspendedModalOpen(true);
      return;
    }
    if (!wallet) return;
    
    let updatedWallet: Wallet;
    let newTx: Transaction;

    const gpRate = rules?.gpRatePerRupee && rules?.gpRatePerRupee > 0 ? rules?.gpRatePerRupee : 0.98;
    const gpToCpRate = rules?.gpToCpRate && rules?.gpToCpRate > 0 ? rules?.gpToCpRate : 1;
    let finalGpAmount = 0;

    if (direction === 'GP_TO_CP') {
      const availPlanGp = gpSource === 'ROYALTY' ? (wallet.royaltyEarned || 0) : (wallet.totalEarned || 0);
      if (gpAmount <= 0 || gpAmount > availPlanGp) return;
      const cpCredited = swapAmount > 0 ? Math.round(swapAmount * 100) / 100 : Math.round(gpAmount * gpToCpRate * 100) / 100;
      finalGpAmount = gpAmount;

      const actionTs = Date.now();
      updatedWallet = {
        ...wallet,
        totalEarned: gpSource === 'EARNING'
          ? Math.max(0, Math.round(((wallet.totalEarned || 0) - gpAmount) * 100) / 100)
          : (wallet.totalEarned || 0),
        royaltyEarned: gpSource === 'ROYALTY'
          ? Math.max(0, Math.round(((wallet.royaltyEarned || 0) - gpAmount) * 100) / 100)
          : (wallet.royaltyEarned || 0),
        cpBalance: gpSource === 'EARNING'
          ? Math.round(((wallet.cpBalance || 0) + cpCredited) * 100) / 100
          : (wallet.cpBalance || 0),
        earningCpBalance: gpSource === 'EARNING'
          ? Math.round(((wallet.earningCpBalance || 0) + cpCredited) * 100) / 100
          : (wallet.earningCpBalance || 0),
        royaltyCpBalance: gpSource === 'ROYALTY'
          ? Math.round(((wallet.royaltyCpBalance || 0) + cpCredited) * 100) / 100
          : (wallet.royaltyCpBalance || 0),
        updatedAt: actionTs,
        cpUpdatedAt: actionTs,
      };

      newTx = {
        id: `txn-gp-cp-${Date.now()}`,
        userId: currentUser?.id,
        userLoginId: currentUser?.loginId,
        userName: currentUser?.name || 'Investor User',
        userPhone: currentUser?.phone || '',
        type: 'SWAP_GP_TO_CP',
        amount: cpCredited,
        grossAmount: gpAmount,
        gpEarned: -gpAmount,
        exchangeRate: gpToCpRate,
        withdrawalSource: gpSource,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        method: gpSource === 'ROYALTY' ? 'Royalty GP to CP Swap' : 'Plan GP to CP Swap',
        referenceId: 'CP' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Converted ${formatGP(gpAmount)} (${gpSource === 'ROYALTY' ? 'Royalty' : 'Plan Earning'}) to ${formatCP(cpCredited)} (@ 1 GP = ${gpToCpRate} CP)`,
        noteHi: `${formatGP(gpAmount)} (${gpSource === 'ROYALTY' ? 'रॉयल्टी' : 'प्लान अर्निंग'}) को ${formatCP(cpCredited)} में बदला (दर: 1 GP = ${gpToCpRate} CP)`,
      };
    } else if (direction === 'GP_TO_CASH') {
      if (gpAmount <= 0 || gpAmount > (wallet.gpBalance || 0)) return;
      const cpCredited = swapAmount > 0 ? Math.round(swapAmount * 100) / 100 : Math.round(gpAmount * gpToCpRate * 100) / 100;
      finalGpAmount = gpAmount;

      const actionTs = Date.now();
      updatedWallet = {
        ...wallet,
        gpBalance: Math.max(0, Math.round(((wallet.gpBalance || 0) - gpAmount) * 100) / 100),
        cpBalance: Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0) + cpCredited) * 100) / 100,
        cashBalance: 0,
        updatedAt: actionTs,
        cpUpdatedAt: actionTs,
      };

      newTx = {
        id: `txn-swap-${Date.now()}`,
        userId: currentUser?.id,
        userLoginId: currentUser?.loginId,
        userName: currentUser?.name || 'Investor User',
        userPhone: currentUser?.phone || '',
        type: 'TRANSFER',
        amount: cpCredited,
        gpEarned: -gpAmount,
        exchangeRate: gpToCpRate,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        method: 'Wallet GP to CP Swap',
        referenceId: 'CP' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Swapped ${formatGP(gpAmount)} to ${formatCP(cpCredited)} (@ 1 GP = ${gpToCpRate} CP)`,
        noteHi: `${formatGP(gpAmount)} को ${formatCP(cpCredited)} में बदला (दर: 1 GP = ${gpToCpRate} CP)`,
      };
    } else {
      const totalCp = Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0)) * 100) / 100;
      if (swapAmount <= 0 || swapAmount > totalCp) return;
      finalGpAmount = gpAmount > 0 ? gpAmount : Math.round(swapAmount * gpRate * 100) / 100;
      const nextCpBalance = Math.max(0, Math.round((totalCp - swapAmount) * 100) / 100);

      const actionTs = Date.now();
      updatedWallet = {
        ...wallet,
        cpBalance: nextCpBalance,
        earningCpBalance: Math.min(nextCpBalance, Math.max(0, wallet.earningCpBalance ?? 0)),
        cashBalance: 0,
        gpBalance: Math.round(((wallet.gpBalance || 0) + finalGpAmount) * 100) / 100,
        updatedAt: actionTs,
        cpUpdatedAt: actionTs,
      };

      newTx = {
        id: `txn-swap-${Date.now()}`,
        userId: currentUser?.id,
        userLoginId: currentUser?.loginId,
        userName: currentUser?.name || 'Investor User',
        userPhone: currentUser?.phone || '',
        type: 'SWAP_GP',
        amount: swapAmount,
        gpEarned: finalGpAmount,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        method: 'CP to GP Swap',
        referenceId: 'GP' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Swapped ${formatCP(swapAmount)} to ${formatGP(finalGpAmount)} (@ 1 CP = ${gpRate} GP) for plan purchase`,
        noteHi: `${formatCP(swapAmount)} को ${formatGP(finalGpAmount)} में बदला (दर: 1 CP = ${gpRate} GP)`,
      };
    }

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    const updatedTxns = [newTx, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiCreateTransaction(newTx, currentUser.id, updatedWallet)
        .then(() => apiUpdateWallet(updatedWallet, currentUser.id))
        .catch(console.log);
    }

    if (direction === 'GP_TO_CP') {
      confetti({ particleCount: 70, spread: 70 });
      showToast(
        isHi ? '✅ GP → CP रूपांतरण सफल!' : '✅ GP → CP Conversion Successful!',
        isHi
          ? `${formatGP(gpAmount)} को ${formatCP(newTx.amount)} में बदल दिया गया है (दर: 1 GP = ${gpToCpRate} CP)। अब आप तारीख विंडो (${gpSource === 'ROYALTY' ? '6–10 तारीख' : '1–5 तारीख'}) के अनुसार निकासी कर सकते हैं।`
          : `Converted ${formatGP(gpAmount)} to ${formatCP(newTx.amount)} (@ 1 GP = ${gpToCpRate} CP). Eligible for withdrawal during ${gpSource === 'ROYALTY' ? '6th–10th' : '1st–5th'} window.`
      );
      return;
    }

    if (direction === 'GP_TO_CASH') {
      confetti({ particleCount: 60, spread: 70 });
      showToast(
        isHi ? '🔄 वॉलेट GP → CP स्वैप सफल!' : '🔄 Wallet GP → CP Swap Successful!',
        isHi
          ? `${formatGP(gpAmount)} को ${formatCP(newTx.amount)} में बदला गया (दर: 1 GP = ${gpToCpRate} CP)। नया मुख्य CP बैलेंस: ${formatCP(updatedWallet.cpBalance || 0)}।`
          : `Converted ${formatGP(gpAmount)} to ${formatCP(newTx.amount)} (@ 1 GP = ${gpToCpRate} CP). Main CP Balance: ${formatCP(updatedWallet.cpBalance || 0)}.`
      );
      return;
    }

    // Trigger Audio Voice Announcement
    audioAnnouncer.announceGpSwap({
      userName: currentUser?.name || 'Investor',
      amount: swapAmount,
      gpAmount: finalGpAmount,
      language: isHi ? 'hi' : 'en',
    });

    showToast(
      isHi ? '🔄 CP → GP स्वैप सफल!' : '🔄 CP → GP Swap Successful!',
      isHi
        ? `${finalGpAmount.toLocaleString('en-IN')} GP प्लान कार्य हेतु वॉलेट में जोड़े गए (दर: 1 CP = ${gpRate} GP)। शेष CP बैलेंस: ${formatCP(updatedWallet.cpBalance || 0)}। अब आप इच्छानुसार प्लान ले सकते हैं।`
        : `Converted ${formatCP(swapAmount)} to ${formatGP(finalGpAmount)} for plan work (@ 1 CP = ${gpRate} GP). Remaining CP: ${formatCP(updatedWallet.cpBalance || 0)}.`
    );
  };

  const handleWithdrawSuccess = (
    amount: number,
    destination: string,
    referenceId: string,
    withdrawalSource: WithdrawalSource = 'EARNING',
    voucherDetails?: Partial<Transaction>
  ) => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'निकासी (Withdrawal)' : 'Withdrawal');
      setIsSuspendedModalOpen(true);
      return;
    }
    if (!wallet) return;
    // Deduct strictly from CP balance (EARNING/CASH) or royaltyCpBalance (ROYALTY); never direct GP
    const isRoyalty = withdrawalSource === 'ROYALTY';
    const isEarning = withdrawalSource === 'EARNING';
    const isCash = withdrawalSource === 'CASH';
    const currentTotalCp = (wallet.cpBalance || 0) + (wallet.cashBalance || 0);
    const nextCpBalance = !isRoyalty
      ? Math.max(0, Math.round((currentTotalCp - amount) * 100) / 100)
      : (wallet.cpBalance || 0);
    const currentEarningCp = wallet.earningCpBalance ?? 0;
    const nextEarningCpBalance = isEarning
      ? Math.max(0, Math.round((currentEarningCp - amount) * 100) / 100)
      : Math.min(nextCpBalance, Math.max(0, currentEarningCp));

    const updatedWallet: Wallet = {
      ...wallet,
      totalWithdrawn: Math.round(((wallet.totalWithdrawn || 0) + amount) * 100) / 100,
      cpBalance: nextCpBalance,
      earningCpBalance: nextEarningCpBalance,
      royaltyCpBalance: isRoyalty
        ? Math.max(0, Math.round(((wallet.royaltyCpBalance || 0) - amount) * 100) / 100)
        : (wallet.royaltyCpBalance || 0),
      cashBalance: 0,
    };

    const tdsPercent = voucherDetails?.tdsPercent ?? rules?.tdsPercent ?? 5.0;
    const adminFeePercent = voucherDetails?.adminFeePercent ?? rules?.adminFeePercent ?? 0.02;
    const grossAmount = voucherDetails?.grossAmount ?? amount;
    const tdsAmount = voucherDetails?.tdsAmount ?? Math.round(((grossAmount * tdsPercent) / 100) * 100) / 100;
    const adminFeeAmount = voucherDetails?.adminFeeAmount ?? Math.round(((grossAmount * adminFeePercent) / 100) * 100) / 100;
    const netAmount = voucherDetails?.netAmount ?? Math.max(0, grossAmount - tdsAmount - adminFeeAmount);

    const newTx: Transaction = {
      id: `txn-${Date.now()}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'WITHDRAWAL',
      amount: netAmount,
      grossAmount,
      tdsPercent,
      tdsAmount,
      adminFeePercent,
      adminFeeAmount,
      netAmount,
      date: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'PENDING',
      method: destination,
      referenceId,
      withdrawalSource,
      destinationDetails: destination,
      panNumber: 'ABCDE1234F',
      note: isRoyalty
        ? `Royalty CP Withdrawal (${formatCP(grossAmount)} → Net: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, Admin: -${formatINR(adminFeeAmount)}) [Wait for approval]`
        : isCash
        ? `Main CP Balance Withdrawal (${formatCP(grossAmount)} → Net: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, Admin: -${formatINR(adminFeeAmount)}) [Wait for approval]`
        : `Earning CP Withdrawal (${formatCP(grossAmount)} → Net: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, Admin: -${formatINR(adminFeeAmount)}) [Wait for approval]`,
      noteHi: isRoyalty
        ? `रॉयल्टी CP निकासी (${formatCP(grossAmount)} → शुद्ध: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, एडमिन: -${formatINR(adminFeeAmount)}) [एडमिन अप्रूवल की प्रतीक्षा]`
        : isCash
        ? `मुख्य CP बैलेंस निकासी (${formatCP(grossAmount)} → शुद्ध: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, एडमिन: -${formatINR(adminFeeAmount)}) [एडमिन अप्रूवल की प्रतीक्षा]`
        : `अर्निंग CP निकासी (${formatCP(grossAmount)} → शुद्ध: ${formatINR(netAmount)}, TDS: -${formatINR(tdsAmount)}, एडमिन: -${formatINR(adminFeeAmount)}) [एडमिन अप्रूवल की प्रतीक्षा]`,
    };

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    const updatedTxns = [newTx, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiCreateTransaction(newTx, currentUser.id, updatedWallet).catch(console.log);
      apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
    }

    // Trigger Personalized Audio Voice Announcement
    audioAnnouncer.announceWithdrawal({
      userName: currentUser?.name || 'Investor',
      amount: amount, // Announce gross amount requested
      language: isHi ? 'hi' : 'en',
    });

    showToast(
      isHi ? '⏳ निकासी अनुरोध दर्ज (Wait for approval)' : '⏳ Withdrawal Submitted for Approval',
      isHi
        ? `${formatCP(amount)} (${formatINR(netAmount)} शुद्ध) की निकासी का अनुरोध एडमिन के पास भेज दिया गया है। स्टेटस: "Wait for approval"`
        : `Withdrawal request for ${formatCP(amount)} (Net ${formatINR(netAmount)}) submitted to admin. Status: "Wait for approval".`
    );
  };

  const handleInvestSuccess = (plan: InvestmentPlan, amount: number, autoSwappedCash: number = 0) => {
    if (!wallet) return;
    // 1. Deduct amount from Company's Main Balance and transfer to user's allocated plan
    const result = deductForUserInvestment(
      amount,
      plan.name,
      currentUser?.name || 'Investor User'
    );
    const updatedTreasury = result.treasury;
    setTreasury(updatedTreasury);
    if (result.log) {
      setTreasuryLogs((prev) => [result.log!, ...prev]);
    }
    apiUpdateTreasury(updatedTreasury, result.log).catch(console.log);

    const isDailyDeposit = plan.id === 'daily-deposit';
    const isFixedDeposit = plan.id === 'fixed-deposit';
    const has6hCycle = !isDailyDeposit && !isFixedDeposit;

    const totalMonths = isDailyDeposit ? Math.max(1, Math.round(plan.durationDays / 30)) : 1;
    const monthlyRatePercent = isDailyDeposit ? plan.dailyRoiPercent / 12 : plan.dailyRoiPercent;
    const fdCalc = isFixedDeposit
      ? computeFixedDepositReturn(amount, plan.durationDays, plan.dailyRoiPercent)
      : null;
    const dailyReturn = isFixedDeposit
      ? (fdCalc ? Math.round((fdCalc.totalProfit / fdCalc.durationDays) * 100) / 100 : 0)
      : isDailyDeposit
      ? Math.round(((amount * 30 * monthlyRatePercent) / 100) * 100) / 100
      : Math.round(((amount * plan.dailyRoiPercent) / 100) * 100) / 100;
    const rdExpected = isDailyDeposit
      ? Math.round(
          Array.from({ length: totalMonths }, (_, idx) =>
            Math.round(((amount * (idx + 1) * 30 * monthlyRatePercent) / 100) * 100) / 100
          ).reduce((s, v) => s + v, 0) * 100
        ) / 100
      : 0;
    const totalExpected = isFixedDeposit
      ? (fdCalc?.totalProfit || 0)
      : isDailyDeposit
      ? rdExpected
      : dailyReturn * plan.durationDays;

    const gpRate = rules?.gpRatePerRupee && rules.gpRatePerRupee > 0 ? rules.gpRatePerRupee : 0.98;
    let newCpBalance = Math.round(((wallet.cpBalance || 0) + (wallet.cashBalance || 0)) * 100) / 100;
    let newGpBalance = wallet.gpBalance || 0;
    const newTxns: Transaction[] = [];

    // If auto-swap was needed from CP balance to GP
    if (autoSwappedCash > 0) {
      const swappedGp = Math.round(autoSwappedCash * gpRate * 100) / 100;
      newCpBalance = Math.max(0, Math.round((newCpBalance - autoSwappedCash) * 100) / 100);
      newGpBalance = Math.round((newGpBalance + swappedGp) * 100) / 100;
      newTxns.push({
        id: `txn-swap-${Date.now()}`,
        userId: currentUser?.id,
        userLoginId: currentUser?.loginId,
        userName: currentUser?.name || 'Investor User',
        userPhone: currentUser?.phone || '',
        type: 'SWAP_GP',
        amount: autoSwappedCash,
        gpEarned: swappedGp,
        date: new Date().toISOString(),
        timestamp: Date.now(),
        status: 'SUCCESS',
        method: 'Instant CP to GP Auto-Swap',
        referenceId: 'GP' + Math.floor(10000000 + Math.random() * 90000000),
        note: `Instant auto-swapped ${formatCP(autoSwappedCash)} to ${formatGP(swappedGp)} (@ 1 CP = ${gpRate} GP) for plan activation`,
        noteHi: `प्लान खरीद हेतु ${formatCP(autoSwappedCash)} तुरंत ${formatGP(swappedGp)} में स्वैप किया (दर: 1 CP = ${gpRate} GP)`,
      });
    }

    // Deduct GP for plan purchase (Rule 3)
    newGpBalance = Math.max(0, Math.round((newGpBalance - amount) * 100) / 100);

    const now = Date.now();
    const updatedWallet: Wallet = {
      ...wallet,
      cpBalance: newCpBalance,
      earningCpBalance: Math.min(newCpBalance, Math.max(0, wallet.earningCpBalance ?? 0)),
      cashBalance: 0,
      gpBalance: newGpBalance,
      totalInvested: wallet.totalInvested + amount,
      updatedAt: now,
      ...(autoSwappedCash > 0 ? { cpUpdatedAt: now } : {}),
    };
    const lockedUntil = has6hCycle ? now + 24 * 3600 * 1000 : now;
    const cycleReturn = has6hCycle ? (amount * (plan.dailyRoiPercent / 4)) / 100 : 0;

    const uniqueCode = plan.id === 'long-term'
      ? `LTP-365D-${Math.floor(10000 + Math.random() * 90000)}`
      : isDailyDeposit
      ? `DDP-${plan.durationDays}D-${Math.floor(10000 + Math.random() * 90000)}`
      : isFixedDeposit
      ? `FD-${plan.durationDays}D-${Math.floor(10000 + Math.random() * 90000)}`
      : `STP-641D-${Math.floor(10000 + Math.random() * 90000)}`;

    const newInvestment: ActiveInvestment = {
      id: `inv-${now}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      planUniqueId: uniqueCode,
      planId: plan.id,
      planName: isHi ? plan.nameHi : plan.name,
      investedAmount: amount,
      dailyRoiPercent: isFixedDeposit ? (fdCalc?.annualRate || plan.dailyRoiPercent) : plan.dailyRoiPercent,
      dailyReturnAmount: dailyReturn,
      totalExpectedReturn: totalExpected,
      earnedSoFar: 0,
      claimedSoFar: 0,
      unclaimedEarnings: 0,
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(now + plan.durationDays * 86400000).toISOString().split('T')[0],
      durationDays: plan.durationDays,
      tenureYears: isFixedDeposit ? (fdCalc?.years || Math.round((plan.durationDays / 365) * 10) / 10) : undefined,
      daysCompleted: 0,
      lastPayoutTimestamp: now,
      status: 'ACTIVE',
      autoReinvest: false,
      activationTimestamp: now,
      lockedUntilTimestamp: lockedUntil,
      isInitialLockCompleted: !has6hCycle,
      lockCongratulationsShown: !has6hCycle,
      cycleDurationHours: has6hCycle ? 6 : undefined,
      currentCycleStartTimestamp: has6hCycle ? lockedUntil : undefined,
      currentCycleEndTimestamp: has6hCycle ? getNextFixedCycleTimestamp(lockedUntil) : undefined,
      completedCyclesCount: 0,
      cycleReturnAmount: cycleReturn,
      royaltyStage: plan.id === 'long-term' ? '365D_INITIAL' : undefined,
      certificateType: plan.id === 'long-term'
        ? 'LTP_365D'
        : isDailyDeposit
        ? 'DDP_360D'
        : isFixedDeposit
        ? 'FD_FIXED'
        : 'STP_641D',
      ...(isFixedDeposit ? {
        interestSchedule: 'FD_COMPOUND' as const,
      } : {}),
      ...(isDailyDeposit ? {
        dailyInstallmentAmount: amount,
        monthlyInstallmentGoal: Math.round(amount * 30 * 100) / 100,
        depositDaysCount: 1,
        lastDepositTimestamp: now,
        interestSchedule: 'RD_MONTHLY' as const,
        interestDaysCredited: 0,
        interestMonthsCredited: 0,
        nextInterestTimestamp: now + 30 * 86400 * 1000,
        pendingDueDays: 0,
        pendingDueAmount: 0,
        monthlyInterestHistory: [],
        dailyDepositHistory: [
          {
            day: 1,
            daysCovered: 1,
            amount,
            principalAfter: amount,
            timestamp: now,
            date: new Date(now).toISOString(),
            method: autoSwappedCash > 0 ? 'GP + Auto-Swap' : 'GP Wallet',
            interestCyclesCredited: 0,
          },
        ],
      } : {}),
    };

    const newTx: Transaction = {
      id: `txn-${now}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'INVEST',
      amount,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'INV' + Math.floor(10000000 + Math.random() * 90000000),
      note: has6hCycle
        ? `Allocated ${formatGP(amount)} to ${plan.name} (${plan.durationDays} Days, 24h Lock + 6h Cycles)`
        : isDailyDeposit
        ? `Started 1-Year Daily RD Day #1 with ${formatGP(amount)}/day (${formatGP(amount * 30)}/mo RD goal • ${plan.durationDays}d term @ ${plan.dailyRoiPercent}% p.a.)`
        : `Booked Fixed Deposit (${fdCalc?.years || 5}Y / ${plan.durationDays}d @ ${fdCalc?.annualRate || 7.5}% p.a.) with ${formatGP(amount)} → Maturity ${formatGP(fdCalc?.maturityAmount || amount)}`,
      noteHi: has6hCycle
        ? `${formatGP(amount)} से ${plan.nameHi} (${plan.durationDays} दिन, 24h लॉक + 6h चक्र) में निवेश आवंटित`
        : isDailyDeposit
        ? `दैनिक जमा RD (1 साल) दिन #1 की किश्त ${formatGP(amount)} जमा (मासिक RD किस्त: ${formatGP(amount * 30)}/माह • ${plan.dailyRoiPercent}% वार्षिक)`
        : `सावधि जमा FD (${fdCalc?.years || 5} साल / ${plan.durationDays} दिन @ ${fdCalc?.annualRate || 7.5}% वार्षिक) ${formatGP(amount)} बुक → परिपक्वता ${formatGP(fdCalc?.maturityAmount || amount)}`,
    };

     newTxns.push(newTx);

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    const updatedInvs = [newInvestment, ...investments];
    setInvestments(updatedInvs);
    setStoredInvestments(updatedInvs);
    const updatedTxns = [...newTxns, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiCreateInvestment(newInvestment, currentUser.id, updatedWallet)
        .then(async () => {
          for (const tx of newTxns) {
            await apiCreateTransaction(tx, currentUser.id, updatedWallet).catch(console.log);
          }
          await apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
        })
        .catch(console.log);
    }

    // Trigger Personalized Audio Voice Announcement
    audioAnnouncer.announceInvestment({
      userName: currentUser?.name || 'Investor',
      planName: isHi ? plan.nameHi : plan.name,
      amount: amount,
      language: isHi ? 'hi' : 'en',
    });

    showToast(
      isDailyDeposit
        ? (isHi ? '📅 दैनिक जमा RD योजना सक्रिय (1 साल / 12 माह)!' : '📅 1-Year Daily RD Plan Activated!')
        : isFixedDeposit
        ? (isHi ? `🔒 सावधि जमा FD (${fdCalc?.years || 5} साल @ ${fdCalc?.annualRate || 7.5}%) सक्रिय!` : `🔒 Fixed Deposit (${fdCalc?.years || 5}Y @ ${fdCalc?.annualRate || 7.5}% p.a.) Booked!`)
        : (isHi ? '⭐ निवेश सक्रिय (24 घंटे का लॉक शुरू)!' : '⭐ Investment Activated (24h Lock Started)!'),
      isDailyDeposit
        ? (isHi
            ? `आज दिन #1 की किश्त ${formatGP(amount)} जमा हुई। हर 30 दिन जुड़कर ${formatGP(amount * 30)} की मासिक RD किस्त बनेगी। 1 साल में कुल ${formatGP(amount * 360)} जमा होगा → लगभग ${formatGP(Math.round(amount * 360 + rdExpected))} अनलॉक होगा।`
            : `Day #1 deposit of ${formatGP(amount)} confirmed (${formatGP(amount * 30)}/mo RD goal). In 1 Year (${plan.durationDays}d) total deposited ${formatGP(amount * 360)} → ~${formatGP(Math.round(amount * 360 + rdExpected))} payout.`)
        : isFixedDeposit
        ? (isHi
            ? `${formatGP(amount)} की FD ${fdCalc?.years || 5} साल (${fdCalc?.annualRate || 7.5}% वार्षिक — बड़े बैंकों से अधिक) पर बुक हुई। परिपक्वता पर कुल ${formatGP(fdCalc?.maturityAmount || amount)} अनलॉक होगा।`
            : `Fixed Deposit of ${formatGP(amount)} booked for ${fdCalc?.years || 5} Years at ${fdCalc?.annualRate || 7.5}% p.a. Guaranteed Maturity: ${formatGP(fdCalc?.maturityAmount || amount)}.`)
        : (isHi
            ? `${formatGP(amount)} से ${plan.nameHi} सक्रिय हुआ। पहले 24 घंटे का लॉक टाइमर शुरू हुआ, जिसके बाद हर 6 घंटे में +${formatGP(cycleReturn)} स्वतः Collected GP में जमा होंगे।`
            : `Allocated ${formatGP(amount)} to ${plan.name}. Initial 24h lock timer started, followed by +${formatGP(cycleReturn)} automatically added to Collected GP every 6 hours.`)
    );

    // CRITICAL USER REQUIREMENT:
    // "Balane jaise hi 500000 ho jay to admin ko alert diya jay main balance barane ka"
    if (updatedTreasury.balance <= DEFAULT_ALERT_THRESHOLD) {
      setTimeout(() => {
        showToast(
          isHi
            ? '🚨 एडमिन चेतावनी: कंपनी मुख्य बैलेंस कम (≤ ₹5,00,000)!'
            : '🚨 Admin Alert: Company Treasury Low (<= ₹500,000)!',
          isHi
            ? `कंपनी का मुख्य बैलेंस घटकर ₹${updatedTreasury.balance.toLocaleString('en-IN')} रह गया है। कृपया तुरंत मुख्य बैलेंस बढ़ाएं!`
            : `Company reserve balance has dropped to ₹${updatedTreasury.balance.toLocaleString('en-IN')}! Please replenish the main balance immediately!`,
          'info'
        );
      }, 1500);
    }
  };

  const handleOpenInvest = (plan: InvestmentPlan, prefilledAmount?: number) => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'प्लान में निवेश' : 'Plan Investment');
      setIsSuspendedModalOpen(true);
      return;
    }
    setSelectedPlan(plan);
    if (prefilledAmount) {
      setInitialInvestAmount(prefilledAmount);
    } else {
      setInitialInvestAmount(plan.minAmount);
    }
    setIsInvestOpen(true);
  };

  const handleClaimSingleReturn = (investmentId: string) => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'मुनाफा क्लेम' : 'Claim Earnings');
      setIsSuspendedModalOpen(true);
      return;
    }
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv || inv.unclaimedEarnings <= 0) return;

    const claimAmt = inv.unclaimedEarnings;

    const updatedInvestments = investments.map((i) => {
      if (i.id === investmentId) {
        return {
          ...i,
          claimedSoFar: (i.claimedSoFar || 0) + claimAmt,
          unclaimedEarnings: 0,
        };
      }
      return i;
    });

    const updatedWallet: Wallet = {
      ...wallet,
      gpBalance: (wallet.gpBalance || 0) + claimAmt,
    };

    const newTx: Transaction = {
      id: `txn-${Date.now()}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'RETURN_PAYOUT',
      amount: claimAmt,
      date: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'SUCCESS',
      referenceId: 'RET' + Math.floor(10000000 + Math.random() * 90000000),
      note: `Claimed ${claimAmt} GP return for ${inv.planName} to GP Balance`,
      noteHi: `${inv.planName} का ${claimAmt} GP रिटर्न GP बैलेंस में जोड़ा गया`,
    };

    setInvestments(updatedInvestments);
    setStoredInvestments(updatedInvestments);
    saveInvestmentsToFirestore(updatedInvestments).catch(console.log);

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    if (currentUser?.id) {
      apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
      const updatedInv = updatedInvestments.find((i) => i.id === investmentId);
      if (updatedInv) {
        apiUpdateInvestment(updatedInv, currentUser.id).catch(console.log);
      }
    }

    const updatedTxns = [newTx, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);
    if (currentUser?.id) {
      apiCreateTransaction(newTx, currentUser.id, updatedWallet).catch(console.log);
    }

    confetti({ particleCount: 50, spread: 60 });
    showToast(
      isHi ? 'मुनाफा क्लेम किया गया!' : 'Return Claimed!',
      isHi
        ? `+${claimAmt.toLocaleString()} GP आपके उपलब्ध GP बैलेंस में ट्रांसफर कर दिए गए हैं।`
        : `+${claimAmt.toLocaleString()} GP has been transferred to your G-Points balance.`
    );
  };

  const handleClaimAllReturns = () => {
    if (currentUser && currentUser.status === 'SUSPENDED') {
      setSuspendedActionTitle(isHi ? 'मुनाफा क्लेम' : 'Claim Earnings');
      setIsSuspendedModalOpen(true);
      return;
    }
    if (!wallet) return;
    if (unclaimedReturnsTotal <= 0) return;

    const claimTotal = unclaimedReturnsTotal;
    const updatedInvestments = investments.map((i) => ({
      ...i,
      claimedSoFar: (i.claimedSoFar || 0) + i.unclaimedEarnings,
      unclaimedEarnings: 0,
    }));

    const updatedWallet: Wallet = {
      ...wallet,
      gpBalance: (wallet.gpBalance || 0) + claimTotal,
    };

    const newTx: Transaction = {
      id: `txn-${Date.now()}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'RETURN_PAYOUT',
      amount: claimTotal,
      date: new Date().toISOString(),
      timestamp: Date.now(),
      status: 'SUCCESS',
      referenceId: 'RET' + Math.floor(10000000 + Math.random() * 90000000),
      note: `All accrued returns claimed (${claimTotal.toLocaleString()} GP)`,
      noteHi: `सभी संचित रिटर्न GP बैलेंस में क्रेडिट किए गए (${claimTotal.toLocaleString()} GP)`,
    };

    setInvestments(updatedInvestments);
    setStoredInvestments(updatedInvestments);
    saveInvestmentsToFirestore(updatedInvestments).catch(console.log);

    setWallet(updatedWallet);
    setStoredWallet(updatedWallet);
    
    const updatedTxns = [newTx, ...transactions];
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
      apiCreateTransaction(newTx, currentUser.id, updatedWallet).catch(console.log);
      updatedInvestments.forEach((inv) => apiUpdateInvestment(inv, currentUser.id).catch(console.log));
    }

    confetti({ particleCount: 70, spread: 70 });
    showToast(
      isHi ? 'सभी मुनाफा सफलतापूर्वक प्राप्त!' : 'All Returns Claimed!',
      isHi
        ? `+${claimTotal.toLocaleString()} GP आपके उपलब्ध GP बैलेंस में जोड़ दिए गए हैं।`
        : `+${claimTotal.toLocaleString()} GP has been transferred to your G-Points balance.`
    );
  };

  // Simulate 1 Day Progress / Return Payout
  const handleSimulateDay = () => {
    setIsSimulating(true);

    setTimeout(() => {
      let totalDailyYieldAdded = 0;
      let capitalReturnedTotal = 0;
      const newTransactions: Transaction[] = [];

      const updatedInvestments = investments.map((inv) => {
        if (inv.status !== 'ACTIVE') return inv;

        const nextDay = inv.daysCompleted + 1;
        const dailyYield = inv.dailyReturnAmount;
        totalDailyYieldAdded += dailyYield;

        const newEarned = inv.earnedSoFar + dailyYield;
        const newUnclaimed = inv.unclaimedEarnings + dailyYield;

        const isNowCompleted = nextDay >= inv.durationDays;

        if (isNowCompleted) {
          capitalReturnedTotal += inv.investedAmount;
          newTransactions.push({
            id: `txn-cap-${Date.now()}-${inv.id}`,
            type: 'CAPITAL_RETURN',
            amount: inv.investedAmount,
            date: new Date().toISOString(),
            timestamp: Date.now(),
            status: 'SUCCESS',
            referenceId: 'CAP' + Math.floor(10000000 + Math.random() * 90000000),
            note: `Maturity Capital GP returned for ${inv.planName} (${formatGP(inv.investedAmount)})`,
            noteHi: `${inv.planName} की परिपक्वता पर मूलधन GP वापस हुआ (${formatGP(inv.investedAmount)})`,
          });
        }

        return {
          ...inv,
          daysCompleted: nextDay,
          earnedSoFar: newEarned,
          unclaimedEarnings: newUnclaimed,
          status: isNowCompleted ? ('COMPLETED' as const) : ('ACTIVE' as const),
        };
      });

      if (totalDailyYieldAdded > 0) {
        newTransactions.push({
          id: `txn-sim-${Date.now()}`,
          type: 'RETURN_PAYOUT',
          amount: totalDailyYieldAdded,
          date: new Date().toISOString(),
          timestamp: Date.now(),
          status: 'SUCCESS',
          referenceId: 'SIM' + Math.floor(10000000 + Math.random() * 90000000),
          note: `Day 24-hr cycle: +${formatGP(totalDailyYieldAdded)} return accrued`,
          noteHi: `24-घंटे का रिटर्न चक्र: +${formatGP(totalDailyYieldAdded)} संचित हुआ`,
        });
      }

      const updatedWallet: Wallet = {
        ...wallet,
        gpBalance: (wallet.gpBalance || 0) + capitalReturnedTotal,
        totalInvested: Math.max(0, wallet.totalInvested - capitalReturnedTotal),
        totalEarned: wallet.totalEarned + totalDailyYieldAdded,
      };

      setInvestments(updatedInvestments);
      setWallet(updatedWallet);
      if (newTransactions.length > 0) {
        setTransactions([...newTransactions, ...transactions]);
      }

      setIsSimulating(false);

      confetti({ particleCount: 60, spread: 70, origin: { y: 0.5 } });

      if (capitalReturnedTotal > 0) {
        showToast(
          isHi ? 'योजना परिपक्व! मूलधन + रिटर्न GP प्राप्त' : 'Plan Matured! Capital & Yield GP Credited',
          isHi
            ? `+${formatGP(totalDailyYieldAdded)} दैनिक रिटर्न एवं मूलधन ${formatGP(capitalReturnedTotal)} GP बैलेंस में वापस मिला!`
            : `+${formatGP(totalDailyYieldAdded)} daily yield & principal ${formatGP(capitalReturnedTotal)} returned to GP!`
        );
      } else {
        showToast(
          isHi ? 'दैनिक रिटर्न सफलतापूर्वक संचित हुआ!' : 'Daily Returns Accrued!',
          isHi
            ? `सक्रिय योजनाओं से +${formatGP(totalDailyYieldAdded)} का दैनिक लाभ तैयार है।`
            : `Accrued +${formatGP(totalDailyYieldAdded)} daily return across active plans.`
        );
      }
    }, 600);
  };

  const handleResetData = async () => {
    if (
      window.confirm(
        isHi
          ? 'क्या आप एडमिन बैलेंस ₹6,00,000 रखकर बाकी सभी पुराने लेन-देन और निवेश डेटा को बिल्कुल ज़ीरो (फ्रेश) करना चाहते हैं?'
          : 'Are you sure you want to reset all transaction and investment records to fresh state while keeping Admin balance at ₹600,000?'
      )
    ) {
      const freshWallet: Wallet = {
        cashBalance: 0,
        cpBalance: 0,
        earningCpBalance: 0,
        royaltyCpBalance: 0,
        gpBalance: 0,
        totalInvested: 0,
        totalEarned: 0,
        royaltyEarned: 0,
        pendingWithdrawals: 0,
        pendingDeposits: 0,
      };

      const freshTreasury: CompanyTreasury = {
        ...INITIAL_TREASURY,
        balance: 500000,
        lastUpdated: new Date().toISOString(),
      };

      const freshLogs: TreasuryLog[] = [...INITIAL_LOGS];

      setTransactions([]);
      setInvestments([]);
      setWallet(freshWallet);
      setTreasury(freshTreasury);
      setTreasuryLogs(freshLogs);

      setStoredTransactions([]);
      setStoredInvestments([]);
      setStoredWallet(freshWallet);
      setStoredTreasury(freshTreasury);
      setStoredTreasuryLogs(freshLogs);

      try {
        await apiFetch('/api/admin/reset-fresh', { method: 'POST' });
      } catch (err) {
        console.log('Backend reset call failed, local state reset successfully:', err);
      }

      showToast(
        isHi ? '✨ डेटा पूर्णतः फ्रेश हुआ!' : '✨ Data Reset Successful!',
        isHi
          ? 'कंपनी एडमिन बैलेंस ₹5,00,000 (अमित कुमार डिडक्शन के बाद) सुरक्षित है। सभी पुराने लेन-देन और निवेश रिकॉर्ड्स ज़ीरो (फ्रेश) कर दिए गए हैं।'
          : 'Admin balance retained at ₹500,000 (after Amit Kumar deduction). All past transactions and investments have been cleared.'
      );
    }
  };

  const handleSaveRules = (updatedRules: AppRules) => {
    const isRefEnabled = updatedRules.isReferralEnabled === true;
    const cleanRules: AppRules = {
      ...updatedRules,
      isReferralEnabled: isRefEnabled,
    };
    if (typeof window !== 'undefined') {
      localStorage.setItem('gcap_rules_referral_state', isRefEnabled ? 'ENABLED' : 'DISABLED');
    }
    setRules(cleanRules);
    saveStoredRules(cleanRules, true, true);

    // Persist rules to central server database immediately
    apiSaveRules(cleanRules).catch((err) => {
      console.log('Failed to persist rules to central database:', err);
    });

    // Synchronize company profile if rules bank details were modified
    if (updatedRules.companyBankAccountNumber || updatedRules.companyBankName || updatedRules.companyBankIfsc || updatedRules.companyBankAccountHolder) {
      const updatedProfile: CompanyProfile = {
        ...companyProfile,
        bankName: updatedRules.companyBankName || companyProfile.bankName,
        bankAccountNumber: updatedRules.companyBankAccountNumber || companyProfile.bankAccountNumber,
        bankIfsc: updatedRules.companyBankIfsc || companyProfile.bankIfsc,
        companyBankAccountHolder: updatedRules.companyBankAccountHolder || companyProfile.companyBankAccountHolder,
        companyUpiId: updatedRules.companyUpiId || companyProfile.companyUpiId,
        supportEmail: updatedRules.supportEmail || companyProfile.supportEmail,
        supportPhone: updatedRules.supportPhone || companyProfile.supportPhone,
        lastUpdated: new Date().toISOString(),
      };
      setCompanyProfile(updatedProfile);
      saveStoredCompanyProfile(updatedProfile);
      fetch('/api/company-profile/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: updatedProfile }),
      }).catch(() => {});
    }

    // Refresh and sync plans with updated 6h rate
    try {
      const refreshedPlans = getStoredPlans();
      setPlans(refreshedPlans);
      saveStoredPlans(refreshedPlans, true, true);
    } catch (e) {
      console.log('Failed to sync plans on rules update:', e);
    }

    showToast(
      isHi ? 'नियम व शर्तें अपडेट हुईं' : 'Rules Updated',
      isHi
        ? 'आपके द्वारा निर्धारित नए नियम, बैंक विवरण और सीमाएं पूरी ऐप में तुरंत लागू हो चुकी हैं।'
        : 'Your updated regulations, bank details and limits are now active across GCap.'
    );
  };

  const handleSaveCompanyProfile = async (rawProfile: CompanyProfile) => {
    const updatedProfile = {
      ...rawProfile,
      lastUpdated: new Date().toISOString(),
    };
    setCompanyProfile(updatedProfile);
    saveStoredCompanyProfile(updatedProfile);

    // Save directly to Firebase Firestore for instant global multi-device sync (Render, mobile, web)
    saveCompanyProfileToFirestore(updatedProfile).catch((err) => {
      console.log('Failed to persist company profile to Firestore:', err);
    });
    
    // Persist to central server
    try {
      await fetch('/api/company-profile/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: updatedProfile }),
      });
    } catch (err) {
      console.log('Failed to persist company profile to central server:', err);
    }

    // Sync company bank details to rules state so all user modals update live
    const updatedRules: AppRules = {
      ...rules,
      companyBankAccountHolder: updatedProfile.companyBankAccountHolder || updatedProfile.companyName || rules.companyBankAccountHolder,
      companyBankName: updatedProfile.bankName || rules.companyBankName,
      companyBankAccountNumber: updatedProfile.bankAccountNumber || rules.companyBankAccountNumber,
      companyBankIfsc: updatedProfile.bankIfsc || rules.companyBankIfsc,
      companyUpiId: updatedProfile.companyUpiId || rules.companyUpiId,
      supportEmail: updatedProfile.supportEmail || rules.supportEmail,
      supportPhone: updatedProfile.supportPhone || rules.supportPhone,
    };
    setRules(updatedRules);
    saveStoredRules(updatedRules, true, true);

    showToast(
      isHi ? '🏢 कंपनी प्रोफ़ाइल व बैंक विवरण सेव हो गए' : '🏢 Company Profile & Bank Saved',
      isHi
        ? 'नया बैंक खाता और कंपनी नाम पूरे सिस्टम (डिपॉजिट, वाउचर, सर्टिफिकेट) में तुरंत लागू हो चुका है।'
        : 'Company bank details and corporate master are now live across deposits, vouchers, and agreements.'
    );
  };

  const handleResetRules = () => {
    const def = resetRulesToDefault();
    setRules(def);
    saveStoredRules(def);

    // Persist to central database
    apiSaveRules(def).catch((err) => {
      console.log('Failed to persist reset rules to central database:', err);
    });

    showToast(
      isHi ? 'डिफ़ॉल्ट नियम बहाल' : 'Rules Reset to Default',
      isHi ? 'नियम डिफ़ॉल्ट सेटिंग्स पर रीसेट हो चुके हैं।' : 'Default parameters restored.'
    );
  };

  // =========================================================================
  // 24-HOUR LOCK & 6-HOUR EARNING CYCLE ENGINE
  // User Requirements:
  // 1. Both plans locked for first 24 hours with decreasing countdown clock.
  // 2. When 24 hours finish: show congratulations modal & start 6-hour decreasing timer.
  // 3. When 6 hours complete: add earning amount to Total Earning & restart 6h timer.
  // 4. Complete records available to both user and admin panels.
  // =========================================================================
  const handleDismissCongratulations = (invId?: string) => {
    const id = invId || congratulationsInvestment?.id;
    if (id) {
      if (currentUser) {
        const currentList = currentUser.shownLockCongratsIds || [];
        if (!currentList.includes(id)) {
          const updatedList = [...currentList, id];
          const updatedUser = { ...currentUser, shownLockCongratsIds: updatedList };
          setCurrentUser(updatedUser);
          localStorage.setItem('gcap_current_user', JSON.stringify(updatedUser));
          adminUpdateUserAsync(currentUser.id, { shownLockCongratsIds: updatedList }).catch(console.log);
        }
      }

      setInvestments((prev) => {
        const updated = prev.map((inv) => {
          if (inv.id === id) {
            const updatedInv = { ...inv, lockCongratulationsShown: true, isInitialLockCompleted: true };
            apiUpdateInvestment(updatedInv, currentUser?.id).catch(console.log);
            return updatedInv;
          }
          return inv;
        });
        setStoredInvestments(updated);
        saveInvestmentsToFirestore(updated).catch(console.log);
        return updated;
      });
    }
    setCongratulationsInvestment(null);
  };

  useEffect(() => {
    const runCycleReconciliation = () => {
      const now = Date.now();
      const res = reconcileAllInvestmentsWithTime(investments, rules, now);
      if (res.hasChanges) {
        const myInvs = currentUser && currentUser.role !== 'ADMIN'
          ? filterUserInvestments(res.updatedInvestments, currentUser)
          : res.updatedInvestments;
        setInvestments((prev) => (JSON.stringify(prev) !== JSON.stringify(myInvs) ? myInvs : prev));
        setStoredInvestments(myInvs);
        saveInvestmentsToFirestore(res.updatedInvestments).catch(console.log);

        // Sync each updated investment to Express server immediately to prevent rollback and duplicate toast alerts
        res.updatedInvestments.forEach((inv) => {
          const oldInv = investments.find((i) => i.id === inv.id);
          if (!oldInv || JSON.stringify(oldInv) !== JSON.stringify(inv)) {
            apiUpdateInvestment(inv, currentUser?.id).catch(console.log);
          }
        });

        // Check if currentUser's wallet needs update
        if (currentUser) {
          const userKey = currentUser.id;
          const cleanPhone10 = currentUser.phone ? currentUser.phone.replace(/[^0-9]/g, '').slice(-10) : '';
          const delta = res.walletDeltas[userKey] || res.walletDeltas[currentUser.loginId] || (cleanPhone10 ? res.walletDeltas[cleanPhone10] : null);
          if (delta && (delta.totalEarnedDelta > 0 || delta.royaltyEarnedDelta > 0)) {
            setWallet((prev) => {
              if (!prev) return prev;
              const updatedWallet = {
                ...prev,
                totalEarned: Math.round(((prev.totalEarned || 0) + delta.totalEarnedDelta) * 100) / 100,
                royaltyEarned: Math.round(((prev.royaltyEarned || 0) + delta.royaltyEarnedDelta) * 100) / 100,
              };
              setStoredWallet(updatedWallet, currentUser.id);
              // Earnings are persisted via apiUpdateInvestment/apiCreateTransaction; never push full stale wallet from cycle tick
              return updatedWallet;
            });

            // If referral enabled, compute team bonus for sponsor
            if (rules?.isReferralEnabled === true) {
              const allUsers = getAllUsers();
              const l1SponsorCode = currentUser.referredBy?.trim().toUpperCase();
              if (l1SponsorCode) {
                const l1User = allUsers.find(u => u.referralCode?.toUpperCase() === l1SponsorCode || u.loginId.toUpperCase() === l1SponsorCode);
                if (l1User && l1User.id !== currentUser.id && (rules?.referralL1Percent || 0) > 0) {
                  const l1Bonus = Math.round(((delta.totalEarnedDelta * (rules?.referralL1Percent || 0)) / 100) * 100) / 100;
                  if (l1Bonus > 0) {
                    res.newTransactions.push({
                      id: `txn-ref-l1-${Date.now()}`,
                      userId: l1User.id,
                      userLoginId: l1User.loginId,
                      userName: l1User.name,
                      userPhone: l1User.phone,
                      type: 'REFERRAL_BONUS',
                      amount: l1Bonus,
                      date: new Date().toISOString(),
                      timestamp: now,
                      status: 'SUCCESS',
                      referenceId: 'REF' + Math.floor(10000000 + Math.random() * 90000000),
                      note: `Level 1 Team Earning Bonus (${rules?.referralL1Percent || 0}%) from ${currentUser.name}`,
                      noteHi: `टीम सदस्य ${currentUser.name} की अर्निंग पर लेवल 1 रेफरल बोनस (${rules?.referralL1Percent || 0}%) मिला`,
                    });
                  }
                }
              }
            }

            const brandNewCycleTxns = res.newTransactions.filter(t => t && t.id && !shownToastTxnIdsRef.current.has(t.id));
            if (brandNewCycleTxns.length > 0) {
              brandNewCycleTxns.forEach(t => shownToastTxnIdsRef.current.add(t.id));
              showToast(
                isHi ? '💰 6 घंटे की अर्निंग (GP) स्वतः जमा हुई!' : '💰 6-Hour Earning (GP) Auto-Credited!',
                isHi
                  ? `+${formatGP(delta.totalEarnedDelta)} स्वतः आपके Collected GP में जमा हो गए हैं (निकासी हेतु CP में बदलें)।`
                  : `+${formatGP(delta.totalEarnedDelta)} automatically credited to Collected GP (convert to CP to withdraw).`
              );
            }
          }
        }

        if (res.newTransactions && res.newTransactions.length > 0) {
          res.newTransactions.forEach((txn) => {
            apiCreateTransaction(txn, txn.userId).catch(console.log);
          });
          setTransactions((prev) => {
            const existingIds = new Set((prev || []).map((t) => t.id));
            const trulyNew = res.newTransactions.filter((t) => !existingIds.has(t.id));
            if (trulyNew.length === 0) return prev;
            const updatedTxns = [...trulyNew, ...(prev || [])];
            setStoredTransactions(updatedTxns);
            saveTransactionsToFirestore(updatedTxns).catch(console.log);
            return updatedTxns;
          });
        }
      }
    };

    // Run immediately
    runCycleReconciliation();

    // Recheck every 5 seconds (avoids 2s state re-render loop)
    const interval = setInterval(runCycleReconciliation, 5000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  // Fast-Forward / Simulation Handlers for 24h Lock and 6h Cycle
  const handleSimulateComplete24hLock = (investmentId: string) => {
    if (!wallet) return;
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;
    const now = Date.now();
    const currentEnd = getNextFixedCycleTimestamp(now);
    const currentStart = currentEnd - 6 * 3600 * 1000;

    const updated = investments.map((i) => {
      if (i.id === investmentId) {
        const uInv = {
          ...i,
          lockedUntilTimestamp: now - 1000,
          isInitialLockCompleted: true,
          lockCongratulationsShown: true,
          currentCycleStartTimestamp: currentStart,
          currentCycleEndTimestamp: currentEnd,
        };
        apiUpdateInvestment(uInv, currentUser?.id).catch(console.log);
        return uInv;
      }
      return i;
    });

    setInvestments(updated);
    saveInvestmentsToFirestore(updated).catch(console.log);
    setCongratulationsInvestment({
      ...inv,
      isInitialLockCompleted: true,
      currentCycleStartTimestamp: currentStart,
      currentCycleEndTimestamp: currentEnd,
    });
    confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
    showToast(
      isHi ? '🎉 24 घंटे का लॉक समाप्त!' : '🎉 24-Hour Lock Completed!',
      isHi
        ? `प्रारंभिक लॉक पूर्ण! बधाई संदेश प्रदर्शित और ${formatFixedSlotTime(currentEnd)} का फिक्स्ड टाइम स्लॉट टाइमर सक्रिय।`
        : `Initial lock completed! Congratulations shown and fixed ${formatFixedSlotTime(currentEnd)} slot countdown is active.`
    );
  };

  const handleSimulateComplete6hCycle = (investmentId: string) => {
    if (!wallet) return;
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;
    if (inv.planId === 'daily-deposit' || inv.planId === 'fixed-deposit') return;
    const now = Date.now();
    
    // Calculate dynamic cyclePayout based on active rules for simulation
    let current6hRate = 0.041;
    if (inv.planId === 'long-term') {
      current6hRate = rules?.longTerm6hRate !== undefined ? rules.longTerm6hRate : 0.033;
    } else {
      current6hRate = rules?.shortTerm6hRate !== undefined ? rules.shortTerm6hRate : 0.041;
    }
    const cyclePayout = Math.round(((inv.investedAmount * current6hRate) / 100) * 100) / 100;
    
    const isRoyaltyInv = inv.royaltyStage === '1825D_ROYALTY';
    const nextCycleNum = (inv.completedCyclesCount || 0) + 1;
    const currentEnd = getNextFixedCycleTimestamp(now + 1000);
    const currentStart = currentEnd - 6 * 3600 * 1000;

    const cycleTx: Transaction = {
      id: `txn-sim-cyc-${Date.now()}`,
      type: 'RETURN_PAYOUT',
      amount: cyclePayout,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'CYC' + Math.floor(10000000 + Math.random() * 90000000),
      note: isRoyaltyInv
        ? `6-Hour Cycle #${nextCycleNum} return of ${cyclePayout} GP credited to Royalty GP (${inv.planName}) at fixed slot ${formatFixedSlotTime(inv.currentCycleEndTimestamp || now)}`
        : `6-Hour Cycle #${nextCycleNum} return of ${cyclePayout} GP credited to Collected GP (${inv.planName}) at fixed slot ${formatFixedSlotTime(inv.currentCycleEndTimestamp || now)}`,
      noteHi: isRoyaltyInv
        ? `6 घंटे के चक्र #${nextCycleNum} का रिटर्न ${cyclePayout} GP (${formatFixedSlotTime(inv.currentCycleEndTimestamp || now)} स्लॉट) स्वतः कुल रॉयल्टी GP में जमा हुआ (${inv.planName})`
        : `6 घंटे के चक्र #${nextCycleNum} का रिटर्न ${cyclePayout} GP (${formatFixedSlotTime(inv.currentCycleEndTimestamp || now)} स्लॉट) स्वतः कुल प्लान GP में जमा हुआ (${inv.planName})`,
    };

    const updated = investments.map((i) => {
      if (i.id === investmentId) {
        return {
          ...i,
          isInitialLockCompleted: true,
          completedCyclesCount: nextCycleNum,
          earnedSoFar: (i.earnedSoFar || 0) + cyclePayout,
          unclaimedEarnings: (i.unclaimedEarnings || 0) + cyclePayout,
          currentCycleStartTimestamp: currentStart,
          currentCycleEndTimestamp: currentEnd, // synchronized to next fixed slot
        };
      }
      return i;
    });

    setInvestments(updated);
    setStoredInvestments(updated);
    saveInvestmentsToFirestore(updated).catch(console.log);

    let updatedWallet: Wallet | null = null;
    setWallet((prev) => {
      if (!prev) return prev;
      updatedWallet = {
        ...prev,
        totalEarned: isRoyaltyInv ? (prev.totalEarned || 0) : (prev.totalEarned || 0) + cyclePayout,
        royaltyEarned: isRoyaltyInv ? (prev.royaltyEarned || 0) + cyclePayout : (prev.royaltyEarned || 0),
      };
      setStoredWallet(updatedWallet);
      // Earnings are persisted via apiUpdateInvestment/apiCreateTransaction; never push full stale wallet from cycle tick
      return updatedWallet;
    });

    const newTxns: Transaction[] = [cycleTx];
    
    if (rules?.isReferralEnabled === true && currentUser) {
      const allUsers = getAllUsers();
      const l1SponsorCode = currentUser.referredBy?.trim().toUpperCase();
      if (l1SponsorCode) {
        const l1User = allUsers.find(u => u.referralCode?.toUpperCase() === l1SponsorCode || u.loginId.toUpperCase() === l1SponsorCode);
        if (l1User && l1User.id !== currentUser.id && (rules?.referralL1Percent || 0) > 0) {
          const l1Bonus = Math.round(((cyclePayout * (rules?.referralL1Percent || 0)) / 100) * 100) / 100;
          if (l1Bonus > 0) {
            newTxns.push({
              id: `txn-sim-ref-l1-${Date.now()}`,
              userId: l1User.id,
              userLoginId: l1User.loginId,
              userName: l1User.name,
              userPhone: l1User.phone,
              type: 'REFERRAL_BONUS',
              amount: l1Bonus,
              date: new Date().toISOString(),
              timestamp: now,
              status: 'SUCCESS',
              referenceId: 'REF' + Math.floor(10000000 + Math.random() * 90000000),
              note: `Level 1 Team Earning Bonus (${rules?.referralL1Percent || 0}%) from ${currentUser.name} (Simulated)`,
              noteHi: `टीम सदस्य ${currentUser.name} की अर्निंग पर लेवल 1 रेफरल बोनस (${rules?.referralL1Percent || 0}%) मिला (सिम्युलेटेड)`,
            });
          }

          const l2SponsorCode = l1User.referredBy?.trim().toUpperCase();
          if (l2SponsorCode) {
            const l2User = allUsers.find(u => u.referralCode?.toUpperCase() === l2SponsorCode || u.loginId.toUpperCase() === l2SponsorCode);
            if (l2User && l2User.id !== currentUser.id && l2User.id !== l1User.id && (rules?.referralL2Percent || 0) > 0) {
              const l2Bonus = Math.round(((cyclePayout * (rules?.referralL2Percent || 0)) / 100) * 100) / 100;
              if (l2Bonus > 0) {
                newTxns.push({
                  id: `txn-sim-ref-l2-${Date.now()}`,
                  userId: l2User.id,
                  userLoginId: l2User.loginId,
                  userName: l2User.name,
                  userPhone: l2User.phone,
                  type: 'REFERRAL_BONUS',
                  amount: l2Bonus,
                  date: new Date().toISOString(),
                  timestamp: now,
                  status: 'SUCCESS',
                  referenceId: 'REF' + Math.floor(10000000 + Math.random() * 90000000),
                  note: `Level 2 Team Earning Bonus (${rules?.referralL2Percent || 0}%) from ${currentUser.name} (Simulated)`,
                  noteHi: `टीम सदस्य ${currentUser.name} की अर्निंग पर लेवल 2 रेफरल बोनस (${rules?.referralL2Percent || 0}%) मिला (सिम्युलेटेड)`,
                });
              }
            }
          }
        }
      }
    }

    // Call apiCreateTransaction for each transaction to persist and credit sponsor wallets on server
    newTxns.forEach((txn) => {
      apiCreateTransaction(txn, txn.userId).catch(console.log);
    });

    setTransactions((prev) => {
      const updatedTxns = [...newTxns, ...prev];
      setStoredTransactions(updatedTxns);
      saveTransactionsToFirestore(updatedTxns).catch(console.log);
      return updatedTxns;
    });

    confetti({ particleCount: 60, spread: 70, origin: { y: 0.5 } });
    showToast(
      isHi ? '💰 6 घंटे की अर्निंग (GP) जमा हुई!' : '💰 6-Hour Earning (GP) Credited!',
      isHi
        ? `+${formatGP(cyclePayout)} सीधे आपके Collected GP में जुड़ गए हैं (निकासी के लिए CP में बदलें) और अगला 6 घंटे का टाइमर चालू हो गया है।`
        : `+${formatGP(cyclePayout)} credited directly into Collected GP (convert to CP to withdraw) and 6h timer restarted.`
    );
  };

  // Fast-Forward to 641-Day Maturity (Req #9)
  const handleSimulateMaturity641Days = (investmentId: string) => {
    const updated = investments.map((inv) => {
      if (inv.id === investmentId) {
        return {
          ...inv,
          daysCompleted: inv.durationDays || 641,
          isMatured: true,
          isInitialLockCompleted: true,
        };
      }
      return inv;
    });

    setInvestments(updated);
    confetti({ particleCount: 100, spread: 90, origin: { y: 0.5 } });
    showToast(
      isHi ? '🎉 641 दिन की परिपक्वता पूर्ण हुई!' : '🎉 641 Days Maturity Reached!',
      isHi
        ? 'प्लान 641 दिन पूरे कर चुका है। अब आप उसी ID से रिन्यू कर सकते हैं अथवा पूरा मूलधन व अर्निंग निकालकर प्रमाणपत्र प्राप्त कर सकते हैं।'
        : '641 days completed! You can now renew under the same Plan ID or withdraw principal + earnings with official certificate.'
    );
  };

  // Option 1: Renew Plan (Req #9)
  const handleRenewPlan = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;

    const now = Date.now();
    const lockedUntil = now + 24 * 3600 * 1000;
    const cycleDurationMs = 6 * 3600 * 1000;

    const updated = investments.map((i) => {
      if (i.id === investmentId) {
        return {
          ...i,
          daysCompleted: 0,
          isMatured: false,
          renewedCount: (i.renewedCount || 0) + 1,
          activationTimestamp: now,
          lockedUntilTimestamp: lockedUntil,
          isInitialLockCompleted: false,
          lockCongratulationsShown: false,
          currentCycleStartTimestamp: lockedUntil,
          currentCycleEndTimestamp: getNextFixedCycleTimestamp(lockedUntil),
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(now + (i.durationDays || 641) * 86400000).toISOString().split('T')[0],
        };
      }
      return i;
    });

    setInvestments(updated);

    const renewTx: Transaction = {
      id: `txn-renew-${now}`,
      type: 'INVEST',
      amount: inv.investedAmount,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'RNW' + Math.floor(10000000 + Math.random() * 90000000),
      note: `Plan ${inv.planUniqueId || inv.id} renewed for another ${inv.durationDays || 641} days (Term #${(inv.renewedCount || 0) + 2})`,
      noteHi: `प्लान ID ${inv.planUniqueId || inv.id} को पुनः ${inv.durationDays || 641} दिनों के लिए रिन्यू किया गया`,
    };

    setTransactions((prev) => [renewTx, ...prev]);

    confetti({ particleCount: 90, spread: 80 });
    showToast(
      isHi ? '🔄 प्लान सफलतापूर्वक रिन्यू हुआ!' : '🔄 Plan Successfully Renewed!',
      isHi
        ? `यूनिक प्लान ID (${inv.planUniqueId || inv.id}) के तहत ${inv.durationDays || 641} दिनों का नया कार्यकाल प्रारंभ हो गया है।`
        : `Plan ID (${inv.planUniqueId || inv.id}) has been renewed for another term.`
    );
  };

  // Option 2: Claim Principal & Rest Earning + Close Plan + Certificate (Req #9)
  const handleClaimMaturityClose = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;

    const totalEarned = inv.earnedSoFar || 0;
    const totalWithdrawn = inv.totalWithdrawn || 0;
    const remainingEarnings = Math.max(0, totalEarned - totalWithdrawn);
    const totalPayoutAmount = Math.round((inv.investedAmount + remainingEarnings) * 100) / 100;
    const isDailyDepositInv = inv.planId === 'daily-deposit';
    const isFixedDepositInv = inv.planId === 'fixed-deposit';

    if (isDailyDepositInv) {
      const ddpCheck = computeDailyDepositStatus(inv, Date.now());
      if (!ddpCheck.isMatured && !inv.isMatured && ddpCheck.elapsedPlanDays < ddpCheck.durationDays) {
        showToast(
          isHi ? '🔒 निकासी अभी लॉक है' : '🔒 Withdrawal Locked',
          isHi
            ? `दैनिक जमा RD योजना में कुल जमा राशि व फायदा की निकासी पूरे 1 साल (${ddpCheck.durationDays} दिन / 12 माह) पूर्ण होने पर ही सक्रिय होगी।`
            : `Daily Deposit RD withdrawal unlocks strictly after 1 Year (${ddpCheck.durationDays} days / 12 months).`
        );
        return;
      }
    }

    if (isFixedDepositInv) {
      const fdCheck = computeFixedDepositStatus(inv, Date.now());
      if (!fdCheck.isMatured && !inv.isMatured && fdCheck.elapsedPlanDays < fdCheck.durationDays) {
        showToast(
          isHi ? '🔒 FD निकासी अभी लॉक है' : '🔒 FD Withdrawal Locked',
          isHi
            ? `सावधि जमा (FD) में मूलधन व ${fdCheck.annualRate}% फिक्स्ड ब्याज की निकासी पूरे ${fdCheck.tenureYears} साल (${fdCheck.durationDays} दिन) पूर्ण होने पर ही सक्रिय होगी।`
            : `Fixed Deposit payout unlocks strictly after ${fdCheck.tenureYears} Years (${fdCheck.durationDays} days).`
        );
        return;
      }
    }

    const certPrefix = isDailyDepositInv ? 'DDP360' : isFixedDepositInv ? 'FD' : '641';
    const certNum = `GCAP-CERT-${certPrefix}-${Math.floor(100000 + Math.random() * 900000)}`;

    const updatedInv: ActiveInvestment = {
      ...inv,
      status: 'COMPLETED',
      isMatured: true,
      certificateIssued: true,
      certificateNumber: certNum,
      totalWithdrawn: (isDailyDepositInv || isFixedDepositInv) ? totalEarned : (inv.totalWithdrawn || 0),
      claimedSoFar: (isDailyDepositInv || isFixedDepositInv) ? totalEarned : ((inv.claimedSoFar || 0) + remainingEarnings),
      unclaimedEarnings: 0,
    };

    const updatedInvestments = investments.map((i) => (i.id === investmentId ? updatedInv : i));

    const updatedWallet: Wallet = {
      ...wallet,
      gpBalance: Math.round(((wallet.gpBalance || 0) + inv.investedAmount) * 100) / 100,
      totalEarned: (isDailyDepositInv || isFixedDepositInv)
        ? Math.round(((wallet.totalEarned || 0) + remainingEarnings) * 100) / 100
        : (wallet.totalEarned || 0),
      totalInvested: Math.max(0, Math.round(((wallet.totalInvested || 0) - inv.investedAmount) * 100) / 100),
    };

    const now = Date.now();
    const termLabel = isDailyDepositInv ? 360 : (inv.durationDays || 641);
    const payoutTx: Transaction = {
      id: `txn-maturity-${now}`,
      userId: currentUser?.id,
      userLoginId: currentUser?.loginId,
      userName: currentUser?.name || 'Investor User',
      userPhone: currentUser?.phone || '',
      type: 'CAPITAL_RETURN',
      amount: totalPayoutAmount,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'MAT' + Math.floor(10000000 + Math.random() * 90000000),
      note: `${termLabel}-Day Maturity: Principal ${formatGP(inv.investedAmount)} returned to GP Wallet (Yield: ${formatGP(remainingEarnings)} in Collected GP — convert to CP to withdraw) for ${inv.planUniqueId || inv.id}`,
      noteHi: `${termLabel}-दिवसीय परिपक्वता: मूलधन ${formatGP(inv.investedAmount)} GP वॉलेट में वापस (लाभ: ${formatGP(remainingEarnings)} Collected GP में — निकासी हेतु CP में बदलें)`,
    };

    const extraTxns: Transaction[] = [payoutTx];
    if ((isDailyDepositInv || isFixedDepositInv) && remainingEarnings > 0) {
      extraTxns.unshift({
        id: `txn-mat-yield-${now}`,
        userId: currentUser?.id,
        userLoginId: currentUser?.loginId,
        userName: currentUser?.name || 'Investor User',
        userPhone: currentUser?.phone || '',
        type: 'RETURN_PAYOUT',
        amount: remainingEarnings,
        date: new Date().toISOString(),
        timestamp: now,
        status: 'SUCCESS',
        referenceId: 'RET' + Math.floor(10000000 + Math.random() * 90000000),
        note: `${termLabel}-Day Maturity Interest ${formatGP(remainingEarnings)} credited to Collected Plan GP for ${inv.planUniqueId || inv.id}`,
        noteHi: `${termLabel}-दिवसीय परिपक्वता ब्याज ${formatGP(remainingEarnings)} आपके Collected Plan GP में जमा हुआ`,
      });
    }

    const updatedTxns = [...extraTxns, ...transactions];
    setInvestments(updatedInvestments);
    setStoredInvestments(updatedInvestments);
    setWallet(updatedWallet);
    setStoredWallet(updatedWallet, currentUser?.id);
    setTransactions(updatedTxns);
    setStoredTransactions(updatedTxns);

    if (currentUser?.id) {
      apiUpdateInvestment(updatedInv, updatedWallet, currentUser.id).catch(console.log);
      extraTxns.forEach((tx) => apiCreateTransaction(tx, currentUser.id, updatedWallet).catch(console.log));
      apiUpdateWallet(updatedWallet, currentUser.id).catch(console.log);
    }

    // Open Certificate Modal automatically!
    setSelectedCertificateInvestment(updatedInv);

    confetti({ particleCount: 120, spread: 100 });
    showToast(
      isHi ? '🏆 परिपक्वता क्लेम सफल!' : '🏆 Maturity Claimed!',
      isHi
        ? `मूलधन ${formatGP(inv.investedAmount)} आपके GP बैलेंस में वापस आ गया है और लाभ (${formatGP(remainingEarnings)}) Collected GP में है — निकासी के लिए CP में बदलें!`
        : `Principal ${formatGP(inv.investedAmount)} returned to GP Wallet & yield (${formatGP(remainingEarnings)}) is in Collected GP — convert GP to CP to withdraw!`
    );
  };

  // DAILY DEPOSIT PLAN (1-YEAR / 360-DAY RECURRING DEPOSIT — 6.67% p.a.) INSTALLMENT & SIMULATION HANDLERS
  const handlePayDailyDepositInstallment = async (investmentId: string, daysToPay: number = 1) => {
    if (!wallet || !currentUser?.id) return;
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv || inv.planId !== 'daily-deposit' || inv.status !== 'ACTIVE') return;

    const statusBefore = computeDailyDepositStatus(inv, Date.now());
    const durationDays = statusBefore.durationDays;
    const remainingPlanDays = Math.max(0, durationDays - statusBefore.paidDaysCount);
    if (remainingPlanDays <= 0) {
      showToast(
        isHi ? `✅ सभी ${durationDays} RD किश्तें पूर्ण` : `✅ All ${durationDays} RD Installments Complete`,
        isHi ? `इस 1 साल की RD योजना की सभी ${durationDays} दैनिक किश्तें जमा हो चुकी हैं।` : `All ${durationDays} daily RD deposits are already completed.`
      );
      return;
    }

    const daysCount = Math.min(remainingPlanDays, Math.max(1, Math.floor(daysToPay)));
    const depositAmt = Math.round(statusBefore.dailyInstallment * daysCount * 100) / 100;
    const gpBal = wallet.gpBalance || 0;
    const cpBal = (wallet.cpBalance || 0) + (wallet.cashBalance || 0);
    const gpRate = rules?.gpRatePerRupee && rules.gpRatePerRupee > 0 ? rules.gpRatePerRupee : 0.98;
    if (gpBal + Math.round(cpBal * gpRate * 100) / 100 < depositAmt) {
      showToast(
        isHi ? '⚠️ अपर्याप्त बैलेंस' : '⚠️ Insufficient Balance',
        isHi
          ? `${daysCount} दिन की किश्त के लिए ${formatGP(depositAmt)} चाहिए। कृपया पहले CP वॉलेट में राशि जमा करें।`
          : `${formatGP(depositAmt)} required for ${daysCount} day(s) deposit. Please add funds to your CP balance first.`
      );
      setIsDepositOpen(true);
      return;
    }

    const res = await apiPayDailyDepositInstallment(investmentId, currentUser.id, depositAmt, true, daysCount);
    if (res.success && res.investment) {
      const updatedInvs = investments.map((i) => (i.id === investmentId ? res.investment! : i));
      setInvestments(updatedInvs);
      setStoredInvestments(updatedInvs);
      if (res.wallet) {
        setWallet(res.wallet);
        setStoredWallet(res.wallet, currentUser.id);
      }
      if (res.transaction) {
        const updatedTxns = [res.transaction, ...transactions];
        setTransactions(updatedTxns);
        setStoredTransactions(updatedTxns);
      }
      if (res.treasury) {
        setTreasury(res.treasury);
        setStoredTreasury(res.treasury);
      }
      if (res.treasuryLog) {
        setTreasuryLogs((prev) => [res.treasuryLog!, ...prev]);
      }
      confetti({ particleCount: 50, spread: 60 });
      const statusAfter = computeDailyDepositStatus(res.investment, Date.now());
      showToast(
        isHi
          ? `✅ ${daysCount > 1 ? `${daysCount} दिन का बकाया जमा!` : `दिन #${res.investment.depositDaysCount} किश्त जमा!`}`
          : `✅ ${daysCount > 1 ? `Cleared ${daysCount} Due Days!` : `Day #${res.investment.depositDaysCount} Deposited!`}`,
        isHi
          ? `${formatGP(depositAmt)} जमा मूलधन में जुड़े (कुल जमा: ${formatGP(res.investment.investedAmount)})। माह पूरा होने पर इसी जमा मूलधन पर ${statusAfter.rate}% (+${formatGP(statusAfter.projectedNextMonthInterest)}) मासिक ब्याज जुड़ेगा (शेष बकाया: ${statusAfter.dueDays} दिन)।`
          : `Added ${formatGP(depositAmt)} to deposited principal (${formatGP(res.investment.investedAmount)}). Next 30d month-end credits ${statusAfter.rate}% (+${formatGP(statusAfter.projectedNextMonthInterest)}) strictly on deposited principal (Remaining Dues: ${statusAfter.dueDays}d).`
      );
    } else {
      showToast(
        isHi ? '❌ किश्त जमा नहीं हो सकी' : '❌ Deposit Failed',
        res.error || (isHi ? 'कृपया पुनः प्रयास करें।' : 'Please try again.')
      );
    }
  };

  const shiftDailyDepositByMs = (inv: ActiveInvestment, shiftMs: number, now: number): {
    finalInv: ActiveInvestment;
    addedInterest: number;
    uniqueNewTxns: Transaction[];
    statusAfter: ReturnType<typeof computeDailyDepositStatus>;
  } => {
    const prevEarned = Number(inv.earnedSoFar || 0);
    const shiftedHistory = (Array.isArray(inv.dailyDepositHistory) && inv.dailyDepositHistory.length > 0
      ? inv.dailyDepositHistory
      : [{
          day: 1,
          daysCovered: Number(inv.depositDaysCount || 1),
          amount: Number(inv.investedAmount || 0),
          principalAfter: Number(inv.investedAmount || 0),
          timestamp: Number(inv.activationTimestamp || now),
          date: new Date(Number(inv.activationTimestamp || now)).toISOString(),
          interestCyclesCredited: Number(inv.interestDaysCredited ?? inv.daysCompleted ?? 0),
        }]
    ).map((h) => ({
      ...h,
      timestamp: Number(h.timestamp || now) - shiftMs,
      date: new Date(Number(h.timestamp || now) - shiftMs).toISOString(),
    }));

    const shiftedInv: ActiveInvestment = {
      ...inv,
      activationTimestamp: Number(inv.activationTimestamp || now) - shiftMs,
      lastDepositTimestamp: inv.lastDepositTimestamp ? inv.lastDepositTimestamp - shiftMs : undefined,
      dailyDepositHistory: shiftedHistory,
    };

    const rec = reconcileAllInvestmentsWithTime([shiftedInv], rules, now);
    const finalInv = (rec.updatedInvestments[0] || shiftedInv) as ActiveInvestment;
    const addedInterest = Math.max(0, Math.round((Number(finalInv.earnedSoFar || 0) - prevEarned) * 100) / 100);
    const statusAfter = computeDailyDepositStatus(finalInv, now);

    const existingTxnIds = new Set(transactions.map((t) => t.id));
    const uniqueNewTxns = (rec.newTransactions || []).filter((t) => t?.id && !existingTxnIds.has(t.id));

    return { finalInv, addedInterest, uniqueNewTxns, statusAfter };
  };

  const handleSimulateDailyDepositNextDay = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv || inv.planId !== 'daily-deposit' || inv.status !== 'ACTIVE') return;
    const now = Date.now();
    const ONE_DAY_MS = 86400 * 1000;
    const { finalInv, addedInterest, uniqueNewTxns, statusAfter } = shiftDailyDepositByMs(inv, ONE_DAY_MS, now);

    const updatedInvs = investments.map((i) => (i.id === investmentId ? finalInv : i));
    const updatedTxns = uniqueNewTxns.length > 0 ? [...uniqueNewTxns, ...transactions] : transactions;
    setInvestments(updatedInvs);
    setStoredInvestments(updatedInvs);
    if (uniqueNewTxns.length > 0) {
      setTransactions(updatedTxns);
      setStoredTransactions(updatedTxns);
    }

    if (currentUser?.id) {
      apiUpdateInvestment(finalInv, currentUser.id).catch(console.log);
      uniqueNewTxns.forEach((tx) => apiCreateTransaction(tx, currentUser.id).catch(console.log));
    }

    showToast(
      isHi ? `⏳ +24 घंटे आगे (दिन #${statusAfter.elapsedPlanDays})` : `⏳ +24 Hours Elapsed (Day #${statusAfter.elapsedPlanDays})`,
      addedInterest > 0
        ? (isHi
            ? `माह #${statusAfter.elapsedMonths} पूरा हुआ! कुल जमा RD मूलधन (${formatGP(finalInv.investedAmount)}) पर +${formatGP(addedInterest)} मासिक ब्याज (${statusAfter.rate}% वार्षिक) जुड़ा। बकाया: ${statusAfter.dueDays} दिन।`
            : `Month #${statusAfter.elapsedMonths} completed! +${formatGP(addedInterest)} RD interest (${statusAfter.rate}% p.a.) credited on deposited principal ${formatGP(finalInv.investedAmount)}. Dues: ${statusAfter.dueDays}d.`)
        : (isHi
            ? `दिन #${statusAfter.elapsedPlanDays} (माह पूर्ण होने पर RD ब्याज जुड़ेगा, अनुमानित: +${formatGP(statusAfter.projectedNextMonthInterest)})। बकाया (Dues): ${statusAfter.dueDays} दिन (${formatGP(statusAfter.dueAmount)})।`
            : `Day #${statusAfter.elapsedPlanDays} (RD interest credits at 30d month-end, projected: +${formatGP(statusAfter.projectedNextMonthInterest)}). Pending Dues: ${statusAfter.dueDays} day(s) (${formatGP(statusAfter.dueAmount)}).`)
    );
  };

  const handleSimulateDailyDepositNextMonth = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv || inv.planId !== 'daily-deposit' || inv.status !== 'ACTIVE') return;
    const now = Date.now();
    const ONE_MONTH_MS = 30 * 86400 * 1000;
    const { finalInv, addedInterest, uniqueNewTxns, statusAfter } = shiftDailyDepositByMs(inv, ONE_MONTH_MS, now);

    const updatedInvs = investments.map((i) => (i.id === investmentId ? finalInv : i));
    const updatedTxns = uniqueNewTxns.length > 0 ? [...uniqueNewTxns, ...transactions] : transactions;
    setInvestments(updatedInvs);
    setStoredInvestments(updatedInvs);
    if (uniqueNewTxns.length > 0) {
      setTransactions(updatedTxns);
      setStoredTransactions(updatedTxns);
    }

    if (currentUser?.id) {
      apiUpdateInvestment(finalInv, currentUser.id).catch(console.log);
      uniqueNewTxns.forEach((tx) => apiCreateTransaction(tx, currentUser.id).catch(console.log));
    }

    confetti({ particleCount: 45, spread: 60 });
    showToast(
      isHi ? `📅 +30 दिन आगे (RD माह #${statusAfter.elapsedMonths}/12 पूर्ण!)` : `📅 +30 Days Elapsed (RD Month #${statusAfter.elapsedMonths}/12 Complete!)`,
      isHi
        ? `जमा RD मूलधन ${formatGP(finalInv.investedAmount)} पर +${formatGP(addedInterest)} ब्याज (${statusAfter.rate}% वार्षिक आधार) अर्निंग GP में जुड़ा। कुल फायदा: ${formatGP(finalInv.earnedSoFar || 0)}।`
        : `+${formatGP(addedInterest)} (${statusAfter.rate}% p.a. RD) credited strictly on deposited principal ${formatGP(finalInv.investedAmount)}. Total RD Profit: ${formatGP(finalInv.earnedSoFar || 0)}.`
    );
  };

  const handleSimulateDailyDepositMaturity180Days = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv || inv.planId !== 'daily-deposit') return;
    const now = Date.now();
    const durationDays = 360;
    const activation = Number(inv.activationTimestamp || now);
    const targetActivation = now - durationDays * 86400 * 1000;
    const deltaShift = Math.max(0, activation - targetActivation);

    const { finalInv: reconciledInv, uniqueNewTxns } = shiftDailyDepositByMs(inv, deltaShift, now);
    const finalInv: ActiveInvestment = {
      ...reconciledInv,
      durationDays,
      daysCompleted: durationDays,
      isMatured: true,
    };

    const updatedInvs = investments.map((i) => (i.id === investmentId ? finalInv : i));
    const updatedTxns = uniqueNewTxns.length > 0 ? [...uniqueNewTxns, ...transactions] : transactions;
    setInvestments(updatedInvs);
    setStoredInvestments(updatedInvs);
    if (uniqueNewTxns.length > 0) {
      setTransactions(updatedTxns);
      setStoredTransactions(updatedTxns);
    }

    if (currentUser?.id) {
      apiUpdateInvestment(finalInv, currentUser.id).catch(console.log);
      uniqueNewTxns.forEach((tx) => apiCreateTransaction(tx, currentUser.id).catch(console.log));
    }

    confetti({ particleCount: 90, spread: 80 });
    showToast(
      isHi ? '🟢 1 साल (360 दिन / 12 माह RD) पूर्ण — परिपक्वता सक्रिय!' : '🟢 1 Year (360d / 12M RD) Complete — Maturity Active!',
      isHi
        ? `अब कार्ड पर परिपक्वता क्लेम बटन चालू हो गया है — कुल जमा मूलधन (${formatGP(finalInv.investedAmount)}) + कुल RD फायदा (${formatGP(finalInv.earnedSoFar || 0)}) क्लेम करके निकासी हेतु GP → CP में बदल सकते हैं।`
        : `Claim button is now ACTIVE! Claim deposited principal (${formatGP(finalInv.investedAmount)}) + RD profit (${formatGP(finalInv.earnedSoFar || 0)}) and convert GP → CP to withdraw.`
    );
  };

  // LONG TERM PLAN (365-DAY) -> Transition to 1461-Day Royalty Lock (Req #10)
  const handleTransitionToRoyalty1461D = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;

    const now = Date.now();
    const updated = investments.map((i) => {
      if (i.id === investmentId) {
        return {
          ...i,
          royaltyStage: '1461D_LOCK' as const,
          durationDays: 1461,
          daysCompleted: 0,
          isMatured: false,
          endDate: new Date(now + 1461 * 86400000).toISOString().split('T')[0],
        };
      }
      return i;
    });

    setInvestments(updated);

    const tx: Transaction = {
      id: `txn-royalty-lock-${now}`,
      type: 'INVEST',
      amount: inv.investedAmount,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'ROY' + Math.floor(10000000 + Math.random() * 90000000),
      note: `Plan ${inv.planUniqueId || inv.id} transitioned into 1461-Day Royalty Lock Path`,
      noteHi: `प्लान ID ${inv.planUniqueId || inv.id} 1461-दिवसीय रॉयल्टी लॉक योजना में स्थानांतरित हुआ`,
    };

    setTransactions((prev) => [tx, ...prev]);

    confetti({ particleCount: 100, spread: 90 });
    showToast(
      isHi ? '👑 1461-दिवसीय रॉयल्टी लॉक सक्रिय!' : '👑 1461-Day Royalty Lock Activated!',
      isHi
        ? `आपका प्लान (${inv.planUniqueId || inv.id}) 1461 दिनों के लिए लॉक हो गया है। हर 6 घंटे में 0.033% GP प्राप्त होता रहेगा।`
        : `Plan (${inv.planUniqueId || inv.id}) locked for 1461 days with 0.033% GP credited every 6 hours.`
    );
  };

  // LONG TERM PLAN (1461-DAY MATURITY) -> Claim Principal + Enter 1825-Day Royalty Phase (Req #11 & #12)
  const handleClaim1461DAndEnterRoyalty1825D = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;

    const totalEarned = inv.earnedSoFar || 0;
    const totalWithdrawn = inv.totalWithdrawn || 0;
    const remainingEarnings = Math.max(0, totalEarned - totalWithdrawn);
    // Return Principal + Rest Earnings at Day 1461
    const payoutAmount = inv.investedAmount + remainingEarnings;

    const now = Date.now();
    const updatedInv: ActiveInvestment = {
      ...inv,
      royaltyStage: '1825D_ROYALTY' as const,
      principalWithdrawnAt1461D: true,
      durationDays: 1825,
      daysCompleted: 0,
      royaltyDaysCompleted: 0,
      isMatured: false,
      claimedSoFar: inv.claimedSoFar + remainingEarnings,
      unclaimedEarnings: 0,
    };

    const updatedInvestments = investments.map((i) => (i.id === investmentId ? updatedInv : i));

    const updatedWallet: Wallet = {
      ...wallet,
      gpBalance: Math.round(((wallet.gpBalance || 0) + inv.investedAmount) * 100) / 100,
      totalInvested: Math.max(0, wallet.totalInvested - inv.investedAmount),
    };

    const tx: Transaction = {
      id: `txn-royalty-claim-${now}`,
      type: 'CAPITAL_RETURN',
      amount: payoutAmount,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'ROY' + Math.floor(10000000 + Math.random() * 90000000),
      note: `1461-Day Royalty Maturity: Principal ${formatGP(inv.investedAmount)} returned to GP Wallet + Rest Yield ${formatGP(remainingEarnings)}. Entered 1825-Day Lifetime Royalty!`,
      noteHi: `1461-दिवसीय रॉयल्टी परिपक्वता: मूलधन ${formatGP(inv.investedAmount)} GP वॉलेट में वापस + शेष लाभ ${formatGP(remainingEarnings)}। 1825-दिवसीय लाइफटाइम रॉयल्टी में प्रवेश!`,
    };

    setInvestments(updatedInvestments);
    setWallet(updatedWallet);
    setTransactions((prev) => [tx, ...prev]);

    confetti({ particleCount: 140, spread: 110 });
    showToast(
      isHi ? '👑 मूलधन GP वापस प्राप्त & 1825-दिवसीय रॉयल्टी प्रारंभ!' : '👑 Principal GP Returned & 1825-Day Royalty Started!',
      isHi
        ? `${formatGP(inv.investedAmount)} मूलधन GP वॉलेट में वापस मिला! अगले 1825 दिनों (5 वर्ष) तक लगातार रॉयल्टी GP मिलती रहेगी।`
        : `${formatGP(inv.investedAmount)} principal returned to GP Wallet! You will receive 0.033% Royalty GP every 6 hours for 1825 days.`
    );
  };

  // LONG TERM PLAN (1825-DAY ROYALTY MATURITY) -> Close Plan & Issue Grand Royalty Certificate (Req #13)
  const handleClaimFinalRoyaltyMasterClose = (investmentId: string) => {
    const inv = investments.find((i) => i.id === investmentId);
    if (!inv) return;

    const totalEarned = inv.earnedSoFar || 0;
    const totalWithdrawn = inv.totalWithdrawn || 0;
    const remainingEarnings = Math.max(0, totalEarned - totalWithdrawn);

    const certNum = `GCAP-ROYAL-1825-${Math.floor(100000 + Math.random() * 900000)}`;

    const updatedInv: ActiveInvestment = {
      ...inv,
      status: 'COMPLETED',
      isMatured: true,
      certificateIssued: true,
      certificateNumber: certNum,
      certificateType: 'LTP_ROYALTY_MASTER',
      claimedSoFar: inv.claimedSoFar + remainingEarnings,
      unclaimedEarnings: 0,
      royaltyStage: 'COMPLETED' as const,
    };

    const updatedInvestments = investments.map((i) => (i.id === investmentId ? updatedInv : i));

    const updatedWallet: Wallet = {
      ...wallet,
    };

    const now = Date.now();
    const tx: Transaction = {
      id: `txn-royalty-master-${now}`,
      type: 'RETURN_PAYOUT',
      amount: remainingEarnings,
      date: new Date().toISOString(),
      timestamp: now,
      status: 'SUCCESS',
      referenceId: 'MST' + Math.floor(10000000 + Math.random() * 90000000),
      note: `Final 1825-Day Lifetime Royalty Master Completion (${formatGP(remainingEarnings)} Royalty GP) for ${inv.planUniqueId || inv.id}`,
      noteHi: `1825-दिवसीय लाइफटाइम रॉयल्टी मास्टर पूर्ण (${formatGP(remainingEarnings)} रॉयल्टी GP — निकासी हेतु CP में बदलें)`,
    };

    setInvestments(updatedInvestments);
    setWallet(updatedWallet);
    setTransactions((prev) => [tx, ...prev]);

    setSelectedCertificateInvestment(updatedInv);

    confetti({ particleCount: 160, spread: 120 });
    showToast(
      isHi ? '🏆 1825-दिवसीय लाइफटाइम रॉयल्टी मास्टर पूर्ण!' : '🏆 1825-Day Lifetime Royalty Master Completed!',
      isHi
        ? `बधाई हो! आपकी 5-वर्षीय रॉयल्टी योजना पूर्ण हो चुकी है और ग्रैंड रॉयल मास्टर प्रमाणपत्र जारी कर दिया गया है!`
        : `Congratulations! Your 5-Year Royalty Plan is completed and Grand Royalty Master Certificate is issued!`
    );
  };

  // Simulation Triggers for Long Term Plan
  const handleSimulateMaturity365Days = (investmentId: string) => {
    const updated = investments.map((inv) => {
      if (inv.id === investmentId) {
        return {
          ...inv,
          daysCompleted: inv.durationDays || 365,
          isMatured: true,
          isInitialLockCompleted: true,
        };
      }
      return inv;
    });
    setInvestments(updated);
    confetti({ particleCount: 90, spread: 80 });
    showToast(
      isHi ? '⚡ टेस्ट: 365 दिन परिपक्वता पूर्ण' : '⚡ Test: Fast-Forward 365 Days',
      isHi
        ? '365 दिन की परिपक्वता पूर्ण! अब आप क्लोज अथवा 1461-दिवसीय रॉयल्टी प्लान में जाने का विकल्प चुन सकते हैं।'
        : '365 days completed! You can now choose to exit with Certificate or enter 1461-Day Royalty Path.'
    );
  };

  const handleSimulateMaturity1461Days = (investmentId: string) => {
    const updated = investments.map((inv) => {
      if (inv.id === investmentId) {
        return {
          ...inv,
          daysCompleted: 1461,
          isMatured: true,
          isInitialLockCompleted: true,
        };
      }
      return inv;
    });
    setInvestments(updated);
    confetti({ particleCount: 100, spread: 90 });
    showToast(
      isHi ? '⚡ टेस्ट: 1461 दिन रॉयल्टी परिपक्वता पूर्ण' : '⚡ Test: Fast-Forward 1461 Days',
      isHi
        ? '1461 दिन की परिपक्वता पूर्ण! अब आप मूलधन निकालकर 1825-दिवसीय रॉयल्टी अर्निंग चरण में प्रवेश कर सकते हैं।'
        : '1461 days completed! You can now withdraw principal and activate 1825-Day Royalty Phase.'
    );
  };

  const handleSimulateMaturity1825Days = (investmentId: string) => {
    const updated = investments.map((inv) => {
      if (inv.id === investmentId) {
        return {
          ...inv,
          royaltyDaysCompleted: 1825,
          isMatured: true,
          isInitialLockCompleted: true,
        };
      }
      return inv;
    });
    setInvestments(updated);
    confetti({ particleCount: 120, spread: 100 });
    showToast(
      isHi ? '⚡ टेस्ट: 1825 दिन रॉयल्टी मास्टर पूर्ण' : '⚡ Test: Fast-Forward 1825 Days',
      isHi
        ? '1825-दिवसीय रॉयल्टी मास्टर पूर्ण! अब आप फाइनल क्लोज करके ग्रैंड रॉयल्टी मास्टर सर्टिफिकेट प्राप्त कर सकते हैं।'
        : '1825 days royalty master complete! Final close with Grand Royalty Master Certificate available.'
    );
  };

  // Render main dashboard content
  const renderDashboardContent = () => (
    <div className="space-y-6">
      {/* Dynamic Live Header / Welcome Notice from OTA Remote Config */}
      <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900/90 border border-emerald-500/20 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                {isHi ? 'लाइव इन-ऐप सिंक एक्टिव' : 'Live In-App OTA Active'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Ver {liveConfig?.appVersion || 'v2.0'}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                {isHi ? 'बिना री-इन्स्टॉल ऑटो-अपडेट' : 'Zero Reinstall Updates'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight pt-1">
              {isHi ? (liveConfig?.heroHeadlineHi || 'स्मार्ट निवेश, दैनिक रिटर्न') : (liveConfig?.heroHeadline || 'Smart Investment & Daily Returns')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              {isHi
                ? (liveConfig?.heroSubtextHi || 'शॉर्ट टर्म (641D) एवं लॉन्ग टर्म (365D) में सुरक्षित निवेश करें। 100% मूलधन सुरक्षा एवं स्वचालित 6-घंटे रिटर्न।')
                : (liveConfig?.heroSubtext || 'Invest safely in Short Term (641D) and Long Term (365D) plans with 100% capital guarantee and 6-hour automated payouts.')}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setDesktopTab('plans')}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isHi ? 'सभी प्लान्स देखें' : 'View Plans'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modern Desktop Category Tabs Navigation (Category-Wise Menu) */}
      <DesktopCategoryNav
        activeTab={desktopTab}
        onTabChange={setDesktopTab}
        language={language}
        activeInvestmentsCount={activeInvestmentsList.length}
      />

      {/* Back Navigation Bar (When viewing any sub-screen on desktop) */}
      <div ref={desktopContentTopRef} className="scroll-mt-4">
      {desktopTab !== 'dashboard' && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 px-4 flex items-center justify-between shadow-lg mb-4">
          <button
            onClick={() => setDesktopTab('dashboard')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isHi ? '← वापस मुख्य स्क्रीन पर जाएं (Back to Home)' : '← Back to Main Dashboard'}</span>
          </button>
          <div className="text-xs text-slate-400 hidden sm:flex items-center gap-2">
            <span>{isHi ? 'वर्तमान दृश्य:' : 'Current Screen:'}</span>
            <span className="text-amber-400 font-bold uppercase tracking-wider">{desktopTab}</span>
          </div>
        </div>
      )}
      </div>

      {/* Category 1: Overview / Dashboard (Amazon & Flipkart Style Deals & Showcase) */}
      {desktopTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <CelebrationBannerCard user={currentUser} language={language} />
          {/* Flipkart / Amazon Style Hero Banner & Deal Sliders */}
          <EcommerceBanner
            language={language}
            wallet={displayWallet}
            plans={plans}
            onNavigateTab={(tab) => setDesktopTab(tab as DesktopCategoryTab)}
            onOpenDeposit={() => setIsDepositOpen(true)}
            onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
          />

          <WalletCard
            wallet={displayWallet}
            language={language}
            rules={rules}
            investments={userOwnedInvestments}
            activeInvestmentsCount={activeInvestmentsList.length}
            unclaimedReturnsTotal={unclaimedReturnsTotal}
            dailyProjectedTotal={dailyProjectedTotal}
            onOpenDeposit={() => setIsDepositOpen(true)}
            onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
            onOpenSwap={(dir) => openSwapModal(dir || 'CP_TO_GP')}
            onOpenGpTransfer={() => checkSuspendedAction(() => setIsGpTransferOpen(true), isHi ? 'जीपी ट्रांसफर' : 'GP Transfer')}
            onClaimAllReturns={handleClaimAllReturns}
          />

          {(() => {
            const ddpDues = investments
              .filter((i) => i.planId === 'daily-deposit' && i.status === 'ACTIVE')
              .map((inv) => ({ inv, status: computeDailyDepositStatus(inv, Date.now()) }))
              .filter((x) => !x.status.isMatured && x.status.dueDays > 0);
            if (ddpDues.length === 0) return null;
            const totalDueDays = ddpDues.reduce((s, x) => s + x.status.dueDays, 0);
            const totalDueAmt = Math.round(ddpDues.reduce((s, x) => s + x.status.dueAmount, 0) * 100) / 100;
            return (
              <div className="bg-gradient-to-r from-rose-950/60 via-amber-950/40 to-slate-900 border border-rose-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-rose-200">
                    {isHi
                      ? `⚠️ दैनिक जमा बकाया (Pending Dues): ${totalDueDays} दिन • ${formatGP(totalDueAmt)}`
                      : `⚠️ Pending Daily RD Dues: ${totalDueDays} Day(s) • ${formatGP(totalDueAmt)}`}
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isHi
                      ? 'रोज़ की जमा GP राशि जुड़कर महीने की RD किस्त बनती है (50 GP/दिन = 1,500 GP/माह)। 1 साल (360 दिन) पूर्ण होने पर कुल जमा GP + फायदा अनलॉक होता है।'
                      : 'Daily GP deposits pool into monthly RD installments (50 GP/day = 1,500 GP/mo). Total deposited + RD profit GP unlock at 1-Year (360d) maturity.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePayDailyDepositInstallment(ddpDues[0].inv.id, 1)}
                    className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer transition-all"
                  >
                    {isHi ? `1 दिन जमा करें (${formatGP(ddpDues[0].status.dailyInstallment)})` : `Pay 1 Due Day (${formatGP(ddpDues[0].status.dailyInstallment)})`}
                  </button>
                  {ddpDues[0].status.dueDays > 1 && (
                    <button
                      type="button"
                      onClick={() => handlePayDailyDepositInstallment(ddpDues[0].inv.id, ddpDues[0].status.dueDays)}
                      className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition-all"
                    >
                      {isHi ? `पूरा ${ddpDues[0].status.dueDays} दिन जमा (${formatGP(ddpDues[0].status.dueAmount)})` : `Clear All ${ddpDues[0].status.dueDays}d (${formatGP(ddpDues[0].status.dueAmount)})`}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          <div id="investments-section">
            <Suspense fallback={null}>
              <ActiveInvestments
                investments={investments}
                language={language}
                rules={rules}
                wallet={wallet}
                transactions={transactions}
                onClaimReturn={handleClaimSingleReturn}
                onSimulateComplete24hLock={handleSimulateComplete24hLock}
                onSimulateComplete6hCycle={handleSimulateComplete6hCycle}
                onSimulateMaturity641Days={handleSimulateMaturity641Days}
                onRenewPlan={handleRenewPlan}
                onClaimMaturityClose={handleClaimMaturityClose}
                onPayDailyDepositInstallment={handlePayDailyDepositInstallment}
                onSimulateDailyDepositNextDay={handleSimulateDailyDepositNextDay}
                onSimulateDailyDepositNextMonth={handleSimulateDailyDepositNextMonth}
                onSimulateDailyDepositMaturity180Days={handleSimulateDailyDepositMaturity180Days}
                onViewCertificate={(inv) => setSelectedCertificateInvestment(inv)}
                onTransitionToRoyalty1461D={handleTransitionToRoyalty1461D}
                onClaim1461DAndEnterRoyalty1825D={handleClaim1461DAndEnterRoyalty1825D}
                onClaimFinalRoyaltyMasterClose={handleClaimFinalRoyaltyMasterClose}
                onSimulateMaturity365Days={handleSimulateMaturity365Days}
                onSimulateMaturity1461Days={handleSimulateMaturity1461Days}
                onSimulateMaturity1825Days={handleSimulateMaturity1825Days}
                onNavigateToPlans={() => setDesktopTab('plans')}
              />
            </Suspense>
          </div>

          <div id="plans-section">
            <PlansList
              language={language}
              onSelectPlan={(plan) => handleOpenInvest(plan)}
              plans={plans}
              searchFilter={searchQuery}
              onOpenGuides={handleOpenGuides}
            />
          </div>

          <div id="transactions-section">
            <TransactionsTable
              transactions={transactions}
              language={language}
              user={currentUser}
              onViewVoucher={(tx) => {
                setSelectedVoucherTxn(tx);
                setIsVoucherModalOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Category 2: Investment Plans */}
      {desktopTab === 'plans' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <PlansList
            language={language}
            onSelectPlan={(plan) => handleOpenInvest(plan)}
            plans={plans}
            searchFilter={searchQuery}
            onOpenGuides={handleOpenGuides}
          />
        </div>
      )}

      {/* Category 3: Active Portfolio / Investments */}
      {desktopTab === 'investments' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <Suspense fallback={null}>
            <ActiveInvestments
              investments={investments}
              language={language}
              rules={rules}
              wallet={wallet}
              transactions={transactions}
              onClaimReturn={handleClaimSingleReturn}
              onSimulateComplete24hLock={handleSimulateComplete24hLock}
              onSimulateComplete6hCycle={handleSimulateComplete6hCycle}
              onSimulateMaturity641Days={handleSimulateMaturity641Days}
              onRenewPlan={handleRenewPlan}
              onClaimMaturityClose={handleClaimMaturityClose}
              onPayDailyDepositInstallment={handlePayDailyDepositInstallment}
              onSimulateDailyDepositNextDay={handleSimulateDailyDepositNextDay}
              onSimulateDailyDepositNextMonth={handleSimulateDailyDepositNextMonth}
              onSimulateDailyDepositMaturity180Days={handleSimulateDailyDepositMaturity180Days}
              onViewCertificate={(inv) => setSelectedCertificateInvestment(inv)}
              onTransitionToRoyalty1461D={handleTransitionToRoyalty1461D}
              onClaim1461DAndEnterRoyalty1825D={handleClaim1461DAndEnterRoyalty1825D}
              onClaimFinalRoyaltyMasterClose={handleClaimFinalRoyaltyMasterClose}
              onSimulateMaturity365Days={handleSimulateMaturity365Days}
              onSimulateMaturity1461Days={handleSimulateMaturity1461Days}
              onSimulateMaturity1825Days={handleSimulateMaturity1825Days}
              onNavigateToPlans={() => setDesktopTab('plans')}
            />
          </Suspense>
        </div>
      )}

      {/* Category 4: Wallet & Transaction Ledger */}
      {desktopTab === 'wallet' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <WalletCard
            wallet={displayWallet}
            language={language}
            rules={rules}
            investments={userOwnedInvestments}
            activeInvestmentsCount={activeInvestmentsList.length}
            unclaimedReturnsTotal={unclaimedReturnsTotal}
            dailyProjectedTotal={dailyProjectedTotal}
            onOpenDeposit={() => setIsDepositOpen(true)}
            onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
            onOpenSwap={(dir) => openSwapModal(dir || 'CP_TO_GP')}
            onClaimAllReturns={handleClaimAllReturns}
          />
          <TransactionsTable
            transactions={transactions}
            language={language}
            user={currentUser}
            onViewVoucher={(tx) => {
              setSelectedVoucherTxn(tx);
              setIsVoucherModalOpen(true);
            }}
          />
        </div>
      )}

      {/* Category 5: Interactive Calculator */}
      {desktopTab === 'calculator' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <RoiCalculator
            language={language}
            onSelectPlanAndAmount={(plan, amt) => handleOpenInvest(plan, amt)}
            plans={plans}
            rules={rules}
          />
        </div>
      )}

      {/* Category 6: Official Rules & Policies */}
      {desktopTab === 'rules' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      {isHi ? 'GCap आधिकारिक नियम व नीतियां (Rules & Regulations)' : 'GCap Official Rules & Regulations'}
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono border border-emerald-500/30">
                      {isHi ? 'सक्रिय नीतियां' : 'Active Rules'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {isHi
                      ? 'पारदर्शी निवेश शर्तें, 100% मूलधन सुरक्षा और त्वरित 24x7 निकासी नीति।'
                      : 'Transparent terms, 100% capital guarantee, and instant withdrawal rules.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="btn-open-rules-full"
                  onClick={() => setIsRulesOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all cursor-pointer shadow-md shadow-emerald-700/20"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isHi ? 'पूरे नियम पढ़ें' : 'View Full Rules'}</span>
                </button>
                <button
                  id="btn-edit-rules-quick"
                  onClick={() => setIsRulesOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-xs transition-all cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isHi ? '⚙️ नियम कस्टमाइज़ करें' : '⚙️ Edit Rules'}</span>
                </button>
                <button
                  id="btn-open-referral-quick"
                  onClick={() => setIsReferralOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium text-xs transition-all cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isHi ? 'रेफरल लिंक' : 'Referral'}</span>
                </button>
              </div>
            </div>

            {/* 4 Core Rule Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                  1. {isHi ? 'डिपॉजिट सीमा' : 'Deposit Limit'}
                </span>
                <p className="text-sm font-bold font-mono text-emerald-400 mt-1">
                  Min: {formatINR(rules?.minDeposit || 0)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isHi ? '0% शुल्क • तत्काल UPI / QR' : 'Zero fee • Instant UPI / QR'}
                </p>
              </div>

              <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                  2. {isHi ? 'दैनिक रिटर्न चक्र' : 'Daily ROI Engine'}
                </span>
                <p className="text-sm font-bold text-white mt-1">
                  24-Hr Cycle
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isHi ? 'कभी भी Claim करें या वॉलेट में जोड़ें' : 'Claim to wallet anytime'}
                </p>
              </div>

              <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                  3. {isHi ? 'मूलधन वापसी गारंटी' : 'Capital Guarantee'}
                </span>
                <p className="text-sm font-bold text-emerald-400 mt-1">
                  100% Refund
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isHi ? 'प्लान समाप्ति पर पूरा मूलधन वापस' : 'Principal returned on maturity'}
                </p>
              </div>

              <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                  4. {isHi ? 'निकासी व ट्रांसफर' : 'Withdrawal Policy'}
                </span>
                <p className="text-sm font-bold font-mono text-amber-300 mt-1">
                  Min: {formatINR(rules?.minWithdrawal || 0)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {rules?.withdrawalFeePercent || 0 === 0 ? (isHi ? '0% मुफ़्त' : '0% Fee') : `${rules?.withdrawalFeePercent || 0}% Fee`} • {rules?.withdrawalTiming || "24 Hrs"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category 7: Official Live Corporate E-Book & PDF */}
      {desktopTab === 'ebook' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <Suspense fallback={<PageLoader />}>
            <GCapEbookReader
              variant="panel"
              language={language}
              companyProfile={companyProfile}
              plans={plans}
              rules={rules}
              liveConfig={liveConfig}
              treasury={treasury}
            />
          </Suspense>
        </div>
      )}

      {/* Architecture Explainer Card */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-xs text-slate-400">
        <div className="flex items-center gap-2.5 text-slate-200 font-bold text-sm mb-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <span>
            {isHi
              ? 'वेबसाइट + Android ऐप एक ही डेटाबेस पर कैसे काम करते हैं?'
              : 'How Web + Android App Share the Same Database:'}
          </span>
        </div>
        <p className="leading-relaxed mb-3">
          {isHi
            ? 'जब भी कोई यूज़र वेबसाइट या Android मोबाइल ऐप में पैसे जोड़ता है (Deposit) या निवेश करता है, वह सीधे एक ही केंद्रीय डेटाबेस (जैसे Firebase Firestore या PostgreSQL API) में दर्ज होता है। ऊपर दिए गए "📱 मोबाइल व्यू" बटन को दबाकर आप देख सकते हैं कि वही डेटा दोनों जगह एक साथ कैसे सिंक रहता है।'
            : 'Whenever a user deposits funds or starts an investment via the website or Android app, all actions update the same centralized database (e.g. Firebase Firestore or REST API). Use the "📱 Mobile View" button in the top navbar to experience the seamless live sync.'}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800 text-[11px]">
          <div className="flex items-center gap-4 text-slate-500">
            <span>• Firestore / REST API Ready</span>
            <span>• Real-time Daily Accrual Engine</span>
            <span>• Multi-Device Synchronized</span>
          </div>
          <button
            id="btn-reset-demo"
            onClick={handleResetData}
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isHi ? 'डेमो डेटा रीसेट करें' : 'Reset Demo State'}</span>
          </button>
        </div>
      </div>

    </div>
  );

  useEffect(() => {
    if (!currentUser) {
      if (onSessionExpired) {
        onSessionExpired();
      } else {
        onLoggedOut();
      }
    }
  }, [currentUser, onSessionExpired, onLoggedOut]);

  if (!currentUser) {
    return <PageLoader />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white overflow-x-hidden w-full max-w-full">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 max-w-sm w-full bg-slate-900/95 border border-emerald-500/40 shadow-2xl shadow-emerald-950/50 rounded-2xl p-4 flex items-start gap-3 animate-in slide-in-from-top-5 duration-300 backdrop-blur-md">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white tracking-tight">{toastMessage.title}</h4>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{toastMessage.desc}</p>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-500 hover:text-slate-300 text-xs p-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Emergency Maintenance Mode Banner Only (Regular live updates run quietly in background without screen clutter) */}
      {viewMode === 'web' && liveConfig?.maintenanceMode && (
        <LiveAnnouncementBanner
          config={liveConfig}
          language={language}
          onCheckUpdates={() =>
            showToast(
              isHi ? '✅ ऐप पूर्णतः अप-टू-डेट है!' : '✅ System is on latest live version!',
              isHi
                ? `वर्ज़न ${liveConfig?.appVersion} के सभी नियम व प्लान्स तुरंत सिंक हैं। रीइन्स्टॉल की आवश्यकता नहीं है।`
                : `Version ${liveConfig?.appVersion} is synchronized across all clients with zero reinstall.`
            )
          }
        />
      )}

      {/* Admin Impersonation Return Banner */}
      {impersonatedByAdmin && currentUser && (
        <div className="bg-gradient-to-r from-cyan-950 via-blue-950 to-slate-950 border-b border-cyan-500/50 px-3 sm:px-6 py-2.5 text-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xl sticky top-0 z-50">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-black text-[10px] uppercase tracking-wider shrink-0">
              {isHi ? 'एडमिन व्यू मोड' : 'Admin View'}
            </span>
            <span className="font-bold text-white truncate">
              {currentUser.name} <span className="text-cyan-300 font-mono">({currentUser.loginId})</span>
            </span>
          </div>
          <button
            id="btn-return-to-admin-panel"
            type="button"
            onClick={handleReturnToAdminPanel}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-md shrink-0"
          >
            <span>← {isHi ? 'एडमिन पैनल पर वापस जाएं' : 'Back to Admin Panel'}</span>
          </button>
        </div>
      )}

      {/* Suspended User Banner */}
      {currentUser && currentUser.status === 'SUSPENDED' && (
        <div className="bg-gradient-to-r from-amber-950 via-slate-950 to-amber-950 border-b border-amber-500/50 px-4 py-3 text-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xl sticky top-0 z-40">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0 font-bold animate-pulse text-base">
              🚫
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[10px] font-extrabold uppercase tracking-wider">
                  {isHi ? '⚠️ खाता निलंबित (Suspended Mode)' : '⚠️ Account Suspended'}
                </span>
                <span className="text-emerald-400 font-bold text-[11px]">
                  {isHi ? '✅ आप फंड जमा (Deposit) कर सकते हैं' : '✅ You can deposit funds normally'}
                </span>
              </div>
              <p className="text-amber-200 truncate mt-0.5 text-xs">
                <strong className="text-white">{isHi ? 'निलंबन का कारण:' : 'Reason:'}</strong>{' '}
                {currentUser.suspendedReason || currentUser.suspendedReasonHi || (isHi ? 'सुरक्षा या सत्यापन हेतु खाता निलंबित किया गया है।' : 'Account suspended for verification.')}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setSuspendedActionTitle('');
              setIsSuspendedModalOpen(true);
            }}
            className="gcap-btn-gold px-3.5 py-1.5 text-xs shrink-0 active:scale-95"
          >
            <span>{isHi ? 'पूरा विवरण देखें' : 'View Full Details'}</span>
          </button>
        </div>
      )}

      {/* Top Navigation Bar (Web Mode Only) */}
      {viewMode === 'web' && (
        <Navbar
          wallet={displayWallet}
          treasury={treasury || undefined}
          investments={investments}
          language={language}
          onLanguageChange={setLanguage}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenDeposit={() => checkSuspendedAction(() => setIsDepositOpen(true), isHi ? 'फंड जमा (Deposit)' : 'Fund Deposit')}
          onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
          onOpenRules={() => setIsRulesOpen(true)}
          onOpenReferral={() => setIsReferralOpen(true)}
          onSimulateDay={handleSimulateDay}
          isSimulating={isSimulating}
          currentUser={currentUser}
          onLogout={handleLogout}
          isAdminHubActive={adminViewMode === 'ADMIN_HUB'}
          onToggleAdminHub={() =>
            setAdminViewMode((prev) => (prev === 'ADMIN_HUB' ? 'INVESTOR_VIEW' : 'ADMIN_HUB'))
          }
          liveConfig={liveConfig || undefined}
          desktopTab={desktopTab}
          onDesktopTabChange={setDesktopTab}
          onSearchQuery={(q) => {
            setSearchQuery(q);
            setDesktopTab('plans');
          }}
          onOpenMenuDrawer={() => setIsMenuDrawerOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          unreadMessagesCount={unreadMessagesCount}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onSelectAdminSubTab={setAdminMobileTab}
          onRefreshApp={() => window.location.reload()}
          onGoHome={handleGoHome}
          onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
        />
      )}

      {/* Global Slide-Over Navigation Drawer with Categorized Menus & Submenus */}
      <NavigationDrawer
        isOpen={isMenuDrawerOpen}
        onClose={() => setIsMenuDrawerOpen(false)}
        language={language}
        onLanguageChange={setLanguage}
        wallet={displayWallet}
        treasury={treasury || undefined}
        currentUser={currentUser}
        onLogout={handleLogout}
        activeTab={desktopTab}
        onSelectTab={(tab) => {
          setDesktopTab(tab);
          setMobileTab(tab);
        }}
        onOpenDeposit={() => checkSuspendedAction(() => setIsDepositOpen(true), isHi ? 'फंड जमा (Deposit)' : 'Fund Deposit')}
        onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
        onOpenSwap={() => openSwapModal('CP_TO_GP')}
        onOpenRules={() => setIsRulesOpen(true)}
        onOpenReferral={() => setIsReferralOpen(true)}
        onOpenAgreement={() => setIsAgreementOpen(true)}
        onOpenManual={() => setIsUserManualOpen(true)}
        onOpenGuides={handleOpenGuides}
        onSimulateDay={handleSimulateDay}
        isSimulating={isSimulating}
        isAdminHubActive={adminViewMode === 'ADMIN_HUB'}
        onToggleAdminHub={() =>
          setAdminViewMode((prev) => (prev === 'ADMIN_HUB' ? 'INVESTOR_VIEW' : 'ADMIN_HUB'))
        }
        onSelectAdminSubTab={(subTab) => {
          setAdminViewMode('ADMIN_HUB');
          setAdminMobileTab(subTab);
          setIsMenuDrawerOpen(false);
        }}
        activeAdminSubTab={adminMobileTab}
        pendingTxCount={transactions.filter((t) => t.status === 'PENDING').length}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
          onOpenSocialHub={() => setIsSocialHubOpen(true)}
        onOpenYouTubeChannel={() => setIsYouTubeChannelOpen(true)}
        onOpenWebsite={navigateToWebsite}
        onOpenEbook={() => setIsEbookOpen(true)}
        onOpenCertificateSample={() => window.dispatchEvent(new CustomEvent('gcap_admin_tool_action', { detail: 'CERT_SAMPLE' }))}
        onOpenLegalAgreement={() => window.dispatchEvent(new CustomEvent('gcap_admin_tool_action', { detail: 'LEGAL_AGREEMENT' }))}
        onResetSystemFresh={handleResetData}
      />

      {/* Main Viewport */}
      <main className={viewMode === 'web' ? "w-full max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-3 sm:py-8 overflow-x-hidden" : "w-full max-w-full p-0 overflow-x-hidden"}>
        {/* Global Admin Treasury Low Alert Banner (if balance < threshold) */}
        {currentUser.role === 'ADMIN' && treasury && treasury.balance < (treasury.minAlertThreshold || DEFAULT_ALERT_THRESHOLD) && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-rose-950/80 via-slate-900 to-rose-950/80 border-2 border-rose-500/80 shadow-2xl shadow-rose-950/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold text-lg shrink-0 shadow-lg shadow-rose-500/40">
                🚨
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-rose-300 uppercase tracking-wide">
                    {isHi ? '⚠️ क्रिटिकल एडमिन अलर्ट: कंपनी बैलेंस कम!' : '⚠️ Critical Admin Alert: Low Treasury Balance!'}
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono font-black">
                    {'< ₹'}{(treasury?.minAlertThreshold || DEFAULT_ALERT_THRESHOLD).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slate-200 mt-0.5">
                  {isHi
                    ? `कंपनी का मुख्य बैलेंस घटकर ₹${(treasury?.balance || 0).toLocaleString('en-IN')} रह गया है। यूज़र्स के निवेश के लिए तुरंत मुख्य बैलेंस बढ़ाएं!`
                    : `Company treasury reserve is down to ₹${(treasury?.balance || 0).toLocaleString('en-IN')}. Replenish immediately to ensure smooth user investments!`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                onClick={async () => {
                  try {
                    // 1. Instantly update UI for better feedback
                    const addedAmount = 1000000;
                    const balanceBefore = treasury?.balance || 0;
                    const balanceAfter = balanceBefore + addedAmount;
                    
                    const optimisticTreasury = {
                      ...treasury!,
                      balance: balanceAfter,
                      totalInjected: (treasury?.totalInjected || 0) + addedAmount,
                      lastUpdated: new Date().toISOString()
                    };
                    
                    setTreasury(optimisticTreasury);
                    setAdminViewMode('ADMIN_HUB');
                    
                    // 2. Perform actual logic which saves to storage and DB
                    handleQuickAddCompanyBalance(addedAmount);
                    
                    showToast(
                      isHi ? '✅ ₹10 लाख सफलतापूर्वक जोड़े गए' : '✅ ₹10L Added Successfully',
                      isHi ? 'कंपनी मुख्य बैलेंस अपडेट हो गया है।' : 'Company main reserve has been replenished.'
                    );
                  } catch (err) {
                    console.log('Failed to add 10L balance:', err);
                  }
                }}
                className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
              >
                + {isHi ? '₹10 लाख तुरंत जोड़ें' : 'Add ₹10L Now'}
              </button>
              {adminViewMode !== 'ADMIN_HUB' && (
                <button
                  onClick={() => setAdminViewMode('ADMIN_HUB')}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-all cursor-pointer"
                >
                  {isHi ? 'एडमिन हब जाएं →' : 'Go to Admin Hub →'}
                </button>
              )}
            </div>
          </div>
        )}

        {!impersonatedByAdmin && currentUser.role === 'ADMIN' && viewMode === 'web' ? (
          <div>
            <Suspense fallback={<PageLoader />}>
              <AdminPanel
                adminUser={currentUser}
                language={language}
                externalActiveSubTab={adminMobileTab}
                onExternalActiveSubTabChange={(tab) => setAdminMobileTab(tab as any)}
                rules={rules}
                wallet={displayWallet}
                transactions={transactions}
                plans={plans}
                investments={investments}
                treasury={treasury}
                treasuryLogs={treasuryLogs}
                backups={backups}
                currentPayload={getCurrentSystemPayload()}
                liveConfig={liveConfig || undefined}
                onUpdateLiveConfig={handleUpdateLiveConfig}
                onResetLiveConfig={handleResetLiveConfig}
                smsSettings={smsSettings}
                onOpenRules={() => setIsRulesOpen(true)}
                onSwitchToInvestorView={() => {}}
                onLogout={handleLogout}
                onAddPlan={handleAdminAddPlan}
                onUpdatePlan={handleAdminUpdatePlan}
                onDeletePlan={handleAdminDeletePlan}
                onResetPlans={handleAdminResetPlans}
                onAddTransaction={handleAdminAddTransaction}
                onUpdateTransaction={handleAdminUpdateTransaction}
                onDeleteTransaction={handleAdminDeleteTransaction}
                onSimulateComplete24hLock={handleSimulateComplete24hLock}
                onSimulateComplete6hCycle={handleSimulateComplete6hCycle}
                onSimulateMaturity641Days={handleSimulateMaturity641Days}
                onAdminAddCompanyBalance={handleAdminAddCompanyBalance}
                onAdminDeductCompanyBalance={handleAdminDeductCompanyBalance}
                onUpdateTreasuryDirect={(t, logs) => {
                  setTreasury(t);
                  if (logs) setTreasuryLogs(logs);
                }}
                onResetSystemFresh={handleResetData}
                onQuickAddCompanyBalance={handleQuickAddCompanyBalance}
                onResetTreasury={handleResetTreasury}
                onRunMidnightBackupNow={handleRunMidnightBackupNow}
                onCreateManualSnapshot={handleCreateManualSnapshot}
                onRestoreBackup={handleRestoreBackup}
                onDeleteBackup={handleDeleteBackup}
                messages={messages}
                onSendMessage={handleSendAdminMessage}
                onDeleteMessage={handleDeleteAdminMessage}
                onRefreshMessages={refreshMessages}
                onConvertAdminFeeGpToRupees={handleConvertAdminFeeGpToRupees}
                companyProfile={companyProfile}
                onSaveCompanyProfile={handleSaveCompanyProfile}
                onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
                onOpenUserPanel={handleOpenUserPanel}
              />
            </Suspense>
          </div>
        ) : viewMode === 'web' ? (
          <>
            {renderDashboardContent()}
          </>
        ) : (
          <AndroidFrame
            activeTab={adminViewMode === 'ADMIN_HUB' ? adminMobileTab : mobileTab}
            onTabChange={adminViewMode === 'ADMIN_HUB' ? (tab) => setAdminMobileTab(tab as any) : setMobileTab}
            language={language}
            onLanguageChange={setLanguage}
            onExitMobile={() => setViewMode('web')}
            currentUser={currentUser}
            onLogout={handleLogout}
            onSearchQuery={(q) => {
              if (adminViewMode !== 'ADMIN_HUB') {
                setSearchQuery(q);
                setMobileTab('plans');
              }
            }}
            wallet={displayWallet}
            treasury={treasury || undefined}
            investments={investments}
            onOpenDeposit={() => setIsDepositOpen(true)}
            onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
            onOpenSwap={() => openSwapModal('CP_TO_GP')}
            onOpenRules={() => setIsRulesOpen(true)}
            onOpenReferral={() => setIsReferralOpen(true)}
            isAdminHubActive={!impersonatedByAdmin && currentUser.role === 'ADMIN'}
            onToggleAdminHub={impersonatedByAdmin ? handleReturnToAdminPanel : undefined}
            unreadMessagesCount={unreadMessagesCount}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenProfile={() => setIsProfileOpen(true)}
            onGoHome={handleGoHome}
            onOpenEbook={() => setIsEbookOpen(true)}
            onOpenMenuDrawer={() => setIsMenuDrawerOpen(true)}
          >
            {!impersonatedByAdmin && currentUser.role === 'ADMIN' ? (
              <Suspense fallback={<PageLoader />}>
                <AdminPanel
                  adminUser={currentUser}
                  language={language}
                  rules={rules}
                  wallet={displayWallet}
                  transactions={transactions}
                  plans={plans}
                  investments={investments}
                  treasury={treasury}
                  treasuryLogs={treasuryLogs}
                  backups={backups}
                  currentPayload={getCurrentSystemPayload()}
                  liveConfig={liveConfig || undefined}
                  onUpdateLiveConfig={handleUpdateLiveConfig}
                  onResetLiveConfig={handleResetLiveConfig}
                  onOpenRules={() => setIsRulesOpen(true)}
                  onSwitchToInvestorView={() => {}}
                  onLogout={handleLogout}
                  onAddPlan={handleAdminAddPlan}
                  onUpdatePlan={handleAdminUpdatePlan}
                  onDeletePlan={handleAdminDeletePlan}
                  onResetPlans={handleAdminResetPlans}
                  onAddTransaction={handleAdminAddTransaction}
                  onUpdateTransaction={handleAdminUpdateTransaction}
                  onDeleteTransaction={handleAdminDeleteTransaction}
                  onSimulateComplete24hLock={handleSimulateComplete24hLock}
                  onSimulateComplete6hCycle={handleSimulateComplete6hCycle}
                  onSimulateMaturity641Days={handleSimulateMaturity641Days}
                  onAdminAddCompanyBalance={handleAdminAddCompanyBalance}
                  onAdminDeductCompanyBalance={handleAdminDeductCompanyBalance}
                  onUpdateTreasuryDirect={(t, logs) => {
                    setTreasury(t);
                    if (logs) setTreasuryLogs(logs);
                  }}
                  onResetSystemFresh={handleResetData}
                  onQuickAddCompanyBalance={handleQuickAddCompanyBalance}
                  onResetTreasury={handleResetTreasury}
                  onRunMidnightBackupNow={handleRunMidnightBackupNow}
                  onCreateManualSnapshot={handleCreateManualSnapshot}
                  onRestoreBackup={handleRestoreBackup}
                  onDeleteBackup={handleDeleteBackup}
                  messages={messages}
                  onSendMessage={handleSendAdminMessage}
                  onDeleteMessage={handleDeleteAdminMessage}
                  onRefreshMessages={refreshMessages}
                  externalActiveSubTab={adminMobileTab}
                  onExternalActiveSubTabChange={(tab) => setAdminMobileTab(tab as any)}
                  onConvertAdminFeeGpToRupees={handleConvertAdminFeeGpToRupees}
                  companyProfile={companyProfile}
                  onSaveCompanyProfile={handleSaveCompanyProfile}
                  onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
                  onOpenUserPanel={handleOpenUserPanel}
                />
              </Suspense>
            ) : (
              <>
                {mobileTab === 'dashboard' && (
                  <div className="space-y-4">
                    <CelebrationBannerCard user={currentUser} language={language} />
                    {/* Flipkart / Amazon Mobile Hero Carousel Banner */}
                    <EcommerceBanner
                      language={language}
                      wallet={displayWallet}
                      plans={plans}
                      onNavigateTab={(tab) => setMobileTab(tab)}
                      onOpenDeposit={() => setIsDepositOpen(true)}
                      onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
                    />

                    <WalletCard
                      wallet={displayWallet}
                      language={language}
                      rules={rules}
                      investments={userOwnedInvestments}
                      activeInvestmentsCount={activeInvestmentsList.length}
                      unclaimedReturnsTotal={unclaimedReturnsTotal}
                      dailyProjectedTotal={dailyProjectedTotal}
                      onOpenDeposit={() => setIsDepositOpen(true)}
                      onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
                      onOpenSwap={(dir) => openSwapModal(dir || 'CP_TO_GP')}
                      onClaimAllReturns={handleClaimAllReturns}
                    />

                    {(() => {
                      const ddpDues = investments
                        .filter((i) => i.planId === 'daily-deposit' && i.status === 'ACTIVE')
                        .map((inv) => ({ inv, status: computeDailyDepositStatus(inv, Date.now()) }))
                        .filter((x) => !x.status.isMatured && x.status.dueDays > 0);
                      if (ddpDues.length === 0) return null;
                      const totalDueDays = ddpDues.reduce((s, x) => s + x.status.dueDays, 0);
                      const totalDueAmt = Math.round(ddpDues.reduce((s, x) => s + x.status.dueAmount, 0) * 100) / 100;
                      return (
                        <div className="bg-gradient-to-r from-rose-950/60 via-amber-950/40 to-slate-900 border border-rose-500/40 rounded-2xl p-3.5 space-y-2 shadow-lg">
                          <div className="flex items-center justify-between text-xs font-black text-rose-200">
                            <span>{isHi ? `⚠️ दैनिक जमा बकाया (Dues): ${totalDueDays} दिन` : `⚠️ Daily Deposit Dues: ${totalDueDays}d`}</span>
                            <span className="font-mono text-rose-300">{formatGP(totalDueAmt)}</span>
                          </div>
                          <p className="text-[10px] text-slate-300">
                            {isHi
                              ? 'हर 30 दिन का रोज़ जमा जुड़कर महीने की RD किस्त बनता है; 1 साल (360 दिन) बाद कुल जमा GP + फायदा अनलॉक।'
                              : 'Every 30 days of daily GP deposits pools into 1 Monthly RD installment; unlocks at 1-Year (360d) maturity.'}
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handlePayDailyDepositInstallment(ddpDues[0].inv.id, 1)}
                              className="flex-1 py-1.5 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                            >
                              {isHi ? `1 दिन जमा (${formatGP(ddpDues[0].status.dailyInstallment)})` : `Pay 1d (${formatGP(ddpDues[0].status.dailyInstallment)})`}
                            </button>
                            {ddpDues[0].status.dueDays > 1 && (
                              <button
                                type="button"
                                onClick={() => handlePayDailyDepositInstallment(ddpDues[0].inv.id, ddpDues[0].status.dueDays)}
                                className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                              >
                                {isHi ? `पूरा ${ddpDues[0].status.dueDays} दिन (${formatGP(ddpDues[0].status.dueAmount)})` : `Clear ${ddpDues[0].status.dueDays}d`}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {mobileTab === 'calculator' && (
                  <div className="space-y-4">
                    <RoiCalculator
                      language={language}
                      onSelectPlanAndAmount={(plan, amt) => handleOpenInvest(plan, amt)}
                      plans={plans}
                      rules={rules}
                    />
                  </div>
                )}

                {mobileTab === 'plans' && (
                  <PlansList
                    language={language}
                    onSelectPlan={(plan) => handleOpenInvest(plan)}
                    plans={plans}
                    searchFilter={searchQuery}
                  />
                )}

                {mobileTab === 'investments' && (
                  <Suspense fallback={null}>
                    <ActiveInvestments
                      investments={investments}
                      language={language}
                      rules={rules}
                      wallet={wallet}
                      transactions={transactions}
                      onClaimReturn={handleClaimSingleReturn}
                      onSimulateComplete24hLock={handleSimulateComplete24hLock}
                      onSimulateComplete6hCycle={handleSimulateComplete6hCycle}
                      onSimulateMaturity641Days={handleSimulateMaturity641Days}
                      onRenewPlan={handleRenewPlan}
                      onClaimMaturityClose={handleClaimMaturityClose}
                      onPayDailyDepositInstallment={handlePayDailyDepositInstallment}
                      onSimulateDailyDepositNextDay={handleSimulateDailyDepositNextDay}
                      onSimulateDailyDepositNextMonth={handleSimulateDailyDepositNextMonth}
                      onSimulateDailyDepositMaturity180Days={handleSimulateDailyDepositMaturity180Days}
                      onViewCertificate={(inv) => setSelectedCertificateInvestment(inv)}
                      onTransitionToRoyalty1461D={handleTransitionToRoyalty1461D}
                      onClaim1461DAndEnterRoyalty1825D={handleClaim1461DAndEnterRoyalty1825D}
                      onClaimFinalRoyaltyMasterClose={handleClaimFinalRoyaltyMasterClose}
                      onSimulateMaturity365Days={handleSimulateMaturity365Days}
                      onSimulateMaturity1461Days={handleSimulateMaturity1461Days}
                      onSimulateMaturity1825Days={handleSimulateMaturity1825Days}
                      onNavigateToPlans={() => setMobileTab('plans')}
                    />
                  </Suspense>
                )}

                {mobileTab === 'wallet' && (
                  <div className="space-y-4">
                    <WalletCard
                      wallet={displayWallet}
                      language={language}
                      rules={rules}
                      investments={userOwnedInvestments}
                      activeInvestmentsCount={activeInvestmentsList.length}
                      unclaimedReturnsTotal={unclaimedReturnsTotal}
                      dailyProjectedTotal={dailyProjectedTotal}
                      onOpenDeposit={() => setIsDepositOpen(true)}
                      onOpenWithdraw={() => checkSuspendedAction(() => setIsWithdrawOpen(true), isHi ? 'निकासी (Withdrawal)' : 'Withdrawal')}
                      onOpenSwap={(dir) => openSwapModal(dir || 'CP_TO_GP')}
                      onOpenGpTransfer={() => checkSuspendedAction(() => setIsGpTransferOpen(true), isHi ? 'जीपी ट्रांसफर' : 'GP Transfer')}
                      onClaimAllReturns={handleClaimAllReturns}
                    />
                    <TransactionsTable
                      transactions={transactions}
                      language={language}
                      user={currentUser}
                      onViewVoucher={(tx) => {
                        setSelectedVoucherTxn(tx);
                        setIsVoucherModalOpen(true);
                      }}
                    />
                  </div>
                )}

                {mobileTab === 'rules' && (
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-400" />
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                            {isHi ? 'GCap आधिकारिक नियम' : 'GCap Rules'}
                          </h4>
                        </div>
                        <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          {isHi ? 'लागू नीतियां' : 'Active'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">{isHi ? 'कम से कम डिपॉजिट' : 'Min Deposit'}</span>
                          <span className="font-mono font-bold text-emerald-400">{formatINR(rules?.minDeposit || 0)}</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">{isHi ? 'कम से कम निकासी' : 'Min Withdraw'}</span>
                          <span className="font-mono font-bold text-amber-300">{formatINR(rules?.minWithdrawal || 0)}</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">{isHi ? 'निकासी शुल्क' : 'Withdrawal Fee'}</span>
                          <span className="font-mono font-bold text-white">{rules?.withdrawalFeePercent || 0}%</span>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 block">{isHi ? 'मूलधन वापसी' : 'Capital Return'}</span>
                          <span className="font-bold text-emerald-400 text-[11px]">100% Refund</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => setIsRulesOpen(true)}
                          className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer text-center"
                        >
                          {isHi ? 'संपूर्ण नियम व नीतियां' : 'Full Policy'}
                        </button>
                        {(currentUser as any)?.role === 'ADMIN' && (
                          <button
                            onClick={() => setIsRulesOpen(true)}
                            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg transition-colors cursor-pointer"
                          >
                            ⚙️ {isHi ? 'एडिट' : 'Edit'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold block text-amber-300">{isHi ? 'रेफरल कमीशन प्रोग्राम' : 'Referral Bonus'}</span>
                        <span className="text-[11px] text-amber-200/80">L1: {rules?.referralL1Percent || 0}% | L2: {rules?.referralL2Percent || 0}%</span>
                      </div>
                      <button
                        onClick={() => setIsReferralOpen(true)}
                        className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                      >
                        {isHi ? 'लिंक देखें' : 'Get Link'}
                      </button>
                    </div>
                  </div>
                )}

                {mobileTab === 'transactions' && (
                  <TransactionsTable
                    transactions={transactions}
                    language={language}
                    user={currentUser}
                  />
                )}

                {mobileTab === 'ebook' && (
                  <Suspense fallback={<PageLoader />}>
                    <GCapEbookReader
                      variant="panel"
                      language={language}
                      companyProfile={companyProfile}
                      plans={plans}
                      rules={rules}
                      liveConfig={liveConfig}
                      treasury={treasury}
                    />
                  </Suspense>
                )}
              </>
            )}
          </AndroidFrame>
        )}
      </main>

      <Suspense fallback={null}>
        {isDepositOpen && (
          <DepositModal
            isOpen={isDepositOpen}
            onClose={() => setIsDepositOpen(false)}
            language={language}
            rules={rules}
            companyProfile={companyProfile}
            onDepositSuccess={handleDepositSuccess}
          />
        )}

        {isWithdrawOpen && (() => {
          const nowMs = Date.now();
          const lockedDdp = (investments || []).filter(
            (i) => i.planId === 'daily-deposit' && i.status === 'ACTIVE' && !i.isMatured && !computeDailyDepositStatus(i, nowMs).isMatured
          );
          const lockedDdpSummary = lockedDdp.length > 0
            ? {
                amount: Math.round(lockedDdp.reduce((s, i) => s + Number(i.investedAmount || 0) + Number(i.earnedSoFar || 0), 0) * 100) / 100,
                remainingDays: Math.max(...lockedDdp.map((i) => Math.max(1, computeDailyDepositStatus(i, nowMs).durationDays - computeDailyDepositStatus(i, nowMs).elapsedPlanDays))),
              }
            : null;
          return (
            <WithdrawModal
              isOpen={isWithdrawOpen}
              onClose={() => setIsWithdrawOpen(false)}
              wallet={displayWallet}
              language={language}
              rules={rules}
              currentUser={currentUser}
              investments={userOwnedInvestments}
              onWithdrawSuccess={handleWithdrawSuccess}
              onOpenSwap={(dir) => openSwapModal(dir || 'GP_TO_CP')}
              lockedDailyDepositSummary={lockedDdpSummary}
            />
          );
        })()}

        {isProfileOpen && (
          <ProfileModal
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
            currentUser={currentUser}
            language={language}
            companyProfile={companyProfile}
            rules={rules}
            onUpdateRules={handleSaveRules}
            onLanguageChange={setLanguage}
            onUpdateCurrentUser={(updated) => {
              setCurrentUser(updated);
              try {
                localStorage.setItem('gcap_current_user', JSON.stringify(updated));
              } catch {}
            }}
          />
        )}

        {isSwapOpen && (
          <SwapModal
            isOpen={isSwapOpen}
            onClose={() => setIsSwapOpen(false)}
            wallet={displayWallet}
            language={language}
            rules={rules}
            investments={userOwnedInvestments}
            initialDirection={swapDirection}
            onSwapSuccess={handleSwapSuccess}
          />
        )}

        {isInvestOpen && (
          <InvestModal
            isOpen={isInvestOpen}
            onClose={() => setIsInvestOpen(false)}
            plan={selectedPlan}
            wallet={displayWallet}
            companyBalance={treasury ? treasury.balance : undefined}
            language={language}
            rules={rules}
            initialAmount={initialInvestAmount}
            onInvestSuccess={handleInvestSuccess}
            onOpenDeposit={() => setIsDepositOpen(true)}
            onOpenSwap={(dir) => openSwapModal(dir || 'CP_TO_GP')}
          />
        )}

        {isRulesOpen && (
          <RulesModal
            isOpen={isRulesOpen}
            onClose={() => setIsRulesOpen(false)}
            language={language}
            rules={rules}
            currentUser={currentUser}
            onSaveRules={handleSaveRules}
            onResetRules={handleResetRules}
            onOpenGuides={handleOpenGuides}
          />
        )}

        {isReferralOpen && (
          <ReferralModal
            isOpen={isReferralOpen}
            onClose={() => setIsReferralOpen(false)}
            language={language}
            rules={rules}
            currentUser={currentUser}
          />
        )}

        {isVoucherModalOpen && (
          <PaymentVoucherModal
            isOpen={isVoucherModalOpen}
            onClose={() => setIsVoucherModalOpen(false)}
            transaction={selectedVoucherTxn}
            language={language}
            companyProfile={companyProfile}
          />
        )}

        {isGuidesOpen && (
          <GuidesModal
            isOpen={isGuidesOpen}
            onClose={() => setIsGuidesOpen(false)}
            language={language}
            rules={rules}
            plans={plans}
            initialGuide={initialGuide}
          />
        )}

        {isAgreementOpen && (
          <UserAgreementModal
            isOpen={isAgreementOpen}
            onClose={() => setIsAgreementOpen(false)}
            user={currentUser}
            allUsers={getAllUsers()}
            rules={rules}
            plans={plans}
            language={language}
            companyProfile={companyProfile}
          />
        )}

        {isUserManualOpen && (
          <UserManualModal
            isOpen={isUserManualOpen}
            onClose={() => setIsUserManualOpen(false)}
            language={language}
            rules={rules}
            plans={plans}
          />
        )}

        {isEbookOpen && (
          <GCapEbookReader
            variant="modal"
            isOpen={isEbookOpen}
            onClose={() => setIsEbookOpen(false)}
            language={language}
            companyProfile={companyProfile}
            plans={plans}
            rules={rules}
            liveConfig={liveConfig}
            treasury={treasury}
          />
        )}

        {congratulationsInvestment && (
          <LockCongratulationsModal
            onClose={() => handleDismissCongratulations(congratulationsInvestment.id)}
            onViewInvestments={() => {
              handleDismissCongratulations(congratulationsInvestment.id);
              setDesktopTab('investments');
              setMobileTab('investments');
            }}
            investment={congratulationsInvestment}
            language={language}
          />
        )}

        {selectedCertificateInvestment && (
          <MaturityCertificateModal
            isOpen={!!selectedCertificateInvestment}
            onClose={() => setSelectedCertificateInvestment(null)}
            investment={selectedCertificateInvestment}
            user={currentUser}
            language={language}
            companyProfile={companyProfile}
          />
        )}

        {activePopupMessage && (
          <UserMessagePopupModal
            message={activePopupMessage}
            language={language}
            onDismiss={handleDismissPopupMessage}
            onMarkAsReadAndClose={handleMarkAsReadAndClosePopup}
          />
        )}

        {isNotificationsOpen && (
          <NotificationCenterModal
            isOpen={isNotificationsOpen}
            onClose={() => setIsNotificationsOpen(false)}
            messages={userVisibleMessages}
            currentUserId={currentUser?.id}
            language={language}
            onMarkAsRead={handleMarkMessageAsRead}
            onMarkAllAsRead={handleMarkAllMessagesAsRead}
          />
        )}

        {currentUser && isGpTransferOpen && (
          <GpTransferModal
            isOpen={isGpTransferOpen}
            onClose={() => setIsGpTransferOpen(false)}
            currentUser={currentUser}
            wallet={displayWallet}
            language={language}
            usersList={getAllUsers()}
            onExecuteGpTransfer={handleExecuteGpTransfer}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {isSuspendedModalOpen && (
          <SuspendedUserModal
            isOpen={isSuspendedModalOpen}
            onClose={() => setIsSuspendedModalOpen(false)}
            user={currentUser}
            language={language}
            rules={rules}
            actionTitle={suspendedActionTitle}
          />
        )}

        {isYouTubeStudioOpen && (
          <YouTubePromoStudioModal
            isOpen={isYouTubeStudioOpen}
            onClose={() => setIsYouTubeStudioOpen(false)}
            language={language}
            companyProfile={companyProfile}
            rules={rules}
          />
        )}

        {isSocialHubOpen && (
          <SocialMediaHubModal
            isOpen={isSocialHubOpen}
            onClose={() => setIsSocialHubOpen(false)}
            language={language}
            companyProfile={companyProfile}
            currentUser={currentUser}
            onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
            onOpenYouTubeChannel={() => setIsYouTubeChannelOpen(true)}
            onSaveProfileSuccess={() => setCompanyProfile(getStoredCompanyProfile())}
          />
        )}

        {isYouTubeChannelOpen && (
          <YouTubeChannelModal
            isOpen={isYouTubeChannelOpen}
            onClose={() => setIsYouTubeChannelOpen(false)}
            language={language}
            onOpenStudio={() => setIsYouTubeStudioOpen(true)}
            currentUser={currentUser}
          />
        )}
      </Suspense>

    </div>
  );
}
