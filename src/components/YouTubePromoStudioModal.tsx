import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Play,
  Pause,
  Download,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Film,
  Share2,
  ShieldCheck,
  Building2,
  FileText,
  HelpCircle,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { PRIMARY_COMPANY_LOGO } from '../utils/logoAssets';
import { CompanyProfile, AppRules } from '../types';
import { getStoredCompanyProfile } from '../utils/companyStorage';
import { downloadMp4WithProgress } from '../utils/downloadVideo';

interface YouTubePromoStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'hi' | 'en';
  companyProfile?: CompanyProfile;
  rules?: AppRules;
}

interface CommercialChapter {
  id: number;
  startSec: number;
  durationSec: number;
  timeLabel: string;
  badge: string;
  titleHi: string;
  titleEn: string;
  summaryHi: string;
  summaryEn: string;
  voiceText: string;
  imageUrl: string;
  audioUrl: string;
}

const COMMERCIAL_CHAPTERS: CommercialChapter[] = [
  {
    id: 1,
    startSec: 0,
    durationSec: 27,
    timeLabel: '0:00',
    badge: '01 • OFFICIAL CORPORATE PROFILE',
    titleHi: 'भारत सरकार (MCA) पंजीकृत कंपनी परिचय',
    titleEn: 'Govt of India (MCA) Corporate Profile',
    summaryHi:
      'GCap OPC Private Limited • CIN: U66190BR2026OPC088307 • PAN: AANCG4365Q • TAN: PTNG16977C • DPIIT Startup India: DIPP285976 • निदेशक: Amit Kumar (DIN: 11964641) • ROC Patna, Bihar.',
    summaryEn:
      'GCap OPC Private Limited • CIN: U66190BR2026OPC088307 • PAN: AANCG4365Q • DPIIT: DIPP285976 • Director: Amit Kumar (DIN: 11964641) • ROC Patna, Bihar.',
    voiceText:
      'भारत सरकार के कॉर्पोरेट मामलों के मंत्रालय में पंजीकृत विश्वसनीय संस्था — जीकैप ओपीसी प्राइवेट लिमिटेड! सुरक्षित संपत्ति प्रबंधन, पारदर्शी डिजिटल रिटर्न और Startup India मान्यता प्राप्त मजबूत वित्तीय भविष्य।',
    imageUrl: '/assets/commercial/scene1_director.jpg',
    audioUrl: '/assets/audio/scene_1.wav',
  },
  {
    id: 2,
    startSec: 27.1,
    durationSec: 19,
    timeLabel: '0:27',
    badge: '02 • 641-DAY GOLD PLAN',
    titleHi: '641-दिन शॉर्ट टर्म गोल्ड प्लान (पूंजी सुरक्षा योजना)',
    titleEn: '641-Day Short Term Gold Plan (Capital Protection)',
    summaryHi:
      'न्यूनतम ₹1,00,000 से असीमित • 641 दिन की सुव्यवस्थित कॉरपोरेट अवधि • परिपक्वता पर संपूर्ण मूलधन एवं संचित लाभ • 100% मूलधन सुरक्षा।',
    summaryEn:
      '₹1,00,000 to Unlimited • Structured 641-day corporate portfolio term • Full principal protection & verified maturity settlement.',
    voiceText:
      'हमारा सबसे लोकप्रिय 641-दिन का शॉर्ट टर्म गोल्ड प्लान! सुव्यवस्थित कॉरपोरेट अवधि, पारदर्शी डिजिटल लेजर और परिपक्वता पर 100% सुरक्षित मूलधन के साथ मजबूत वित्तीय वृद्धि।',
    imageUrl: '/assets/commercial/scene2_advisor.jpg',
    audioUrl: '/assets/audio/scene_2.wav',
  },
  {
    id: 3,
    startSec: 45.8,
    durationSec: 26,
    timeLabel: '0:45',
    badge: '03 • ROYALTY, RD & FIXED DEPOSIT',
    titleHi: 'लॉन्ग टर्म रॉयल्टी (365D), नियमित RD (1 साल) व FD (1–5 साल)',
    titleEn: 'Long Term Royalty (365D), Regular RD (1-Year) & FD (1–5Y)',
    summaryHi:
      '1) 365D+1461D रॉयल्टी: ₹10,000–₹1,00,000 • 2) नियमित बचत RD (1 साल / 12 माह): ₹1,500–₹30,000/माह (6.67%/वर्ष RD ब्याज; ₹18,000 → ~₹18,650) • 3) FD सुरक्षा + फिक्स्ड रिटर्न: 1Y 6.9%, 2Y 7.0%, 3Y 7.1%, 5Y 7.5% वार्षिक।',
    summaryEn:
      '1) 365D+1461D Royalty: ₹10k–₹1L • 2) 1-Year Regular RD (12M): ₹1,500–₹30,000/mo @ 6.67% p.a. RD interest (₹18,000 → ~₹18,650) • 3) Fixed Deposit (Safety + Fixed Return): 1Y 6.9% | 2Y 7.0% | 3Y 7.1% | 5Y 7.5% p.a.',
    voiceText:
      '365-दिन लॉन्ग टर्म और 1461-दिन रॉयल्टी प्लान, 1 साल की नियमित बचत RD योजना (₹1,500 मासिक किस्त पर 1 साल में ~₹18,650 वापसी), और फिक्स्ड डिपॉजिट FD में 1 से 5 साल तक 6.9% से 7.5% वार्षिक गारंटीड रिटर्न।',
    imageUrl: '/assets/commercial/scene3_investor.jpg',
    audioUrl: '/assets/audio/scene_3.wav',
  },
  {
    id: 4,
    startSec: 71.5,
    durationSec: 23,
    timeLabel: '1:11',
    badge: '04 • AXIS BANK & GP SWAP',
    titleHi: 'तुरंत UPI / Axis Bank जमा और GP स्वैप (1 CP = 0.98 GP)',
    titleEn: 'Instant UPI / Axis Bank Deposit & GP Swap',
    summaryHi:
      'Axis Bank Ltd. A/C: 924010008662307 | IFSC: UTIB0001219 | UPI: 8603504808@axisbank • 12-अंक UTR अपलोड करें और 1 CP = 0.98 GP रेट से तुरंत शुरू करें।',
    summaryEn:
      'Axis Bank Ltd. A/C: 924010008662307 | IFSC: UTIB0001219 | UPI: 8603504808@axisbank • 12-digit UTR verification & 1 CP = 0.98 GP instant swap.',
    voiceText:
      'कंपनी के आधिकारिक एक्सिस बैंक खाते या यूपीआई आईडी पर जमा कर 12-अंक UTR नंबर दर्ज करें और 1 CP = 0.98 GP के पारदर्शी रेट पर तुरंत निवेश शुरू करें।',
    imageUrl: '/assets/commercial/scene4_upi.jpg',
    audioUrl: '/assets/audio/scene_4.wav',
  },
  {
    id: 5,
    startSec: 94.2,
    durationSec: 16,
    timeLabel: '1:34',
    badge: '05 • DIGITAL LEDGER & TRANSPARENCY',
    titleHi: 'सुरक्षित डिजिटल पासबुक व लाइव पोर्टल लेजर',
    titleEn: 'Secure Digital Passbook & Live Ledger',
    summaryHi:
      'Super Admin सत्यापन के बाद सुरक्षित पोर्टल एक्सेस, रीयल-टाइम डिजिटल पासबुक, पेमेंट वाउचर व परिपक्वता प्रमाणपत्र की पूरी ट्रैकिंग।',
    summaryEn:
      'Super Admin verified account activation with full live digital passbook, payment vouchers, and maturity certificates.',
    voiceText:
      'Super Admin द्वारा सत्यापित सुरक्षित खाता सक्रियण और आपके पोर्टल वॉलेट व डिजिटल पासबुक में हर लेन-देन की लाइव पारदर्शी ट्रैकिंग।',
    imageUrl: '/assets/commercial/scene3_investor.jpg',
    audioUrl: '/assets/audio/scene_5.wav',
  },
  {
    id: 6,
    startSec: 110.2,
    durationSec: 20,
    timeLabel: '1:50',
    badge: '06 • ZERO-FEE BANK WITHDRAWAL',
    titleHi: '0% शुल्क सीधी बैंक व UPI निकासी नियम',
    titleEn: '0% Fee Direct Bank & UPI Withdrawal',
    summaryHi:
      'हर माह 1–5 तारीख (अर्निंग निकासी) • 6–10 तारीख (रॉयल्टी निकासी) • FD व RD में परिपक्वता के बाद बिना तिथि पाबंदी कभी भी सीधी बैंक निकासी।',
    summaryEn:
      '1st–5th monthly (Earnings) • 6th–10th (Royalty) • Zero withdrawal fee & anytime post-maturity withdrawal on FD and RD.',
    voiceText:
      '0% एक्स्ट्रा चार्ज के साथ सीधे आपके बैंक खाते या UPI में भुगतान! 1 से 5 तारीख अर्निंग, 6 से 10 तारीख रॉयल्टी और FD/RD में परिपक्वता पर कभी भी निकासी।',
    imageUrl: '/assets/commercial/scene5_family.jpg',
    audioUrl: '/assets/audio/scene_6.wav',
  },
  {
    id: 7,
    startSec: 130.4,
    durationSec: 20,
    timeLabel: '2:10',
    badge: '07 • SASARAM BIHAR HQ & SUPPORT',
    titleHi: 'सासाराम हेड ऑफिस व 24×7 सपोर्ट — आज ही जुड़ें!',
    titleEn: 'Sasaram Bihar HQ & 24×7 Support — Join Today!',
    summaryHi:
      'HQ: खरी, बभनगवाँ, श्री नगर, सासाराम, रोहतास, बिहार - 821113 • Helpline: +91 8603504808 • Email: support@gcapopc.com • www.gcapopc.com',
    summaryEn:
      'HQ: Sasaram, Rohtas, Bihar - 821113 • Helpline: +91 8603504808 • support@gcapopc.com • www.gcapopc.com',
    voiceText:
      'बिहार के सासाराम में हमारा मुख्य कार्यालय आपकी सेवा में तत्पर है। आज ही अपना सुरक्षित निवेश खाता खोलें और अपने परिवार के उज्ज्वल भविष्य की नींव रखें।',
    imageUrl: '/assets/commercial/scene6_team.jpg',
    audioUrl: '/assets/audio/scene_7.wav',
  },
];

export const YouTubePromoStudioModal: React.FC<YouTubePromoStudioModalProps> = ({
  isOpen,
  onClose,
  language = 'hi',
  companyProfile,
}) => {
  const isHi = language === 'hi';
  const prof = companyProfile || getStoredCompanyProfile();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const chapterAudioRef = useRef<HTMLAudioElement | null>(null);

  const [activeTab, setActiveTab] = useState<'commercial' | 'chapters' | 'guide'>('commercial');
  const [activeVideoType, setActiveVideoType] = useState<'promo' | 'tv'>('promo');
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(false);
  const [isVoicePlaying, setIsVoicePlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [studioToast, setStudioToast] = useState<string | null>(null);
  const [downloadingAd, setDownloadingAd] = useState<'ad1' | 'ad2' | null>(null);
  const [downloadPct, setDownloadPct] = useState<number>(0);

  const handleDirectMp4Download = async (adKey: 'ad1' | 'ad2', url: string, filename: string) => {
    if (downloadingAd) return;
    setDownloadingAd(adKey);
    setDownloadPct(0);
    try {
      await downloadMp4WithProgress(url, filename, (pct) => setDownloadPct(pct));
      showNotice(isHi ? `${filename} सीधे MP4 फ़ाइल के रूप में सेव हो गया!` : `${filename} saved directly as MP4!`);
    } catch {
      showNotice(isHi ? 'डाउनलोड में समस्या आई, कृपया पुनः प्रयास करें।' : 'Download failed, please retry.');
    } finally {
      setTimeout(() => {
        setDownloadingAd(null);
        setDownloadPct(0);
      }, 600);
    }
  };

  const showNotice = useCallback((msg: string) => {
    setStudioToast(msg);
    setTimeout(() => {
      setStudioToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const stopChapterAudio = useCallback(() => {
    if (chapterAudioRef.current) {
      try {
        chapterAudioRef.current.pause();
        chapterAudioRef.current.currentTime = 0;
      } catch {}
    }
    setIsVoicePlaying(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopChapterAudio();
      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {}
      }
    }
  }, [isOpen, stopChapterAudio]);

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime;
    let matched = 0;
    for (let i = 0; i < COMMERCIAL_CHAPTERS.length; i++) {
      if (t >= COMMERCIAL_CHAPTERS[i].startSec - 0.25) {
        matched = i;
      }
    }
    if (matched !== activeChapterIdx) {
      setActiveChapterIdx(matched);
    }
  };

  const jumpToChapter = (idx: number) => {
    const chap = COMMERCIAL_CHAPTERS[idx];
    if (!chap) return;
    setActiveChapterIdx(idx);
    stopChapterAudio();

    if (videoRef.current) {
      videoRef.current.currentTime = chap.startSec;
      videoRef.current.play().catch(() => {});
    }
  };

  const playChapterVoiceSample = (idx: number) => {
    const chap = COMMERCIAL_CHAPTERS[idx];
    if (!chap) return;
    setActiveChapterIdx(idx);

    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }

    stopChapterAudio();
    const audio = new Audio(chap.audioUrl);
    audio.muted = isMuted;
    chapterAudioRef.current = audio;
    audio.onended = () => setIsVoicePlaying(false);
    audio
      .play()
      .then(() => setIsVoicePlaying(true))
      .catch(() => setIsVoicePlaying(false));
  };

  const handleCopyShareText = () => {
    const shareText = isHi
      ? `${prof.companyName || 'GCap OPC Private Limited'} (CIN: ${prof.cin || 'U66190BR2026OPC088307'}) - आधिकारिक Full HD कंपनी वीडियो देखें:\n• 641-Day Short Term Gold Plan\n• 365-Day Royalty + 1461D\n• 1-Year Regular RD (6.67%/वर्ष RD ब्याज)\n• Fixed Deposit (1–5Y • 6.9%–7.5% p.a.)\nWebsite: ${prof.websiteUrl || 'https://www.gcapopc.com'}\nVideo: ${window.location.origin}/api/download-promo-mp4`
      : `${prof.companyName || 'GCap OPC Private Limited'} (CIN: ${prof.cin || 'U66190BR2026OPC088307'}) Full HD Official Film:\n${window.location.origin}/api/download-promo-mp4`;
    navigator.clipboard?.writeText(shareText);
    setCopiedLink(true);
    showNotice(isHi ? 'कंपनी विज्ञापन विवरण व वीडियो लिंक कॉपी हो गया!' : 'Commercial link copied!');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (!isOpen) return null;

  const activeChapter = COMMERCIAL_CHAPTERS[activeChapterIdx] || COMMERCIAL_CHAPTERS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 w-full h-full flex flex-col overflow-hidden relative">
        {!isTheaterMode && (
          <div className="bg-slate-950 border-b border-amber-500/20 px-4 sm:px-6 py-3 flex items-center justify-between shrink-0 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={PRIMARY_COMPANY_LOGO || '/assets/images/gcap_official_logo.png'}
                alt="GCap"
                className="w-9 h-9 rounded-xl border border-amber-500/50 object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-black text-white tracking-tight truncate">
                    {isHi ? 'जीकैप आधिकारिक कंपनी विज्ञापन (1080p Full HD)' : 'GCap Official Corporate Commercial (1080p Full HD)'}
                  </h2>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400">
                    FULL HD 1920×1080
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {prof.companyName || 'GCap OPC Private Limited'} • CIN: {prof.cin || 'U66190BR2026OPC088307'} • DPIIT: DIPP285976
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDirectMp4Download('ad1', '/api/download-promo-mp4', 'GCap_Official_Promo_HD.mp4')}
                disabled={downloadingAd !== null}
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-70 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all active:scale-95 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloadingAd === 'ad1'
                    ? (isHi ? `सेव हो रहा है ${downloadPct}%` : `Saving ${downloadPct}%`)
                    : (isHi ? 'Full HD MP4 डाउनलोड करें' : 'Download 1080p MP4')}
                </span>
              </button>

              <button
                onClick={() => setIsTheaterMode(true)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                title={isHi ? 'थिएटर मोड (फुल स्क्रीन)' : 'Theater Mode'}
              >
                <Maximize2 className="w-4 h-4" />
              </button>

              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-red-600 text-white border border-slate-700 transition-colors cursor-pointer"
                title={isHi ? 'बंद करें' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
          <div className="flex-[2] bg-black flex flex-col items-center justify-center p-3 sm:p-5 relative overflow-y-auto">
            {isTheaterMode && (
              <button
                onClick={() => setIsTheaterMode(false)}
                className="absolute top-4 right-4 z-50 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-amber-500 hover:text-slate-950 text-white border border-white/15 flex items-center gap-1.5 text-xs font-bold shadow-2xl cursor-pointer transition-all"
              >
                <Minimize2 className="w-4 h-4" />
                <span>{isHi ? 'एग्ज़िट थिएटर' : 'Exit Theater'}</span>
              </button>
            )}

            <div className={`w-full ${isTheaterMode ? 'max-w-7xl' : 'max-w-6xl'} space-y-4`}>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                
                {/* Ad 1: Official Corporate Film (Ladies Voice) */}
                <div className="space-y-2.5 bg-slate-900/90 border-2 border-amber-500/40 rounded-2xl p-4 shadow-2xl">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Film className="w-4 h-4 text-amber-400 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-extrabold text-white">
                        {isHi ? '🎬 आधिकारिक कॉर्पोरेट फिल्म (महिला आवाज़)' : '🎬 Official Corporate Film (Ladies Voice)'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDirectMp4Download('ad1', '/api/download-promo-mp4', 'GCap_Official_Promo_HD.mp4')}
                      disabled={downloadingAd !== null}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-70 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow transition-all shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingAd === 'ad1'
                          ? `${downloadPct}%`
                          : (isHi ? 'डाउनलोड MP4' : 'Download MP4')}
                      </span>
                    </button>
                  </div>

                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-black shadow-lg">
                    <video
                      ref={videoRef}
                      onTimeUpdate={handleVideoTimeUpdate}
                      src="/assets/video/GCap_Official_Promo_HD.mp4?v=4.0"
                      poster="/assets/commercial/scene1_director.jpg"
                      controls
                      playsInline
                      preload="auto"
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isHi ? 'मधुर महिला (Ladies) आवाज़ में CIN, PAN, DPIIT और सभी निवेश योजनाओं का 2:30 मिनट का आधिकारिक वीडियो।' : 'Captivating Ladies voiceover covering all schemes & credentials (2:30).'}
                  </p>
                </div>

                {/* Ad 2: Real TV Product Commercial (Gents Voice) */}
                <div className="space-y-2.5 bg-slate-900/90 border-2 border-red-500/40 rounded-2xl p-4 shadow-2xl">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-red-400 fill-red-400 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-extrabold text-white">
                        {isHi ? '📺 रियल टीवी कमर्शियल (पुरुष आवाज़)' : '📺 Real TV Commercial (Gents Voice)'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDirectMp4Download('ad2', '/api/download-tv-commercial-mp4', 'GCap_Real_TV_Commercial_HD.mp4')}
                      disabled={downloadingAd !== null}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-70 text-white font-extrabold text-xs flex items-center gap-1.5 shadow transition-all shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingAd === 'ad2'
                          ? `${downloadPct}%`
                          : (isHi ? 'डाउनलोड MP4' : 'Download MP4')}
                      </span>
                    </button>
                  </div>

                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-black shadow-lg">
                    <video
                      src="/assets/video/GCap_Real_TV_Commercial_HD.mp4?v=8.0"
                      poster="/assets/commercial/scene3_investor.jpg"
                      controls
                      playsInline
                      preload="auto"
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isHi ? 'असली नेचुरल पुरुष (Gents) आवाज़, डाइनैमिक मोशन शॉट्स और लाइव टीवी टिकर के साथ 1:33 का अपडेटेड विज्ञापन।' : 'Genuine natural Gents voiceover, dynamic camera shots & live TV ticker (1:33).'}
                  </p>
                </div>

              </div>

              {!isTheaterMode && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/30 text-[10px] font-mono font-bold text-amber-400">
                          {activeChapter.badge}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {activeChapter.timeLabel} • 2:30 Full HD
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white">
                        {isHi ? activeChapter.titleHi : activeChapter.titleEn}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {isHi ? activeChapter.summaryHi : activeChapter.summaryEn}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        onClick={() => {
                          setIsMuted(!isMuted);
                          if (videoRef.current) videoRef.current.muted = !isMuted;
                          if (chapterAudioRef.current) chapterAudioRef.current.muted = !isMuted;
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                        <span>{isMuted ? (isHi ? 'साउंड बंद' : 'Muted') : (isHi ? 'क्रिस्टल ऑडियो' : 'Clear Audio')}</span>
                      </button>

                      <button
                        onClick={handleCopyShareText}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4 text-sky-400" />}
                        <span>{copiedLink ? (isHi ? 'कॉपी हुआ!' : 'Copied!') : (isHi ? 'शेयर करें' : 'Share')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDirectMp4Download('ad1', '/api/download-promo-mp4', 'GCap_Official_Promo_HD.mp4')}
                        disabled={downloadingAd !== null}
                        className="sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 disabled:opacity-70 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{downloadingAd === 'ad1' ? `${downloadPct}%` : (isHi ? 'MP4 डाउनलोड' : 'Download')}</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      {isHi ? 'वीडियो अध्याय पर सीधे जाएं (Click Chapter to Jump):' : 'Jump Directly to Section:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMERCIAL_CHAPTERS.map((chap, idx) => (
                        <button
                          key={chap.id}
                          onClick={() => jumpToChapter(idx)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                            activeChapterIdx === idx
                              ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-500/50 hover:text-white'
                          }`}
                        >
                          <span className="font-mono opacity-80">{chap.timeLabel}</span>
                          <span className="truncate max-w-[140px]">
                            {isHi ? chap.titleHi.split('(')[0].trim() : chap.titleEn.split('(')[0].trim()}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {!isTheaterMode && (
            <div className="w-full lg:w-[410px] xl:w-[440px] bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0">
              <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 shrink-0">
                {[
                  { id: 'commercial', label: isHi ? 'सभी अध्याय' : 'Chapters', icon: Film },
                  { id: 'chapters', label: isHi ? 'कंपनी विवरण' : 'Facts & Scripts', icon: FileText },
                  { id: 'guide', label: isHi ? 'डाउनलोड व शेयर' : 'Export & Share', icon: HelpCircle },
                ].map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id as any)}
                      className={`py-3.5 px-2 flex flex-col items-center gap-1 text-[11px] font-bold border-b-2 transition-all cursor-pointer ${
                        active
                          ? 'text-amber-400 border-amber-400 bg-slate-900'
                          : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-800/40'
                      }`}
                    >
                      <t.icon className="w-4 h-4" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {activeTab === 'commercial' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/25 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-300 leading-relaxed">
                        {isHi
                          ? 'सभी 7 दृश्यों में वास्तविक मानवीय पात्र, 48kHz क्रिस्टल हिंदी वॉइस-ओवर और कंपनी की पूरी जानकारी 1080p Full HD में तैयार है।'
                          : 'Complete 7-chapter 1080p Full HD company film featuring photorealistic talent and mastered 48kHz audio.'}
                      </div>
                    </div>

                    {COMMERCIAL_CHAPTERS.map((chap, idx) => {
                      const isActive = activeChapterIdx === idx;
                      return (
                        <div
                          key={chap.id}
                          className={`rounded-2xl border p-3 transition-all ${
                            isActive
                              ? 'bg-slate-950 border-amber-500/70 shadow-lg shadow-amber-500/10'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex gap-3">
                            <div
                              onClick={() => jumpToChapter(idx)}
                              className="w-24 aspect-video rounded-lg overflow-hidden bg-black border border-slate-800 shrink-0 relative cursor-pointer group"
                            >
                              <img
                                src={chap.imageUrl}
                                alt={chap.titleEn}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-85 group-hover:opacity-100">
                                <Play className="w-4 h-4 text-white fill-white" />
                              </div>
                              <span className="absolute bottom-1 right-1 px-1 rounded bg-black/85 text-[9px] font-mono font-bold text-amber-300">
                                {chap.timeLabel}
                              </span>
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="text-[10px] font-mono font-bold text-amber-400 truncate">
                                {chap.badge}
                              </div>
                              <button
                                onClick={() => jumpToChapter(idx)}
                                className="text-left text-xs font-extrabold text-white hover:text-amber-300 leading-snug cursor-pointer"
                              >
                                {isHi ? chap.titleHi : chap.titleEn}
                              </button>
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  onClick={() => jumpToChapter(idx)}
                                  className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[10px] font-bold cursor-pointer"
                                >
                                  {isHi ? 'वीडियो देखें' : 'Play Video'}
                                </button>
                                <button
                                  onClick={() =>
                                    isVoicePlaying && isActive ? stopChapterAudio() : playChapterVoiceSample(idx)
                                  }
                                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                >
                                  {isVoicePlaying && isActive ? (
                                    <>
                                      <Pause className="w-2.5 h-2.5 text-emerald-400" />
                                      <span>{isHi ? 'ऑडियो रोकें' : 'Stop'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-2.5 h-2.5 text-sky-400" />
                                      <span>{isHi ? 'ऑडियो सुनें' : 'Audio'}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeTab === 'chapters' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-amber-400">
                        <ShieldCheck className="w-4 h-4" />
                        <span>{isHi ? 'विज्ञापन में शामिल प्रमुख कंपनी तथ्य' : 'Verified Facts Covered in Film'}</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-300">
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">CIN:</span>
                          <span className="font-mono font-bold text-white">U66190BR2026OPC088307</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">PAN / TAN:</span>
                          <span className="font-mono font-bold text-white">AANCG4365Q / PTNG16977C</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">Startup India DPIIT:</span>
                          <span className="font-mono font-bold text-emerald-400">DIPP285976</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">MSME Udyam Reg:</span>
                          <span className="font-mono font-bold text-sky-400">UDYAM-BR-00-0883070</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">GSTIN:</span>
                          <span className="font-mono font-bold text-emerald-300">10AANCG4365Q1Z5</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">Director:</span>
                          <span className="font-mono font-bold text-white">Amit Kumar (DIN: 11964641)</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">ROC Jurisdiction:</span>
                          <span className="font-mono font-bold text-amber-400">ROC Patna, Bihar</span>
                        </li>
                        <li className="flex justify-between gap-2 border-b border-slate-900 pb-1">
                          <span className="text-slate-400">{isHi ? 'अधिकृत पूंजी (Authorised):' : 'Authorised Capital:'}</span>
                          <span className="font-mono font-bold text-emerald-400">₹10,00,000 (10 Lakh)</span>
                        </li>
                        <li className="flex justify-between gap-2">
                          <span className="text-slate-400">Axis Bank UPI / A/C:</span>
                          <span className="font-mono font-bold text-sky-400">924010008662307 (UTIB0001219)</span>
                        </li>
                      </ul>
                    </div>

                    <div className="space-y-2.5">
                      <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">
                        {isHi ? 'पूर्ण वॉइस-ओवर स्क्रिप्ट:' : 'Complete Voice-Over Scripts:'}
                      </h4>
                      {COMMERCIAL_CHAPTERS.map((chap) => (
                        <div key={chap.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono text-amber-400 font-bold">
                            <span>{chap.badge}</span>
                            <span>{chap.timeLabel}</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{chap.voiceText}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'guide' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-3">
                      <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? 'Full HD (1920×1080) वीडियो एक्सपोर्ट' : 'Full HD (1920×1080) Video Export'}</span>
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {isHi
                          ? 'यह आधिकारिक कंपनी विज्ञापन 1920×1080 Full HD H.264 वीडियो और 48kHz क्रिस्टल ऑडियो में तैयार है। आप इसे सीधे YouTube, WhatsApp, Instagram, Facebook और Telegram पर साझा कर सकते हैं।'
                          : 'This official commercial is mastered in 1920×1080 Full HD H.264 with 48kHz studio stereo sound for immediate YouTube, WhatsApp, Facebook, and Telegram distribution.'}
                      </p>

                      <button
                        type="button"
                        onClick={() => handleDirectMp4Download('ad1', '/api/download-promo-mp4', 'GCap_Official_Promo_HD.mp4')}
                        disabled={downloadingAd !== null}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-70 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingAd === 'ad1'
                            ? (isHi ? `विज्ञापन 1 सेव हो रहा है ${downloadPct}%` : `Saving Ad 1 (${downloadPct}%)`)
                            : (isHi ? 'विज्ञापन 1 (महिला आवाज़) MP4 डाउनलोड करें' : 'Download GCap_Official_Promo_HD.mp4')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDirectMp4Download('ad2', '/api/download-tv-commercial-mp4', 'GCap_Real_TV_Commercial_HD.mp4')}
                        disabled={downloadingAd !== null}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-500 to-red-600 hover:from-red-400 hover:to-red-500 disabled:opacity-70 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {downloadingAd === 'ad2'
                            ? (isHi ? `विज्ञापन 2 सेव हो रहा है ${downloadPct}%` : `Saving Ad 2 (${downloadPct}%)`)
                            : (isHi ? 'विज्ञापन 2 (पुरुष आवाज़ TV Ad) MP4 डाउनलोड करें' : 'Download GCap_Real_TV_Commercial_HD.mp4')}
                        </span>
                      </button>

                      <button
                        onClick={handleCopyShareText}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-amber-400" />}
                        <span>{isHi ? 'यूट्यूब/व्हाट्सएप डिस्क्रिप्शन कॉपी करें' : 'Copy Description & Video Link'}</span>
                      </button>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs text-slate-300">
                      <div className="font-bold text-white flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-amber-400" />
                        <span>{isHi ? 'योजनाएं जो वीडियो में बताई गई हैं:' : 'Schemes Featured in This Commercial:'}</span>
                      </div>
                      <ul className="space-y-1.5 text-[11px] text-slate-400">
                        <li>• Short Term Gold Plan (641-Day): 100% Principal Protection & Maturity Settlement</li>
                        <li>• Long Term & Royalty (365D + 1461D): Long-Term Capital + Royalty Benefit</li>
                        <li>• Regular RD Plan (1-Year RD): Monthly RD Pooling @ 6.67% p.a. RD Interest (₹18,000 → ~₹18,650)</li>
                        <li>• Fixed Deposit (1–5 Years): ₹5,000+, 1Y 6.9% • 2Y 7.0% • 3Y 7.1% • 5Y 7.5% p.a.</li>
                        <li>• 0% Withdrawal Fee • 1st–5th Earnings, 6th–10th Royalty</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {studioToast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] px-5 py-2.5 rounded-xl bg-slate-900 border border-amber-400 text-white text-xs font-bold shadow-2xl">
            {studioToast}
          </div>
        )}
      </div>
    </div>
  );
};
