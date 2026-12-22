import React, { useState } from 'react';
import {
  ExternalLink,
  Leaf,
  ArrowUpRight,
  Building2,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import { Language } from '../types';
import ayurvecareHeroImg from '../assets/images/ayurvecare_partner_hero_1797866010962.jpg';
import ayurvecareShowcaseImg from '../assets/images/ayurvecare_wellness_showcase_1797866011019.jpg';

const AYURVECARE_URL = 'https://ayurvecare-advanced-ayurvedic-wellness-mlm-platfo.ai.studio/';

interface BusinessPartnersPageProps {
  language: Language;
  companyName?: string;
  onOpenContact?: () => void;
}

export const BusinessPartnersPage: React.FC<BusinessPartnersPageProps> = ({
  language,
  companyName = 'GCap OPC Private Limited',
  onOpenContact,
}) => {
  const isHi = language === 'hi';
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [showcaseImgFailed, setShowcaseImgFailed] = useState(false);

  const capabilities = [
    {
      num: '01.',
      titleHi: 'आयुर्वेदिक दोष विश्लेषण (AI Dosha Analysis)',
      titleEn: 'AI-Powered Ayurvedic Dosha Analysis',
      descHi:
        'व्यक्तिगत प्रकृति (वात, पित्त, कफ) को समझने के लिए आधुनिक डिजिटल दोष विश्लेषण प्रणाली, जो उपयोगकर्ताओं को सही जीवनशैली और उपयुक्त आयुर्वेदिक सुझाव प्रदान करती है।',
      descEn:
        'Modern digital assessment for understanding individual Ayurvedic constitution (Vata, Pitta, Kapha) to guide personalized wellness routines and herbal choices.',
      wide: true,
    },
    {
      num: '02.',
      titleHi: 'हर्बल ई-कॉमर्स (Herbal E-Commerce)',
      titleEn: 'Herbal E-Commerce Storefront',
      descHi:
        'प्रामाणिक और प्राकृतिक आयुर्वेदिक उत्पादों की आसान ऑनलाइन खरीद-बिक्री और सीधी पहुँच के लिए समर्पित डिजिटल स्टोर।',
      descEn:
        'Dedicated digital storefront for convenient discovery and direct online ordering of natural Ayurvedic and herbal wellness products.',
      wide: false,
    },
    {
      num: '03.',
      titleHi: 'समग्र स्वास्थ्य ट्रैकर (Health Tracker)',
      titleEn: 'Holistic Health Tracker',
      descHi:
        'दैनिक स्वास्थ्य आदतों, दिनचर्या और व्यक्तिगत वेलनेस प्रगति को नियमित रूप से देखने और ट्रैक करने की सरल सुविधा।',
      descEn:
        'Simple daily wellness companion to record routines, monitor habits, and stay consistent with personal health goals over time.',
      wide: false,
    },
    {
      num: '04.',
      titleHi: 'वितरण नेटवर्क (MLM Distribution Network)',
      titleEn: 'MLM Distribution Network',
      descHi:
        'आयुर्वेदिक वेलनेस उत्पादों को देशभर के ग्राहकों तक पहुँचाने के लिए एक संगठित डायरेक्ट डिस्ट्रीब्यूशन और बिज़नेस नेटवर्क मॉडल, जहाँ सदस्य उत्पाद वितरण और एसोसिएट नेटवर्क से जुड़ सकते हैं।',
      descEn:
        'Structured direct distribution network built around Ayurvedic wellness products, enabling business associates and members to grow outreach through community-led sales.',
      wide: true,
    },
  ];

  return (
    <div className="py-6 sm:py-10 px-4 sm:px-8 max-w-6xl mx-auto space-y-10 sm:space-y-14">
      {/* Page Intro / Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{isHi ? 'बिज़नेस एसोसिएट' : 'Business Associate'}</span>
              <span aria-hidden="true">·</span>
              <span>{isHi ? 'आयुर्वेद एवं वेलनेस' : 'Ayurveda & Wellness'}</span>
              <span aria-hidden="true">·</span>
              <span>{companyName}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-white tracking-tight leading-[1.15] text-balance">
              {isHi ? (
                <>
                  AyurveCare — समग्र आयुर्वेदिक वेलनेस एवं वितरण प्लेटफ़ॉर्म
                </>
              ) : (
                <>
                  AyurveCare — Holistic Ayurvedic Wellness &amp; MLM Platform
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-[60ch]">
              {isHi
                ? 'AyurveCare हमारी सहयोगी एवं बिज़नेस एसोसिएट वेबसाइट है। यह प्लेटफ़ॉर्म AI-आधारित आयुर्वेदिक दोष विश्लेषण, हर्बल ई-कॉमर्स, हेल्थ ट्रैकर और आधुनिक MLM वितरण नेटवर्क को एक ही जगह जोड़ता है।'
                : 'AyurveCare is our business associate platform dedicated to holistic Ayurvedic wellness. It brings together AI-powered Dosha analysis, herbal e-commerce, a personal health tracker, and a direct MLM distribution network in one unified experience.'}
            </p>
          </div>

          <div className="pt-2 border-t border-slate-800/80">
            <a
              href={AYURVECARE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 min-h-[44px]"
            >
              <span>{isHi ? 'AyurveCare वेबसाइट खोलें' : 'Visit AyurveCare Website'}</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[260px] sm:min-h-[340px] rounded-xl overflow-hidden border border-slate-800 bg-emerald-950/60">
            {!heroImgFailed ? (
              <img
                src={ayurvecareHeroImg}
                alt={
                  isHi
                    ? 'AyurveCare आयुर्वेदिक जड़ी-बूटियां और हर्बल वेलनेस सामग्री'
                    : 'AyurveCare Ayurvedic herbs, mortar and pestle, and amber botanical bottles'
                }
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950">
                <Leaf className="w-10 h-10 text-emerald-400 mb-3" />
                <span className="text-lg font-bold text-white">AyurveCare</span>
                <span className="text-xs text-slate-400 mt-1">
                  {isHi ? 'आयुर्वेदिक वेलनेस एवं MLM प्लेटफ़ॉर्म' : 'Holistic Ayurvedic Wellness & MLM Platform'}
                </span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex items-end p-5">
              <div className="text-xs text-slate-200 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">AyurveCare</span>
                <span aria-hidden="true">·</span>
                <span>{isHi ? 'आयुर्वेदिक वेलनेस एवं हर्बल ई-कॉमर्स' : 'Ayurvedic Wellness & Herbal E-Commerce'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section className="space-y-6 pt-8 border-t border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {isHi ? 'AyurveCare की प्रमुख सेवाएँ और विशेषताएँ' : 'Core Capabilities of AyurveCare'}
            </h2>
            <p className="text-sm text-slate-400">
              {isHi
                ? 'आधुनिक तकनीक और पारंपरिक आयुर्वेद के संगम पर आधारित एक पूर्ण वेलनेस व वितरण इकोसिस्टम।'
                : 'Four pillars combining traditional Ayurvedic practice with modern digital tools and distribution.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {capabilities.map((item) => (
            <div
              key={item.num}
              className={`${
                item.wide ? 'md:col-span-2' : 'md:col-span-1'
              } bg-slate-900/70 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4`}
            >
              <div className="space-y-2.5">
                <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
                  {item.num}
                </span>
                <h3 className="text-lg sm:text-xl font-semibold text-white leading-snug">
                  {isHi ? item.titleHi : item.titleEn}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-[62ch]">
                  {isHi ? item.descHi : item.descEn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Associate Overview & Wellness Showcase Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch pt-8 border-t border-slate-800/80">
        <div className="lg:col-span-5">
          <div className="h-full min-h-[240px] rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
            {!showcaseImgFailed ? (
              <img
                src={ayurvecareShowcaseImg}
                alt={
                  isHi
                    ? 'हर्बल चाय, आवश्यक तेल और प्राकृतिक आयुर्वेदिक वेलनेस उत्पाद'
                    : 'Curated herbal tea tin, essential oil vials, and warm golden herbal infusion'
                }
                referrerPolicy="no-referrer"
                onError={() => setShowcaseImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-900 to-emerald-950/60">
                <Leaf className="w-8 h-8 text-emerald-400 mb-2" />
                <span className="text-sm font-semibold text-white">
                  {isHi ? 'प्राकृतिक आयुर्वेदिक उत्पाद' : 'Natural Ayurvedic Wellness'}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between gap-6 py-1">
          <div className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {isHi
                ? `${companyName} और AyurveCare का सहयोग`
                : `Association Between ${companyName} & AyurveCare`}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-[65ch]">
              {isHi
                ? 'हमारा उद्देश्य डिजिटल सेवाओं, वित्तीय अनुशासन और आयुर्वेदिक वेलनेस के क्षेत्र में पारदर्शी व विश्वसनीय प्लेटफ़ॉर्म उपलब्ध कराना है। AyurveCare के माध्यम से ग्राहक और सदस्य अपने स्वास्थ्य की देखभाल के साथ-साथ हर्बल उत्पादों के ऑनलाइन वितरण नेटवर्क से सीधे जुड़ सकते हैं।'
                : 'Our goal is to support transparent digital platforms across financial services and holistic wellness. Through AyurveCare, visitors and members can explore Ayurvedic products, track daily wellness routines, and engage with a dedicated herbal distribution network.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-800/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{isHi ? 'बिज़नेस एसोसिएट प्लेटफ़ॉर्म' : 'Associate Website'}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isHi
                  ? 'AyurveCare एक स्वतंत्र ऑनलाइन पोर्टल के रूप में संचालित होता है और सीधे नीचे दिए गए आधिकारिक लिंक पर उपलब्ध है।'
                  : 'AyurveCare operates as a dedicated companion portal accessible directly via the official link below.'}
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{isHi ? 'सीधी वेबसाइट जानकारी' : 'Direct Access & Info'}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isHi
                  ? 'उत्पादों, दोष विश्लेषण और नेटवर्क से जुड़ी ताज़ा जानकारी के लिए कृपया AyurveCare वेबसाइट देखें।'
                  : 'Visit AyurveCare directly for up-to-date product listings, Dosha assessment tools, and network guidelines.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={AYURVECARE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 min-h-[44px]"
            >
              <span>{isHi ? 'AyurveCare पर जाएँ' : 'Open AyurveCare'}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>

            {onOpenContact && (
              <button
                type="button"
                onClick={onOpenContact}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 min-h-[44px]"
              >
                <MessageSquare className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{isHi ? 'बिज़नेस एसोसिएट पूछताछ' : 'Business Associate Inquiry'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Simple Summary Table */}
      <section className="pt-8 border-t border-slate-800/80 space-y-4">
        <h2 className="text-lg font-semibold text-white">
          {isHi ? 'एसोसिएट विवरण (संक्षिप्त जानकारी)' : 'Business Associate Overview'}
        </h2>
        <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900/50">
          <table className="w-full text-sm text-left">
            <tbody className="divide-y divide-slate-800">
              <tr>
                <th className="py-3.5 px-5 font-medium text-slate-400 w-44 sm:w-56 whitespace-nowrap">
                  {isHi ? 'एसोसिएट नाम' : 'Associate Name'}
                </th>
                <td className="py-3.5 px-5 text-white font-semibold">AyurveCare</td>
              </tr>
              <tr>
                <th className="py-3.5 px-5 font-medium text-slate-400 whitespace-nowrap">
                  {isHi ? 'श्रेणी' : 'Category'}
                </th>
                <td className="py-3.5 px-5 text-slate-200">
                  {isHi
                    ? 'आयुर्वेदिक वेलनेस · हर्बल ई-कॉमर्स · MLM नेटवर्क'
                    : 'Holistic Ayurvedic Wellness · Herbal E-Commerce · MLM Distribution Network'}
                </td>
              </tr>
              <tr>
                <th className="py-3.5 px-5 font-medium text-slate-400 whitespace-nowrap">
                  {isHi ? 'मुख्य सेवाएँ' : 'Key Offerings'}
                </th>
                <td className="py-3.5 px-5 text-slate-200">
                  {isHi
                    ? 'AI दोष विश्लेषण, हर्बल उत्पाद स्टोर, हेल्थ ट्रैकर और वितरण नेटवर्क'
                    : 'AI-powered Ayurvedic Dosha analysis, herbal e-commerce, health tracker, and MLM network'}
                </td>
              </tr>
              <tr>
                <th className="py-3.5 px-5 font-medium text-slate-400 whitespace-nowrap">
                  {isHi ? 'वेबसाइट लिंक' : 'Website URL'}
                </th>
                <td className="py-3.5 px-5">
                  <a
                    href={AYURVECARE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-mono text-xs sm:text-sm break-all underline decoration-emerald-700/60 underline-offset-4 transition-colors"
                  >
                    <span>{AYURVECARE_URL}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
