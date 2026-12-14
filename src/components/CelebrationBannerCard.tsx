import React, { useEffect, useState } from 'react';
import { MessageCircle, Sparkles, X } from 'lucide-react';
import { Language, UserProfile } from '../types';
import {
  getActiveCelebrationMessage,
  getTodayFestival,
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
  const [dismissed, setDismissed] = useState(false);

  const celeb = getActiveCelebrationMessage(user, isHi);
  const festival = getTodayFestival();

  useEffect(() => {
    if (!celeb || !user) return;
    const key = `gcap_celeb_logged_${user.id}_${new Date().toDateString()}`;
    if (typeof window !== 'undefined' && !localStorage.getItem(key)) {
      const alertData = createCelebrationWhatsAppAlert({
        type: celeb.type,
        festival: festival || undefined,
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
  }, [celeb, festival, user, isHi]);

  if (!celeb || dismissed) return null;

  const handleOpenWhatsAppGreeting = () => {
    const alertData = createCelebrationWhatsAppAlert({
      type: celeb.type,
      festival: festival || undefined,
      userName: user?.name,
      phone: user?.phone,
      isHi,
    });
    sendWhatsAppAlert(alertData);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-950/60 via-slate-900/95 to-emerald-950/50 p-4 shadow-xl shadow-amber-950/30 animate-in fade-in duration-300">
      <div className="absolute -right-8 -top-8 w-36 h-36 bg-amber-400/15 rounded-full blur-2xl pointer-events-none" />
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
        title={isHi ? 'बंद करें' : 'Dismiss'}
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6 relative z-10">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl shrink-0 shadow-inner">
            {celeb.icon}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-black text-amber-300 font-display">
                {celeb.title}
              </h3>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              {celeb.slogan}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenWhatsAppGreeting}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shrink-0 cursor-pointer active:scale-95 whitespace-nowrap self-start sm:self-center"
        >
          <MessageCircle className="w-3.5 h-3.5 fill-current" />
          <span>{isHi ? 'WhatsApp पर शुभकामना लें' : 'View on WhatsApp'}</span>
        </button>
      </div>
    </div>
  );
};
