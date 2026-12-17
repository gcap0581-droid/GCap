/**
 * Automatic Festival & Birthday Greeting & Slogan Generator for Indian Investors
 * 100% Automated - Zero Admin Intervention Required
 */

import { UserProfile } from '../types';
import { sendWhatsAppAlert, WhatsAppAlertOptions } from './whatsappHelper';
import { getStoredCompanyProfile } from './companyStorage';

export interface FestivalGreeting {
  dateKey: string; // MM-DD (Chronologically sorted 01-01 to 12-31)
  dateLabelHi: string;
  dateLabelEn: string;
  nameHi: string;
  nameEn: string;
  sloganHi: string;
  sloganEn: string;
  icon: string;
}

// Major nationwide Indian festivals & national celebrations — sorted Date-Wise (Jan -> Dec)
export const NATIONAL_FESTIVALS: FestivalGreeting[] = [
  {
    dateKey: '01-01',
    dateLabelHi: '01 जनवरी',
    dateLabelEn: '01 Jan',
    icon: '🎉',
    nameHi: 'नव वर्ष (New Year Day)',
    nameEn: 'New Year Day',
    sloganHi: '🎉 नव वर्ष की हार्दिक शुभकामनाएं! यह नया साल आपके निवेश पोर्टफोलियो में ऐतिहासिक वृद्धि, सुख और समृद्धि लेकर आए। • जय हिंद! 🇮🇳',
    sloganEn: '🎉 Happy New Year! May this fresh year bring record wealth growth, health, and prosperity to your family. • Jai Hind! 🇮🇳',
  },
  {
    dateKey: '01-14',
    dateLabelHi: '14 जनवरी',
    dateLabelEn: '14 Jan',
    icon: '🪁',
    nameHi: 'मकर संक्रांति / पोंगल',
    nameEn: 'Makar Sankranti / Pongal',
    sloganHi: '🌅 मकर संक्रांति की हार्दिक शुभकामनाएं! आपके निवेश में समृद्धि की पतंग हमेशा ऊँचाइयों को छुए। • जय हिंद, जय भारत! 🇮🇳',
    sloganEn: '🌅 Happy Makar Sankranti! May your portfolio soar high like colorful kites of prosperity. • Jai Hind! 🇮🇳',
  },
  {
    dateKey: '01-26',
    dateLabelHi: '26 जनवरी',
    dateLabelEn: '26 Jan',
    icon: '🇮🇳',
    nameHi: 'गणतंत्र दिवस (Republic Day)',
    nameEn: 'Republic Day',
    sloganHi: '🇮🇳 गणतंत्र दिवस की मंगलमय शुभकामनाएं! आइए देश की आर्थिक उन्नति और आत्मनिर्भर भारत में गर्व से भागीदार बनें। • जय हिंद! 🇮🇳',
    sloganEn: '🇮🇳 Happy Republic Day! Let us build a stronger sovereign economic nation together. • Jai Hind! 🇮🇳',
  },
  {
    dateKey: '03-14',
    dateLabelHi: '14 मार्च',
    dateLabelEn: '14 Mar',
    icon: '🔱',
    nameHi: 'महाशिवरात्रि (Maha Shivratri)',
    nameEn: 'Maha Shivratri',
    sloganHi: '🔱 महाशिवरात्रि के पावन पर्व पर भोलेनाथ की कृपा से आपके जीवन में सुख, शांति और वित्तीय स्थिरता बनी रहे। • हर हर महादेव! 🙏',
    sloganEn: '🔱 Happy Maha Shivratri! May Lord Shiva bless you with divine peace, strength and financial abundance. • Har Har Mahadev! 🙏',
  },
  {
    dateKey: '03-25',
    dateLabelHi: '25 मार्च',
    dateLabelEn: '25 Mar',
    icon: '🎨',
    nameHi: 'होली महोत्सव (Holi Festival)',
    nameEn: 'Holi Festival',
    sloganHi: '🎨 रंगों के पावन पर्व होली की अनंत शुभकामनाएं! आपके जीवन और पोर्टफोलियो में सफलता के अनगिनत रंग भरें। • हैप्पी होली! ✨',
    sloganEn: '🎨 Happy Holi! May your life and investments be filled with vibrant colors of joy and compounding profits. • Happy Holi! ✨',
  },
  {
    dateKey: '08-15',
    dateLabelHi: '15 अगस्त',
    dateLabelEn: '15 Aug',
    icon: '🇮🇳',
    nameHi: 'स्वतंत्रता दिवस (Independence Day)',
    nameEn: 'Independence Day',
    sloganHi: '🇮🇳 स्वतंत्रता दिवस की गौरवशाली शुभकामनाएं! वित्तीय स्वतंत्रता की ओर आपका हर कदम अटूट हो। • वंदे मातरम! 🇮🇳',
    sloganEn: '🇮🇳 Happy Independence Day! Empowering your financial independence with sovereign security. • Vande Mataram! 🇮🇳',
  },
  {
    dateKey: '08-27',
    dateLabelHi: '27 अगस्त',
    dateLabelEn: '27 Aug',
    icon: '🦚',
    nameHi: 'श्रीकृष्ण जन्माष्टमी',
    nameEn: 'Shri Krishna Janmashtami',
    sloganHi: '🦚 श्री कृष्ण जन्माष्टमी की हार्दिक शुभकामनाएं! भगवान श्री कृष्ण का आशीर्वाद आपके धन और समृद्धि की रक्षा करे। • जय श्री कृष्ण! 🙏',
    sloganEn: '🦚 Happy Janmashtami! May Lord Krishna bless your wealth with eternal growth and divine protection. • Jai Shri Krishna! 🙏',
  },
  {
    dateKey: '10-02',
    dateLabelHi: '02 अक्टूबर',
    dateLabelEn: '02 Oct',
    icon: '🕊️',
    nameHi: 'गांधी जयंती (Gandhi Jayanti)',
    nameEn: 'Gandhi Jayanti',
    sloganHi: '🕊️ गांधी जयंती के पावन अवसर पर सत्य, अहिंसा और आत्मनिर्भरता के संकल्प को दोहराएँ। • जय भारत! 🇮🇳',
    sloganEn: '🕊️ Happy Gandhi Jayanti! Honoring truth, discipline and self-reliance in every step of wealth creation. 🇮🇳',
  },
  {
    dateKey: '10-20',
    dateLabelHi: '20 अक्टूबर',
    dateLabelEn: '20 Oct',
    icon: '🏹',
    nameHi: 'विजयादशमी / दशहरा',
    nameEn: 'Dussehra / Vijayadashami',
    sloganHi: '🏹 विजयादशमी की हार्दिक शुभकामनाएं! आपके जीवन की सभी वित्तीय बाधाओं और अनिश्चितताओं का आज अंत हो। • जय श्री राम! ✨',
    sloganEn: '🏹 Happy Dussehra! May righteousness triumph over every financial challenge in your life. • Jai Shri Ram! ✨',
  },
  {
    dateKey: '11-01',
    dateLabelHi: '01 नवंबर',
    dateLabelEn: '01 Nov',
    icon: '🪔',
    nameHi: 'दीपावली महापर्व (Diwali)',
    nameEn: 'Diwali Festival',
    sloganHi: '🪔 दीपावली के पावन पर्व पर माँ लक्ष्मी और गणेश जी की कृपा से आपके घर में धन, वैभव और अटूट समृद्धि बरसे। • शुभ दीपावली! 🌟',
    sloganEn: '🪔 Happy Diwali! May Goddess Lakshmi and Lord Ganesha bless your family with boundless wealth and prosperity. • Happy Diwali! 🌟',
  },
  {
    dateKey: '11-03',
    dateLabelHi: '03 नवंबर',
    dateLabelEn: '03 Nov',
    icon: '🪷',
    nameHi: 'गोवर्धन पूजा / भाई दूज',
    nameEn: 'Govardhan Puja / Bhai Dooj',
    sloganHi: '🪷 गोवर्धन पूजा व भाई दूज की हार्दिक शुभकामनाएं! आपका निवेश परिवार की सुरक्षा का सबसे मजबूत स्तंभ बने। 🙏',
    sloganEn: '🪷 Happy Govardhan Puja & Bhai Dooj! May your investments stand rock-solid as a shield for your family. 🙏',
  },
  {
    dateKey: '12-25',
    dateLabelHi: '25 दिसंबर',
    dateLabelEn: '25 Dec',
    icon: '🎄',
    nameHi: 'क्रिसमस दिवस (Christmas)',
    nameEn: 'Christmas Day',
    sloganHi: '🎄 क्रिसमस की हार्दिक शुभकामनाएं! यह पावन पर्व आपके और आपके परिवार के लिए खुशियां और सफलता लेकर आए। • Merry Christmas! 🌟',
    sloganEn: '🎄 Merry Christmas & Season Greetings! May your holidays be filled with joy and financial milestones. 🌟',
  },
  {
    dateKey: '12-31',
    dateLabelHi: '31 दिसंबर',
    dateLabelEn: '31 Dec',
    icon: '🎆',
    nameHi: 'नव वर्ष पूर्वसंध्या (New Year Eve)',
    nameEn: 'New Year Eve',
    sloganHi: '🎆 नव वर्ष की अग्रिम हार्दिक शुभकामनाएं! आने वाला वर्ष आपके सपनों और वित्तीय लक्ष्यों को नई ऊँचाइयों पर ले जाए। • हैप्पी न्यू ईयर! 🎉',
    sloganEn: '🎆 Happy New Year in advance! May the coming year fulfill all your wealth goals and dreams. • Cheers! 🎉',
  },
];

export interface IstTodayInfo {
  ymd: string;      // YYYY-MM-DD
  dateKey: string;  // MM-DD
  dateLabelHi: string;
  dateLabelEn: string;
}

export function getIstTodayInfo(now: Date = new Date()): IstTodayInfo {
  try {
    const ymd = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const [, mm, dd] = ymd.split('-');
    const dateLabelHi = new Intl.DateTimeFormat('hi-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'long',
    }).format(now);
    const dateLabelEn = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    }).format(now);
    if (mm && dd) {
      return { ymd, dateKey: `${mm}-${dd}`, dateLabelHi, dateLabelEn };
    }
  } catch {}
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    ymd: `${yyyy}-${mm}-${dd}`,
    dateKey: `${mm}-${dd}`,
    dateLabelHi: `${dd}-${mm}`,
    dateLabelEn: `${dd}-${mm}`,
  };
}

export function getTodayMmDd(): string {
  return getIstTodayInfo().dateKey;
}

/**
 * Checks if today is a nationwide festival or celebration
 */
export function getTodayFestival(dateKeyOverride?: string): FestivalGreeting | null {
  const key = dateKeyOverride || getTodayMmDd();
  const found = NATIONAL_FESTIVALS.find((f) => f.dateKey === key);
  return found || null;
}

/**
 * Checks if today is the user's birthday (matches YYYY-MM-DD or MM-DD in dateOfBirth)
 */
export function isUserBirthday(user?: UserProfile | null, dateKeyOverride?: string): boolean {
  if (!user || !user.dateOfBirth) return false;
  const todayKey = dateKeyOverride || getTodayMmDd();
  const dob = String(user.dateOfBirth).trim();
  // Match YYYY-MM-DD suffix or MM-DD
  if (dob.length >= 5 && dob.slice(-5) === todayKey) return true;
  if (dob.includes(`-${todayKey}`)) return true;
  return false;
}

export interface ActiveCelebrationItem {
  id: string;
  type: 'FESTIVAL' | 'BIRTHDAY';
  icon: string;
  eyebrow: string;
  title: string;
  slogan: string;
  tickerText: string;
  festival?: FestivalGreeting;
}

/**
 * Returns ALL active celebrations for today (Birthday + Festival if both fall on the same date)
 */
export function getActiveCelebrations(
  user?: UserProfile | null,
  isHi: boolean = true,
  dateKeyOverride?: string
): ActiveCelebrationItem[] {
  const ist = getIstTodayInfo();
  const activeKey = dateKeyOverride || ist.dateKey;
  const dateLabel = isHi ? ist.dateLabelHi : ist.dateLabelEn;
  const results: ActiveCelebrationItem[] = [];

  if (isUserBirthday(user, activeKey)) {
    const userName = user?.name?.trim() || (isHi ? 'प्रिय निवेशक' : 'Valued Investor');
    const title = isHi
      ? `जन्मदिन की हार्दिक शुभकामनाएं, ${userName}!`
      : `Happy Birthday, ${userName}!`;
    const slogan = isHi
      ? `ईश्वर आपको दीर्घायु, उत्तम स्वास्थ्य और असीम धन-समृद्धि प्रदान करे। आपके निवेश हमेशा बुलंदियों को छुएं! • जय हिंद!`
      : `Wishing you a wonderful birthday filled with health, happiness, and soaring investment returns! • Jai Hind!`;
    results.push({
      id: `bday-${activeKey}-${user?.id || 'user'}`,
      type: 'BIRTHDAY',
      icon: '🎂',
      eyebrow: isHi ? `आज आपका विशेष जन्मदिन · ${dateLabel}` : `Your Special Birthday · ${dateLabel}`,
      title,
      slogan,
      tickerText: isHi
        ? `🎂 ${title} · ${slogan} · सादर: GCap प्रबंधन टीम`
        : `🎂 ${title} · ${slogan} · Warm regards: GCap Management Team`,
    });
  }

  const festival = getTodayFestival(activeKey);
  if (festival) {
    const title = isHi
      ? `${festival.nameHi} की हार्दिक शुभकामनाएं!`
      : `Happy ${festival.nameEn}!`;
    const slogan = isHi ? festival.sloganHi : festival.sloganEn;
    results.push({
      id: `fest-${activeKey}-${festival.dateKey}`,
      type: 'FESTIVAL',
      icon: festival.icon,
      eyebrow: isHi ? `विशेष राष्ट्रीय उत्सव · ${dateLabel}` : `Special National Celebration · ${dateLabel}`,
      title,
      slogan,
      tickerText: isHi
        ? `${festival.icon} ${title} · ${slogan} · सादर: GCap प्रबंधन टीम`
        : `${festival.icon} ${title} · ${slogan} · Warm regards: GCap Management Team`,
      festival,
    });
  }

  return results;
}

/**
 * Automatically checks and returns celebratory greeting for user dashboard
 */
export function getActiveCelebrationMessage(
  user?: UserProfile | null,
  isHi: boolean = true
): { title: string; slogan: string; type: 'FESTIVAL' | 'BIRTHDAY'; icon: string } | null {
  const list = getActiveCelebrations(user, isHi);
  if (list.length === 0) return null;
  const first = list[0];
  return {
    title: first.type === 'FESTIVAL' && first.festival
      ? (isHi ? `${first.festival.icon} विशेष उत्सव: ${first.festival.nameHi}` : `${first.festival.icon} Special Celebration: ${first.festival.nameEn}`)
      : `🎂 ${first.title}`,
    slogan: first.slogan,
    type: first.type,
    icon: first.icon,
  };
}

/**
 * Formats WhatsApp greeting alert options for a specific festival or birthday
 */
export function createCelebrationWhatsAppAlert(
  params: {
    type: 'FESTIVAL' | 'BIRTHDAY';
    festival?: FestivalGreeting;
    userName?: string;
    phone?: string;
    isHi?: boolean;
  }
): WhatsAppAlertOptions {
  const { type, festival, userName, phone, isHi = true } = params;
  const profile = getStoredCompanyProfile();
  const companyName = profile.companyName || 'GCap OPC Private Limited';
  const supportPhone = profile.supportPhone || '+91 8603504808';
  const displayName = userName || (isHi ? 'सम्मानित निवेशक' : 'Valued Investor');

  let titleLine = '';
  let sloganLine = '';

  if (type === 'FESTIVAL' && festival) {
    titleLine = isHi ? `${festival.icon} *${festival.nameHi} की हार्दिक शुभकामनाएं!*` : `${festival.icon} *Happy ${festival.nameEn}!*`;
    sloganLine = isHi ? festival.sloganHi : festival.sloganEn;
  } else {
    titleLine = isHi ? `🎂 *जन्मदिन की हार्दिक शुभकामनाएं, ${displayName}!*` : `🎂 *Happy Birthday, ${displayName}!*`;
    sloganLine = isHi
      ? `🎈 ईश्वर आपको दीर्घायु, उत्तम स्वास्थ्य और असीम धन-समृद्धि प्रदान करे। आपके निवेश हमेशा बुलंदियों को छुएं! • जय हिंद! 🇮🇳`
      : `🎈 Wishing you a wonderful birthday filled with health, happiness, and soaring investment returns! • Jai Hind! 🇮🇳`;
  }

  const message = isHi
    ? `*👑 ${companyName} — विशेष शुभकामना संदेश*\n\nप्रिय *${displayName}*,\n\n${titleLine}\n\n${sloganLine}\n\n_सादर शुभकामनाओं सहित,_\n*प्रबंधन टीम (${companyName})*\n📞 हेल्पलाइन: ${supportPhone}`
    : `*👑 ${companyName} — Corporate Greeting*\n\nDear *${displayName}*,\n\n${titleLine}\n\n${sloganLine}\n\n_Warm regards,_\n*Management Team (${companyName})*\n📞 Helpline: ${supportPhone}`;

  return {
    phone,
    message,
    type: 'BROADCAST_NOTICE',
    title: type === 'BIRTHDAY' ? (isHi ? 'जन्मदिन शुभकामना संदेश' : 'Birthday Greeting') : (isHi ? festival?.nameHi || 'उत्सव बधाई' : festival?.nameEn || 'Festival Greeting'),
    recipientName: displayName,
    recipientRole: 'INVESTOR',
    status: 'DISPATCHED',
  };
}

/**
 * Automatically dispatches celebratory WhatsApp greeting to user if celebration is active
 */
export function autoDispatchCelebrationWhatsApp(user?: UserProfile | null, isHi: boolean = true): boolean {
  if (!user || !user.phone) return false;
  const festival = getTodayFestival();
  const birthday = !festival && isUserBirthday(user);
  if (!festival && !birthday) return false;

  const storageKey = `gcap_celeb_dispatched_${user.id}_${new Date().toDateString()}`;
  if (typeof window !== 'undefined' && localStorage.getItem(storageKey)) {
    return false; // Already sent today
  }

  const alertOpts = createCelebrationWhatsAppAlert({
    type: festival ? 'FESTIVAL' : 'BIRTHDAY',
    festival: festival || undefined,
    userName: user.name,
    phone: user.phone,
    isHi,
  });

  const success = sendWhatsAppAlert(alertOpts);
  if (success && typeof window !== 'undefined') {
    localStorage.setItem(storageKey, 'true');
  }
  return success;
}
