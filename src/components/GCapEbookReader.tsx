import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Printer,
  X,
  Sun,
  Moon,
  Globe,
  Check,
  Building2,
  ShieldCheck,
  TrendingUp,
  Landmark,
  Compass,
  Phone,
  Mail,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import {
  AppRules,
  CompanyProfile,
  CompanyTreasury,
  InvestmentPlan,
  Language,
  LiveInterfaceConfig,
} from '../types';
import { DEFAULT_COMPANY_PROFILE, getStoredCompanyProfile } from '../utils/companyStorage';
import { DEFAULT_PLANS, getStoredPlans } from '../utils/plansStorage';
import { DEFAULT_GCAP_RULES, getStoredRules } from '../utils/rulesStorage';
import { computeFixedDepositReturn, FD_TENURE_TIERS } from '../utils/cycleTiming';
import { PRIMARY_COMPANY_LOGO } from '../utils/logoAssets';
import { OfficialCorporateSealBadge } from './OfficialCorporateSealBadge';
import { printDocument } from '../utils/printHelper';
import { generateGCapEbookPdf } from '../utils/ebookPdfGenerator';

interface GCapEbookReaderProps {
  companyProfile?: CompanyProfile | null;
  plans?: InvestmentPlan[];
  rules?: AppRules | null;
  liveConfig?: LiveInterfaceConfig | null;
  treasury?: CompanyTreasury | null;
  language: Language;
  variant?: 'panel' | 'modal';
  isOpen?: boolean;
  onClose?: () => void;
  publicWebsiteMode?: boolean;
}

function fmtInr(val: number | undefined | null): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function fmtSyncTime(iso?: string): string {
  try {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return new Date().toLocaleDateString('en-IN');
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date().toLocaleDateString('en-IN');
  }
}

export const GCapEbookReader: React.FC<GCapEbookReaderProps> = ({
  companyProfile: propProfile,
  plans: propPlans,
  rules: propRules,
  liveConfig,
  treasury,
  language,
  variant = 'panel',
  isOpen = true,
  onClose,
  publicWebsiteMode = false,
}) => {
  const [bookLang, setBookLang] = useState<Language>(language);
  const [paperMode, setPaperMode] = useState<'paper' | 'night'>('paper');
  const [activeChapter, setActiveChapter] = useState<string>('cover');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ percent: number; label: string }>({
    percent: 0,
    label: '',
  });
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Live reactive local fallback + real-time listeners so any edit updates the E-Book instantly
  const [liveProfile, setLiveProfile] = useState<CompanyProfile>(
    () => propProfile || getStoredCompanyProfile() || DEFAULT_COMPANY_PROFILE
  );
  const [livePlans, setLivePlans] = useState<InvestmentPlan[]>(
    () => (propPlans && propPlans.length > 0 ? propPlans : getStoredPlans() || DEFAULT_PLANS)
  );
  const [liveRules, setLiveRules] = useState<AppRules>(
    () => propRules || getStoredRules() || DEFAULT_GCAP_RULES
  );

  useEffect(() => {
    setBookLang(language);
  }, [language]);

  useEffect(() => {
    if (propProfile) setLiveProfile(propProfile);
  }, [propProfile]);

  useEffect(() => {
    if (propPlans && propPlans.length > 0) setLivePlans(propPlans);
  }, [propPlans]);

  useEffect(() => {
    if (propRules) setLiveRules(propRules);
  }, [propRules]);

  useEffect(() => {
    const refreshFromStorage = () => {
      setLiveProfile(getStoredCompanyProfile());
      setLivePlans(getStoredPlans());
      setLiveRules(getStoredRules());
    };
    const handleProfileEvt = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) setLiveProfile(detail);
      else setLiveProfile(getStoredCompanyProfile());
    };
    const handleFirestoreEvt = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.companyProfile) setLiveProfile(detail.companyProfile);
      if (Array.isArray(detail?.plans) && detail.plans.length > 0) setLivePlans(detail.plans);
      if (detail?.rules) setLiveRules(detail.rules);
    };

    window.addEventListener('gcap_company_profile_updated', handleProfileEvt);
    window.addEventListener('firestore_state_updated', handleFirestoreEvt);
    window.addEventListener('storage', refreshFromStorage);
    return () => {
      window.removeEventListener('gcap_company_profile_updated', handleProfileEvt);
      window.removeEventListener('firestore_state_updated', handleFirestoreEvt);
      window.removeEventListener('storage', refreshFromStorage);
    };
  }, []);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const isHi = bookLang === 'hi';
  const isPaper = paperMode === 'paper';

  const companyName = liveProfile.companyName || 'GCap OPC Private Limited';
  const companyNameHi = liveProfile.companyNameHi || 'जीकैप (ओपीसी) प्राइवेट लिमिटेड';
  const cin = liveProfile.cin || 'U66190BR2026OPC088307';
  const dipp = liveProfile.dippNumber || liveProfile.startupIndiaCertNumber || 'DIPP285976';
  const director = liveProfile.authorizedSignatory || 'Amit Kumar';
  const revisionStamp = useMemo(
    () => fmtSyncTime(liveProfile.lastUpdated || liveRules.lastUpdated),
    [liveProfile.lastUpdated, liveRules.lastUpdated]
  );

  const shortRate = liveRules.shortTerm6hRate ?? 0.041;
  const longRate = liveRules.longTerm6hRate ?? 0.033;

  const bankName = liveProfile.bankName || liveRules.companyBankName || 'Axis Bank Ltd.';
  const bankAcc = liveProfile.bankAccountNumber || liveRules.companyBankAccountNumber || '924010008662307';
  const bankIfsc = liveProfile.bankIfsc || liveRules.companyBankIfsc || 'UTIB0001219';
  const bankHolder = liveProfile.companyBankAccountHolder || liveRules.companyBankAccountHolder || companyName;
  const upiId = liveProfile.companyUpiId || liveRules.companyUpiId || '8603504808@axisbank';

  const chapters = useMemo(
    () => [
      { id: 'cover', num: '00', labelHi: 'मुख्य पृष्ठ व संदेश', labelEn: 'Cover & Foreword', icon: BookOpen },
      { id: 'identity', num: '01', labelHi: 'कॉरपोरेट पहचान (MCA)', labelEn: 'Corporate Profile', icon: Building2 },
      { id: 'dpiit', num: '02', labelHi: 'DPIIT व पूंजी सुरक्षा', labelEn: 'DPIIT & Safeguards', icon: ShieldCheck },
      { id: 'plans', num: '03', labelHi: 'निवेश योजनाएँ व रिटर्न', labelEn: 'Plans & Returns', icon: TrendingUp },
      { id: 'banking', num: '04', labelHi: 'बैंकिंग, GP व नियम', labelEn: 'Banking, GP & Rules', icon: Landmark },
      { id: 'sop', num: '05', labelHi: 'SOP, सहायता व मुहर', labelEn: 'SOP, Support & Seal', icon: Compass },
    ],
    []
  );

  const jumpToChapter = (id: string) => {
    setActiveChapter(id);
    const el = sectionRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadSuccess(false);
    setDownloadProgress({ percent: 5, label: isHi ? 'प्रारंभ हो रहा है...' : 'Preparing pages...' });
    try {
      await generateGCapEbookPdf({
        companyProfile: liveProfile,
        plans: livePlans,
        rules: liveRules,
        liveConfig,
        treasury,
        language: bookLang,
        publicWebsiteMode,
        onProgress: (percent, label) => setDownloadProgress({ percent, label }),
      });
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3500);
    } catch (err) {
      console.log('E-Book PDF export error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrintPdf = () => {
    printDocument(
      'gcap-ebook-printable-canvas',
      `${companyName} - Official Corporate E-Book`
    );
  };

  if (variant === 'modal' && !isOpen) return null;

  const surfaceText = isPaper ? 'text-stone-900' : 'text-slate-100';
  const mutedText = isPaper ? 'text-stone-600' : 'text-slate-400';
  const hairline = isPaper ? 'border-stone-300' : 'border-slate-700/80';
  const cardSurface = isPaper ? 'bg-[#F4F0E8] border-stone-300' : 'bg-slate-900/80 border-slate-700/80';
  const paperCanvas = isPaper
    ? 'bg-[#FBF9F5] text-stone-900 border-stone-300 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.45)]'
    : 'bg-slate-950 text-slate-100 border-slate-800 shadow-2xl';

  const readerShell = (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
      {/* Top Editorial Command Bar */}
      <div className="bg-slate-950/95 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-500/40 bg-slate-900 shrink-0 flex items-center justify-center">
            <img
              src={PRIMARY_COMPANY_LOGO}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (!img.dataset.fb1) {
                  img.dataset.fb1 = 'true';
                  img.src = '/assets/images/logo.jpg';
                }
              }}
              alt="GCap Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black text-white tracking-tight truncate">
                {isHi ? 'GCap आधिकारिक कॉरपोरेट ई-बुक' : 'GCap Official Corporate E-Book'}
              </h2>
              <span className="text-[11px] font-mono text-amber-300 whitespace-nowrap">
                {isHi ? `• लाइव सिंक: ${revisionStamp}` : `• Synced: ${revisionStamp}`}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {isHi
                ? 'कंपनी के सभी नियमों, योजनाओं, बैंक विवरण व डेटा में बदलाव करने पर यह ई-बुक स्वतः अपडेट होती है'
                : 'Auto-synchronized with live Company Profile, Plans, Banking & Platform Rules'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={() => setBookLang((prev) => (prev === 'hi' ? 'en' : 'hi'))}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>{isHi ? 'English' : 'हिंदी'}</span>
          </button>

          {/* Archival Paper / Night Mode Switch */}
          <button
            type="button"
            onClick={() => setPaperMode((p) => (p === 'paper' ? 'night' : 'paper'))}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title={isHi ? 'पेपर / नाइट रीडिंग मोड बदलें' : 'Toggle Paper / Night reading mode'}
          >
            {isPaper ? (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-300" />
                <span>{isHi ? 'डार्क मोड' : 'Night'}</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>{isHi ? 'पेपर मोड' : 'Paper'}</span>
              </>
            )}
          </button>

          {/* Print / Browser PDF */}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isHi ? 'प्रिंट' : 'Print'}</span>
          </button>

          {/* Direct A4 Multi-Page PDF Download */}
          <button
            id="btn-download-gcap-ebook-pdf"
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloading}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-70 whitespace-nowrap transition-all"
          >
            {downloadSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>{isHi ? 'PDF डाउनलोड पूर्ण!' : 'PDF Downloaded!'}</span>
              </>
            ) : isDownloading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                <span>{downloadProgress.percent}%</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{isHi ? 'PDF डाउनलोड करें (.pdf)' : 'Download PDF (.pdf)'}</span>
              </>
            )}
          </button>

          {variant === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close E-Book"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Reader Grid: Left Chapter Index + Center Publication Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sticky Chapter Index */}
        <aside className="lg:col-span-3 lg:sticky lg:top-20 bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="pb-2 border-b border-slate-800">
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400 font-bold">
              {isHi ? 'अध्याय सूची' : 'PROSPECTUS INDEX'}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {isHi ? 'किसी भी अध्याय पर तुरंत जाएँ' : 'Jump to any live section'}
            </div>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {chapters.map((ch) => {
              const Icon = ch.icon;
              const isSelected = activeChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(ch.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all flex items-center gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                      : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[11px] text-amber-400/90 shrink-0">{ch.num}</span>
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span className="truncate">{isHi ? ch.labelHi : ch.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Live Sync Ledger Summary */}
          <div className="pt-3 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
            <div className="flex items-center justify-between">
              <span>{isHi ? 'सक्रिय प्लान्स' : 'Active Plans'}</span>
              <span className="font-mono font-bold text-white tabular-nums">{livePlans.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>{isHi ? 'GP स्वैप दर' : 'GP Exchange'}</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                1 CP = {(liveRules.gpRatePerRupee ?? 0.98).toFixed(2)} GP
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{isHi ? 'TDS / एडमिन फीस' : 'TDS / Admin'}</span>
              <span className="font-mono font-bold text-slate-200 tabular-nums">
                {liveRules.tdsPercent ?? 5}% / {liveRules.adminFeePercent ?? 0.02}%
              </span>
            </div>
          </div>
        </aside>

        {/* Publication Document Canvas */}
        <div
          ref={scrollContainerRef}
          id="gcap-ebook-printable-canvas"
          className={`lg:col-span-9 rounded-2xl border overflow-hidden transition-colors ${paperCanvas}`}
        >
          {/* CHAPTER 00: ARCHIVAL MASTHEAD COVER & EXECUTIVE FOREWORD */}
          <section
            ref={(el) => {
              sectionRefs.current['cover'] = el;
            }}
            className="scroll-mt-24"
          >
            {/* Deep Navy Formal Book Header */}
            <div className="bg-slate-950 text-white px-6 sm:px-12 py-10 border-b-4 border-amber-500">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-amber-400/70 bg-slate-900 shrink-0 shadow-xl flex items-center justify-center">
                  <img
                    src={PRIMARY_COMPANY_LOGO}
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.dataset.fb1) {
                        img.dataset.fb1 = 'true';
                        img.src = '/assets/images/logo.jpg';
                      }
                    }}
                    alt={companyName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <div className="text-xs font-mono tracking-[0.18em] uppercase text-amber-400 font-bold">
                    {isHi ? 'आधिकारिक कॉरपोरेट प्रोस्पेक्टस एवं ई-बुक' : 'OFFICIAL CORPORATE PROSPECTUS & E-BOOK'}
                  </div>
                  <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
                    {isHi ? companyNameHi : companyName}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 font-medium">
                    {isHi
                      ? liveProfile.taglineHi || 'संपत्ति और धन प्रबंधन प्रणाली'
                      : liveProfile.tagline || 'ASSETS & WEALTH MANAGEMENT SYSTEM'}
                  </p>
                </div>
              </div>

              {/* Statutory Masthead Grid */}
              <div className="mt-8 pt-6 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="font-mono uppercase text-[10px] tracking-widest text-slate-400">
                    MCA Corporate Identity
                  </div>
                  <div className="font-mono font-bold text-sm text-white mt-0.5 tabular-nums">{cin}</div>
                </div>
                <div>
                  <div className="font-mono uppercase text-[10px] tracking-widest text-slate-400">
                    DPIIT Startup India
                  </div>
                  <div className="font-mono font-bold text-sm text-amber-300 mt-0.5 tabular-nums">{dipp}</div>
                </div>
                <div>
                  <div className="font-mono uppercase text-[10px] tracking-widest text-slate-400">
                    {isHi ? 'निदेशक एवं प्राधिकृत हस्ताक्षरकर्ता' : 'Director & Signatory'}
                  </div>
                  <div className="font-semibold text-sm text-white mt-0.5">
                    {director} <span className="font-mono text-slate-400 text-xs">({liveProfile.signatoryDin || 'DIN: 11964641'})</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span>
                  {isHi
                    ? `लाइव ऑटो-अपडेटेड संस्करण • वर्ज़न: ${liveConfig?.appVersion || 'v2.5-LIVE'}`
                    : `Live Auto-Updated Edition • Build: ${liveConfig?.appVersion || 'v2.5-LIVE'}`}
                </span>
                <span>{isHi ? `अंतिम सिंक: ${revisionStamp}` : `Last Synced: ${revisionStamp}`}</span>
              </div>
            </div>

            {/* Executive Foreword Body */}
            <div className="px-6 sm:px-12 py-10 space-y-7 max-w-4xl">
              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400 font-bold">
                  {isHi ? 'प्राक्कथन • निदेशक का संदेश' : 'FOREWORD • DIRECTOR’S NOTE'}
                </div>
                <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                  {isHi
                    ? 'पारदर्शिता, पूंजी सुरक्षा और अनुशासित संपत्ति निर्माण'
                    : 'Transparency, Capital Protection & Disciplined Wealth Creation'}
                </h2>
              </div>

              {/* Editorial Pull Quote between clean hairline dividers */}
              <blockquote className={`py-5 border-y ${hairline} font-editorial italic text-lg sm:text-xl leading-relaxed ${surfaceText}`}>
                {isHi
                  ? '“प्रत्येक निवेशक को स्पष्ट नियम, लिखित कानूनी अनुबंध, सत्यापित बैंकिंग चैनल और समयबद्ध रिटर्न का पूरा अधिकार है — यही GCap की आधारशिला है।”'
                  : '“Every investor deserves clear written rules, verified banking settlement, and predictable portfolio governance — that principle is the bedrock of GCap.”'}
              </blockquote>

              <p
                className={`text-sm sm:text-base leading-relaxed max-w-[70ch] ${mutedText} first-letter:font-editorial first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:leading-none ${isPaper ? 'first-letter:text-stone-900' : 'first-letter:text-amber-400'}`}
              >
                {isHi
                  ? `${companyNameHi} (${companyName}) भारत सरकार के कॉरपोरेट कार्य मंत्रालय (MCA) में पंजीकृत (CIN: ${cin}) तथा वाणिज्य एवं उद्योग मंत्रालय के DPIIT Startup India कार्यक्रम (${dipp}) द्वारा मान्यता प्राप्त एक आधुनिक वित्तीय प्रौद्योगिकी संस्थान है। यह आधिकारिक ई-बुक कंपनी की वैधानिक पहचान, सभी सक्रिय निवेश योजनाओं, ब्याज दरों, G-Points रूपांतरण प्रणाली, आधिकारिक बैंक खातों और संचालन प्रक्रियाओं (SOP) का संपूर्ण, लाइव-अपडेटेड दस्तावेज़ प्रस्तुत करती है।`
                  : `${companyName} is a legally incorporated financial technology company registered with the Ministry of Corporate Affairs, Government of India (CIN: ${cin}), and recognized under the DPIIT Startup India initiative (${dipp}). This corporate prospectus presents a live-synchronized, authoritative record of our statutory governance, investment products, G-Points liquidity engine, official banking infrastructure, and investor operating procedures.`}
              </p>
            </div>
          </section>

          <hr className={`mx-6 sm:mx-12 ${hairline}`} />

          {/* CHAPTER 01: CORPORATE PROFILE & GOVERNANCE */}
          <section
            ref={(el) => {
              sectionRefs.current['identity'] = el;
            }}
            className="px-6 sm:px-12 py-10 space-y-6 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                CHAPTER 01
              </div>
              <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                {isHi ? 'कॉरपोरेट पहचान एवं वैधानिक पंजीकरण' : 'Corporate Identity & Statutory Governance'}
              </h2>
              <p className={`text-sm ${mutedText}`}>
                {isHi
                  ? 'रजिस्ट्रार ऑफ कंपनीज (ROC), आयकर विभाग एवं कॉरपोरेट प्रशासन विवरण'
                  : 'Verified Registrar of Companies (ROC), Tax Authority, and Capital Structure Records'}
              </p>
            </div>

            <div className={`border-t ${hairline} grid grid-cols-1 sm:grid-cols-2`}>
              {[
                { k: isHi ? 'कंपनी का वैधानिक नाम' : 'Legal Entity Name', v: companyName },
                { k: isHi ? 'हिंदी नाम' : 'Hindi Nomenclature', v: companyNameHi },
                { k: 'CIN (MCA India)', v: cin, mono: true },
                { k: isHi ? 'कंपनी PAN' : 'Corporate PAN', v: liveProfile.pan || 'AANCG4365Q', mono: true },
                { k: isHi ? 'TAN (TDS कटौती खाता)' : 'Tax Deduction TAN', v: liveProfile.tan || 'PTNG16977C', mono: true },
                { k: isHi ? 'जीएसटी नंबर (GSTIN)' : 'GSTIN', v: liveProfile.gstin || '10AANCG4365Q1Z5', mono: true },
                { k: isHi ? 'स्टार्टअप इंडिया (DPIIT)' : 'Startup India Reg', v: liveProfile.dippNumber || 'DIPP285976', mono: true },
                { k: isHi ? 'स्थापना दिनांक' : 'Incorporation Date', v: liveProfile.incorporationDate || '2026-09-23', mono: true },
                { k: isHi ? 'ROC क्षेत्राधिकार' : 'ROC Jurisdiction', v: liveProfile.rocJurisdiction || 'ROC Patna, Bihar' },
                { k: isHi ? 'MSME / उद्यम पंजीकरण' : 'MSME Udyam Registration', v: liveProfile.msmeRegistrationNumber || 'UDYAM-BR-00-0883070', mono: true },
                { k: isHi ? 'अधिकृत पूंजी (Authorized Capital)' : 'Authorized Capital', v: (liveProfile.authorizedCapital && !/55\s*,?\s*00|55\s*(crore|cr|करोड़|lakh|लाख)/i.test(liveProfile.authorizedCapital) ? liveProfile.authorizedCapital : '₹10,00,000'), mono: true },
                { k: isHi ? 'प्रदत्त पूंजी (Paid-Up Capital)' : 'Paid-Up Capital', v: liveProfile.paidUpCapital || '₹1,00,000', mono: true },
                { k: isHi ? 'प्रबंध निदेशक' : 'Managing Director', v: `${director} (${liveProfile.signatoryDin || 'DIN: 11964641'})` },
                { k: isHi ? 'इकाई प्रकार' : 'Entity Classification', v: liveProfile.companyType || 'Private Limited Company (OPC)' },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className={`py-3.5 sm:pr-6 border-b ${hairline} ${idx % 2 === 1 ? 'sm:pl-6 sm:border-l' : ''}`}
                >
                  <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                    {row.k}
                  </div>
                  <div className={`mt-1 text-sm font-bold ${surfaceText} ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                    {row.v}
                  </div>
                </div>
              ))}
            </div>

            <div className={`p-5 rounded-xl border ${cardSurface} space-y-2`}>
              <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-amber-700">
                {isHi ? 'पंजीकृत एवं कॉरपोरेट कार्यालय का पता' : 'REGISTERED & CORPORATE OFFICE ADDRESS'}
              </div>
              <p className={`text-sm font-semibold ${surfaceText}`}>
                {liveProfile.registeredAddress || 'Khari, Babhangawa, Shree Nagur, Near RRP School of Nursing Sasaram, Bihar - 821113'}
              </p>
              {liveProfile.corporateAddress && liveProfile.corporateAddress !== liveProfile.registeredAddress && (
                <p className={`text-xs ${mutedText}`}>
                  {isHi ? 'कॉरपोरेट कार्यालय:' : 'Corporate Office:'} {liveProfile.corporateAddress}
                </p>
              )}
            </div>
          </section>

          <hr className={`mx-6 sm:mx-12 ${hairline}`} />

          {/* CHAPTER 02: DPIIT STARTUP INDIA & SAFEGUARDS */}
          <section
            ref={(el) => {
              sectionRefs.current['dpiit'] = el;
            }}
            className="px-6 sm:px-12 py-10 space-y-6 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                CHAPTER 02
              </div>
              <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                {isHi ? 'DPIIT Startup India मान्यता एवं पूंजी सुरक्षा' : 'DPIIT Startup India Recognition & Safeguards'}
              </h2>
              <p className={`text-sm ${mutedText}`}>
                {liveProfile.dpiitMinistry || 'Ministry of Commerce & Industry, DPIIT, Government of India'}
              </p>
            </div>

            <div className={`border-t ${hairline} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`}>
              {[
                { k: isHi ? 'प्रमाणपत्र संख्या' : 'Certificate No.', v: dipp, mono: true },
                { k: isHi ? 'जारी दिनांक' : 'Issue Date', v: liveProfile.startupIndiaCertIssueDate || '30-09-2026', mono: true },
                { k: isHi ? 'वैधता (Valid Upto)' : 'Valid Upto', v: liveProfile.startupIndiaCertValidUpto || '22-09-2036', mono: true },
                { k: isHi ? 'उद्योग व क्षेत्र' : 'Industry & Sector', v: `${liveProfile.industry || 'Finance Technology'} • ${liveProfile.sector || 'Business Finance'}` },
              ].map((item, i) => (
                <div key={i} className={`py-3.5 pr-4 border-b ${hairline}`}>
                  <div className={`text-[11px] uppercase tracking-wider font-semibold ${mutedText}`}>{item.k}</div>
                  <div className={`mt-1 text-sm font-bold ${surfaceText} ${item.mono ? 'font-mono tabular-nums' : ''}`}>
                    {item.v}
                  </div>
                </div>
              ))}
            </div>

            <div className={`p-6 rounded-xl border ${cardSurface} space-y-3`}>
              <h3 className={`font-editorial text-xl font-bold ${surfaceText}`}>
                {isHi ? '100% मूलधन सुरक्षा एवं ऑडिट पारदर्शिता' : '100% Capital Guarantee & Audit Transparency'}
              </h3>
              <p className={`text-sm leading-relaxed max-w-[70ch] ${mutedText}`}>
                {isHi
                  ? `GCap की आधिकारिक नीति (${liveRules.capitalReturnPolicyLabelHi}) के तहत सभी योजनाओं में जमा मूलधन पूर्णतः सुरक्षित रहता है। प्रत्येक लेन-देन 12-अंकीय UTR नंबर, डिजिटल पेमेंट वाउचर (Payment Voucher) और परिपक्वता पर प्राधिकृत हस्ताक्षरित सर्टिफिकेट (Maturity Certificate) के साथ दर्ज होता है।`
                  : `In accordance with GCap policy (${liveRules.capitalReturnPolicyLabel}), investor principal remains safeguarded throughout the term. Every deposit and settlement generates a 12-digit UTR audit entry, itemized payment voucher, and official director-sealed Maturity Certificate.`}
              </p>
            </div>
          </section>

          <hr className={`mx-6 sm:mx-12 ${hairline}`} />

          {/* CHAPTER 03: LIVE INVESTMENT PLANS CATALOG & RETURN TABLES */}
          <section
            ref={(el) => {
              sectionRefs.current['plans'] = el;
            }}
            className="px-6 sm:px-12 py-10 space-y-8 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                CHAPTER 03
              </div>
              <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                {isHi ? 'निवेश योजना पोर्टफोलियो एवं रिटर्न अनुसूची' : 'Live Investment Portfolio & Return Schedules'}
              </h2>
              <p className={`text-sm ${mutedText}`}>
                {isHi
                  ? `कंपनी द्वारा वर्तमान में संचालित कुल ${livePlans.length} सक्रिय योजनाओं का लाइव विवरण`
                  : `Real-time specifications across all ${livePlans.length} active plans managed by the company`}
              </p>
            </div>

            {/* Dynamic Live Plans List */}
            <div className="space-y-4">
              {livePlans.map((plan, index) => {
                const maxDisplay =
                  plan.maxAmount >= 500000000 ? (isHi ? 'असीमित (Unlimited)' : 'Unlimited') : fmtInr(plan.maxAmount);
                let liveHeadlineRate = `${plan.dailyRoiPercent}%`;
                if (plan.id === 'short-term') {
                  liveHeadlineRate = publicWebsiteMode
                    ? (isHi ? '641-दिन परिपक्वता लाभ' : '641-Day Maturity Yield')
                    : isHi
                    ? `${shortRate.toFixed(3)}% प्रति 6 घंटे (${(shortRate * 4).toFixed(3)}% दैनिक)`
                    : `${shortRate.toFixed(3)}% per 6h (${(shortRate * 4).toFixed(3)}% daily)`;
                } else if (plan.id === 'long-term') {
                  liveHeadlineRate = publicWebsiteMode
                    ? (isHi ? '365D टर्म + रॉयल्टी पाथ' : '365D Term + Royalty')
                    : isHi
                    ? `${longRate.toFixed(3)}% प्रति 6 घंटे + रॉयल्टी पाथ`
                    : `${longRate.toFixed(3)}% per 6h + Royalty`;
                } else if (plan.id === 'daily-deposit') {
                  liveHeadlineRate = isHi
                    ? `${plan.dailyRoiPercent}% वार्षिक (RD सरल ब्याज)`
                    : `${plan.dailyRoiPercent}% p.a. (RD Simple)`;
                } else if (plan.id === 'fixed-deposit') {
                  liveHeadlineRate = isHi ? '6.9% – 7.5% वार्षिक FD' : '6.9% – 7.5% p.a. FD';
                }

                return (
                  <article key={plan.id} className={`p-5 sm:p-6 rounded-xl border ${cardSurface} space-y-3`}>
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-3 border-b border-stone-300/60">
                      <div>
                        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-700">
                          {isHi ? `योजना 0${index + 1}` : `SCHEME 0${index + 1}`} • {plan.id}
                        </span>
                        <h3 className={`font-editorial text-xl font-bold mt-0.5 ${surfaceText}`}>
                          {isHi ? plan.nameHi : plan.name}
                        </h3>
                      </div>
                      <div className="font-mono font-bold text-sm sm:text-base text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {liveHeadlineRate}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className={`block text-[10px] uppercase font-semibold ${mutedText}`}>
                          {isHi ? 'न्यूनतम जमा' : 'Minimum'}
                        </span>
                        <span className={`font-mono font-bold tabular-nums ${surfaceText}`}>
                          {fmtInr(plan.minAmount)}
                        </span>
                      </div>
                      <div>
                        <span className={`block text-[10px] uppercase font-semibold ${mutedText}`}>
                          {isHi ? 'अधिकतम सीमा' : 'Maximum'}
                        </span>
                        <span className={`font-mono font-bold tabular-nums ${surfaceText}`}>{maxDisplay}</span>
                      </div>
                      <div>
                        <span className={`block text-[10px] uppercase font-semibold ${mutedText}`}>
                          {isHi ? 'कुल अवधि' : 'Duration'}
                        </span>
                        <span className={`font-mono font-bold tabular-nums ${surfaceText}`}>
                          {plan.durationDays} {isHi ? 'दिन' : 'Days'}
                        </span>
                      </div>
                      <div>
                        <span className={`block text-[10px] uppercase font-semibold ${mutedText}`}>
                          {isHi ? 'भुगतान चक्र' : 'Payout Mode'}
                        </span>
                        <span className={`font-semibold ${surfaceText}`}>
                          {isHi ? plan.payoutFrequencyHi : plan.payoutFrequency}
                        </span>
                      </div>
                    </div>

                    <p className={`text-sm leading-relaxed ${mutedText}`}>
                      {isHi ? plan.descriptionHi : plan.description}
                    </p>

                    {(isHi ? plan.featuresHi : plan.features)?.length > 0 && (
                      <ul className={`pt-2 border-t ${hairline} grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs ${mutedText}`}>
                        {(isHi ? plan.featuresHi : plan.features).map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2">
                            <span className="font-mono text-amber-700 font-bold">•</span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Live Fixed Deposit Tiers Table */}
            <div className="space-y-3">
              <h3 className={`font-editorial text-xl font-bold ${surfaceText}`}>
                {isHi
                  ? 'सावधि जमा (FD) गारंटीड ब्याज दरें — ₹1,00,000 निवेश पर लाइव गणना'
                  : 'Fixed Deposit (FD) Guaranteed Tiers — Live Illustration on ₹1,00,000'}
              </h3>
              <div className={`overflow-x-auto rounded-xl border ${hairline}`}>
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-950 text-white font-mono text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-4">{isHi ? 'अवधि (Tenure)' : 'Tenure'}</th>
                      <th className="py-3 px-4">{isHi ? 'ब्याज दर (वार्षिक)' : 'Rate (p.a.)'}</th>
                      <th className="py-3 px-4">{isHi ? 'मूलधन' : 'Principal'}</th>
                      <th className="py-3 px-4">{isHi ? 'अनुमानित ब्याज लाभ' : 'Est. Interest'}</th>
                      <th className="py-3 px-4">{isHi ? 'परिपक्वता राशि' : 'Maturity Value'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FD_TENURE_TIERS.map((tier, idx) => {
                      const calc = computeFixedDepositReturn(100000, tier.days, tier.rate);
                      return (
                        <tr
                          key={tier.years}
                          className={`border-t ${hairline} ${
                            idx % 2 === 0 ? (isPaper ? 'bg-[#F4F0E8]/60' : 'bg-slate-900/50') : ''
                          }`}
                        >
                          <td className={`py-3 px-4 font-bold ${surfaceText}`}>
                            {isHi ? `${tier.labelHi} (${tier.days} दिन)` : `${tier.labelEn} (${tier.days} Days)`}
                            {tier.isRecommended && (
                              <span className="ml-2 font-mono text-[10px] uppercase text-amber-700 font-bold">
                                ★ {isHi ? 'सर्वोत्तम' : 'Top Tier'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {tier.rate.toFixed(1)}% p.a.
                          </td>
                          <td className={`py-3 px-4 font-mono tabular-nums ${surfaceText}`}>₹1,00,000</td>
                          <td className="py-3 px-4 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            +{fmtInr(calc.totalProfit)}
                          </td>
                          <td className={`py-3 px-4 font-mono font-bold tabular-nums ${surfaceText}`}>
                            {fmtInr(calc.maturityAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Daily Deposit RD Quick Example Box */}
              <div className={`p-4 rounded-xl border ${cardSurface} text-xs sm:text-sm ${mutedText}`}>
                <strong className={surfaceText}>
                  {publicWebsiteMode
                    ? (isHi ? 'नियमित बचत योजना (1-साल RD) उदाहरण:' : 'Regular Savings (1-Year RD) Illustration:')
                    : (isHi ? 'दैनिक जमा योजना (1-साल RD) उदाहरण:' : 'Daily Deposit (1-Year RD) Illustration:')}
                </strong>{' '}
                {publicWebsiteMode
                  ? (isHi
                      ? 'हर 30 दिन ₹1,500 की मासिक RD किस्त जमा करने पर 1 साल (12 माह) में कुल जमा ₹18,000 होता है और 6.67% वार्षिक RD ब्याज के साथ परिपक्वता पर लगभग ₹18,650 (लगभग ₹650 शुद्ध लाभ) प्राप्त होता है।'
                      : 'Saving ₹1,500 per month into your RD installment over 1 year (12 months) reaches ₹18,000 principal, maturing at approximately ₹18,650 (~₹650 net profit at 6.67% p.a. RD rate).')
                  : (isHi
                      ? 'यदि आप प्रतिदिन ₹50 जमा करते हैं, तो हर 30 दिन जुड़कर ₹1,500 की मासिक RD किस्त बनती है। 1 साल (360 दिन) में कुल जमा ₹18,000 होता है और 6.67% वार्षिक RD ब्याज के साथ परिपक्वता पर लगभग ₹18,650 (लगभग ₹650 शुद्ध लाभ) प्राप्त होता है।'
                      : 'Depositing ₹50 daily pools every 30 days into a ₹1,500 monthly RD installment. Over 1 year (360 days), total deposited principal reaches ₹18,000, maturing at approximately ₹18,650 (~₹650 net profit at 6.67% p.a. RD rate).')}
              </div>
            </div>
          </section>

          <hr className={`mx-6 sm:mx-12 ${hairline}`} />

          {/* CHAPTER 04: G-POINTS, BANKING, SLABS & TAX RULES */}
          <section
            ref={(el) => {
              sectionRefs.current['banking'] = el;
            }}
            className="px-6 sm:px-12 py-10 space-y-6 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                CHAPTER 04
              </div>
              <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                {isHi ? 'G-Points प्रणाली, आधिकारिक बैंकिंग व निकासी नियम' : 'G-Points Economy, Official Banking & Payout Rules'}
              </h2>
            </div>

            <div className={`border-t ${hairline} grid grid-cols-1 sm:grid-cols-2`}>
              {[
                {
                  k: isHi ? 'लाइव GP विनिमय दर (Swap Rate)' : 'Live GP Exchange Rate',
                  v: `1 CP = ${(liveRules.gpRatePerRupee ?? 0.98).toFixed(2)} GP`,
                  mono: true,
                },
                { k: isHi ? 'आधिकारिक बैंक' : 'Official Bank', v: `${bankName} (${liveProfile.bankBranch || 'Commercial Branch'})` },
                { k: isHi ? 'बैंक खाता संख्या' : 'Account Number', v: bankAcc, mono: true },
                { k: 'IFSC Code', v: bankIfsc, mono: true },
                { k: isHi ? 'खाताधारक नाम' : 'Account Holder', v: bankHolder },
                { k: isHi ? 'सत्यापित कंपनी UPI ID' : 'Verified UPI ID', v: upiId, mono: true },
                {
                  k: isHi ? 'डिपॉजिट सीमा' : 'Deposit Range',
                  v: `${fmtInr(liveRules.minDeposit || 10000)} – ${liveRules.maxDeposit >= 500000000 ? (isHi ? 'असीमित' : 'Unlimited') : fmtInr(liveRules.maxDeposit)}`,
                  mono: true,
                },
                {
                  k: publicWebsiteMode ? (isHi ? 'निकासी सीमा' : 'Withdrawal Limits') : (isHi ? 'दैनिक निकासी सीमा' : 'Withdrawal Limits'),
                  v: publicWebsiteMode
                    ? `${fmtInr(liveRules.minWithdrawal || 500)} – ${fmtInr(liveRules.maxWithdrawalPerDay || 5000000)}`
                    : `${fmtInr(liveRules.minWithdrawal || 500)} – ${fmtInr(liveRules.maxWithdrawalPerDay || 5000000)} / day`,
                  mono: true,
                },
                {
                  k: isHi ? 'सरकारी TDS एवं एडमिन शुल्क' : 'Statutory TDS & Admin Fee',
                  v: `TDS: ${liveRules.tdsPercent ?? 5}% (ITR Refundable) • Admin: ${liveRules.adminFeePercent ?? 0.02}%`,
                  mono: true,
                },
                {
                  k: isHi ? 'रेफरल प्रोग्राम स्थिति' : 'Referral Program Policy',
                  v: liveRules.isReferralEnabled
                    ? `Active (L1: ${liveRules.referralL1Percent}% | L2: ${liveRules.referralL2Percent}% | L3: ${liveRules.referralL3Percent ?? 1}%)`
                    : isHi
                    ? 'प्रबंधन द्वारा वर्तमान में निष्क्रिय (Paused)'
                    : 'Currently Paused by Policy',
                },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className={`py-3.5 sm:pr-6 border-b ${hairline} ${idx % 2 === 1 ? 'sm:pl-6 sm:border-l' : ''}`}
                >
                  <div className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>{row.k}</div>
                  <div className={`mt-1 text-sm font-bold ${surfaceText} ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                    {row.v}
                  </div>
                </div>
              ))}
            </div>

            {/* 4 Global IST Slabs + Monthly Withdrawal Windows */}
            <div className={`p-5 rounded-xl border ${cardSurface} space-y-4`}>
              {!publicWebsiteMode && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className={`font-editorial text-lg font-bold ${surfaceText}`}>
                    {isHi ? 'दैनिक 6-घंटे फिक्स्ड टाइम स्लैब (IST)' : 'Synchronized 6-Hour Payout Slabs (IST)'}
                  </h3>
                  <div className="flex flex-wrap gap-2 font-mono text-xs font-bold tabular-nums">
                    {['02:00 AM', '08:00 AM', '02:00 PM', '08:00 PM'].map((s) => (
                      <span key={s} className={`px-2.5 py-1 rounded border ${hairline} ${surfaceText}`}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className={`${!publicWebsiteMode ? `pt-3 border-t ${hairline}` : ''} grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm ${mutedText}`}>
                <div>
                  <strong className={surfaceText}>{isHi ? 'कमाई निकासी खिड़की:' : 'Earnings Window:'}</strong>{' '}
                  {isHi ? liveRules.withdrawalTimingHi : liveRules.withdrawalTiming}
                </div>
                <div>
                  <strong className={surfaceText}>{isHi ? 'रॉयल्टी निकासी खिड़की:' : 'Royalty Window:'}</strong>{' '}
                  {isHi
                    ? 'प्रत्येक माह की 6 से 10 तारीख तक (1825-दिवसीय रॉयल्टी धारक)'
                    : '6th to 10th of every month (eligible 1825-Day Royalty accounts)'}
                </div>
              </div>
            </div>
          </section>

          <hr className={`mx-6 sm:mx-12 ${hairline}`} />

          {/* CHAPTER 05: SOP, SUPPORT & CORPORATE SEAL BACK COVER */}
          <section
            ref={(el) => {
              sectionRefs.current['sop'] = el;
            }}
            className="px-6 sm:px-12 py-10 space-y-8 scroll-mt-24"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                CHAPTER 05
              </div>
              <h2 className={`font-editorial text-2xl sm:text-3xl font-bold ${surfaceText}`}>
                {isHi ? 'निवेशक संचालन प्रक्रिया (SOP), संपर्क एवं आधिकारिक मुहर' : 'Investor SOP, Official Desk & Authorized Seal'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(isHi
                ? [
                    ['01 • खाता व KYC', 'पंजीकरण के बाद मोबाइल, PAN व आधार KYC तथा बैंक खाता विवरण सत्यापित करें।'],
                    ['02 • बैंक जमा व UTR', 'Axis Bank / UPI पर भुगतान कर 12-अंकीय UTR दर्ज करें और एडमिन स्वीकृति पाएं।'],
                    ['03 • GP स्वैप', `स्वीकृत कैश को लाइव दर (1 CP = ${(liveRules.gpRatePerRupee ?? 0.98).toFixed(2)} GP) पर G-Points में बदलें।`],
                    ['04 • योजना चयन', publicWebsiteMode ? '641D शॉर्ट टर्म, 365D लॉन्ग टर्म, 1-साल नियमित RD या 1–5 साल FD प्रारंभ करें।' : '641D शॉर्ट टर्म, 365D लॉन्ग टर्म, 1-साल दैनिक RD या 1–5 साल FD प्रारंभ करें।'],
                    ['05 • लाइव कमाई ट्रैकिंग', publicWebsiteMode ? 'पोर्टल में अपनी योजना की परिपक्वता व मासिक अनुसूची पर लाभ लाइव देखें।' : '24 घंटे के सुरक्षा लॉक के बाद हर स्लैब व मासिक अनुसूची पर लाभ स्वतः जुड़ता है।'],
                    ['06 • वाउचर व सर्टिफिकेट', 'प्रत्येक निकासी पर पेमेंट वाउचर और अवधि पूर्ण होने पर हस्ताक्षरित प्रमाणपत्र प्राप्त करें।'],
                  ]
                : [
                    ['01 • Account & KYC', 'Complete registration, Phone/PAN/Aadhaar KYC, and primary bank binding.'],
                    ['02 • Deposit & UTR', 'Transfer via Axis Bank / UPI and submit the 12-digit UTR for verification.'],
                    ['03 • G-Points Swap', `Convert approved cash at live rate (1 CP = ${(liveRules.gpRatePerRupee ?? 0.98).toFixed(2)} GP).`],
                    ['04 • Plan Activation', publicWebsiteMode ? 'Activate 641D Short Term, 365D Long Term, 1Y Regular RD, or 1–5Y Fixed Deposit.' : 'Activate 641D Short Term, 365D Long Term, 1Y Daily RD, or 1–5Y Fixed Deposit.'],
                    ['05 • Cycle Settlement', publicWebsiteMode ? 'Monitor verified ledger credits, monthly RD, and maturity yields live.' : 'Monitor automated 6-hour IST cycle credits or monthly/maturity yields live.'],
                    ['06 • Voucher & Seal', 'Download itemized payment vouchers and signed Maturity Certificates on completion.'],
                  ]
              ).map(([title, desc], idx) => (
                <div key={idx} className={`p-4 rounded-xl border ${cardSurface} space-y-1.5`}>
                  <div className="font-mono text-xs font-bold text-amber-700">{title}</div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{desc}</p>
                </div>
              ))}
            </div>

            {/* Official Support Channels */}
            <div className={`border-t ${hairline} pt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs`}>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className={`font-semibold uppercase text-[10px] ${mutedText}`}>
                    {isHi ? 'हेल्पलाइन फोन' : 'Support Phone'}
                  </div>
                  <div className={`font-mono font-bold mt-0.5 ${surfaceText}`}>
                    {liveProfile.supportPhone || liveRules.supportPhone || '+91 8603504808'}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className={`font-semibold uppercase text-[10px] ${mutedText}`}>
                    {isHi ? 'आधिकारिक ईमेल' : 'Official Email'}
                  </div>
                  <div className={`font-mono font-bold mt-0.5 break-all ${surfaceText}`}>
                    {liveProfile.supportEmail || liveRules.supportEmail || 'support@gcapopc.com'}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MessageCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className={`font-semibold uppercase text-[10px] ${mutedText}`}>
                    {isHi ? 'WhatsApp सहायता' : 'Admin WhatsApp'}
                  </div>
                  <div className={`font-mono font-bold mt-0.5 ${surfaceText}`}>
                    {liveProfile.adminWhatsAppNumber || liveRules.adminWhatsAppNumber || '+91 8603504808'}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ExternalLink className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className={`font-semibold uppercase text-[10px] ${mutedText}`}>
                    {isHi ? 'आधिकारिक वेबसाइट' : 'Official Website'}
                  </div>
                  <div className={`font-mono font-bold mt-0.5 break-all ${surfaceText}`}>
                    {liveProfile.websiteUrl || 'https://www.gcapopc.com'}
                  </div>
                </div>
              </div>
            </div>

            {/* Authorized Signatory & Official Seal Closing Block */}
            <div className={`p-6 sm:p-8 rounded-xl border-2 ${isPaper ? 'border-stone-800 bg-[#EFE8D8]' : 'border-amber-500/40 bg-slate-900'} flex flex-col sm:flex-row items-center justify-between gap-6`}>
              <div className="space-y-2 text-center sm:text-left">
                <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-amber-700 font-bold">
                  {isHi ? 'आधिकारिक प्रमाणीकरण एवं कॉरपोरेट मुहर' : 'OFFICIAL AUTHENTICATION & CORPORATE SEAL'}
                </div>
                <div className={`font-editorial text-2xl font-bold ${surfaceText}`}>{companyName}</div>
                <div className={`text-sm font-medium ${mutedText}`}>
                  {isHi ? 'हस्ताक्षरकर्ता:' : 'Authorized Signatory:'}{' '}
                  <strong className={surfaceText}>{director}</strong> ({liveProfile.signatoryDesignation || 'Director'})
                </div>
                <div className={`text-xs font-mono ${mutedText}`}>
                  CIN: {cin} • DPIIT: {dipp} • {liveProfile.sealCity || 'SASARAM (BIHAR)'}
                </div>
                <div className={`text-[11px] font-mono pt-1 ${mutedText}`}>
                  {isHi ? `ऑटो-सिंक समय: ${revisionStamp}` : `Auto-Synced Revision: ${revisionStamp}`}
                </div>
              </div>

              <div className="shrink-0">
                <OfficialCorporateSealBadge
                  size={128}
                  color={isPaper ? '#312e81' : '#fbbf24'}
                  showDirectorStamp={true}
                  directorName={director.toUpperCase()}
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );

  if (variant === 'modal') {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md overflow-y-auto p-3 sm:p-6">
        {readerShell}
      </div>
    );
  }

  return readerShell;
};

export default GCapEbookReader;
