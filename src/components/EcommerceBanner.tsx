import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ChevronRight,
  Flame,
  Clock,
  Percent,
  Leaf,
  Sparkles,
  ShoppingBag,
  Activity,
  ExternalLink,
  Handshake,
} from 'lucide-react';
import { Language, Wallet, InvestmentPlan } from '../types';
import { getStoredPlans } from '../utils/plansStorage';
import ayurvecareHeroImg from '../assets/images/ayurvecare_partner_hero_1797866010962.jpg';

const AYURVECARE_URL = 'https://ayurvecare-advanced-ayurvedic-wellness-mlm-platfo.ai.studio/';

interface EcommerceBannerProps {
  language: Language;
  wallet?: Wallet | null;
  plans?: InvestmentPlan[];
  onNavigateTab: (tab: 'dashboard' | 'plans' | 'investments' | 'wallet' | 'calculator' | 'rules') => void;
  onOpenDeposit: () => void;
  onOpenWithdraw?: () => void;
  onSelectPlanByName?: (planName: string) => void;
}

export const EcommerceBanner: React.FC<EcommerceBannerProps> = ({
  language,
  plans,
  onNavigateTab,
  onOpenDeposit,
}) => {
  const isHi = language === 'hi';
  const [activeSlide, setActiveSlide] = useState(0);
  const [ayurImgFailed, setAyurImgFailed] = useState(false);

  const activePlans = plans && plans.length > 0 ? plans : getStoredPlans();

  interface DealFeature {
    icon: React.ReactNode;
    label: string;
  }

  interface DealItem {
    id: string;
    tag: string;
    tagColor: string;
    secondaryTag?: string;
    secondaryIcon?: React.ReactNode;
    title: string;
    desc: string;
    badgeText: string;
    badgeSub: string;
    badgeClass?: string;
    ctaText: string;
    ctaClass?: string;
    targetTab: 'dashboard' | 'plans' | 'investments' | 'wallet' | 'calculator' | 'rules';
    action?: () => void;
    href?: string;
    gradient: string;
    middleFeature: string;
    features?: DealFeature[];
    bgImage?: string;
    bgImageAlt?: string;
  }

  const planDeals: DealItem[] = activePlans.map((plan) => {
    const isShort = plan.id === 'short-term' || plan.durationDays === 641;
    const isLong = plan.id === 'long-term' || plan.durationDays === 365;
    const isDaily = plan.id === 'daily-deposit' || plan.durationDays === 360;
    const isFd = plan.id === 'fixed-deposit' || plan.durationDays === 1825;

    let tagColor = 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black';
    let gradient = 'from-amber-950/40 via-slate-900/95 to-slate-950 border-amber-500/35';
    let badgeText = `${(plan.dailyRoiPercent || 0).toFixed(2)}%/DAY`;
    let badgeSub = isHi ? `${plan.durationDays} दिन प्लान` : `${plan.durationDays}-Day Plan`;
    let middleFeature = isHi ? 'हर 6h में रिटर्न' : 'Every 6h';

    if (isShort) {
      tagColor = 'bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-400 text-slate-950 font-black';
      gradient = 'from-amber-950/45 via-slate-900/95 to-slate-950 border-amber-500/45';
      badgeText = isHi ? `हर 6h GP` : `0.041%/6h GP`;
      badgeSub = isHi ? `${plan.durationDays} दिन लॉक` : `${plan.durationDays}-Day Maturity`;
      middleFeature = isHi ? 'हर 6h में रिटर्न' : 'Every 6h';
    } else if (isLong) {
      tagColor = 'bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 text-slate-950 font-black';
      gradient = 'from-emerald-950/45 via-slate-900/95 to-slate-950 border-emerald-500/40';
      badgeText = isHi ? `रॉयल्टी पाथ` : `Royalty Path`;
      badgeSub = isHi ? `${plan.durationDays} दिन + रॉयल्टी` : `${plan.durationDays}D + Royalty`;
      middleFeature = isHi ? 'हर 6h में रिटर्न' : 'Every 6h';
    } else if (isDaily) {
      tagColor = 'bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 text-slate-950 font-black';
      gradient = 'from-sky-950/45 via-slate-900/95 to-slate-950 border-sky-500/40';
      badgeText = isHi ? `मासिक RD` : `Monthly RD`;
      badgeSub = isHi ? `₹50-₹1k रोज़` : `Daily RD Plan`;
      middleFeature = isHi ? '6.67% वार्षिक सरल ब्याज (RD)' : '6.67% p.a. RD';
    } else if (isFd) {
      tagColor = 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 font-black';
      gradient = 'from-blue-950/40 via-slate-900/95 to-slate-950 border-amber-500/35';
      badgeText = `${plan.dailyRoiPercent}% p.a.`;
      badgeSub = isHi ? `सावधि जमा FD` : `Fixed Deposit`;
      middleFeature = isHi ? '7.5% वार्षिक फिक्स्ड रिटर्न' : '7.5% p.a. Fixed Return';
    }

    return {
      id: `plan-deal-${plan.id}`,
      tag: isHi ? `⚡ ${plan.nameHi || plan.name}` : `⚡ ${plan.name}`,
      tagColor,
      title: isHi ? `${plan.nameHi || plan.name} • ${plan.payoutFrequencyHi || plan.tagHi}` : `${plan.name} • ${plan.tag}`,
      desc: isHi ? plan.descriptionHi : plan.description,
      badgeText,
      badgeSub,
      ctaText: isHi ? 'प्लान चुनें' : 'Select Plan',
      targetTab: 'plans' as const,
      action: () => onNavigateTab('plans'),
      gradient,
      middleFeature,
    };
  });

  const deals: DealItem[] = [
    ...planDeals,
    {
      id: 'deal-deposit',
      tag: isHi ? '⚡ इंस्टेंट UPI (केवल 2% शुल्क)' : '⚡ INSTANT UPI 2% FEE ONLY',
      tagColor: 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 font-black',
      title: isHi ? 'केवल 2% शुल्क पर तत्काल पैसे जोड़ें' : 'Instant UPI & QR Deposit (2% Fee Only)',
      desc: isHi
        ? 'PhonePe, Google Pay, Paytm व सभी UPI ऐप्स से डायरेक्ट जमा • 100% सुरक्षित'
        : 'Instant deposit via PhonePe, GPay, Paytm & UPI with 100% security',
      badgeText: '2% FEE ONLY',
      badgeSub: isHi ? 'तत्काल क्रेडिट' : 'Instant Credit',
      ctaText: isHi ? 'पैसे जोड़ें (Deposit)' : 'Add Funds Now',
      targetTab: 'wallet' as const,
      action: onOpenDeposit,
      gradient: 'from-amber-950/40 via-slate-900/95 to-slate-950 border-amber-500/40',
      middleFeature: isHi ? 'तत्काल UPI क्रेडिट' : 'Instant UPI Credit',
    },
    {
      id: 'deal-ayurvecare',
      tag: isHi ? 'AyurveCare · बिज़नेस एसोसिएट' : 'AyurveCare · Business Associate',
      tagColor: 'bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 text-slate-950 font-black',
      secondaryTag: isHi ? 'आयुर्वेद एवं वेलनेस' : 'Ayurveda & Wellness',
      secondaryIcon: <Handshake className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
      title: isHi
        ? 'AyurveCare — समग्र आयुर्वेदिक वेलनेस एवं वितरण प्लेटफ़ॉर्म'
        : 'AyurveCare — Holistic Ayurvedic Wellness & MLM Platform',
      desc: isHi
        ? 'AI-आधारित दोष विश्लेषण (वात·पित्त·कफ), प्राकृतिक हर्बल ई-कॉमर्स, दैनिक स्वास्थ्य ट्रैकर और संगठित MLM वितरण नेटवर्क।'
        : 'AI-powered Dosha analysis (Vata·Pitta·Kapha), natural herbal e-commerce, daily health tracker & structured MLM network.',
      badgeText: 'AyurveCare',
      badgeSub: isHi ? 'सहयोगी प्लेटफ़ॉर्म' : 'Associate Portal',
      badgeClass: 'text-emerald-300',
      ctaText: isHi ? 'वेबसाइट खोलें' : 'Visit Website',
      ctaClass: 'bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500 hover:from-emerald-300 hover:to-teal-300 text-slate-950 rounded-xl shadow-lg shadow-emerald-950/60',
      targetTab: 'dashboard' as const,
      href: AYURVECARE_URL,
      gradient: 'from-emerald-950/80 via-slate-950/95 to-teal-950/80 border-emerald-500/40',
      middleFeature: isHi ? 'हर्बल ई-कॉमर्स' : 'Herbal Store',
      features: [
        {
          icon: <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />,
          label: isHi ? 'AI दोष विश्लेषण' : 'AI Dosha Analysis',
        },
        {
          icon: <ShoppingBag className="w-3 h-3 text-emerald-400 shrink-0" />,
          label: isHi ? 'हर्बल ई-कॉमर्स' : 'Herbal Store',
        },
        {
          icon: <Activity className="w-3 h-3 text-cyan-400 shrink-0" />,
          label: isHi ? 'हेल्थ ट्रैकर व MLM' : 'Health Tracker & MLM',
        },
      ],
      bgImage: ayurvecareHeroImg,
      bgImageAlt: isHi ? 'AyurveCare आयुर्वेदिक वेलनेस' : 'AyurveCare Ayurvedic Wellness',
    },
  ];

  const [isPaused, setIsPaused] = useState(false);

  // Auto-scroll banner every 4.5 seconds continuously, pausing on touch/hover
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % deals.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [deals.length, isPaused]);

  const safeSlideIndex = activeSlide % deals.length;
  const currentDeal = deals[safeSlideIndex];

  return (
    <div className="space-y-3.5">
      {/* Hero Showcase Banner Slider with Fixed Frame Height and No Clipping */}
      <div 
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-r ${currentDeal.gradient} p-3.5 sm:p-5 shadow-2xl shadow-black/50 backdrop-blur-2xl h-[245px] sm:h-[215px] flex flex-col justify-between select-none`}
      >
        {/* Optional slide hero image blended smoothly on the right */}
        {currentDeal.bgImage && !ayurImgFailed && (
          <div className="absolute inset-y-0 right-0 w-[55%] sm:w-[46%] pointer-events-none overflow-hidden">
            <img
              src={currentDeal.bgImage}
              alt={currentDeal.bgImageAlt || currentDeal.title}
              referrerPolicy="no-referrer"
              onError={() => setAyurImgFailed(true)}
              className="w-full h-full object-cover opacity-35 sm:opacity-45 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-950 via-emerald-950/75 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-emerald-950/30" />
          </div>
        )}

        {/* Background glow orbs */}
        <div className="absolute -right-10 -bottom-10 w-52 h-52 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute left-1/3 -top-10 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 relative z-10 h-full overflow-hidden">
          <div className="space-y-1.5 max-w-2xl flex-1 overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center gap-1 text-[10px] sm:text-xs uppercase px-2.5 py-0.5 rounded-full shadow-md font-extrabold ${currentDeal.tagColor}`}>
                {currentDeal.id === 'deal-ayurvecare' && <Leaf className="w-3 h-3 shrink-0" />}
                {currentDeal.tag}
              </span>
              <span className="text-[10px] text-slate-300 bg-slate-950/80 px-2 py-0.5 rounded-full border border-slate-800 flex items-center gap-1 font-mono shadow-sm">
                {currentDeal.secondaryIcon || <Clock className="w-3.5 h-3.5 text-amber-400" />}
                {currentDeal.secondaryTag || (isHi ? 'सीमित समय ऑफर' : 'Limited Period Offer')}
              </span>
            </div>

            <h2 className="text-sm sm:text-base md:text-lg font-black text-white tracking-tight leading-snug line-clamp-1 font-display">
              {currentDeal.title}
            </h2>

            <p className="text-[11px] sm:text-xs text-slate-300 leading-snug line-clamp-2 h-[32px] sm:h-[36px] overflow-hidden">
              {currentDeal.desc}
            </p>

            {/* Micro action tags - Horizontal Scrollable Row without Clipping */}
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap scrollbar-none w-full pt-0.5 text-[10px] sm:text-[11px] text-slate-300">
              {currentDeal.features ? (
                currentDeal.features.map((feat, i) => (
                  <span
                    key={i}
                    className="flex items-center gap-1 bg-slate-950/75 px-2 py-0.5 rounded-lg border border-emerald-500/25 shadow-sm font-medium shrink-0 text-emerald-100"
                  >
                    {feat.icon}
                    {feat.label}
                  </span>
                ))
              ) : (
                <>
                  <span className="flex items-center gap-1 bg-slate-950/70 px-2 py-0.5 rounded-lg border border-slate-800 shadow-sm font-medium shrink-0">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    {isHi ? '100% मूलधन सुरक्षित' : '100% Safe'}
                  </span>
                  <span className="flex items-center gap-1 bg-slate-950/70 px-2 py-0.5 rounded-lg border border-slate-800 shadow-sm font-medium shrink-0">
                    <Flame className="w-3 h-3 text-amber-400" />
                    {currentDeal.middleFeature}
                  </span>
                  <span className="flex items-center gap-1 bg-slate-950/70 px-2 py-0.5 rounded-lg border border-slate-800 shadow-sm font-medium shrink-0">
                    <Percent className="w-3 h-3 text-cyan-400" />
                    {isHi ? '2% निकासी शुल्क' : '2% Fee'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right side Deal Badge & Button */}
          <div className="flex items-center md:flex-col md:items-end justify-between w-full md:w-auto gap-2.5 shrink-0 pt-1.5 md:pt-0 border-t md:border-t-0 border-slate-800/80">
            <div className="text-left md:text-right">
              <div className={`text-xl sm:text-2xl font-black font-mono tracking-tight leading-none ${currentDeal.badgeClass || 'text-emerald-400'}`}>
                {currentDeal.badgeText}
              </div>
              <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                {currentDeal.badgeSub}
              </div>
            </div>

            {currentDeal.href ? (
              <a
                href={currentDeal.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-4 py-2 font-black text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap ${currentDeal.ctaClass || 'gcap-btn-gold shadow-lg'}`}
              >
                <span>{currentDeal.ctaText}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ) : (
              <button
                onClick={() => {
                  if (currentDeal.action) {
                    currentDeal.action();
                  } else {
                    onNavigateTab(currentDeal.targetTab);
                  }
                }}
                className="gcap-btn-gold px-4 py-2 font-black text-xs flex items-center gap-1.5 shadow-lg active:scale-95"
              >
                <span>{currentDeal.ctaText}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Carousel Dots */}
        <div className="flex items-center justify-center gap-2 pt-1.5 shrink-0 border-t border-slate-800/50 relative z-10">
          {deals.map((deal, idx) => (
            <button
              key={deal.id}
              onClick={() => setActiveSlide(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                safeSlideIndex === idx
                  ? deal.id === 'deal-ayurvecare'
                    ? 'w-8 bg-gradient-to-r from-emerald-400 to-teal-400 shadow-sm'
                    : 'w-8 bg-gradient-to-r from-amber-400 to-yellow-400 shadow-sm'
                  : 'w-2 bg-slate-700 hover:bg-slate-500'
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

