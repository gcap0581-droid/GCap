import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Award,
  Building2,
  CheckCircle2,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  FileText,
  Clock,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Lock,
  Zap,
  Users,
  Layers,
  Sparkles,
  HelpCircle,
  MessageSquare,
  Globe,
  LogIn,
  Send,
  RefreshCw,
  Coins,
  DollarSign,
  ChevronRight,
  Check,
  Home,
  FileCheck2,
  Scale,
  Video,
  Play,
  Menu,
  X,
  Youtube,
  Facebook,
  Instagram,
  Twitter,
  Linkedin,
  Share2,
  Download,
  Film,
  Tv,
  BookOpen,
  Handshake,
} from 'lucide-react';
import { CompanyProfile, InvestmentPlan, Language, AppRules } from '../types';
import { DEFAULT_COMPANY_PROFILE } from '../utils/companyStorage';
import { PRIMARY_COMPANY_LOGO, OFFICIAL_SEAL_LOGO } from '../utils/logoAssets';
import { INVESTMENT_PLANS } from '../utils/plansStorage';
import { formatINR } from '../utils/storage';
import { getStoredRules } from '../utils/rulesStorage';
import { downloadMp4WithProgress } from '../utils/downloadVideo';
import { YouTubeNativeActionBar } from './YouTubeNativeActionBar';
import { RoiCalculator } from './RoiCalculator';
import { GCapEbookReader } from './GCapEbookReader';
import { BusinessPartnersPage } from './BusinessPartnersPage';

export type WebTabId = 'home' | 'about' | 'plans' | 'calculator' | 'legal' | 'partners' | 'contact' | 'ebook';

interface CorporateWebsiteProps {
  companyProfile?: CompanyProfile;
  plans?: InvestmentPlan[];
  language?: Language;
  onLaunchApp: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenYouTubeStudio?: () => void;
  onOpenSocialHub?: () => void;

}

export const CorporateWebsite: React.FC<CorporateWebsiteProps> = ({
  companyProfile = DEFAULT_COMPANY_PROFILE,
  plans = INVESTMENT_PLANS,
  language: initialLang = 'hi',
  onLaunchApp,
  onOpenLogin,
  onOpenRegister,
  onOpenYouTubeStudio,
  onOpenSocialHub,

}) => {
  const [lang, setLang] = useState<Language>(initialLang);
  const isHi = lang === 'hi';
  const [activeProfile, setActiveProfile] = useState<CompanyProfile>(() => companyProfile || DEFAULT_COMPANY_PROFILE);
  const [activeRules, setActiveRules] = useState<AppRules>(() => getStoredRules());
  const [downloadingAd, setDownloadingAd] = useState<'ad1' | 'ad2' | null>(null);
  const [downloadPct, setDownloadPct] = useState<number>(0);

  const handleDirectMp4Download = async (adKey: 'ad1' | 'ad2', url: string, filename: string) => {
    if (downloadingAd) return;
    setDownloadingAd(adKey);
    setDownloadPct(0);
    try {
      await downloadMp4WithProgress(url, filename, (pct) => setDownloadPct(pct));
    } catch (err) {
      console.log('MP4 download failed:', err);
    } finally {
      setTimeout(() => {
        setDownloadingAd(null);
        setDownloadPct(0);
      }, 600);
    }
  };

  useEffect(() => {
    if (companyProfile) {
      setActiveProfile(companyProfile);
    }
  }, [companyProfile]);

  useEffect(() => {
    const handleProfileUpdated = (e: any) => {
      if (e?.detail) {
        setActiveProfile((prev) => ({
          ...e.detail,
          showYoutube: e.detail.showYoutube ?? prev.showYoutube,
          showTelegram: e.detail.showTelegram ?? prev.showTelegram,
          showWhatsapp: e.detail.showWhatsapp ?? prev.showWhatsapp,
          showFacebook: e.detail.showFacebook ?? prev.showFacebook,
          showInstagram: e.detail.showInstagram ?? prev.showInstagram,
          showTwitter: e.detail.showTwitter ?? prev.showTwitter,
          showLinkedin: e.detail.showLinkedin ?? prev.showLinkedin,
        }));
      }
    };
    const handleRulesUpdated = (e: any) => {
      if (e?.detail) setActiveRules(e.detail);
      else setActiveRules(getStoredRules());
    };
    const handleStorageChange = (e: StorageEvent) => {
      if ((e.key === 'gcap_corporate_company_profile_v2' || e.key === 'gcap_corporate_company_profile_v1') && e.newValue) {
        try {
          setActiveProfile(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === 'gcap_platform_rules_v2' || e.key === 'gcap_platform_rules_v1') {
        setActiveRules(getStoredRules());
      }
    };
    const handleFirestoreUpdated = (e: any) => {
      if (e?.detail?.companyProfile) {
        setActiveProfile(e.detail.companyProfile);
      }
      if (e?.detail?.rules) {
        setActiveRules(e.detail.rules);
      } else {
        setActiveRules(getStoredRules());
      }
    };
    window.addEventListener('gcap_company_profile_updated', handleProfileUpdated);
    window.addEventListener('gcap_rules_updated', handleRulesUpdated);
    window.addEventListener('gcap_ota_config_updated', handleRulesUpdated);
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('firestore_state_updated', handleFirestoreUpdated);
    return () => {
      window.removeEventListener('gcap_company_profile_updated', handleProfileUpdated);
      window.removeEventListener('gcap_rules_updated', handleRulesUpdated);
      window.removeEventListener('gcap_ota_config_updated', handleRulesUpdated);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('firestore_state_updated', handleFirestoreUpdated);
    };
  }, []);

  // Active Tab state: strictly renders ONLY the selected tab's content
  const [activeTab, setActiveTab] = useState<WebTabId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab')?.toLowerCase() || params.get('page')?.toLowerCase();
      if (tab === 'about' || tab === 'plans' || tab === 'calculator' || tab === 'legal' || tab === 'partners' || tab === 'contact' || tab === 'ebook') {
        return tab as WebTabId;
      }
    }
    return 'home';
  });

  const [isNavMenuOpen, setIsNavMenuOpen] = useState<boolean>(false);

  const handleTabChange = (tab: WebTabId) => {
    setActiveTab(tab);
    setIsNavMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', tab);
        window.history.pushState({}, '', url.toString());
      } catch {}
    }
  };

  useEffect(() => {
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab')?.toLowerCase() || params.get('page')?.toLowerCase();
      if (tab === 'about' || tab === 'plans' || tab === 'calculator' || tab === 'legal' || tab === 'partners' || tab === 'contact' || tab === 'ebook') {
        setActiveTab(tab as WebTabId);
      } else {
        setActiveTab('home');
      }
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  // Calculator & Page Sub-State
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0]?.id || 'short-term');
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(0);
  const [activeLegalSubTab, setActiveLegalSubTab] = useState<'MCA' | 'STARTUP' | 'MSME' | 'GST' | 'SEAL'>('MCA');

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('New Investment');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactPhone) return;
    setContactSubmitting(true);
    try {
      await fetch('/api/admin/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Website Inquiry [${contactSubject}]: ${contactName}`,
          titleHi: `वेबसाइट पूछताछ [${contactSubject}]: ${contactName}`,
          content: `Inquiry from website visitor.\nName: ${contactName}\nPhone: ${contactPhone}\nEmail: ${contactEmail || 'N/A'}\nSubject: ${contactSubject}\nMessage: ${contactMessage || 'No specific note'}`,
          contentHi: `वेबसाइट विज़िटर से पूछताछ।\nनाम: ${contactName}\nफ़ोन: ${contactPhone}\nईमेल: ${contactEmail || 'N/A'}\nविषय: ${contactSubject}\nसंदेश: ${contactMessage || 'कोई संदेश नहीं'}`,
          type: 'BROADCAST',
          priority: 'HIGH',
          sender: contactName,
        }),
      });
      setContactSubmitted(true);
      setContactName('');
      setContactPhone('');
      setContactEmail('');
      setContactMessage('');
    } catch {
      setContactSubmitted(true);
    } finally {
      setContactSubmitting(false);
    }
  };

  const tabsConfig: { id: WebTabId; labelHi: string; labelEn: string; icon: any; descHi?: string; descEn?: string }[] = [
    { id: 'home', labelHi: '🏠 होम', labelEn: '🏠 Home', icon: Home, descHi: 'मुख्य होम पेज', descEn: 'Main Homepage' },
    { id: 'about', labelHi: '🏛️ कंपनी परिचय', labelEn: '🏛️ About Us', icon: Building2, descHi: 'निदेशक व Axis बैंक', descEn: 'Governance & Bank' },
    { id: 'plans', labelHi: '📈 निवेश योजनाएं', labelEn: '📈 Investment Schemes', icon: TrendingUp, descHi: '641D व 365D अवधि', descEn: '641D & 365D Plans' },
    { id: 'calculator', labelHi: '🧮 रिटर्न कैलकुलेटर', labelEn: '🧮 Yield Calculator', icon: Calculator, descHi: 'लाइव लाभ की गणना', descEn: 'Calculate Returns' },
    { id: 'legal', labelHi: '📜 वैधानिक वॉल्ट (MCA)', labelEn: '📜 Legal & MCA', icon: ShieldCheck, descHi: 'MCA व DPIIT सर्टिफिकेट', descEn: 'Govt Certificates' },
    { id: 'partners', labelHi: '🤝 बिज़नेस एसोसिएट', labelEn: '🤝 Business Associates', icon: Handshake, descHi: 'AyurveCare व सहयोगी', descEn: 'AyurveCare & Associates' },
    { id: 'ebook', labelHi: '📘 कॉरपोरेट ई-बुक (PDF)', labelEn: '📘 Corporate E-Book', icon: BookOpen, descHi: 'आधिकारिक प्रोस्पेक्टस', descEn: 'Live Prospectus' },
    { id: 'contact', labelHi: '📞 संपर्क व सहायता', labelEn: '📞 Contact Us', icon: Phone, descHi: 'सासाराम ऑफिस व हेल्प', descEn: 'Office & Helpline' },
  ];

  const socialMediaChannels = [
    {
      id: 'youtube',
      name: 'YouTube Channel',
      nameHi: 'यूट्यूब चैनल (YouTube)',
      icon: Youtube,
      url: (activeProfile.youtubeUrl || 'https://www.youtube.com/@GCapOPCPrivateLimited').includes('sub_confirmation=1')
        ? (activeProfile.youtubeUrl || 'https://www.youtube.com/@GCapOPCPrivateLimited')
        : (activeProfile.youtubeUrl || 'https://www.youtube.com/@GCapOPCPrivateLimited').includes('?')
        ? `${activeProfile.youtubeUrl || 'https://www.youtube.com/@GCapOPCPrivateLimited'}&sub_confirmation=1`
        : `${activeProfile.youtubeUrl || 'https://www.youtube.com/@GCapOPCPrivateLimited'}?sub_confirmation=1`,
      color: 'text-red-400 border-red-500/30 bg-red-950/40 hover:bg-red-900/50 hover:border-red-500/60',
      badgeHi: 'ऑफिशियल चैनल',
      badgeEn: 'Official Channel',
      btnBg: 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black',
      btnTextHi: '🔴 सब्सक्राइब व लाइक करें 🔔',
      btnTextEn: '🔴 Subscribe & Like 🔔',
    },
    {
      id: 'telegram',
      name: 'Telegram',
      nameHi: 'टेलीग्राम (Telegram)',
      icon: Send,
      url: activeProfile.telegramUrl || 'https://t.me/gcapofficial',
      color: 'text-sky-400 border-sky-500/30 bg-sky-950/40 hover:bg-sky-900/50 hover:border-sky-500/60',
      badgeHi: 'आधिकारिक अपडेट्स',
      badgeEn: 'Official Updates',
      btnBg: 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold',
      btnTextHi: 'चैनल ज्वाइन करें 🚀',
      btnTextEn: 'Join Channel 🚀',
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Community',
      nameHi: 'व्हाट्सएप ग्रुप (WhatsApp)',
      icon: MessageSquare,
      url: activeProfile.whatsappGroupUrl || 'https://chat.whatsapp.com/GCapOfficialCommunity',
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/40 hover:bg-emerald-900/50 hover:border-emerald-500/60',
      badgeHi: 'इन्वेस्टर कम्युनिटी',
      badgeEn: 'Investor Group',
      btnBg: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
      btnTextHi: 'ग्रुप ज्वाइन करें 💬',
      btnTextEn: 'Join Group 💬',
    },
    {
      id: 'facebook',
      name: 'Facebook',
      nameHi: 'फेसबुक (Facebook)',
      icon: Facebook,
      url: activeProfile.facebookUrl || 'https://facebook.com/gcapofficial',
      color: 'text-blue-400 border-blue-500/30 bg-blue-950/40 hover:bg-blue-900/50 hover:border-blue-500/60',
      badgeHi: 'ऑफिशियल पेज',
      badgeEn: 'Official Page',
      btnBg: 'bg-blue-600 hover:bg-blue-500 text-white',
      btnTextHi: 'फॉलो करें 👍',
      btnTextEn: 'Follow Page 👍',
    },
    {
      id: 'instagram',
      name: 'Instagram',
      nameHi: 'इंस्टाग्राम (Instagram)',
      icon: Instagram,
      url: activeProfile.instagramUrl || 'https://instagram.com/gcapofficial',
      color: 'text-pink-400 border-pink-500/30 bg-pink-950/40 hover:bg-pink-900/50 hover:border-pink-500/60',
      badgeHi: 'फोटो व अपडेट्स',
      badgeEn: 'Photos & Updates',
      btnBg: 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white',
      btnTextHi: 'फॉलो करें 📸',
      btnTextEn: 'Follow 📸',
    },
    {
      id: 'twitter',
      name: 'Twitter / X',
      nameHi: 'ट्विटर (𝕏)',
      icon: Twitter,
      url: activeProfile.twitterUrl || 'https://twitter.com/gcapofficial',
      color: 'text-slate-200 border-slate-700 bg-slate-900/60 hover:bg-slate-800 hover:border-slate-500',
      badgeHi: 'आधिकारिक ट्वीट्स',
      badgeEn: 'Official Tweets',
      btnBg: 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600',
      btnTextHi: 'फॉलो करें 𝕏',
      btnTextEn: 'Follow 𝕏',
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      nameHi: 'लिंक्डइन (LinkedIn)',
      icon: Linkedin,
      url: activeProfile.linkedinUrl || 'https://linkedin.com/company/gcapofficial',
      color: 'text-blue-300 border-blue-600/30 bg-blue-950/40 hover:bg-blue-900/50 hover:border-blue-500/60',
      badgeHi: 'कॉरपोरेट डेस्क',
      badgeEn: 'Corporate Desk',
      btnBg: 'bg-blue-700 hover:bg-blue-600 text-white',
      btnTextHi: 'कनेक्ट करें 💼',
      btnTextEn: 'Connect 💼',
    },
  ].filter((ch) => {
    if (ch.id === 'youtube') return activeProfile.showYoutube !== false;
    if (ch.id === 'telegram') return activeProfile.showTelegram === true;
    if (ch.id === 'whatsapp') return activeProfile.showWhatsapp === true;
    if (ch.id === 'facebook') return activeProfile.showFacebook === true;
    if (ch.id === 'instagram') return activeProfile.showInstagram === true;
    if (ch.id === 'twitter') return activeProfile.showTwitter === true;
    if (ch.id === 'linkedin') return activeProfile.showLinkedin === true;
    return true;
  });

  const currentTabObj = tabsConfig.find(t => t.id === activeTab) || tabsConfig[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-amber-500 selection:text-slate-950 antialiased flex flex-col justify-between">


      {/* 2. PRIMARY LOGO HEADER */}
      <header className="bg-slate-950/95 border-b border-amber-500/20 shrink-0 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 py-3 flex items-center justify-between gap-2">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 cursor-pointer min-w-0 flex-1" onClick={() => handleTabChange('home')}>
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-amber-400/70 bg-slate-900 shrink-0 shadow-[0_0_20px_rgba(245,158,11,0.4)] flex items-center justify-center">
              <img
                src={PRIMARY_COMPANY_LOGO}
                alt="GCap Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-xl md:text-2xl font-black tracking-tight text-white font-mono leading-tight">
                  GCap OPC Private Limited
                </span>
                <span className="inline-block text-[10px] uppercase font-mono font-black text-slate-950 bg-amber-400 border border-amber-300 px-2 py-0.5 rounded-full shadow-sm">
                  MCA REG
                </span>
              </div>
              <p className="text-xs sm:text-sm text-amber-300/90 font-bold truncate mt-0.5">
                {isHi ? 'कॉरपोरेट परिसंपत्ति प्रबंधन' : 'Corporate Asset Management'}
              </p>
            </div>
          </div>

          {/* Action Buttons in Header */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Direct Login Button */}
            <button
              id="btn-website-header-login"
              type="button"
              onClick={() => {
                setIsNavMenuOpen(false);
                onOpenLogin();
              }}
              className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/20 active:scale-95"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{isHi ? 'लॉगिन' : 'Login'}</span>
            </button>

            {/* Navigation Menu Button - Icon Only (3-lines blinking icon) */}
            <button
              id="btn-website-main-menu-toggle"
              onClick={() => setIsNavMenuOpen(!isNavMenuOpen)}
              aria-label={isNavMenuOpen ? 'Close Menu' : 'Open Menu'}
              title={isNavMenuOpen ? (isHi ? 'मेन्यू बंद करें' : 'Close Menu') : (isHi ? 'मुख्य मेन्यू खोलें' : 'Open Main Menu')}
              className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 border border-amber-500/40 text-amber-300 flex items-center justify-center transition-all cursor-pointer shadow-md active:scale-95"
            >
              {isNavMenuOpen ? (
                <X className="w-5 h-5 text-amber-400" />
              ) : (
                <Menu className="w-5 h-5 text-amber-400 animate-pulse" />
              )}
            </button>
          </div>
        </div>

        {/* 3. COLLAPSIBLE NAVIGATION MENU DROPDOWN PANEL */}
        {isNavMenuOpen && (
          <div className="bg-slate-900/98 border-t border-b border-amber-500/30 px-3 sm:px-8 py-3 shadow-2xl animate-in slide-in-from-top-3 duration-200 backdrop-blur-2xl">
            <div className="max-w-7xl mx-auto space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400 border-b border-slate-800 pb-2 flex-wrap gap-2">
                <span className="text-amber-400 flex items-center gap-1.5">
                  <Menu className="w-3.5 h-3.5" />
                  <span>{isHi ? 'वेबसाइट नेविगेशन मेन्यू (Navigation Menu)' : 'Website Navigation Menu'}</span>
                </span>
                
                {/* Language Toggle inside Menu Panel */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{isHi ? 'भाषा (Language):' : 'Language:'}</span>
                  <button
                    id="btn-menu-language-toggle"
                    onClick={() => setLang(isHi ? 'en' : 'hi')}
                    className="px-2.5 py-0.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm active:scale-95"
                  >
                    <Globe className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isHi ? '🌐 English में बदलें' : '🌐 Switch to हिन्दी'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {tabsConfig.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const IconComp = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleTabChange(tab.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between h-[82px] group ${
                        isActive
                          ? 'bg-gradient-to-br from-amber-400 via-yellow-400 to-amber-500 text-slate-950 border-amber-300 shadow-xl shadow-amber-500/20 scale-[1.02]'
                          : 'bg-slate-950/90 text-slate-200 hover:text-white hover:bg-slate-800 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className={`p-1 rounded-lg ${isActive ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-900 text-amber-400'}`}>
                          <IconComp className="w-3.5 h-3.5" />
                        </div>
                        {isActive && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-950 text-amber-400">
                            {isHi ? 'सक्रिय' : 'Active'}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold truncate">{isHi ? tab.labelHi : tab.labelEn}</div>
                        <div className={`text-[10px] truncate ${isActive ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
                          {isHi ? tab.descHi : tab.descEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Social Media Quick Bar inside Menu Dropdown */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-400 font-bold flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{isHi ? 'आधिकारिक सोशल मीडिया चैनल:' : 'Official Social Media:'}</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {socialMediaChannels.map((soc) => {
                    const SocIcon = soc.icon;
                    return (
                      <a
                        key={soc.id}
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-all ${soc.color}`}
                        title={isHi ? soc.nameHi : soc.name}
                      >
                        <SocIcon className="w-3.5 h-3.5" />
                        <span>{soc.name}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

      </header>

      {/* 4. ISOLATED TAB CONTENT (ONLY ACTIVE TAB'S MATTER SHOWS) */}
      <main className="flex-1 w-full">
        {/* ========================================================================= */}
        {/* TAB 1: 🏠 होम (Home) - ONLY HOME MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'home' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            {/* Hero Card */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800 rounded-2xl p-5 sm:p-8 space-y-4 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>

              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-500/30 text-xs text-emerald-300 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>{isHi ? 'भारत सरकार (MCA, Startup India, MSME & GST) पंजीकृत कॉरपोरेट संस्था' : 'Govt of India MCA, Startup India, MSME & GST Registered Corporate Entity'}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight max-w-3xl">
                {isHi ? (
                  <>
                    जीकैप (OPC) प्राइवेट लिमिटेड: <span className="text-amber-400">सुरक्षित कॉरपोरेट परिसंपत्ति प्रबंधन</span>
                  </>
                ) : (
                  <>
                    GCAP (OPC) PRIVATE LIMITED: <span className="text-amber-400">Corporate Asset Management</span>
                  </>
                )}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                {isHi ? (
                  'हम भारत सरकार के कॉर्पोरेट मामलों के मंत्रालय (MCA), स्टार्टअप इंडिया (DPIIT), सूक्ष्म, लघु व मध्यम उद्यम मंत्रालय (MSME Udyam) एवं वस्तु व सेवा कर (GST) के अधीन विधिवत पंजीकृत संस्था हैं। पूर्ण वैधानिक पारदर्शिता और सुरक्षित डिजिटल लेजर के साथ कॉरपोरेट सेवाएं।'
                ) : (
                  'Registered under the Ministry of Corporate Affairs (MCA), Startup India (DPIIT), Ministry of MSME (Udyam), and GST, Govt of India. Delivering corporate portfolio administration with full statutory transparency.'
                )}
              </p>
            </div>

            {/* 6 Official Company Registration Tiles (MCA, Startup India, MSME, GST, PAN, TAN) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'MCA निगमन (CIN)' : 'MCA Reg (CIN)'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-emerald-400 truncate" title={activeProfile.cin || 'U66190BR2026OPC088307'}>
                  {activeProfile.cin || 'U66190BR2026OPC088307'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'भारत सरकार द्वारा पंजीकृत' : 'Govt of India Reg'}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'स्टार्टअप इंडिया (DPIIT)' : 'Startup India'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-amber-400 truncate" title={activeProfile.dippNumber || 'DIPP285976'}>
                  {activeProfile.dippNumber || 'DIPP285976'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'मान्यता प्राप्त स्टार्टअप' : 'DPIIT Recognized'}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'MSME उद्योग आधार' : 'MSME Udyam'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-sky-400 truncate" title={activeProfile.msmeRegistrationNumber || 'UDYAM-BR-00-0883070'}>
                  {activeProfile.msmeRegistrationNumber || 'UDYAM-BR-00-0883070'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'सूक्ष्म उद्यम (Ministry MSME)' : 'Micro Enterprise'}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'जीएसटी नंबर (GSTIN)' : 'GSTIN'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-emerald-300 truncate" title={activeProfile.gstin || '10AANCG4365Q1Z5'}>
                  {activeProfile.gstin || '10AANCG4365Q1Z5'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'सक्रिय करदाता (Active)' : 'Active Taxpayer (10)'}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'कंपनी PAN' : 'Corporate PAN'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-amber-400 truncate" title={activeProfile.pan || 'AANCG4365Q'}>
                  {activeProfile.pan || 'AANCG4365Q'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'आयकर विभाग' : 'Income Tax Dept'}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-1">
                <span className="text-[11px] text-slate-400">{isHi ? 'कंपनी TAN' : 'Tax TAN'}</span>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-purple-400 truncate" title={activeProfile.tan || 'PTNG16977C'}>
                  {activeProfile.tan || 'PTNG16977C'}
                </div>
                <span className="text-[10px] text-slate-500 block truncate">{isHi ? 'TDS कटौती खाता' : 'Tax Deduction TAN'}</span>
              </div>
            </div>

            {/* Dual Official Company Commercials Showcase (Official Film & Prime TV Broadcast Ad) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Ad 1: Official Corporate Film (Ladies Voice) */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border-2 border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono font-bold text-amber-400">
                    <Film className="w-3.5 h-3.5" />
                    <span>{isHi ? 'OFFICIAL FILM • महिला आवाज़ (LADIES)' : 'OFFICIAL FILM • LADIES VOICE'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDirectMp4Download(
                        'ad1',
                        '/api/download-promo-mp4',
                        'GCap_Official_Promo_HD.mp4'
                      )
                    }
                    disabled={downloadingAd !== null}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-70 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow transition-all shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingAd === 'ad1'
                        ? (isHi ? `सेव हो रहा है ${downloadPct}%` : `Saving ${downloadPct}%`)
                        : (isHi ? 'डाउनलोड MP4' : 'Download MP4')}
                    </span>
                  </button>
                </div>

                <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                  {isHi ? 'जीकैप (OPC) प्राइवेट लिमिटेड — महिला आवाज़ (संपूर्ण विवरण)' : 'GCap OPC Private Limited — Ladies Voice Corporate Film'}
                </h2>

                <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-amber-500/30 bg-black shadow-xl">
                  <video
                    src="/assets/video/GCap_Official_Promo_HD.mp4?v=4.0"
                    poster="/assets/commercial/scene1_director.jpg"
                    controls
                    playsInline
                    preload="auto"
                    className="w-full h-full object-contain bg-black"
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {isHi ? 'मधुर और आकर्षक महिला (Ladies) आवाज़ में MCA CIN, Startup India और कॉरपोरेट प्रोफ़ाइल का 2:30 मिनट का परिचय वीडियो।' : 'Captivating Ladies studio voiceover covering CIN, DPIIT Startup India, and corporate profile (2:30).'}
                </p>
              </div>

              {/* Ad 2: Real TV Product Commercial (Gents Voice + Dynamic Motion) */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border-2 border-red-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-[11px] font-mono font-bold text-red-400">
                    <Sparkles className="w-3.5 h-3.5 fill-red-400" />
                    <span>{isHi ? 'TV COMMERCIAL • पुरुष आवाज़ (GENTS)' : 'TV COMMERCIAL • GENTS VOICE'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDirectMp4Download(
                        'ad2',
                        '/api/download-tv-commercial-mp4',
                        'GCap_Real_TV_Commercial_HD.mp4'
                      )
                    }
                    disabled={downloadingAd !== null}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-70 text-white font-black text-xs flex items-center gap-1.5 shadow transition-all shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingAd === 'ad2'
                        ? (isHi ? `सेव हो रहा है ${downloadPct}%` : `Saving ${downloadPct}%`)
                        : (isHi ? 'डाउनलोड MP4' : 'Download MP4')}
                    </span>
                  </button>
                </div>

                <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                  {isHi ? '📺 रियल टीवी कमर्शियल — शानदार पुरुष आवाज़ (डाइनैमिक फिल्म)' : '📺 Real TV Product Commercial — Gents Voice Dynamic Film'}
                </h2>

                <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-red-500/30 bg-black shadow-xl">
                  <video
                    src="/assets/video/GCap_Real_TV_Commercial_HD.mp4?v=8.0"
                    poster="/assets/commercial/scene3_investor.jpg"
                    controls
                    playsInline
                    preload="auto"
                    className="w-full h-full object-contain bg-black"
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {isHi ? 'असली नेचुरल पुरुष (Gents) आवाज़, डाइनैमिक कैमरा शॉट्स, लाइव टीवी टिकर और सभी योजनाओं के अलग संवादों के साथ 1:33 का टीवी विज्ञापन।' : 'Genuine natural Gents voiceover, dynamic camera shots, distinct TV script & live broadcast ticker (1:33).'}
                </p>
              </div>

            </div>



            {/* Quick Tab Jump Grid */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3.5">
              <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">
                {isHi ? 'वेबसाइट के अन्य विभाग चुनें (Tab Selector):' : 'Explore Other Sections:'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {[
                  { tab: 'about', titleHi: '🏛️ कंपनी परिचय व प्रबंधन', titleEn: 'About Us & Governance', descHi: 'डायरेक्टर अमित कुमार, DIN 11964641, विज़न एवं Axis Bank खाता विवरण।' },
                  { tab: 'plans', titleHi: '📈 641-दिन व 365-दिन स्कीम्स', titleEn: 'Investment Schemes', descHi: 'शॉर्ट-टर्म व लॉन्ग-टर्म रिटर्न, लॉक अवधि और निकासी नियमों की तालिका।' },
                  { tab: 'calculator', titleHi: '🧮 लाइव रिटर्न कैलकुलेटर', titleEn: 'Yield Calculator', descHi: 'अपनी राशि डालकर योजना के संभावित रिटर्न और अवधि का सीधा हिसाब देखें।' },
                  { tab: 'legal', titleHi: '📜 वैधानिक वॉल्ट व प्रमाण पत्र', titleEn: 'Legal & MCA Vault', descHi: 'MCA निगमन, DPIIT स्टार्टअप इंडिया 10-वर्षीय सर्टिफिकेट, पैन व टैन।' },
                  { tab: 'ebook', titleHi: '📘 GCap कॉरपोरेट ई-बुक (PDF)', titleEn: 'Corporate E-Book & PDF', descHi: 'कंपनी का संपूर्ण डिजिटल प्रोस्पेक्टस, 1-क्लिक PDF डाउनलोड व लाइव सिंक।' },
                  { tab: 'contact', titleHi: '📞 संपर्क व सहायता केंद्र', titleEn: 'Contact & Support', descHi: 'सासाराम ऑफिस का पता, कस्टमर केयर, व्हाट्सएप व ऑनलाइन इन्क्वायरी।' },
                ].map((s) => (
                  <button
                    key={s.tab}
                    onClick={() => handleTabChange(s.tab as WebTabId)}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/60 text-left transition-all cursor-pointer group space-y-1"
                  >
                    <div className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 transition-colors flex justify-between items-center">
                      <span>{isHi ? s.titleHi : s.titleEn}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition-transform group-hover:translate-x-1" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-normal">{isHi ? s.descHi : s.titleEn}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: 🏛️ कंपनी परिचय (About Us) - ONLY ABOUT MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'about' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 2: CORPORATE PROFILE
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'जीकैप (OPC) प्राइवेट लिमिटेड: कंपनी परिचय एवं प्रबंधन' : 'About GCAP (OPC) PRIVATE LIMITED'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'जीकैप भारत सरकार के कॉर्पोरेट मामलों के मंत्रालय (MCA), कंपनी अधिनियम 2013 के अधीन विधिवत निगमित संस्था है (ROC पटना, बिहार)।'
                ) : (
                  'Incorporated under the Companies Act 2013, Ministry of Corporate Affairs, ROC Patna, Bihar.'
                )}
              </p>
            </div>

            {/* Leadership Profile Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
              <h2 className="text-base font-bold text-white border-b border-slate-800 pb-2">{isHi ? 'कंपनी निदेशक व अधिकृत हस्ताक्षरकर्ता:' : 'Director & Management:'}</h2>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={PRIMARY_COMPANY_LOGO}
                  alt="Director Logo"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border-2 border-amber-500/50 shadow-lg shrink-0"
                />
                <div className="space-y-1 text-center sm:text-left">
                  <div className="inline-block px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-mono font-bold">
                    AUTHORIZED DIRECTOR
                  </div>
                  <h3 className="text-xl font-bold text-white">{companyProfile.authorizedSignatory || 'Amit Kumar'}</h3>
                  <p className="text-xs text-amber-400 font-mono font-bold">{companyProfile.signatoryDesignation || 'Director & Authorized Signatory'}</p>
                  <p className="text-xs text-slate-300 font-mono">DIN: {companyProfile.signatoryDin || '11964641'}</p>
                  <p className="text-xs text-slate-400">{companyProfile.registeredAddress}</p>
                </div>
              </div>
            </div>

            {/* Banking Partner */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3">
              <h2 className="text-base font-bold text-white">{isHi ? 'कंपनी का प्राथमिक बैंकिंग खाता विवरण:' : 'Official Banking Partner:'}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono text-xs">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-sans block">{isHi ? 'बैंक का नाम:' : 'Bank Name:'}</span>
                  <span className="text-white font-bold text-xs mt-0.5 block">{companyProfile.bankName || 'Axis Bank Ltd.'}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-sans block">{isHi ? 'खाता संख्या:' : 'Account Number:'}</span>
                  <span className="text-amber-400 font-bold text-xs mt-0.5 block">{companyProfile.bankAccountNumber || '924010008662307'}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-sans block">IFSC Code:</span>
                  <span className="text-emerald-400 font-bold text-xs mt-0.5 block">{companyProfile.bankIfsc || 'UTIB0001219'}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 font-sans block">{isHi ? 'शाखा (Branch):' : 'Branch:'}</span>
                  <span className="text-slate-200 mt-0.5 block">{companyProfile.bankBranch || 'Sasaram Branch'}</span>
                </div>
              </div>
            </div>

            {/* Mission & Vision */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="bg-slate-900 p-4.5 rounded-xl border border-slate-800 space-y-2">
                <h3 className="text-sm font-bold text-white">{isHi ? 'हमारा विज़न (Our Vision)' : 'Our Vision'}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isHi ? (
                    'तकनीक और नियमों के समन्वय से भारत में परिसंपत्ति प्रबंधन को पारदर्शी बनाना, जिससे हर सदस्य को समयबद्ध डिजिटल सेवा प्राप्त हो सके।'
                  ) : (
                    'To democratize institutional wealth management across India via transparent, structured digital administration.'
                  )}
                </p>
              </div>
              <div className="bg-slate-900 p-4.5 rounded-xl border border-slate-800 space-y-2">
                <h3 className="text-sm font-bold text-white">{isHi ? 'हमारा मिशन (Our Mission)' : 'Our Mission'}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isHi ? (
                    'कंपनी अधिनियम और आयकर नियमों (TDS) के 100% अनुपालन के साथ बिना किसी मानवीय त्रुटि के पारदर्शी डिजिटल खाता प्रबंधन सुनिश्चित करना।'
                  ) : (
                    'Ensuring 100% regulatory compliance, verified tax reconciliation, and zero manual latency in portfolio administration.'
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: 📈 निवेश योजनाएं (Investment Schemes) - ONLY PLANS MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'plans' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 3: INVESTMENT SCHEMES
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'जीकैप सक्रिय निवेश योजनाएं एवं नियम' : 'GCap Active Investment Schemes & Rules'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'सभी कॉरपोरेट प्लान्स में पारदर्शी डिजिटल लेजर प्रबंधन, निर्धारित अवधि लाभ और मासिक निकासी विंडो (1 से 5 तारीख) की सुविधा उपलब्ध है।'
                ) : (
                  'All corporate schemes feature transparent digital ledger management, structured tenure benefits, and monthly bank redemption windows.'
                )}
              </p>
            </div>

            {/* Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map((p, idx) => {
                const isPopular = idx === 0 || p.id === 'short-term';
                const publicPlanCopy = (() => {
                  if (p.id === 'short-term') {
                    return {
                      descHi: '641 दिनों की कॉरपोरेट परिसंपत्ति प्रबंधन योजना — पारदर्शी डिजिटल लेजर व मासिक निकासी सुविधा के साथ।',
                      descEn: '641-day corporate asset management scheme with transparent digital ledger and monthly bank withdrawal access.',
                      headlineVal: `${p.durationDays}`,
                      headlineUnit: isHi ? 'दिन (परिपक्वता अवधि)' : 'Days Maturity Term',
                      subLine: isHi
                        ? 'कुल 5% कॉरपोरेट परिपक्वता संरचना • 1 से 5 तारीख निकासी विंडो'
                        : 'Structured 641-day tenure • Monthly withdrawal (1st–5th)',
                      featuresHi: [
                        '641 दिन की निश्चित कॉरपोरेट अवधि',
                        '100% पारदर्शी डिजिटल लेजर व TDS अनुपालन',
                        'हर महीने की 1 से 5 तारीख तक बैंक निकासी विंडो',
                        'MCA पंजीकृत संस्था द्वारा सुरक्षित संचालन',
                      ],
                      featuresEn: [
                        '641-day structured corporate tenure',
                        '100% transparent digital ledger & TDS compliance',
                        'Monthly bank withdrawal window (1st to 5th)',
                        'Operated under MCA-registered governance',
                      ],
                    };
                  }
                  if (p.id === 'long-term') {
                    return {
                      descHi: '365 दिनों की लॉन्ग-टर्म योजना — स्थिर अवधि लाभ एवं प्रीमियम कॉरपोरेट रॉयल्टी लाभ के साथ।',
                      descEn: '365-day long-term wealth scheme with structured term benefits and corporate royalty eligibility.',
                      headlineVal: `${p.durationDays}`,
                      headlineUnit: isHi ? 'दिन + रॉयल्टी' : 'Days + Royalty',
                      subLine: isHi
                        ? '365 दिन अवधि + कॉरपोरेट रॉयल्टी लाभ (12% + 2%)'
                        : '365-day tenure + corporate royalty benefit (12% + 2%)',
                      featuresHi: [
                        '365 दिन की स्थिर कॉरपोरेट अवधि',
                        'परिपक्वता व रॉयल्टी स्तर की पारदर्शी गणना',
                        'हर महीने की 1 से 5 तारीख तक निकासी विंडो',
                        'नॉमिनी व सुरक्षित डिजिटल रिकॉर्ड सुविधा',
                      ],
                      featuresEn: [
                        '365-day structured corporate tenure',
                        'Transparent term & royalty calculation',
                        'Monthly withdrawal window (1st to 5th)',
                        'Nominee protection & verified digital records',
                      ],
                    };
                  }
                  if (p.id === 'daily-deposit') {
                    return {
                      descHi: 'मासिक किस्त आधारित आवर्ती जमा (RD) — 12 माह / 360 दिनों की व्यवस्थित बचत योजना।',
                      descEn: 'Structured 12-month (360-day) Recurring Deposit (RD) wealth accumulation scheme.',
                      headlineVal: '360',
                      headlineUnit: isHi ? 'दिन (12 माह RD)' : 'Days (12M RD)',
                      subLine: isHi
                        ? 'मासिक RD किस्त प्रबंधन • 1 साल पूर्ण होने पर मूलधन + लाभ'
                        : 'Structured 12-month RD ledger • Principal + Benefit at 1Y',
                      featuresHi: [
                        'न्यूनतम ₹1,000 से प्रारंभिक आवर्ती बचत',
                        '12 माह (360 दिन) की पारदर्शी RD संरचना',
                        'परिपक्वता पर जमा मूलधन व लाभ एकसाथ प्राप्त करें',
                        'सुरक्षित डिजिटल पासबुक व निकासी सहायता',
                      ],
                      featuresEn: [
                        'Accessible recurring savings starting ₹1,000',
                        'Transparent 12-month (360-day) RD structure',
                        'Combined principal + benefit at 1-year maturity',
                        'Verified digital passbook & payout support',
                      ],
                    };
                  }
                  if (p.id === 'fixed-deposit') {
                    return {
                      descHi: '1 से 5 वर्ष तक सुरक्षित फिक्स्ड डिपॉजिट (FD) संरचना — 6.9% से 7.5% वार्षिक परिपक्वता दर।',
                      descEn: '1 to 5-Year Fixed Deposit (FD) corporate scheme offering 6.9%–7.5% p.a. maturity rates.',
                      headlineVal: '6.9%–7.5%',
                      headlineUnit: isHi ? '/ वार्षिक (FD)' : '/ p.a. (FD)',
                      subLine: isHi
                        ? '1Y: 6.9% • 2Y: 7.0% • 3Y: 7.1% • 5Y: 7.5% वार्षिक'
                        : '1Y: 6.9% • 2Y: 7.0% • 3Y: 7.1% • 5Y: 7.5% p.a.',
                      featuresHi: [
                        '1, 2, 3 और 5 वर्ष के लचीले फिक्स्ड डिपॉजिट विकल्प',
                        '6.9% से 7.5% वार्षिक परिपक्वता संरचना',
                        'परिपक्वता पर मूलधन व ब्याज का सीधा बैंक भुगतान',
                        '100% कॉरपोरेट अनुबंध व पारदर्शी लेजर',
                      ],
                      featuresEn: [
                        'Flexible 1, 2, 3, and 5-year Fixed Deposit terms',
                        '6.9% to 7.5% p.a. structured maturity returns',
                        'Direct bank settlement of principal + interest at maturity',
                        '100% corporate agreement & digital ledger',
                      ],
                    };
                  }
                  return {
                    descHi: 'कॉरपोरेट परिसंपत्ति प्रबंधन योजना — पारदर्शी डिजिटल लेजर व मासिक निकासी सुविधा।',
                    descEn: 'Structured corporate asset management scheme with verified digital ledger.',
                    headlineVal: `${p.durationDays}`,
                    headlineUnit: isHi ? 'दिन अवधि' : 'Days Term',
                    subLine: isHi ? '100% पारदर्शी डिजिटल लेजर' : '100% transparent digital ledger',
                    featuresHi: [
                      `${p.durationDays} दिन की निर्धारित अवधि`,
                      'पारदर्शी डिजिटल खाता प्रबंधन',
                      'निकासी विंडो के तहत बैंक भुगतान',
                    ],
                    featuresEn: [
                      `${p.durationDays}-day structured term`,
                      'Transparent digital ledger',
                      'Bank settlement under withdrawal window',
                    ],
                  };
                })();

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between border ${
                      isPopular
                        ? 'bg-slate-900 border-2 border-amber-500/60 shadow-xl'
                        : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="space-y-3">
                      {isPopular && (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[9px] uppercase">
                          {isHi ? 'सर्वाधिक लोकप्रिय' : 'MOST POPULAR'}
                        </span>
                      )}
                      <h3 className="text-base font-bold text-white">{isHi ? p.nameHi || p.name : p.name}</h3>
                      <p className="text-[11px] text-slate-400 leading-normal">{isHi ? publicPlanCopy.descHi : publicPlanCopy.descEn}</p>

                      <div className="py-2.5 border-y border-slate-800 space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-extrabold font-mono text-emerald-400">
                            {publicPlanCopy.headlineVal}
                          </span>
                          <span className="text-xs text-slate-400">
                            {publicPlanCopy.headlineUnit}
                          </span>
                        </div>
                        <span className="text-xs text-amber-400 font-mono block">
                          {publicPlanCopy.subLine}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-300 font-mono">
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-sans">{isHi ? 'न्यूनतम निवेश:' : 'Min Deposit:'}</span>
                          <span className="font-bold text-white">{formatINR(p.minAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-sans">{isHi ? 'अवधि:' : 'Duration:'}</span>
                          <span className="font-bold text-white">
                            {p.id === 'fixed-deposit'
                              ? (isHi ? '1–5 साल (1825 दिन तक)' : '1–5 Years (Up to 1825d)')
                              : `${p.durationDays} ${isHi ? 'दिन' : 'Days'}`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-sans">{isHi ? 'शुरुआती लॉक:' : 'Lock Interval:'}</span>
                          <span className="font-bold text-amber-400">
                            {p.id === 'daily-deposit'
                              ? (isHi ? '360 दिन (1 साल / 12 माह RD)' : '360 Days (1-Year RD)')
                              : p.id === 'fixed-deposit'
                              ? (isHi ? '1 / 2 / 3 / 5 साल फिक्स्ड लॉक' : '1 / 2 / 3 / 5Y Fixed Lock')
                              : (isHi ? '24 घंटे कूलिंग अवधि' : '24-Hour Cooling Period')}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-sans">{isHi ? 'निकासी विंडो:' : 'Withdrawal Window:'}</span>
                          <span className="font-bold text-emerald-400">
                            {p.id === 'daily-deposit'
                              ? (isHi ? '1 साल पूर्ण होने पर जमा + फायदा' : 'Principal + RD Profit at 1Y')
                              : p.id === 'fixed-deposit'
                              ? (isHi ? 'परिपक्वता पर मूलधन + फिक्स्ड ब्याज' : 'Principal + Fixed Return')
                              : (isHi ? '1 से 5 तारीख' : '1st to 5th Monthly')}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1">
                        <span className="text-[10px] font-semibold uppercase text-slate-400 block mb-1">{isHi ? 'प्रमुख विशेषताएं:' : 'Key Terms:'}</span>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {(isHi ? publicPlanCopy.featuresHi : publicPlanCopy.featuresEn).map((feat, fidx) => (
                            <li key={fidx} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span className="text-[11px]">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-4 space-y-2">
                      <button
                        onClick={() => {
                          setSelectedPlanId(p.id);
                          handleTabChange('calculator');
                        }}
                        className="w-full py-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isHi ? 'कैलकुलेटर में लाभ देखें' : 'Calculate Yield in Tab 4'}</span>
                      </button>

                      <button
                        onClick={onOpenLogin}
                        className="w-full py-2 rounded-xl font-bold text-xs uppercase tracking-wider bg-amber-400 text-slate-950 hover:bg-amber-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{isHi ? 'लॉगिन करके निवेश करें' : 'Login to Invest'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Comparison Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3">
              <h2 className="text-base font-bold text-white">{isHi ? 'विस्तृत योजना तुलना (Comparison Table):' : 'Detailed Comparison:'}</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 px-3 font-semibold">{isHi ? 'पैरामीटर' : 'Parameter'}</th>
                      <th className="py-2.5 px-3 font-semibold text-amber-400">Short Term (641-Day)</th>
                      <th className="py-2.5 px-3 font-semibold text-emerald-400">Long Term & Royalty (365-Day)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                    <tr>
                      <td className="py-2.5 px-3 font-sans text-slate-400">{isHi ? 'न्यूनतम निवेश' : 'Min Deposit'}</td>
                      <td className="py-2.5 px-3 text-white font-bold">₹1,00,000</td>
                      <td className="py-2.5 px-3 text-white font-bold">₹10,000</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans text-slate-400">{isHi ? 'अवधि (Tenure)' : 'Plan Tenure'}</td>
                      <td className="py-2.5 px-3 text-amber-400 font-bold">{isHi ? '641 दिन' : '641 Days'}</td>
                      <td className="py-2.5 px-3 text-amber-400 font-bold">{isHi ? '365 दिन + रॉयल्टी' : '365 Days + Royalty'}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans text-slate-400">{isHi ? 'मूलधन सुरक्षा' : 'Principal Structure'}</td>
                      <td className="py-2.5 px-3 text-emerald-400 font-bold">{isHi ? 'डिजिटल लेजर द्वारा सुरक्षित' : 'Digital Ledger Verified'}</td>
                      <td className="py-2.5 px-3 text-emerald-400 font-bold">{isHi ? 'डिजिटल लेजर द्वारा सुरक्षित' : 'Digital Ledger Verified'}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans text-slate-400">{isHi ? 'निकासी विंडो' : 'Withdrawal Window'}</td>
                      <td className="py-2.5 px-3 font-sans text-emerald-400">1st to 5th Monthly</td>
                      <td className="py-2.5 px-3 font-sans text-emerald-400">1st to 5th Monthly</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: 🧮 रिटर्न कैलकुलेटर (Calculator) - ONLY CALCULATOR MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'calculator' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 4: YIELD & PROFIT CALCULATOR
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'इंटरैक्टिव रिटर्न एवं साइकिल कैलकुलेटर' : 'Interactive Return & Yield Calculator'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'अपनी निवेश राशि और योजना चुनें। सिस्टम आपको अवधि और कुल परिपक्वता लाभ का सटीक विवरण दिखाएगा।'
                ) : (
                  'Select your investment amount and scheme to see exact tenure details and total maturity payouts.'
                )}
              </p>
            </div>

            <RoiCalculator
              language={lang}
              plans={plans}
              initialPlanId={selectedPlanId}
              ctaMode="LOGIN"
              publicWebsiteMode={true}
              onSelectPlanAndAmount={() => onOpenLogin()}
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: 📜 वैधानिक वॉल्ट (Legal & MCA) - ONLY LEGAL MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'legal' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 5: STATUTORY & LEGAL VAULT
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'कंपनी मामलों का मंत्रालय (MCA) एवं सरकारी रिकॉर्ड' : 'Official Ministry of Corporate Affairs & Legal Records'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'जीकैप के सभी सरकारी पंजीकरण नंबर, निगमन विवरण, पैन, टैन और निदेशक सील की आधिकारिक जानकारी।'
                ) : (
                  'Verifiable statutory credentials registered with MCA, DPIIT Startup India, and Income Tax Department.'
                )}
              </p>
            </div>

            {/* Sub Tabs */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                <button
                  onClick={() => setActiveLegalSubTab('MCA')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeLegalSubTab === 'MCA' ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {isHi ? 'एमसीए निगमन प्रमाण पत्र (MCA)' : 'MCA Incorporation'}
                </button>
                <button
                  onClick={() => setActiveLegalSubTab('STARTUP')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeLegalSubTab === 'STARTUP' ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {isHi ? 'स्टार्टअप इंडिया मान्यता (DPIIT)' : 'Startup India (DPIIT)'}
                </button>
                <button
                  onClick={() => setActiveLegalSubTab('MSME')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeLegalSubTab === 'MSME' ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {isHi ? 'एमएसएमई पंजीकरण (MSME Udyam)' : 'MSME Udyam Registration'}
                </button>
                <button
                  onClick={() => setActiveLegalSubTab('GST')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeLegalSubTab === 'GST' ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {isHi ? 'जीएसटी पंजीकरण (GSTIN)' : 'GST Registration (GSTIN)'}
                </button>
                <button
                  onClick={() => setActiveLegalSubTab('SEAL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeLegalSubTab === 'SEAL' ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {isHi ? 'आधिकारिक निदेशक सील व DIN' : 'Director DIN & Seal'}
                </button>
              </div>

              {activeLegalSubTab === 'MCA' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-3 font-mono text-xs">
                  <div className="text-amber-400 font-bold border-b border-slate-800 pb-2 text-xs font-sans">
                    GOVERNMENT OF INDIA · MINISTRY OF CORPORATE AFFAIRS · ROC PATNA
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Company Legal Name:</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">{companyProfile.companyName}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Corporate Identification Number (CIN):</span>
                      <span className="text-amber-400 font-bold text-xs mt-0.5 block">{companyProfile.cin || 'U66190BR2026OPC088307'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Incorporation Date:</span>
                      <span className="text-slate-200 text-xs mt-0.5 block">{companyProfile.incorporationDate || '2026-09-23'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">ROC Jurisdiction:</span>
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 block">{activeProfile.rocJurisdiction || 'ROC Patna, Bihar'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'अधिकृत पूंजी (Authorised Capital):' : 'Authorised Capital:'}</span>
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 block">
                        {activeProfile.authorizedCapital && !/55\s*,?\s*00|55\s*(crore|cr|करोड़|lakh|लाख)/i.test(activeProfile.authorizedCapital)
                          ? activeProfile.authorizedCapital
                          : '₹10,00,000'}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Corporate PAN:</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">{activeProfile.pan || 'AANCG4365Q'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Corporate TAN:</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">{activeProfile.tan || 'PTNG16977C'}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeLegalSubTab === 'STARTUP' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-3 font-mono text-xs">
                  <div className="text-sky-400 font-bold border-b border-slate-800 pb-2 text-xs font-sans">
                    DPIIT · MINISTRY OF COMMERCE & INDUSTRY · GOVERNMENT OF INDIA
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'स्टार्टअप इंडिया प्रमाण पत्र संख्या:' : 'Startup India Certificate No:'}</span>
                      <span className="text-amber-400 font-bold text-xs mt-0.5 block">{activeProfile.dippNumber || 'DIPP285976'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'मान्यता वैधता अवधि:' : 'Recognition Validity:'}</span>
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 block">
                        {activeProfile.startupIndiaCertIssueDate || '30-09-2026'} {isHi ? 'से' : 'to'} {activeProfile.startupIndiaCertValidUpto || '22-09-2036'} ({isHi ? '10 वर्ष का राष्ट्रीय मान्यता प्रमाण पत्र' : '10-Year National Recognition Certificate'})
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'संबद्ध मंत्रालय एवं विभाग:' : 'Ministry & Department:'}</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">{activeProfile.dpiitMinistry || 'Department for Promotion of Industry and Internal Trade (DPIIT), Govt of India'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'उद्योग एवं क्षेत्र:' : 'Industry & Sector:'}</span>
                      <span className="text-sky-400 font-bold text-xs mt-0.5 block">{activeProfile.industry || 'Finance Technology'} • {activeProfile.sector || 'Business Finance'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 md:col-span-2">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'वैधानिक स्थिति एवं मान्यता:' : 'Statutory Status & Recognition:'}</span>
                      <span className="text-emerald-300 font-bold text-xs mt-0.5 block">
                        ✓ {isHi ? 'भारत सरकार स्टार्टअप इंडिया पहल के अंतर्गत विधिवत प्रमाणित एवं मान्यता प्राप्त संस्था (DPIIT Recognized Startup)' : 'DPIIT Recognized and Certified entity under Startup India Initiative, Government of India'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeLegalSubTab === 'MSME' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-3 font-mono text-xs">
                  <div className="text-emerald-400 font-bold border-b border-slate-800 pb-2 text-xs font-sans">
                    MINISTRY OF MICRO, SMALL AND MEDIUM ENTERPRISES (MSME) · GOVERNMENT OF INDIA
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Udyam Registration Number:</span>
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 block">{activeProfile.msmeRegistrationNumber || 'UDYAM-BR-00-0883070'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">Enterprise Type:</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">Micro Enterprise (FinTech & Financial Services)</span>
                    </div>
                  </div>
                </div>
              )}

              {activeLegalSubTab === 'GST' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-6 space-y-3 font-mono text-xs">
                  <div className="text-emerald-400 font-bold border-b border-slate-800 pb-2 text-xs font-sans">
                    GOODS AND SERVICES TAX (GST) · CENTRAL BOARD OF INDIRECT TAXES AND CUSTOMS · GOVT OF INDIA
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'जीएसटी पहचान संख्या (GSTIN):' : 'GST Identification Number (GSTIN):'}</span>
                      <span className="text-emerald-400 font-bold text-xs mt-0.5 block">{activeProfile.gstin || '10AANCG4365Q1Z5'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'करदाता स्थिति एवं प्रकार:' : 'Taxpayer Status & Type:'}</span>
                      <span className="text-white font-bold text-xs mt-0.5 block">Regular Taxpayer · {isHi ? 'सक्रिय (Active)' : 'Active'}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'राज्य एवं राज्य कोड:' : 'State & State Code:'}</span>
                      <span className="text-amber-400 font-bold text-xs mt-0.5 block">Bihar (State Code: 10)</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'सर्किल / क्षेत्राधिकार:' : 'Jurisdiction / Circle:'}</span>
                      <span className="text-sky-400 font-bold text-xs mt-0.5 block">Sasaram Circle, Bihar State Tax Jurisdiction</span>
                    </div>
                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 md:col-span-2">
                      <span className="text-slate-400 font-sans block text-[11px]">{isHi ? 'वैधानिक अनुपालन:' : 'Statutory Compliance:'}</span>
                      <span className="text-emerald-300 font-bold text-xs mt-0.5 block">
                        ✓ {isHi ? 'वस्तु एवं सेवा कर (GST) पोर्टल पर सक्रिय करदाता, 100% कर कटौती (TDS) एवं रिटर्न फाइलिंग अनुपालन' : 'Active Taxpayer on GST Portal with 100% TDS & GST Return Filing Compliance'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeLegalSubTab === 'SEAL' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center space-y-3">
                  <img
                    src={PRIMARY_COMPANY_LOGO}
                    alt="Corporate Logo"
                    className="w-24 h-24 mx-auto rounded-xl object-cover border-2 border-amber-500/50 shadow-xl"
                  />
                  <div>
                    <h4 className="text-base font-bold text-white">{companyProfile.authorizedSignatory || 'Amit Kumar'}</h4>
                    <p className="text-xs text-amber-400 font-mono font-semibold">{companyProfile.signatoryDesignation || 'Director & Authorized Signatory'}</p>
                    <p className="text-xs text-slate-400 font-mono">DIN: {companyProfile.signatoryDin || '11964641'}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 6: 📞 संपर्क व सहायता (Contact Us) - ONLY CONTACT MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'contact' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 6: CONTACT & SUPPORT DESK
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'जीकैप कॉर्पोरेट ऑफिस व हेल्पलाइन केंद्र' : 'Contact Corporate Headquarters & Support'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'हमारे सासाराम (बिहार) स्थित पंजीकृत कार्यालय से सीधा संपर्क करें या नीचे दिए गए फॉर्म से अपनी पूछताछ भेजें।'
                ) : (
                  'Get in touch directly with our corporate desk or submit your inquiry online.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Details */}
              <div className="lg:col-span-5 space-y-3">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
                  <h3 className="text-base font-bold text-white border-b border-slate-800 pb-2">{isHi ? 'कार्यालय विवरण:' : 'Office Channels:'}</h3>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-white block">{isHi ? 'पंजीकृत कॉरपोरेट पता:' : 'Registered Office:'}</span>
                        <span className="text-slate-400 leading-relaxed">{companyProfile.registeredAddress}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <span className="font-bold text-white block">{isHi ? 'हेल्पलाइन फोन:' : 'Phone Line:'}</span>
                        <a href={`tel:${companyProfile.supportPhone}`} className="text-slate-300 hover:text-amber-400 font-mono">
                          {companyProfile.supportPhone}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                      <div>
                        <span className="font-bold text-white block">{isHi ? 'आधिकारिक सपोर्ट ईमेल:' : 'Official Email:'}</span>
                        <a href={`mailto:${companyProfile.supportEmail}`} className="text-slate-300 hover:text-amber-400 font-mono">
                          {companyProfile.supportEmail}
                        </a>
                      </div>
                    </div>

                    <div className="pt-1">
                      <a
                        href={`https://wa.me/${(companyProfile.adminWhatsAppNumber || '918603504808').replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors w-full justify-center"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>{isHi ? 'सीधे व्हाट्सएप पर चैट करें' : 'Chat on WhatsApp (Desk)'}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Form */}
              <div className="lg:col-span-7">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl">
                  {contactSubmitted ? (
                    <div className="text-center py-8 space-y-3">
                      <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <h3 className="text-lg font-bold text-white">{isHi ? 'संदेश सफलतापूर्वक दर्ज हुआ!' : 'Inquiry Submitted!'}</h3>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        {isHi ? 'जीकैप टीम को आपकी पूछताछ प्राप्त हो गई है। हम जल्द ही आपसे संपर्क करेंगे।' : 'Our team has logged your inquiry and will reach out shortly.'}
                      </p>
                      <button
                        onClick={() => setContactSubmitted(false)}
                        className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                      >
                        {isHi ? 'अन्य संदेश भेजें' : 'Send another inquiry'}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleContactSubmit} className="space-y-3">
                      <h3 className="text-base font-bold text-white">{isHi ? 'ऑनलाइन पूछताछ व परामर्श फॉर्म' : 'Online Consultation Form'}</h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 mb-1">{isHi ? 'पूरा नाम *' : 'Full Name *'}</label>
                          <input
                            type="text"
                            required
                            value={contactName}
                            onChange={(e) => setContactName(e.target.value)}
                            placeholder={isHi ? 'उदा. राकेश कुमार' : 'e.g. Rakesh Kumar'}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-400 mb-1">{isHi ? 'मोबाइल नंबर *' : 'Phone Number *'}</label>
                          <input
                            type="tel"
                            required
                            value={contactPhone}
                            onChange={(e) => setContactPhone(e.target.value)}
                            placeholder="9876543210"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1">{isHi ? 'पूछताछ का विषय' : 'Subject'}</label>
                        <select
                          value={contactSubject}
                          onChange={(e) => setContactSubject(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                        >
                          <option value="New Investment">{isHi ? 'नया निवेश (New Investment)' : 'New Investment'}</option>
                          <option value="Scheme Inquiry">{isHi ? 'स्कीम जानकारी (Scheme Inquiry)' : 'Scheme Inquiry'}</option>
                          <option value="Account Support">{isHi ? 'अकाउंट सहायता (Account Support)' : 'Account Support'}</option>
                          <option value="Legal & MCA">{isHi ? 'कानूनी व एमसीए पूछताछ' : 'Legal & MCA'}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1">{isHi ? 'संदेश' : 'Message'}</label>
                        <textarea
                          rows={2.5}
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder={isHi ? 'अपना सवाल या विवरण यहाँ लिखें...' : 'Type details here...'}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={contactSubmitting}
                        className="w-full py-2.5 rounded-xl font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-all shadow-md text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {contactSubmitting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                            <span>{isHi ? 'भेजा जा रहा है...' : 'Sending...'}</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4 text-slate-950" />
                            <span>{isHi ? 'पूछताछ दर्ज करें' : 'Submit Priority Inquiry'}</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>

            {/* Dedicated Social Media Showcase Section */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-amber-400" />
                    <span>{isHi ? 'आधिकारिक सोशल मीडिया चैनल्स (Official Channels):' : 'Official Social Media Channels:'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isHi ? 'जीकैप के आधिकारिक YouTube, Telegram, WhatsApp ग्रुप, Facebook, Instagram, Twitter/X एवं LinkedIn से सीधे जुड़ें।' : 'Connect directly with GCAP official handles across YouTube, Telegram, WhatsApp Group, Facebook, Instagram, Twitter/X & LinkedIn.'}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 font-bold shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isHi ? 'सत्यापित कॉर्पोरेट हैंडल' : 'Verified Handles'}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {socialMediaChannels.map((soc) => {
                  const SocIcon = soc.icon;
                  return (
                    <div
                      key={soc.id}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between space-y-3 group ${soc.color}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 group-hover:scale-105 transition-transform">
                            <SocIcon className="w-4 h-4" />
                          </div>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-slate-950 border border-slate-800">
                            {isHi ? soc.badgeHi : soc.badgeEn}
                          </span>
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white">{isHi ? soc.nameHi : soc.name}</h4>
                          <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">{soc.url}</p>
                        </div>
                      </div>

                      <a
                        href={soc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full py-2 px-2.5 rounded-lg text-xs font-bold text-center transition-all flex items-center justify-center gap-1 shadow-md ${soc.btnBg}`}
                      >
                        <span>{isHi ? soc.btnTextHi : soc.btnTextEn}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* FAQs */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3">
              <h3 className="text-base font-bold text-white">{isHi ? 'सामान्य प्रश्न व उत्तर (FAQs):' : 'Frequently Asked Questions:'}</h3>
              <div className="space-y-2">
                {[
                  {
                    qHi: 'क्या जीकैप भारत सरकार से पंजीकृत है?',
                    qEn: 'Is GCAP registered with Govt of India?',
                    aHi: 'हाँ। जीकैप (OPC) प्राइवेट लिमिटेड कंपनी मामलों के मंत्रालय (MCA), भारत सरकार के अधीन पंजीकृत है (CIN: U66190BR2026OPC088307)। साथ ही उद्योग संवर्धन और आंतरिक व्यापार विभाग (DPIIT) द्वारा स्टार्टअप इंडिया इकाई के रूप में मान्यता प्राप्त है (DIPP285976)।',
                    aEn: 'Yes. Incorporate under MCA, Govt of India (CIN: U66190BR2026OPC088307) and recognized by DPIIT Startup India (DIPP285976).',
                  },
                  {
                    qHi: 'निकासी (Withdrawal) कब और कैसे होती है?',
                    qEn: 'When and how are withdrawals processed?',
                    aHi: 'प्रत्येक माह की 1 से 5 तारीख के बीच सक्रिय पोर्टल से बैंक खाते में निकासी अनुरोध दर्ज किया जा सकता है। सभी लेनदेन डिजिटल लेजर व वैधानिक कर नियमों के अनुसार संसाधित होते हैं।',
                    aEn: 'Withdrawal requests to your linked bank account can be submitted via the member portal between the 1st and 5th of every month, processed under full statutory compliance.',
                  },
                  {
                    qHi: '1 GP का मूल्य कितना है?',
                    qEn: 'What is 1 GP worth?',
                    aHi: `वर्तमान विनिमय दर 1 CP = ${activeRules.gpRatePerRupee ?? 0.98} GP है। 1 GP 100% भारतीय रुपये (INR) में सीधे बैंक में निकासी योग्य है।`,
                    aEn: `The official exchange rate is 1 CP = ${activeRules.gpRatePerRupee ?? 0.98} GP. 1 GP is 100% withdrawable to INR direct bank account.`,
                  },
                ].map((faq, idx) => {
                  const isOpen = faqOpenIndex === idx;
                  return (
                    <div key={idx} className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
                      <button
                        onClick={() => setFaqOpenIndex(isOpen ? null : idx)}
                        className="w-full p-3 text-left flex justify-between items-center text-xs font-semibold text-white hover:text-amber-400"
                      >
                        <span>{isHi ? faq.qHi : faq.qEn}</span>
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-amber-400 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      </button>
                      {isOpen && (
                        <div className="px-3 pb-3 pt-1 text-xs text-slate-300 leading-relaxed border-t border-slate-800">
                          {isHi ? faq.aHi : faq.aEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 7: 📘 GCap Corporate E-Book & PDF - ONLY EBOOK MATTER */}
        {/* ========================================================================= */}
        {activeTab === 'ebook' && (
          <div className="py-4 sm:py-6 px-3 sm:px-6 max-w-7xl mx-auto space-y-5 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-bold uppercase">
                TAB 7: CORPORATE E-BOOK & LIVE PDF
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white">
                {isHi ? 'जीकैप आधिकारिक कॉरपोरेट ई-बुक एवं प्रोस्पेक्टस' : 'GCap Official Corporate E-Book & Prospectus'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isHi ? (
                  'कंपनी के सभी नियमों, योजनाओं, बैंक विवरण और वैधानिक रिकॉर्ड्स को इस डिजिटल ई-बुक में पढ़ें या सीधे A4 मल्टी-पेज PDF के रूप में डाउनलोड करें।'
                ) : (
                  'Read the complete corporate prospectus online or download the publication-grade A4 PDF instantly.'
                )}
              </p>
            </div>

            <GCapEbookReader
              variant="panel"
              language={lang}
              companyProfile={activeProfile}
              plans={plans}
              rules={activeRules}
              publicWebsiteMode={true}
            />
          </div>
        )}
        {/* ========================================================================= */}
        {/* TAB 8: 🤝 Business Associates (AyurveCare) */}
        {/* ========================================================================= */}
        {activeTab === 'partners' && (
          <BusinessPartnersPage
            language={lang}
            companyName={activeProfile.companyName || activeProfile.tradeName || 'GCap OPC Private Limited'}
            onOpenContact={() => handleTabChange('contact')}
          />
        )}
      </main>

      {/* 5. MULTI-PAGE CORPORATE FOOTER */}
      <footer className="bg-slate-950 border-t border-slate-800 text-slate-400 text-xs py-5 px-3 sm:px-6 shrink-0 space-y-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-center border-b border-slate-800/80 pb-4">
          <div className="md:col-span-4 flex items-center gap-2.5">
            <img src={PRIMARY_COMPANY_LOGO} alt="Logo" className="w-8 h-8 rounded-lg border border-amber-500/40" />
            <div>
              <span className="font-bold font-mono text-white text-xs block">{activeProfile.tradeName || 'GCap OPC Private Limited'}</span>
              <span className="text-[10px] text-slate-400 font-mono">CIN: {activeProfile.cin || 'U66190BR2026OPC088307'}</span>
            </div>
          </div>

          <div className="md:col-span-8 flex flex-wrap items-center justify-start md:justify-end gap-1.5">
            <span className="text-[11px] font-bold text-amber-400 mr-1 flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5" />
              <span>{isHi ? 'सोशल लिंक:' : 'Social:'}</span>
            </span>
            {socialMediaChannels.map((soc) => {
              const SocIcon = soc.icon;
              return (
                <a
                  key={soc.id}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-all ${soc.color}`}
                  title={isHi ? soc.nameHi : soc.name}
                >
                  <SocIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{soc.name}</span>
                </a>
              );
            })}
          </div>
        </div>

        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-[11px]">
            {tabsConfig.map((t) => (
              <button
                key={t.id}
                onClick={() => handleTabChange(t.id)}
                className={`cursor-pointer hover:text-amber-400 transition-colors ${activeTab === t.id ? 'text-amber-400 font-bold' : 'text-slate-400'}`}
              >
                {isHi ? t.labelHi.replace(/^[^\s]+\s*/, '') : t.labelEn.replace(/^[^\s]+\s*/, '')}
              </button>
            ))}
          </div>

          <div className="text-[10px] text-slate-500">
            © 2026 {activeProfile.companyName}. All Rights Reserved.
          </div>
        </div>
      </footer>

    </div>
  );
};
