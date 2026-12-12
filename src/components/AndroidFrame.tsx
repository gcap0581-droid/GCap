import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Home,
  TrendingUp,
  Clock,
  Wallet as WalletIcon,
  Receipt,
  FileText,
  Search,
  PlusCircle,
  ArrowDownToLine,
  RefreshCw,
  LogOut,
  Sliders,
  Shield,
  Layers,
  ChevronRight,
  Calculator,
  Gift,
  Award,
  ArrowLeft,
  Bell,
  LayoutDashboard,
  MessageSquare,
  Building2,
  Users,
  Activity,
  Globe,
  User,
  Bot,
  BookOpen,
} from 'lucide-react';
import { Language, UserProfile, Wallet, DesktopCategoryTab, CompanyTreasury, ActiveInvestment } from '../types';
import { formatINR, formatCP } from '../utils/storage';

interface AndroidFrameProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
  language: Language;
  onExitMobile: () => void;
  currentUser?: UserProfile | null;
  onLogout?: () => void;
  onSearchQuery?: (query: string) => void;
  wallet?: Wallet | null;
  treasury?: CompanyTreasury | null;
  investments?: ActiveInvestment[];
  onOpenDeposit?: () => void;
  onOpenWithdraw?: () => void;
  onOpenSwap?: () => void;
  onOpenRules?: () => void;
  onOpenReferral?: () => void;
  isAdminHubActive?: boolean;
  onToggleAdminHub?: () => void;
  unreadMessagesCount?: number;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onLanguageChange?: (lang: Language) => void;
  onGoHome?: () => void;
  onOpenEbook?: () => void;
  onOpenMenuDrawer?: () => void;
}

export const AndroidFrame: React.FC<AndroidFrameProps> = ({
  children,
  activeTab,
  onTabChange,
  language,
  onExitMobile,
  currentUser,
  onLogout,
  onSearchQuery,
  wallet,
  treasury,
  investments,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenSwap,
  onOpenRules,
  onOpenReferral,
  isAdminHubActive = false,
  onToggleAdminHub,
  unreadMessagesCount = 0,
  onOpenNotifications,
  onOpenProfile,
  onLanguageChange,
  onGoHome,
  onOpenEbook,
  onOpenMenuDrawer,
}) => {
  const isHi = language === 'hi';
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'STAFF';
  const isCompanyView = isAdminHubActive && isAdmin;
  const [mobileSearch, setMobileSearch] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab, isAdminHubActive]);

  const hasLongTermPlan = Boolean(investments && investments.some((i) => i.planId === 'long-term' || Boolean(i.royaltyStage)));
  const hasRoyaltyStarted = !isAdmin && hasLongTermPlan && (
    (wallet?.royaltyEarned !== undefined && wallet.royaltyEarned > 0) ||
    (investments && investments.some(i => i.status === 'ACTIVE' && i.royaltyStage === '1825D_ROYALTY'))
  );

  const handleMobileSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchQuery) onSearchQuery(mobileSearch);
    onTabChange('plans');
  };

  return (
    <div
      className="w-full min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 flex flex-col overflow-x-hidden relative"
      style={{
        paddingTop: 0,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {/* 1. Mobile App Top Bar */}
      <header
        className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-900/60 px-3.5 pb-2.5 flex items-center justify-between gap-2 shadow-md shrink-0 w-full"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        }}
      >
        
        {/* Left: Mobile Drawer / Menu Icon + Brand + Back button */}
        <div className="flex items-center gap-2">
          {currentUser && (
            (currentUser.role === 'ADMIN' || currentUser.role === 'STAFF') ? (
              <button
                onClick={() => {
                  if (onOpenMenuDrawer) {
                    onOpenMenuDrawer();
                  } else {
                    setIsMobileMenuOpen(true);
                  }
                }}
                className="w-10 h-10 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-sm"
                title={isHi ? 'एडमिन मेन्यू खोलें (3-लाइन मेन्यू)' : 'Open Admin Menu (Hamburger)'}
              >
                <Menu className="w-5 h-5 text-amber-400" />
              </button>
            ) : activeTab !== 'dashboard' ? (
              <button
                onClick={() => onGoHome ? onGoHome() : onTabChange('dashboard')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all cursor-pointer active:scale-95 shadow-sm"
                title={isHi ? 'मुख्य स्क्रीन पर वापस जाएं' : 'Back to Home'}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isHi ? 'वापस' : 'Back'}</span>
              </button>
            ) : (
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-1.5 rounded-lg bg-slate-800 text-amber-400 hover:bg-slate-700 transition-colors cursor-pointer"
                title={isHi ? 'मेन्यू खोलें' : 'Open Menu'}
              >
                <Menu className="w-5 h-5" />
              </button>
            )
          )}

          {/* GCap Brand Text - Click navigates to Home Page */}
          <button
            id="btn-mobile-brand-home"
            onClick={() => {
              if (onGoHome) {
                onGoHome();
              } else {
                onTabChange('dashboard');
              }
            }}
            className="flex items-center cursor-pointer select-none hover:opacity-80 active:scale-95 transition-all px-1 py-0.5 rounded-lg focus:outline-none"
            title={isHi ? 'मुख्य होम पेज पर जाएँ' : 'Go to Home Page'}
          >
            <span className="font-black text-xl tracking-tight text-white">GCap</span>
          </button>
        </div>

        {/* Right: Quick Balance (Total Royalty Earnings or Total Earnings), Notification Bell & Exit Mobile Mode */}
        <div className="flex items-center gap-1.5">
          {/* Compact Top Bar Pill: Shows Total Earnings for normal users, Company Balance for Admin */}
          {currentUser && (
            <div
              onClick={() => {
                if (isCompanyView) {
                  onTabChange('TREASURY');
                } else {
                  onTabChange('wallet');
                }
              }}
              className="flex items-center gap-1 bg-slate-950/80 border border-slate-800 hover:border-amber-500/40 rounded-lg px-2 py-1 cursor-pointer transition-colors"
              title={
                isCompanyView
                  ? (isHi ? 'कंपनी मुख्य बैलेंस' : 'Company Treasury Balance')
                  : (isHi ? 'मुख्य CP बैलेंस' : 'Main CP Balance')
              }
            >
              {!isCompanyView ? (
                <span className="text-xs leading-none">💎</span>
              ) : (
                <WalletIcon className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="text-xs font-mono font-bold text-emerald-300">
                {isCompanyView
                  ? formatINR(treasury?.balance !== undefined ? treasury.balance : 0)
                  : formatCP(Math.max(0, (wallet?.cpBalance || 0) + (wallet?.cashBalance || 0)))}
              </span>
            </div>
          )}

          {/* 1-Tap Refresh / Sync Button Removed from Header (Only in Menu) */}

          {/* User Profile Detail Button with integrated Notifications Bell */}
          {currentUser && (
            <button
              id="btn-mobile-profile-notifications"
              onClick={onOpenProfile || onOpenNotifications}
              className="relative flex items-center gap-1.5 px-2 py-1 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-500/40 text-cyan-300 transition-all cursor-pointer active:scale-95 shadow-sm"
              title={isHi ? 'प्रोफ़ाइल विवरण एवं सूचनाएं' : 'Profile Details & Notifications'}
            >
              <div className="w-5 h-5 rounded-md bg-cyan-500/30 text-cyan-200 flex items-center justify-center font-black text-[10px]">
                {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="text-[11px] font-bold tracking-tight text-cyan-200 max-w-[65px] truncate">
                {currentUser.name ? currentUser.name.split(' ')[0] : (isHi ? 'प्रोफ़ाइल' : 'Profile')}
              </span>
              
              {/* Integrated Notification Bell */}
              <div 
                onClick={(e) => {
                  if (onOpenNotifications) {
                    e.stopPropagation();
                    onOpenNotifications();
                  }
                }}
                className="relative flex items-center justify-center pl-0.5"
                title={isHi ? 'सूचनाएं' : 'Notifications'}
              >
                <Bell className="w-3.5 h-3.5 text-amber-400 hover:text-amber-300" />
                {unreadMessagesCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 bg-amber-500 text-slate-950 rounded-full text-[8px] font-black flex items-center justify-center border border-slate-900 animate-pulse">
                    {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                  </span>
                )}
              </div>
            </button>
          )}
        </div>
      </header>

      {/* 2. Search Strip Removed */}

      {/* Sub-Header Back Navigation Bar for Mobile Sub-Screens */}
      {!isAdminHubActive && activeTab !== 'dashboard' && (
        <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-900 border-b border-amber-500/30 px-3.5 py-2 flex items-center justify-between shadow-sm shrink-0">
          <button
            onClick={() => onTabChange('dashboard')}
            className="flex items-center gap-1.5 text-xs font-black text-amber-400 hover:text-amber-300 transition-colors cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isHi ? '← वापस मुख्य होम स्क्रीन (Back to Home)' : '← Back to Home Dashboard'}</span>
          </button>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700 uppercase tracking-wider">
            {activeTab}
          </span>
        </div>
      )}
      {isAdminHubActive && activeTab !== 'OVERVIEW' && (
        <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-900 border-b border-amber-500/30 px-3.5 py-2 flex items-center justify-between shadow-sm shrink-0">
          <button
            onClick={() => onTabChange('OVERVIEW')}
            className="flex items-center gap-1.5 text-xs font-black text-amber-400 hover:text-amber-300 transition-colors cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isHi ? '← वापस मुख्य एडमिन हब (Admin Overview)' : '← Back to Admin Overview'}</span>
          </button>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30 uppercase tracking-wider">
            {activeTab}
          </span>
        </div>
      )}

      {/* 3. Main Full-Screen Vertical Scroll Container (Only Vertical Scroll, No Left-Right Overflow) */}
      <main
        ref={mainRef}
        className="flex-1 w-full max-w-full overflow-y-auto overflow-x-hidden px-3.5 py-3 space-y-4"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 2rem)',
        }}
      >
        {children}
      </main>

      {/* 5. Mobile Slide-Over Menu Drawer (Organized Menu & Submenu system) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex overflow-hidden animate-in fade-in duration-200">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          <div className="relative w-4/5 max-w-xs bg-slate-900 border-r border-slate-800 h-full flex flex-col z-10 shadow-2xl overflow-y-auto">
            
            {/* Drawer Header */}
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center font-black text-slate-950 text-sm">
                  G
                </div>
                <div>
                  <div className="font-bold text-sm text-white">GCap Menu</div>
                  <div className="text-[10px] text-slate-400">
                    {isHi ? 'मेन्यू एवं विकल्प' : 'App Navigation'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1 rounded bg-slate-800 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* User Info & Quick Profile Edit */}
            {currentUser && (
              <div 
                onClick={() => {
                  if (onOpenProfile) {
                    setIsMobileMenuOpen(false);
                    onOpenProfile();
                  }
                }}
                className="px-4 py-3 bg-slate-950/70 hover:bg-slate-900 border-b border-slate-800 flex items-center justify-between transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-300 font-black flex items-center justify-center border border-cyan-500/30 text-xs">
                    {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="font-bold text-white truncate max-w-[130px] flex items-center gap-1.5">
                      <span>{currentUser.name}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold">{isHi ? 'एडिट' : 'Edit'}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">ID: {currentUser.loginId}</div>
                  </div>
                </div>
                <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 group-hover:bg-cyan-500/20 transition-all">
                  <User className="w-4 h-4" />
                </div>
              </div>
            )}

            {/* Quick Live Refresh & Sync Button in Menu */}
            <div className="px-3 pt-3 space-y-2">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  window.location.reload();
                }}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600/30 via-emerald-500/20 to-teal-600/30 hover:from-emerald-600/40 hover:to-teal-600/40 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isHi ? '🔄 डेटा सिंक व ऐप रिफ्रेश करें' : '🔄 Sync & Refresh App'}</span>
              </button>

            </div>

            {/* Menu List */}
            <div className="p-3 space-y-3 flex-1 text-xs">
              
              {isAdminHubActive ? (
                /* Admin Hub Navigation Options */
                <div className="space-y-1">
                  <div className="text-[10px] uppercase font-bold text-amber-400 px-2 flex items-center justify-between mb-2">
                    <span>{isHi ? 'एडमिन हब विकल्प' : 'Admin Hub Menu'}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">Admin</span>
                  </div>

                  {/* 1. OVERVIEW */}
                  <button
                    onClick={() => {
                      onTabChange('OVERVIEW');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'OVERVIEW' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <LayoutDashboard className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isHi ? '• सिस्टम डैशबोर्ड (Overview)' : '• System Dashboard'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 2. MESSAGES */}
                  <button
                    onClick={() => {
                      onTabChange('MESSAGES');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'MESSAGES' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isHi ? '• लाइव संदेश व अलर्ट्स' : '• Live Messages'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 3. TREASURY */}
                  <button
                    onClick={() => {
                      onTabChange('TREASURY');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'TREASURY' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isHi ? '• कंपनी ट्रेजरी रिज़र्व' : '• Company Treasury'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 4. INVESTMENTS */}
                  <button
                    onClick={() => {
                      onTabChange('INVESTMENTS');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'INVESTMENTS' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                      <span>{isHi ? '• सक्रिय पोर्टफोलियो' : '• Active Portfolios'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 5. PLANS */}
                  <button
                    onClick={() => {
                      onTabChange('PLANS');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'PLANS' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-teal-400" />
                      <span>{isHi ? '• प्लान्स प्रबंधन (CRUD)' : '• Plans CRUD Management'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 6. USERS */}
                  <button
                    onClick={() => {
                      onTabChange('USERS');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'USERS' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-purple-400" />
                      <span>{isHi ? '• यूजर्स डेटाबेस' : '• Users DB & Profiles'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 7. TRANSACTIONS */}
                  <button
                    onClick={() => {
                      onTabChange('TRANSACTIONS');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'TRANSACTIONS' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Receipt className="w-3.5 h-3.5 text-sky-400" />
                      <span>{isHi ? '• सभी लेन-देन सूची' : '• Transactions Ledger'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 8. BACKUP */}
                  <button
                    onClick={() => {
                      onTabChange('BACKUP');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'BACKUP' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-pink-400" />
                      <span>{isHi ? '• डेटाबेस बैकअप' : '• System Backups'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 9. COMPANY_PROFILE */}
                  <button
                    onClick={() => {
                      onTabChange('COMPANY_PROFILE');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'COMPANY_PROFILE' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-red-400" />
                      <span>{isHi ? '• लीगल कंपनी प्रोफाइल' : '• Company Legal Profile'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 10. OTA */}
                  <button
                    onClick={() => {
                      onTabChange('OTA');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'OTA' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-teal-400" />
                      <span>{isHi ? '• ओवर-द-एयर (OTA) सेटिंग' : '• Live OTA Config'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {/* 11. GCap Corporate E-Book */}
                  <button
                    onClick={() => {
                      onTabChange('EBOOK');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                      activeTab === 'EBOOK' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 border border-amber-500/30'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isHi ? '• GCap कॉरपोरेट ई-बुक (PDF)' : '• GCap E-Book (Live PDF)'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                  </button>

                  {/* Switch to Investor Mode button inside Drawer for Admins */}
                  {onToggleAdminHub && !isAdmin && (
                    <div className="pt-4 mt-4 border-t border-slate-800">
                      <button
                        onClick={() => {
                          onToggleAdminHub();
                          setIsMobileMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-lg flex items-center justify-between bg-gradient-to-r from-teal-500/20 to-emerald-500/20 border border-teal-500/40 text-teal-300 font-bold"
                      >
                        <span className="flex items-center gap-2">
                          <Award className="w-3.5 h-3.5 text-teal-400" />
                          <span>{isHi ? '👤 इन्वेस्टर व्यू (User Panel)' : '👤 Investor View'}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-teal-400" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Regular Investor Navigation Options */
                <>
                  {/* Category 0: Main Navigation (Home, Plans, Portfolio, Wallet, Admin) */}
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase font-bold text-amber-400 px-2 flex items-center justify-between">
                      <span>{isHi ? 'मुख्य नेविगेशन' : 'Main Navigation'}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">Menu</span>
                    </div>
                    <button
                      onClick={() => {
                        onTabChange('dashboard');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'dashboard' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Home className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isHi ? '• होम (मुख्य पृष्ठ)' : '• Home Dashboard'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <button
                      onClick={() => {
                        onTabChange('plans');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'plans' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isHi ? '• निवेश प्लान्स (Plans)' : '• Investment Plans'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <button
                      onClick={() => {
                        onTabChange('investments');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'investments' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>{isHi ? '• माई पोर्टफोलियो (Portfolio)' : '• My Active Portfolio'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <button
                      onClick={() => {
                        onTabChange('wallet');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'wallet' ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <WalletIcon className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isHi ? '• वॉलेट (Wallet & Passbook)' : '• Wallet & Balance'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>

                    {isAdmin && onToggleAdminHub ? (
                      <button
                        onClick={() => {
                          onToggleAdminHub();
                          setIsMobileMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                          isAdminHubActive ? 'bg-amber-500/30 text-amber-200 font-bold border border-amber-400/60' : 'bg-gradient-to-r from-amber-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-purple-500/30 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Award className="w-3.5 h-3.5 text-amber-400" />
                          <span>{isHi ? '👑 कंपनी एडमिन पैनल (Admin Hub)' : '👑 Company Admin Panel'}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          onTabChange('rules');
                          setIsMobileMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                          activeTab === 'rules' ? 'bg-teal-500/20 text-teal-300 font-bold border border-teal-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-teal-400" />
                          <span>{isHi ? '• नियम व शर्तें (Rules)' : '• Official Rules'}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    )}

                    {/* ROI Calculator mobile menu item */}
                    <button
                      onClick={() => {
                        onTabChange('calculator');
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'calculator' ? 'bg-teal-500/20 text-teal-300 font-bold border border-teal-500/40' : 'bg-slate-800/40 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Calculator className="w-3.5 h-3.5 text-teal-400" />
                        <span>{isHi ? '• मुनाफा कैलकुलेटर (Calculator)' : '• ROI Calculator'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>

                    {/* GCap Corporate E-Book mobile menu item */}
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        if (onOpenEbook) {
                          onOpenEbook();
                        } else {
                          onTabChange('ebook');
                        }
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between transition-colors ${
                        activeTab === 'ebook' ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40' : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 border border-amber-500/30'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isHi ? '• GCap कॉरपोरेट ई-बुक (PDF)' : '• GCap Corporate E-Book (PDF)'}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                    </button>
                  </div>

                  {/* Category 1: Plans */}
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase font-bold text-amber-400 px-2">
                      {isHi ? '投资菜单 (Investments)' : 'Investments'}
                    </div>
                    <button
                      onClick={() => {
                        onTabChange('plans');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                    >
                      <span>{isHi ? '• उपलब्ध प्लान्स (641D / 365D)' : '• All Investment Plans'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <button
                      onClick={() => {
                        onTabChange('investments');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                    >
                      <span>{isHi ? '• माई पोर्टफोलियो (सक्रिय निवेश)' : '• My Active Portfolio'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>

                  {/* Category 2: Wallet */}
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase font-bold text-emerald-400 px-2">
                      {isHi ? 'वॉलेट व लेनदेन' : 'Wallet Actions'}
                    </div>
                    {onOpenDeposit && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenDeposit();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                      >
                        <span>{isHi ? '• पैसे जोड़ें (Deposit via UPI/QR)' : '• Deposit Funds (UPI/QR)'}</span>
                        <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                      </button>
                    )}
                    {onOpenWithdraw && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenWithdraw();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                      >
                        <span>{isHi ? '• निकासी अनुरोध (Withdrawal)' : '• Withdrawal Request'}</span>
                        <ArrowDownToLine className="w-3.5 h-3.5 text-purple-400" />
                      </button>
                    )}
                    {onOpenSwap && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenSwap();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                      >
                        <span>{isHi ? '• फंड स्वैप (Cash ⇄ G-Points)' : '• Swap Cash ⇄ GP'}</span>
                        <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onTabChange('wallet');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                    >
                      <span>{isHi ? '• पासबुक व स्टेटमेंट' : '• Wallet Passbook'}</span>
                      <Receipt className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>

                  {/* Category 3: Rules & Referral */}
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase font-bold text-teal-400 px-2">
                      {isHi ? 'नीतियां, प्रोफाइल व शेयर' : 'Profile, Rules & Rewards'}
                    </div>
                    {onOpenProfile && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenProfile();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-cyan-950/40 border border-cyan-500/30 hover:bg-cyan-900/40 text-cyan-200 flex items-center justify-between"
                      >
                        <span className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{isHi ? '• प्रोफ़ाइल व बैंक विवरण (Profile Edit)' : '• Edit Profile & Bank Details'}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-cyan-400" />
                      </button>
                    )}
                    {onOpenRules && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenRules();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                      >
                        <span>{isHi ? '• नियम व शर्तें (Rules)' : '• Official Rules'}</span>
                        <FileText className="w-3.5 h-3.5 text-teal-400" />
                      </button>
                    )}
                    {onOpenReferral && (
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onOpenReferral();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/40 hover:bg-slate-800 text-slate-200 flex items-center justify-between"
                      >
                        <span>{isHi ? '• रेफरल लिंक व टीम बोनस' : '• Share & Earn Referral'}</span>
                        <Gift className="w-3.5 h-3.5 text-amber-400" />
                      </button>
                    )}
                  </div>
                </>
              )}

            </div>

            {/* Drawer Footer */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 space-y-2">
              {onLanguageChange && (
                <button
                  id="btn-mobile-drawer-language"
                  onClick={() => onLanguageChange(isHi ? 'en' : 'hi')}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isHi ? 'भाषा बदलें: English' : 'Switch Language: हिंदी'}</span>
                </button>
              )}
              {currentUser && onLogout && (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full py-2 rounded-lg bg-rose-500/15 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isHi ? 'लॉगआउट करें' : 'Sign Out'}</span>
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
