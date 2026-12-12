import React, { useState } from 'react';
import {
  TrendingUp,
  Wallet as WalletIcon,
  Layers,
  FileText,
  Gift,
  Award,
  LogOut,
  ChevronDown,
  ChevronRight,
  PlusCircle,
  ArrowDownToLine,
  RefreshCw,
  Calculator,
  ShieldCheck,
  Zap,
  Building2,
  BookOpen,
  Globe,
  Monitor,
  Smartphone,
  X,
  User,
  Sliders,
  Clock,
  ExternalLink,
  Sparkles,
  Users,
  Receipt,
  Database,
  Activity,
  CheckCircle2,
  Bot,
  Type,
  Video,
  Youtube,
  Radio,
  BarChart3,
  Bell,
  MessageCircle,
  FileSpreadsheet,
  ShieldAlert,
  RotateCcw,
  FileCheck,
} from 'lucide-react';
import {
  Language,
  UserProfile,
  Wallet,
  DesktopCategoryTab,
  ViewMode,
  CompanyTreasury,
} from '../types';
import { formatINR, formatCP } from '../utils/storage';
import { PRIMARY_COMPANY_LOGO } from '../utils/logoAssets';
import { OFFICIAL_APK_DOWNLOAD_URL } from '../utils/apkConfig';

export type AdminDrawerSubTab =
  | 'OVERVIEW'
  | 'MESSAGES'
  | 'INVESTMENTS'
  | 'TREASURY'
  | 'COMPANY_PROFILE'
  | 'COMPANY_SEAL'
  | 'COMPANY_LOGO'
  | 'BACKUP'
  | 'PLANS'
  | 'USERS'
  | 'TRANSACTIONS'
  | 'OTA'
  | 'DEDUCTIONS'
  | 'CURRENT_ACTIVITY'
  | 'LEDGER'
  | 'WHATSAPP_HUB'
  | 'ROI_CALCULATOR'
  | 'EBOOK'
  | 'BRANCH_TEAM';

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  wallet?: Wallet | null;
  treasury?: CompanyTreasury;
  currentUser?: UserProfile | null;
  onLogout?: () => void;
  activeTab: DesktopCategoryTab;
  onSelectTab: (tab: DesktopCategoryTab) => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenSwap: () => void;
  onOpenRules: () => void;
  onOpenReferral: () => void;
  onOpenGuides?: (guide?: 'SHORT_TERM' | 'LONG_TERM' | 'TDS_REFUND') => void;
  onOpenAgreement?: () => void;
  onOpenManual?: () => void;
  onSimulateDay: () => void;
  isSimulating: boolean;
  isAdminHubActive?: boolean;
  onToggleAdminHub?: () => void;
  onSelectAdminSubTab?: (tab: AdminDrawerSubTab) => void;
  activeAdminSubTab?: string;
  pendingTxCount?: number;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenProfile?: () => void;
  onOpenYouTubeStudio?: () => void;
  onOpenSocialHub?: () => void;
  onOpenYouTubeChannel?: () => void;
  onOpenWebsite?: () => void;
  onOpenEbook?: () => void;
  onOpenCertificateSample?: () => void;
  onOpenLegalAgreement?: () => void;
  onResetSystemFresh?: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  onClose,
  language,
  onLanguageChange,
  wallet,
  treasury,
  currentUser,
  onLogout,
  activeTab,
  onSelectTab,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenSwap,
  onOpenRules,
  onOpenReferral,
  onOpenGuides,
  onOpenAgreement,
  onOpenManual,
  onSimulateDay,
  isSimulating,
  isAdminHubActive,
  onToggleAdminHub,
  onSelectAdminSubTab,
  activeAdminSubTab,
  pendingTxCount = 0,
  viewMode,
  onViewModeChange,
  onOpenProfile,
  onOpenYouTubeStudio,
  onOpenSocialHub,
  onOpenYouTubeChannel,
  onOpenWebsite,
  onOpenEbook,
  onOpenCertificateSample,
  onOpenLegalAgreement,
  onResetSystemFresh,
}) => {
  const isHi = language === 'hi';
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF';

  // Expand/collapse categories cleanly (auto-opens the active category)
  const [expandedAdminSections, setExpandedAdminSections] = useState<Record<string, boolean>>({
    DASHBOARD_PLANS: true,
    FINANCE_LEDGER: false,
    USERS_TEAM: false,
    COMMUNICATION: false,
    DOCUMENTS_LEGAL: false,
    BRANDING: false,
    SYSTEM_SETTINGS: false,
  });

  const [expandedInvestorSections, setExpandedInvestorSections] = useState<Record<string, boolean>>({
    INVESTMENTS: true,
    WALLET: false,
    DOCUMENTS: false,
    REWARDS: false,
    MEDIA_APP: false,
  });

  React.useEffect(() => {
    if (!isOpen) return;
    if (isAdmin) {
      const tab = activeAdminSubTab || 'OVERVIEW';
      if (['TRANSACTIONS', 'TREASURY', 'CURRENT_ACTIVITY', 'DEDUCTIONS'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, FINANCE_LEDGER: true }));
      } else if (['USERS', 'BRANCH_TEAM'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, USERS_TEAM: true }));
      } else if (['MESSAGES', 'WHATSAPP_HUB'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, COMMUNICATION: true }));
      } else if (['EBOOK'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, DOCUMENTS_LEGAL: true }));
      } else if (['COMPANY_PROFILE', 'COMPANY_SEAL', 'COMPANY_LOGO'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, BRANDING: true }));
      } else if (['BACKUP', 'OTA'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, SYSTEM_SETTINGS: true }));
      } else {
        setExpandedAdminSections((prev) => ({ ...prev, DASHBOARD_PLANS: true }));
      }
    } else {
      if (activeTab === 'wallet') {
        setExpandedInvestorSections((prev) => ({ ...prev, WALLET: true }));
      } else if (activeTab === 'ebook' || activeTab === 'rules') {
        setExpandedInvestorSections((prev) => ({ ...prev, DOCUMENTS: true }));
      } else {
        setExpandedInvestorSections((prev) => ({ ...prev, INVESTMENTS: true }));
      }
    }
  }, [isOpen, isAdmin, activeAdminSubTab, activeTab]);

  const [textSize, setTextSize] = useState<'100%' | '108%' | '116%'>(() => {
    try {
      return (localStorage.getItem('gcap_app_text_size') as any) || '108%';
    } catch {
      return '108%';
    }
  });

  const changeTextSize = (size: '100%' | '108%' | '116%') => {
    setTextSize(size);
    try {
      localStorage.setItem('gcap_app_text_size', size);
      document.documentElement.style.setProperty('--app-base-font-size', size);
    } catch {}
  };

  const toggleSection = (section: string) => {
    if (isAdmin) {
      setExpandedAdminSections((prev) => ({ ...prev, [section]: !prev[section] }));
    } else {
      setExpandedInvestorSections((prev) => ({ ...prev, [section]: !prev[section] }));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex overflow-hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative w-[300px] sm:w-[320px] bg-slate-950 border-r border-slate-800/80 h-full flex flex-col shadow-2xl z-10 overflow-hidden text-slate-100">
        
        {/* Clean Top Brand Header */}
        <div className="px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <button
            id="btn-drawer-brand-home"
            onClick={() => {
              onClose();
              if (isAdmin && onSelectAdminSubTab) {
                onSelectAdminSubTab('OVERVIEW');
              } else {
                onSelectTab('dashboard');
              }
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer select-none hover:opacity-85 transition-opacity focus:outline-none min-w-0"
            title={isHi ? 'मुख्य होम पेज पर जाएँ' : 'Go to Home Page'}
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-amber-500/40 bg-slate-900 shrink-0 flex items-center justify-center">
              <img
                src={PRIMARY_COMPANY_LOGO}
                onError={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  if (!img.dataset.triedFallback1) {
                    img.dataset.triedFallback1 = 'true';
                    img.src = '/assets/images/gcap-luxury-gold-3d.jpg';
                  } else if (!img.dataset.triedFallback2) {
                    img.dataset.triedFallback2 = 'true';
                    img.src = '/assets/images/logo.jpg';
                  } else if (!img.dataset.triedFallback3) {
                    img.dataset.triedFallback3 = 'true';
                    img.src = '/logo.jpg';
                  }
                }}
                alt="GCap Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm tracking-tight text-white block truncate">
                GCap OPC Pvt. Ltd.
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                {isAdmin ? (isHi ? 'एडमिन कंट्रोल' : 'Admin Workspace') : (isHi ? 'निवेशक पोर्टल' : 'Investor Portal')}
              </span>
            </div>
          </button>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Slim User & Balance Strip */}
        <div className="px-4 py-2.5 bg-slate-900/50 border-b border-slate-800/80 flex items-center justify-between gap-2">
          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                if (onOpenProfile) {
                  onClose();
                  onOpenProfile();
                }
              }}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-md bg-slate-800 border border-slate-700 text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate group-hover:text-amber-300 transition-colors">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                  {currentUser.loginId}
                </div>
              </div>
            </button>
          ) : (
            <div />
          )}

          <div className="text-right shrink-0">
            <div className="text-[10px] text-slate-400">
              {isAdmin ? (isHi ? 'कंपनी बैलेंस' : 'Treasury') : (isHi ? 'CP बैलेंस' : 'CP Balance')}
            </div>
            <div className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
              {isAdmin
                ? formatINR(treasury?.balance !== undefined ? treasury.balance : (wallet?.cashBalance || 0))
                : formatCP(Math.max(0, (wallet?.cpBalance || 0) + (wallet?.cashBalance || 0)))}
            </div>
          </div>
        </div>

        {/* Clean Category-Wise Navigation Menu Area */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 scrollbar-thin scrollbar-thumb-slate-800">
          {isAdmin ? (
            (() => {
              type DrawerAdminItem = {
                id: AdminDrawerSubTab | 'CERT_SAMPLE' | 'LEGAL_AGREEMENT' | 'RESET_FRESH';
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                badgeCount?: number;
                isAlert?: boolean;
                customClick?: () => void;
              };

              const adminSections: Array<{
                key:
                  | 'DASHBOARD_PLANS'
                  | 'FINANCE_LEDGER'
                  | 'USERS_TEAM'
                  | 'COMMUNICATION'
                  | 'DOCUMENTS_LEGAL'
                  | 'BRANDING'
                  | 'SYSTEM_SETTINGS';
                title: string;
                icon: React.ComponentType<{ className?: string }>;
                accentClass: string;
                items: DrawerAdminItem[];
              }> = [
                {
                  key: 'DASHBOARD_PLANS',
                  title: isHi ? 'डैशबोर्ड व निवेश योजनाएं' : 'Dashboard & Investments',
                  icon: TrendingUp,
                  accentClass: 'text-emerald-400',
                  items: [
                    { id: 'OVERVIEW', label: isHi ? 'डैशबोर्ड' : 'Overview', icon: TrendingUp },
                    { id: 'PLANS', label: isHi ? 'निवेश प्लान्स' : 'Investment Plans', icon: Layers },
                    { id: 'INVESTMENTS', label: isHi ? 'सभी पोर्टफोलियो' : 'All Portfolios', icon: BarChart3 },
                    { id: 'ROI_CALCULATOR', label: isHi ? 'ROI कैलकुलेटर' : 'ROI Calculator', icon: Calculator },
                  ],
                },
                {
                  key: 'FINANCE_LEDGER',
                  title: isHi ? 'वित्त, लेन-देन व लेजर' : 'Finance, Ledger & Tax',
                  icon: WalletIcon,
                  accentClass: 'text-cyan-400',
                  items: [
                    {
                      id: 'TRANSACTIONS',
                      label: isHi ? 'लेन-देन व अप्रूवल' : 'Transactions & Approvals',
                      icon: Clock,
                      badgeCount: pendingTxCount > 0 ? pendingTxCount : undefined,
                      isAlert: pendingTxCount > 0,
                    },
                    { id: 'TREASURY', label: isHi ? 'कंपनी ट्रेजरी' : 'Company Treasury', icon: Building2 },
                    ...(currentUser?.role === 'ADMIN'
                      ? [
                          {
                            id: 'CURRENT_ACTIVITY' as const,
                            label: isHi ? 'टैली प्राइम ERP' : 'TallyPrime ERP',
                            icon: FileSpreadsheet,
                          },
                        ]
                      : []),
                    { id: 'DEDUCTIONS', label: isHi ? 'कटौती व TDS शुल्क' : 'Deductions & TDS', icon: ShieldAlert },
                  ],
                },
                {
                  key: 'USERS_TEAM',
                  title: isHi ? 'यूज़र्स व टीम प्रबंधन' : 'Users & Team',
                  icon: Users,
                  accentClass: 'text-sky-400',
                  items: [
                    { id: 'USERS', label: isHi ? 'यूज़र्स व पासवर्ड' : 'Users & Accounts', icon: Users },
                    { id: 'BRANCH_TEAM', label: isHi ? 'शाखा व ऑफिस टीम' : 'Branch & Office Team', icon: Building2 },
                  ],
                },
                {
                  key: 'COMMUNICATION',
                  title: isHi ? 'संचार व संदेश' : 'Alerts & Messaging',
                  icon: Bell,
                  accentClass: 'text-violet-400',
                  items: [
                    { id: 'MESSAGES', label: isHi ? 'ब्रॉडकास्ट संदेश' : 'Broadcast Alerts', icon: Bell },
                    { id: 'WHATSAPP_HUB', label: isHi ? 'WhatsApp हब' : 'WhatsApp Hub', icon: MessageCircle },
                  ],
                },
                {
                  key: 'DOCUMENTS_LEGAL',
                  title: isHi ? 'दस्तावेज़ व कानूनी रिकॉर्ड' : 'Documents & Legal',
                  icon: BookOpen,
                  accentClass: 'text-amber-400',
                  items: [
                    { id: 'EBOOK', label: isHi ? 'GCap कॉरपोरेट ई-बुक (PDF)' : 'GCap E-Book (Live PDF)', icon: BookOpen },
                    ...(onOpenCertificateSample
                      ? [
                          {
                            id: 'CERT_SAMPLE' as const,
                            label: isHi ? 'प्रमाण पत्र सैंपल' : 'Certificate Sample',
                            icon: Award,
                            customClick: onOpenCertificateSample,
                          },
                        ]
                      : []),
                    ...(onOpenLegalAgreement
                      ? [
                          {
                            id: 'LEGAL_AGREEMENT' as const,
                            label: isHi ? 'कानूनी अनुबंध (PDF)' : 'Legal Agreement (PDF)',
                            icon: FileCheck,
                            customClick: onOpenLegalAgreement,
                          },
                        ]
                      : []),
                  ],
                },
                {
                  key: 'BRANDING',
                  title: isHi ? 'कंपनी पहचान व ब्रांडिंग' : 'Company Branding',
                  icon: Building2,
                  accentClass: 'text-teal-400',
                  items: [
                    { id: 'COMPANY_PROFILE', label: isHi ? 'कंपनी प्रोफाइल' : 'Company Profile', icon: Building2 },
                    { id: 'COMPANY_SEAL', label: isHi ? 'मुहर एवं सील' : 'Stamps & Seals', icon: Award },
                    { id: 'COMPANY_LOGO', label: isHi ? 'कंपनी HD लोगो' : 'Company Logo', icon: Sparkles },
                  ],
                },
                {
                  key: 'SYSTEM_SETTINGS',
                  title: isHi ? 'सिस्टम बैकअप व सेटिंग्स' : 'System & Settings',
                  icon: Sliders,
                  accentClass: 'text-slate-300',
                  items: [
                    { id: 'BACKUP', label: isHi ? 'सिस्टम बैकअप' : 'System Backup', icon: Database },
                    { id: 'OTA', label: isHi ? 'लाइव OTA सेटिंग' : 'Live OTA Config', icon: Radio },
                    ...(onResetSystemFresh
                      ? [
                          {
                            id: 'RESET_FRESH' as const,
                            label: isHi ? 'डेटा फ्रेश रीसेट (₹6,00,000)' : 'Fresh System Reset',
                            icon: RotateCcw,
                            isAlert: true,
                            customClick: onResetSystemFresh,
                          },
                        ]
                      : []),
                  ],
                },
              ];

              return adminSections.map((section, idx) => {
                const isExpanded = Boolean(expandedAdminSections[section.key]);
                const SectionIcon = section.icon;
                return (
                  <div
                    key={section.key}
                    className={idx > 0 ? 'pt-2 border-t border-slate-800/70' : ''}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(section.key)}
                      className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left text-[13px] font-bold text-slate-200 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SectionIcon className={`w-4 h-4 shrink-0 ${section.accentClass}`} />
                        <span className="truncate">{section.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">
                          {section.items.length}
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-1 pl-2 space-y-0.5">
                        {section.items.map((item) => {
                          const ItemIcon = item.icon;
                          const isActive = activeAdminSubTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                onClose();
                                if (item.customClick) {
                                  item.customClick();
                                } else if (onSelectAdminSubTab) {
                                  onSelectAdminSubTab(item.id as AdminDrawerSubTab);
                                } else if (onToggleAdminHub) {
                                  onToggleAdminHub();
                                }
                              }}
                              className={`w-full text-left px-3 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                item.isAlert
                                  ? 'text-rose-300 hover:bg-rose-500/10'
                                  : isActive
                                  ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ItemIcon
                                  className={`w-4 h-4 shrink-0 ${
                                    item.isAlert
                                      ? 'text-rose-400'
                                      : isActive
                                      ? 'text-emerald-400'
                                      : 'text-slate-500'
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </div>
                              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                                <span className="text-[11px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 shrink-0">
                                  {item.badgeCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              });
            })()
          ) : (
            (() => {
              type DrawerInvestorItem = {
                id: string;
                elementId?: string;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                meta?: string;
                isActive?: boolean;
                href?: string;
                onClick?: () => void;
              };

              const investorSections: Array<{
                key: 'INVESTMENTS' | 'WALLET' | 'DOCUMENTS' | 'REWARDS' | 'MEDIA_APP';
                title: string;
                icon: React.ComponentType<{ className?: string }>;
                accentClass: string;
                items: DrawerInvestorItem[];
              }> = [
                {
                  key: 'INVESTMENTS',
                  title: isHi ? 'निवेश व कैलकुलेटर' : 'Investments & Yield',
                  icon: Layers,
                  accentClass: 'text-amber-400',
                  items: [
                    {
                      id: 'dashboard',
                      label: isHi ? 'मुख्य डैशबोर्ड' : 'Home Dashboard',
                      icon: TrendingUp,
                      isActive: activeTab === 'dashboard',
                      onClick: () => {
                        onSelectTab('dashboard');
                        onClose();
                      },
                    },
                    {
                      id: 'plans',
                      label: isHi ? 'सभी निवेश प्लान्स' : 'All Investment Plans',
                      icon: Layers,
                      meta: '1.8%–3.5%',
                      isActive: activeTab === 'plans',
                      onClick: () => {
                        onSelectTab('plans');
                        onClose();
                      },
                    },
                    {
                      id: 'investments',
                      label: isHi ? 'माई सक्रिय पोर्टफोलियो' : 'My Active Portfolio',
                      icon: BarChart3,
                      meta: isHi ? 'लाइव' : 'Live',
                      isActive: activeTab === 'investments',
                      onClick: () => {
                        onSelectTab('investments');
                        onClose();
                      },
                    },
                    {
                      id: 'calculator',
                      label: isHi ? 'दैनिक ROI कैलकुलेटर' : 'Daily ROI Calculator',
                      icon: Calculator,
                      isActive: activeTab === 'calculator',
                      onClick: () => {
                        onSelectTab('calculator');
                        onClose();
                      },
                    },
                  ],
                },
                {
                  key: 'WALLET',
                  title: isHi ? 'वॉलेट व बैंकिंग' : 'Wallet & Banking',
                  icon: WalletIcon,
                  accentClass: 'text-emerald-400',
                  items: [
                    {
                      id: 'deposit',
                      label: isHi ? 'पैसे जोड़ें (UPI / QR)' : 'Deposit Funds (UPI/QR)',
                      icon: PlusCircle,
                      meta: isHi ? '0% शुल्क' : '0% Fee',
                      onClick: () => {
                        onClose();
                        onOpenDeposit();
                      },
                    },
                    {
                      id: 'withdraw',
                      label: isHi ? 'निकासी अनुरोध' : 'Withdrawal Request',
                      icon: ArrowDownToLine,
                      meta: '24x7',
                      onClick: () => {
                        onClose();
                        onOpenWithdraw();
                      },
                    },
                    {
                      id: 'swap',
                      label: isHi ? 'फंड स्वैप (CP ⇄ GP)' : 'Swap CP ⇄ GP',
                      icon: RefreshCw,
                      meta: '1:1',
                      onClick: () => {
                        onClose();
                        onOpenSwap();
                      },
                    },
                    {
                      id: 'wallet',
                      label: isHi ? 'पासबुक व लेनदेन इतिहास' : 'Passbook & Ledger',
                      icon: Receipt,
                      isActive: activeTab === 'wallet',
                      onClick: () => {
                        onSelectTab('wallet');
                        onClose();
                      },
                    },
                  ],
                },
                {
                  key: 'DOCUMENTS',
                  title: isHi ? 'दस्तावेज़, नियम व गाइड्स' : 'Documents, Rules & Guides',
                  icon: ShieldCheck,
                  accentClass: 'text-teal-400',
                  items: [
                    {
                      id: 'rules',
                      label: isHi ? 'आधिकारिक नियम व शर्तें' : 'Official Rules & Policies',
                      icon: FileText,
                      onClick: () => {
                        onClose();
                        onOpenRules();
                      },
                    },
                    ...(onOpenGuides
                      ? [
                          {
                            id: 'guide-short',
                            label: isHi ? '641D शॉर्ट टर्म गाइड' : '641D Short Term Guide',
                            icon: Zap,
                            meta: 'PDF',
                            onClick: () => {
                              onClose();
                              onOpenGuides('SHORT_TERM');
                            },
                          },
                          {
                            id: 'guide-long',
                            label: isHi ? '365D लॉन्ग टर्म गाइड' : '365D Long Term Guide',
                            icon: TrendingUp,
                            meta: 'PDF',
                            onClick: () => {
                              onClose();
                              onOpenGuides('LONG_TERM');
                            },
                          },
                          {
                            id: 'guide-tds',
                            label: isHi ? 'सरकारी TDS रिफंड गाइड' : 'Govt TDS Refund Guide',
                            icon: Building2,
                            meta: 'ITR',
                            onClick: () => {
                              onClose();
                              onOpenGuides('TDS_REFUND');
                            },
                          },
                        ]
                      : []),
                    ...(onOpenManual
                      ? [
                          {
                            id: 'manual',
                            label: isHi ? 'संचालन SOP व यूज़र मैन्युअल' : 'Operations SOP & Manual',
                            icon: BookOpen,
                            meta: 'SOP',
                            onClick: () => {
                              onClose();
                              onOpenManual();
                            },
                          },
                        ]
                      : []),
                    {
                      id: 'ebook',
                      elementId: 'btn-drawer-gcap-ebook',
                      label: isHi ? 'GCap कॉरपोरेट ई-बुक' : 'GCap Corporate E-Book',
                      icon: BookOpen,
                      meta: 'PDF',
                      isActive: activeTab === 'ebook',
                      onClick: () => {
                        onClose();
                        if (onOpenEbook) {
                          onOpenEbook();
                        } else {
                          onSelectTab('ebook');
                        }
                      },
                    },
                    ...(onOpenAgreement
                      ? [
                          {
                            id: 'agreement',
                            elementId: 'btn-drawer-legal-agreement',
                            label: isHi ? 'निवेशक कानूनी अनुबंध' : 'Investor Legal Agreement',
                            icon: FileCheck,
                            meta: 'PDF',
                            onClick: () => {
                              onClose();
                              onOpenAgreement();
                            },
                          },
                        ]
                      : []),
                  ],
                },
                {
                  key: 'REWARDS',
                  title: isHi ? 'खाता, प्रोफाइल व रेफरल' : 'Account & Referrals',
                  icon: Gift,
                  accentClass: 'text-purple-400',
                  items: [
                    ...(onOpenProfile
                      ? [
                          {
                            id: 'profile',
                            label: isHi ? 'प्रोफ़ाइल व बैंक विवरण' : 'Profile & Bank Details',
                            icon: User,
                            onClick: () => {
                              onClose();
                              onOpenProfile();
                            },
                          },
                        ]
                      : []),
                    {
                      id: 'referral',
                      label: isHi ? 'ऐप शेयर करें व कमाएं' : 'Share App & Earn',
                      icon: Gift,
                      meta: '5% + 2%',
                      onClick: () => {
                        onClose();
                        onOpenReferral();
                      },
                    },
                  ],
                },
                {
                  key: 'MEDIA_APP',
                  title: isHi ? 'मीडिया, ऐप व वेबसाइट' : 'Media, App & Website',
                  icon: Globe,
                  accentClass: 'text-rose-400',
                  items: [
                    ...(onOpenSocialHub
                      ? [
                          {
                            id: 'social-hub',
                            elementId: 'btn-drawer-social-hub',
                            label: isHi ? 'यूट्यूब व सोशल मीडिया हब' : 'YouTube & Social Hub',
                            icon: Youtube,
                            onClick: () => {
                              onClose();
                              onOpenSocialHub();
                            },
                          },
                        ]
                      : []),
                    ...(onOpenYouTubeChannel
                      ? [
                          {
                            id: 'youtube-channel',
                            label: isHi ? 'GCap Official यूट्यूब चैनल' : 'GCap Official YouTube',
                            icon: Sparkles,
                            onClick: () => {
                              onClose();
                              onOpenYouTubeChannel();
                            },
                          },
                        ]
                      : []),
                    ...(onOpenYouTubeStudio
                      ? [
                          {
                            id: 'youtube-studio',
                            label: isHi ? 'यूट्यूब वीडियो स्टूडियो' : 'YouTube Video Studio',
                            icon: Video,
                            meta: 'HD',
                            onClick: () => {
                              onClose();
                              onOpenYouTubeStudio();
                            },
                          },
                        ]
                      : []),
                    {
                      id: 'apk-download',
                      label: isHi ? 'एंड्रॉइड APK डाउनलोड' : 'Download Android APK',
                      icon: Smartphone,
                      meta: '.apk',
                      href: OFFICIAL_APK_DOWNLOAD_URL,
                    },
                    ...(onOpenWebsite
                      ? [
                          {
                            id: 'website',
                            label: isHi ? 'ऑफिशियल वेबसाइट' : 'Official Website',
                            icon: Globe,
                            onClick: () => {
                              onClose();
                              onOpenWebsite();
                            },
                          },
                        ]
                      : []),
                  ],
                },
              ];

              return investorSections.map((section, idx) => {
                const isExpanded = Boolean(expandedInvestorSections[section.key]);
                const SectionIcon = section.icon;
                return (
                  <div
                    key={section.key}
                    className={idx > 0 ? 'pt-2 border-t border-slate-800/70' : ''}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(section.key)}
                      className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left text-[13px] font-bold text-slate-200 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SectionIcon className={`w-4 h-4 shrink-0 ${section.accentClass}`} />
                        <span className="truncate">{section.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">
                          {section.items.length}
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-1 pl-2 space-y-0.5">
                        {section.items.map((item) => {
                          const ItemIcon = item.icon;
                          if (item.href) {
                            return (
                              <a
                                key={item.id}
                                href={item.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full text-left px-3 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 text-slate-300 hover:bg-slate-900 hover:text-white transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ItemIcon className="w-4 h-4 shrink-0 text-slate-500" />
                                  <span className="truncate">{item.label}</span>
                                </div>
                                {item.meta && (
                                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                                    {item.meta}
                                  </span>
                                )}
                              </a>
                            );
                          }
                          return (
                            <button
                              key={item.id}
                              id={item.elementId}
                              type="button"
                              onClick={item.onClick}
                              className={`w-full text-left px-3 py-2 rounded-lg text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                item.isActive
                                  ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ItemIcon
                                  className={`w-4 h-4 shrink-0 ${
                                    item.isActive ? 'text-emerald-400' : 'text-slate-500'
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </div>
                              {item.meta && (
                                <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                                  {item.meta}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              });
            })()
          )}
        </div>

        {/* Compact Drawer Footer Controls */}
        <div className="px-3 py-3 border-t border-slate-800/80 bg-slate-950 space-y-2">
          
          {/* Quick Utilities Row: Sync, Language, View Mode */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                window.location.reload();
              }}
              className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>{isHi ? 'सिंक' : 'Sync'}</span>
            </button>

            <button
              type="button"
              onClick={() => onLanguageChange(isHi ? 'en' : 'hi')}
              className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{isHi ? 'English' : 'हिंदी'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewModeChange(viewMode === 'web' ? 'android' : 'web')}
              className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              {viewMode === 'web' ? (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{isHi ? 'मोबाइल' : 'Mobile'}</span>
                </>
              ) : (
                <>
                  <Monitor className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{isHi ? 'वेब' : 'Web'}</span>
                </>
              )}
            </button>
          </div>

          {/* Inline Text Size Switcher */}
          <div className="flex items-center justify-between gap-2 px-1 py-0.5">
            <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-slate-500" />
              <span>{isHi ? 'टेक्स्ट साइज' : 'Text Size'}</span>
            </span>
            <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
              {(['100%', '108%', '116%'] as const).map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => changeTextSize(sz)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    textSize === sz
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>
          </div>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSimulateDay();
              }}
              disabled={isSimulating}
              className="w-full py-2 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Zap className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : 'text-amber-400'}`} />
              <span>{isSimulating ? (isHi ? 'प्रोसेसिंग...' : 'Simulating...') : (isHi ? '+1 दिन रिटर्न टेस्ट' : '+1 Day Yield Test')}</span>
            </button>
          )}

          {/* Sign Out */}
          {currentUser && onLogout && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span>{isHi ? 'लॉगआउट करें' : 'Sign Out'}</span>
            </button>
          )}

        </div>

      </div>
    </div>
  );
};
