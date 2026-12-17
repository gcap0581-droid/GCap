import React, { useEffect, useMemo, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Language, UserProfile } from '../types';
import {
  getIstTodayInfo,
  getActiveCelebrations,
  createCelebrationWhatsAppAlert,
} from '../utils/celebrationHelper';
import {
  sendWhatsAppAlert,
  recordWhatsAppDispatchLog,
} from '../utils/whatsappHelper';

interface CelebrationBannerCardProps {
  user?: UserProfile | null;
  language: Language;
}

export const CelebrationBannerCard: React.FC<CelebrationBannerCardProps> = ({
  user,
  language,
}) => {
  const isHi = language === 'hi';

  // Live IST date tracker: automatically activates on festival/birthday and auto-removes the next day
  const [currentIst, setCurrentIst] = useState(() => getIstTodayInfo());
  const [dismissedYmd, setDismissedYmd] = useState<string | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);

  useEffect(() => {
    const syncIstDate = () => {
      const next = getIstTodayInfo();
      setCurrentIst((prev) => {
        if (prev.ymd !== next.ymd) {
          setDismissedYmd(null);
          setActiveSlideIndex(0);
          return next;
        }
        return prev;
      });
    };

    const timer = setInterval(syncIstDate, 15000);
    const onVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncIstDate();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', syncIstDate);
      document.addEventListener('visibilitychange', onVisible);
    }
    return () => {
      clearInterval(timer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', syncIstDate);
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, []);

  const celebrations = useMemo(
    () => getActiveCelebrations(user, isHi, currentIst.dateKey),
    [user, isHi, currentIst.dateKey]
  );

  // Auto-rotate if both Birthday and Festival fall on the exact same date
  useEffect(() => {
    if (celebrations.length <= 1) {
      setActiveSlideIndex(0);
      return;
    }
    const rot = setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % celebrations.length);
    }, 6500);
    return () => clearInterval(rot);
  }, [celebrations.length]);

  // Record audit log once per day per active occasion
  useEffect(() => {
    if (celebrations.length === 0 || !user) return;
    celebrations.forEach((item) => {
      const key = `gcap_celeb_logged_${user.id}_${currentIst.ymd}_${item.type}`;
      if (typeof window !== 'undefined' && !localStorage.getItem(key)) {
        const alertData = createCelebrationWhatsAppAlert({
          type: item.type,
          festival: item.festival,
          userName: user.name,
          phone: user.phone,
          isHi,
        });
        recordWhatsAppDispatchLog({
          type: 'BROADCAST_NOTICE',
          title: alertData.title,
          recipientPhone: user.phone || 'Registered User',
          recipientName: user.name,
          recipientRole: 'INVESTOR',
          messageBody: alertData.message,
          status: 'DISPATCHED',
        });
        localStorage.setItem(key, 'true');
      }
    });
  }, [celebrations, user, currentIst.ymd, isHi]);

  // Automatically disappear on any non-celebration day or when dismissed for today only
  if (celebrations.length === 0 || dismissedYmd === currentIst.ymd) {
    return null;
  }

  const currentItem = celebrations[activeSlideIndex % celebrations.length] || celebrations[0];
  const isBirthday = currentItem.type === 'BIRTHDAY';

  const handleOpenWhatsAppGreeting = () => {
    const alertData = createCelebrationWhatsAppAlert({
      type: currentItem.type,
      festival: currentItem.festival,
      userName: user?.name,
      phone: user?.phone,
      isHi,
    });
    sendWhatsAppAlert(alertData);
  };

  return (
    <section
      aria-label={isHi ? 'विशेष उत्सव एवं जन्मदिन बैनर' : 'Special Celebration Banner'}
      className={`relative overflow-hidden rounded-2xl border shadow-2xl transition-all duration-300 ${
        isBirthday
          ? 'border-amber-400/55 bg-gradient-to-br from-slate-900 via-amber-950/35 to-slate-950 shadow-amber-950/30'
          : 'border-amber-400/50 bg-gradient-to-br from-slate-900 via-emerald-950/30 to-slate-950 shadow-emerald-950/30'
      }`}
    >
      {/* Top Continuously Running Golden Celebration Ticker Ribbon */}
      <div className="gcap-marquee-viewport relative overflow-hidden border-b border-amber-400/25 bg-gradient-to-r from-amber-500/15 via-amber-400/20 to-amber-500/15 py-2">
        <div className="gcap-marquee-track text-xs font-bold text-amber-200 tracking-wide">
          <span className="inline-flex items-center gap-6 pr-12 whitespace-nowrap">
            <span>{currentItem.tickerText}</span>
            <span aria-hidden="true" className="text-amber-400">✦</span>
            <span>{currentItem.tickerText}</span>
            <span aria-hidden="true" className="text-amber-400">✦</span>
          </span>
          <span className="inline-flex items-center gap-6 pr-12 whitespace-nowrap" aria-hidden="true">
            <span>{currentItem.tickerText}</span>
            <span className="text-amber-400">✦</span>
            <span>{currentItem.tickerText}</span>
            <span className="text-amber-400">✦</span>
          </span>
        </div>
      </div>

      {/* Subtle Ambient Gold Glow & Decorative Sovereign Crest Silhouette */}
      <div className="pointer-events-none absolute -right-10 -bottom-10 w-52 h-52 rounded-full bg-amber-400/10 blur-3xl" />
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute right-14 top-1/2 -translate-y-1/2 w-28 h-28 text-amber-400/10 hidden md:block"
        fill="none"
      >
        <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="60" cy="60" r="32" stroke="currentColor" strokeWidth="1" />
        <path d="M60 22L66 44L88 44L70 57L76 79L60 66L44 79L50 57L32 44L54 44Z" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {/* Main Banner Content */}
      <div className="relative z-10 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 pr-8 md:pr-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400/25 to-amber-600/10 border border-amber-400/45 flex items-center justify-center text-2xl sm:text-3xl shrink-0 shadow-inner">
            {currentItem.icon}
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-amber-300/90 flex items-center gap-2 flex-wrap">
              <span>{currentItem.eyebrow}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">
                {isHi ? 'GCap आधिकारिक शुभकामना' : 'GCap Official Greeting'}
              </span>
            </div>

            <h3 className="text-base sm:text-xl font-black text-white font-display leading-snug text-balance">
              {currentItem.title}
            </h3>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-3xl">
              {currentItem.slogan}
            </p>
          </div>
        </div>

        {/* Actions & Multi-Occasion Switcher */}
        <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center">
          {celebrations.length > 1 && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
              {celebrations.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveSlideIndex(idx)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    idx === activeSlideIndex % celebrations.length
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {c.icon} {c.type === 'BIRTHDAY' ? (isHi ? 'जन्मदिन' : 'Birthday') : (isHi ? 'उत्सव' : 'Festival')}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenWhatsAppGreeting}
            className="gcap-btn-emerald px-4 py-2.5 text-xs gap-2 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <MessageCircle className="w-4 h-4 fill-current shrink-0" />
            <span>{isHi ? 'WhatsApp पर शुभकामना लें' : 'View on WhatsApp'}</span>
          </button>
        </div>

        {/* Dismiss button for today only */}
        <button
          type="button"
          onClick={() => setDismissedYmd(currentIst.ymd)}
          className="absolute top-2.5 right-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          aria-label={isHi ? 'बंद करें' : 'Dismiss'}
          title={isHi ? 'बंद करें' : 'Dismiss'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};
