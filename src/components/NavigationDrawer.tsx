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

  // State to expand/collapse each menu section (investors keep single accordion; admins can toggle sections independently)
  const [expandedMenu, setExpandedMenu] = useState<string | null>(() =>
    isAdmin ? 'CORE' : 'investments'
  );
  const [expandedAdminSections, setExpandedAdminSections] = useState<Record<string, boolean>>({
    CORE: true,
    OPERATIONS: false,
    TOOLS: true,
  });

  React.useEffect(() => {
    if (!isOpen) return;
    if (isAdmin) {
      const tab = activeAdminSubTab || 'OVERVIEW';
      if (['BRANCH_TEAM', 'MESSAGES', 'WHATSAPP_HUB', 'CURRENT_ACTIVITY', 'DEDUCTIONS'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, OPERATIONS: true }));
      } else if (['ROI_CALCULATOR', 'BACKUP', 'OTA', 'COMPANY_PROFILE', 'COMPANY_SEAL', 'COMPANY_LOGO', 'EBOOK'].includes(tab)) {
        setExpandedAdminSections((prev) => ({ ...prev, TOOLS: true }));
      } else {
        setExpandedAdminSections((prev) => ({ ...prev, CORE: true }));
      }
    }
  }, [isOpen, isAdmin, activeAdminSubTab]);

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
      setExpandedMenu((prev) => (prev === section ? null : section));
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

        {/* Clean Navigation Menu Area */}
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
                key: 'CORE' | 'OPERATIONS' | 'TOOLS';
                title: string;
                icon: React.ComponentType<{ className?: string }>;
                accentClass: string;
                items: DrawerAdminItem[];
              }> = [
                {
                  key: 'CORE',
                  title: isHi ? 'मुख्य संचालन' : 'Core Operations',
                  icon: Layers,
                  accentClass: 'text-emerald-400',
                  items: [
                    { id: 'OVERVIEW', label: isHi ? 'डैशबोर्ड' : 'Overview', icon: TrendingUp },
                    { id: 'USERS', label: isHi ? 'यूज़र्स व पासवर्ड' : 'Users & Accounts', icon: Users },
                    {
                      id: 'TRANSACTIONS',
                      label: isHi ? 'लेन-देन व अप्रूवल' : 'Transactions',
                      icon: Clock,
                      badgeCount: pendingTxCount > 0 ? pendingTxCount : undefined,
                      isAlert: pendingTxCount > 0,
                    },
                    { id: 'TREASURY', label: isHi ? 'कंपनी ट्रेजरी' : 'Company Treasury', icon: Building2 },
                    { id: 'PLANS', label: isHi ? 'निवेश प्लान्स' : 'Investment Plans', icon: Layers },
                    { id: 'INVESTMENTS', label: isHi ? 'सभी पोर्टफोलियो' : 'All Portfolios', icon: BarChart3 },
                  ],
                },
                {
                  key: 'OPERATIONS',
                  title: isHi ? 'टीम, संचार व रिपोर्ट्स' : 'Team, Comms & Audit',
                  icon: Users,
                  accentClass: 'text-cyan-400',
                  items: [
                    { id: 'BRANCH_TEAM', label: isHi ? 'शाखा व ऑफिस टीम' : 'Branch & Team', icon: Building2 },
                    { id: 'MESSAGES', label: isHi ? 'ब्रॉडकास्ट संदेश' : 'Broadcast Alerts', icon: Bell },
                    { id: 'WHATSAPP_HUB', label: isHi ? 'WhatsApp हब' : 'WhatsApp Hub', icon: MessageCircle },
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
                  key: 'TOOLS',
                  title: isHi ? 'मास्टर टूल्स व सेटिंग्स' : 'Master Tools & Settings',
                  icon: Sliders,
                  accentClass: 'text-amber-400',
                  items: [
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
                            label: isHi ? 'कानूनी अनुबंध (PDF)' : 'Legal Agreement',
                            icon: FileCheck,
                            customClick: onOpenLegalAgreement,
                          },
                        ]
                      : []),
                    { id: 'EBOOK', label: isHi ? 'GCap कॉरपोरेट ई-बुक (PDF)' : 'GCap E-Book (Live PDF)', icon: BookOpen },
                    { id: 'ROI_CALCULATOR', label: isHi ? 'ROI कैलकुलेटर' : 'ROI Calculator', icon: Calculator },
                    { id: 'COMPANY_PROFILE', label: isHi ? 'कंपनी प्रोफाइल' : 'Company Profile', icon: Building2 },
                    { id: 'COMPANY_SEAL', label: isHi ? 'मुहर एवं सील' : 'Stamps & Seals', icon: Award },
                    { id: 'COMPANY_LOGO', label: isHi ? 'कंपनी HD लोगो' : 'Company Logo', icon: Sparkles },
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
            <>
              {/* YouTube Video Studio Trigger Card */}
              {onOpenYouTubeStudio && (
                <div className="p-3 bg-gradient-to-r from-red-950/80 via-slate-900 to-amber-950/80 rounded-xl border border-red-500/40 shadow-lg shadow-red-950/40">
                  <button
                    onClick={() => {
                      onClose();
                      onOpenYouTubeStudio();
                    }}
                    className="w-full flex items-center justify-between text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 via-rose-600 to-amber-600 flex items-center justify-center text-white shadow-md shadow-red-500/30 shrink-0">
                        <Video className="w-5 h-5 animate-pulse text-white" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white text-xs">{isHi ? 'यूट्यूब वीडियो स्टूडियो' : 'YouTube Video Studio'}</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-red-600/30 text-red-300 font-bold border border-red-500/40">🎥 HD PROMO</span>
                        </div>
                        <p className="text-[10px] text-slate-400">{isHi ? '1-क्लिक में वीडियो डाउनलोड करें' : 'Download 1080p Promo Video'}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-red-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              )}

              {/* MENU 1: निवेश योजनाएँ (Investments) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <button
                  onClick={() => toggleSection('investments')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-bold text-sm text-white hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                      <Layers className="w-5 h-5" />
                    </div>
                    <span>Investment Schemes</span>
                  </div>
                  {expandedMenu === 'investments' ? (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  )}
                </button>

                {expandedMenu === 'investments' && (
                  <div className="px-3 pb-2.5 pt-1 space-y-1 bg-slate-950/80 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        onSelectTab('plans');
                        onClose();
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                        activeTab === 'plans'
                          ? 'bg-amber-500/20 text-amber-300 font-bold'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                        <span>All Investment Plans</span>
                      </div>
                      <span className="text-[11px] text-amber-400 font-mono">1.8% - 3.5%</span>
                    </button>

                    <button
                      onClick={() => {
                        onSelectTab('investments');
                        onClose();
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                        activeTab === 'investments'
                          ? 'bg-amber-500/20 text-amber-300 font-bold'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>My Active Portfolio</span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-bold">Live</span>
                    </button>

                    <button
                      onClick={() => {
                        onSelectTab('calculator');
                        onClose();
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                        activeTab === 'calculator'
                          ? 'bg-amber-500/20 text-amber-300 font-bold'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                        <span>Daily ROI Calculator</span>
                      </div>
                      <Calculator className="w-4 h-4 text-cyan-400" />
                    </button>
                  </div>
                )}
              </div>

              {/* MENU 2: वॉलेट व बैंकिंग (Wallet & Banking) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <button
                  onClick={() => toggleSection('wallet')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-bold text-sm text-white hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                      <WalletIcon className="w-5 h-5" />
                    </div>
                    <span>{isHi ? 'वॉलेट व बैंकिंग (Wallet)' : 'Wallet & Banking'}</span>
                  </div>
                  {expandedMenu === 'wallet' ? (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  )}
                </button>

                {expandedMenu === 'wallet' && (
                  <div className="px-3 pb-2.5 pt-1 space-y-1 bg-slate-950/80 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        onClose();
                        onOpenDeposit();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <PlusCircle className="w-4 h-4 text-emerald-400" />
                        <span>{isHi ? 'पैसे जोड़ें (Deposit via UPI/QR)' : 'Deposit Funds (UPI/QR)'}</span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-bold">0% Fee</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        onOpenWithdraw();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDownToLine className="w-4 h-4 text-purple-400" />
                        <span>{isHi ? 'निकासी अनुरोध (Withdrawal)' : 'Instant Withdrawal'}</span>
                      </div>
                      <span className="text-[11px] text-purple-300 font-bold">24x7</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        onOpenSwap();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? 'फंड स्वैप (Cash ⇄ G-Points)' : 'Swap Cash ⇄ GP'}</span>
                      </div>
                      <span className="text-[11px] text-amber-400 font-mono">1:1</span>
                    </button>

                    <button
                      onClick={() => {
                        onSelectTab('wallet');
                        onClose();
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                        activeTab === 'wallet'
                          ? 'bg-amber-500/20 text-amber-300 font-bold'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        <span>{isHi ? 'पासबुक व लेनदेन इतिहास' : 'Passbook & Ledger'}</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* MENU 3: नीतियां व सुरक्षा (Rules & Security) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <button
                  onClick={() => toggleSection('rules')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-bold text-sm text-white hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span>{isHi ? 'नीतियां व सुरक्षा (Rules)' : 'Rules & Assured'}</span>
                  </div>
                  {expandedMenu === 'rules' ? (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  )}
                </button>

                {expandedMenu === 'rules' && (
                  <div className="px-3 pb-2.5 pt-1 space-y-1 bg-slate-950/80 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        onClose();
                        onOpenRules();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400" />
                        <span>{isHi ? 'आधिकारिक नियम व शर्तें' : 'Official Rules & Policies'}</span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-bold">100% Safe</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        if (onOpenGuides) onOpenGuides('SHORT_TERM');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? '⚡ 641D शॉर्ट टर्म योजना विवरण PDF' : '⚡ 641D Short Term Guide PDF'}</span>
                      </div>
                      <span className="text-[11px] text-amber-400 font-mono">PDF</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        if (onOpenGuides) onOpenGuides('LONG_TERM');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
                        <span>{isHi ? '📈 365D लॉन्ग टर्म योजना विवरण PDF' : '📈 365D Long Term Guide PDF'}</span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-mono">PDF</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        if (onOpenGuides) onOpenGuides('TDS_REFUND');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-cyan-300 hover:bg-slate-800/60 transition-colors font-semibold"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-cyan-400" />
                        <span>{isHi ? '🏛️ सरकारी TDS रिफंड प्रक्रिया गाइड PDF' : '🏛️ Govt TDS Refund Process PDF'}</span>
                      </div>
                      <span className="text-[11px] bg-cyan-500/20 text-cyan-300 font-mono px-1.5 py-0.5 rounded border border-cyan-500/30">
                        ITR
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        if (onOpenManual) onOpenManual();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-emerald-300 hover:bg-slate-800/60 transition-colors font-semibold"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-emerald-400" />
                        <span>{isHi ? '📖 GCap संचालन SOP एवं यूज़र मैन्युअल' : '📖 GCap Operations SOP & User Manual'}</span>
                      </div>
                      <span className="text-[11px] bg-emerald-500/20 text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-emerald-500/30">
                        SOP
                      </span>
                    </button>

                    <button
                      id="btn-drawer-gcap-ebook"
                      onClick={() => {
                        onClose();
                        if (onOpenEbook) {
                          onOpenEbook();
                        } else {
                          onSelectTab('ebook');
                        }
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition-colors font-bold cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? '📘 GCap कॉरपोरेट ई-बुक (Live PDF)' : '📘 GCap Corporate E-Book (Live PDF)'}</span>
                      </div>
                      <span className="text-[11px] bg-amber-500 text-slate-950 font-black px-1.5 py-0.5 rounded font-mono">
                        PDF
                      </span>
                    </button>

                    <button
                      id="btn-drawer-legal-agreement"
                      onClick={() => {
                        onClose();
                        if (onOpenAgreement) onOpenAgreement();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors font-bold"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? '📜 GCap & निवेशक कानूनी अनुबंध (PDF)' : '📜 GCap & Investor Agreement (PDF)'}</span>
                      </div>
                      <span className="text-[11px] bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded">
                        LEGAL
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* MENU 4: रेफरल व रिवार्ड्स (Referral & Rewards) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <button
                  onClick={() => toggleSection('rewards')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left font-bold text-sm text-white hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
                      <Gift className="w-5 h-5" />
                    </div>
                    <span>{isHi ? 'रेफरल व रिवार्ड्स (Rewards)' : 'Referral & Rewards'}</span>
                  </div>
                  {expandedMenu === 'rewards' ? (
                    <ChevronDown className="w-5 h-5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  )}
                </button>

                {expandedMenu === 'rewards' && (
                  <div className="px-3 pb-2.5 pt-1 space-y-1 bg-slate-950/80 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        onClose();
                        onOpenReferral();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-slate-300 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Gift className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? 'ऐप शेयर करें (Referral Link)' : 'Share App & Earn'}</span>
                      </div>
                      <span className="text-[11px] text-amber-400 font-bold">5% + 2%</span>
                    </button>

                    <a
                      href={OFFICIAL_APK_DOWNLOAD_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-emerald-300 hover:bg-emerald-500/10 transition-colors font-bold border border-emerald-500/30 bg-emerald-500/5 mt-1"
                    >
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-emerald-400" />
                        <span>{isHi ? '📲 एंड्रॉइड APK डायरेक्ट डाउनलोड (.apk)' : '📲 Download Android APK (.apk)'}</span>
                      </div>
                      <span className="text-[11px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">APK</span>
                    </a>

                    <button
                      id="btn-drawer-social-hub"
                      onClick={() => {
                        onClose();
                        if (onOpenSocialHub) onOpenSocialHub();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-red-300 hover:bg-red-500/15 transition-colors font-bold border border-red-500/30 bg-red-500/10 mt-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Youtube className="w-4 h-4 text-red-500" />
                        <span>{isHi ? '📺 यूट्यूब व सोशल मीडिया हब' : '📺 YouTube & Social Hub'}</span>
                      </div>
                      <span className="text-[10px] bg-red-600 text-white font-black px-1.5 py-0.5 rounded uppercase">
                        HUB
                      </span>
                    </button>

                    {onOpenYouTubeChannel && (
                      <button
                        onClick={() => {
                          onClose();
                          onOpenYouTubeChannel();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between text-amber-300 hover:bg-amber-500/15 transition-colors font-bold border border-amber-500/30 bg-amber-500/10 mt-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-400" />
                          <span>{isHi ? '🔴 GCap Official यूट्यूब चैनल पेज' : '🔴 GCap Official YouTube Channel'}</span>
                        </div>
                        <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-1.5 py-0.5 rounded uppercase">
                          PAGE
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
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

          {/* Investor-only Footer Shortcuts */}
          {!isAdmin && onOpenWebsite && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWebsite();
              }}
              className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-300 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-amber-400" />
                <span>{isHi ? 'ऑफिशियल वेबसाइट' : 'Official Website'}</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            </button>
          )}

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
