import { jsPDF } from 'jspdf';
import {
  AppRules,
  CompanyProfile,
  CompanyTreasury,
  InvestmentPlan,
  Language,
  LiveInterfaceConfig,
} from '../types';
import { computeFixedDepositReturn, FD_TENURE_TIERS } from './cycleTiming';
import { PRIMARY_COMPANY_LOGO } from './logoAssets';

export interface GenerateEbookPdfParams {
  companyProfile: CompanyProfile;
  plans: InvestmentPlan[];
  rules: AppRules;
  liveConfig?: LiveInterfaceConfig | null;
  treasury?: CompanyTreasury | null;
  language: Language;
  publicWebsiteMode?: boolean;
  onProgress?: (percent: number, stageLabel: string) => void;
}

const PAGE_W = 1240; // A4 @ 150 DPI
const PAGE_H = 1754;
const MARGIN_X = 88;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const COLORS = {
  paper: '#FBF9F5',
  paperWarm: '#F4F0E8',
  paperAccent: '#EFE8D8',
  ink: '#1C1917',
  inkMuted: '#57534E',
  inkFaint: '#78716C',
  navy: '#0F172A',
  navySoft: '#1E293B',
  gold: '#B45309',
  goldLight: '#D97706',
  emerald: '#047857',
  rule: '#D6D0C4',
  ruleStrong: '#A8A29E',
  white: '#FFFFFF',
};

const FONT_SERIF = '"Playfair Display", Georgia, "Times New Roman", serif';
const FONT_SANS = '"Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';

function fmtInr(val: number | undefined | null): string {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function fmtDateTime(iso?: string): string {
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

async function loadImageSafe(srcList: string[]): Promise<HTMLImageElement | null> {
  for (const src of srcList) {
    if (!src) continue;
    const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 2500);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = src;
    });
    if (loaded) return loaded;
  }
  return null;
}

function createPageCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle archival outer margin hairline frame
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 44, PAGE_W - 88, PAGE_H - 88);
  return [canvas, ctx];
}

function drawTextWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawRunningHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  companyName: string,
  chapterLabel: string,
  pageNum: number,
  totalPages: number,
  revisionStamp: string,
  isHi: boolean
) {
  // Running top editorial header
  ctx.fillStyle = COLORS.inkFaint;
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(companyName.toUpperCase(), MARGIN_X, 82);
  ctx.textAlign = 'right';
  ctx.fillText(chapterLabel, PAGE_W - MARGIN_X, 82);

  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 98);
  ctx.lineTo(PAGE_W - MARGIN_X, 98);
  ctx.stroke();

  // Running bottom editorial footer
  ctx.strokeStyle = COLORS.rule;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, PAGE_H - 106);
  ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 106);
  ctx.stroke();

  ctx.fillStyle = COLORS.inkFaint;
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    isHi ? `लाइव कॉरपोरेट संस्करण • अपडेट: ${revisionStamp}` : `Live Corporate Edition • Synced: ${revisionStamp}`,
    MARGIN_X,
    PAGE_H - 72
  );
  ctx.textAlign = 'right';
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.inkMuted;
  ctx.fillText(`${pageNum} / ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 72);
  ctx.textAlign = 'left';
}

function drawChapterHeading(
  ctx: CanvasRenderingContext2D,
  num: string,
  title: string,
  subtitle: string,
  startY: number
): number {
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillText(`CHAPTER ${num}`, MARGIN_X, startY);

  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 42px ${FONT_SERIF}`;
  const afterTitle = drawTextWrapped(ctx, title, MARGIN_X, startY + 46, CONTENT_W, 50);

  ctx.fillStyle = COLORS.inkMuted;
  ctx.font = `400 22px ${FONT_SANS}`;
  const afterSub = drawTextWrapped(ctx, subtitle, MARGIN_X, afterTitle + 4, CONTENT_W, 30);

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, afterSub + 10);
  ctx.lineTo(PAGE_W - MARGIN_X, afterSub + 10);
  ctx.stroke();

  return afterSub + 42;
}

function drawKeyValueGrid(
  ctx: CanvasRenderingContext2D,
  rows: Array<{ label: string; value: string; mono?: boolean }>,
  startY: number,
  cols: 2 = 2
): number {
  const gap = 28;
  const colW = (CONTENT_W - gap) / cols;
  let curY = startY;
  const rowH = 74;

  for (let i = 0; i < rows.length; i += cols) {
    for (let c = 0; c < cols; c++) {
      const item = rows[i + c];
      if (!item) continue;
      const x = MARGIN_X + c * (colW + gap);

      ctx.fillStyle = COLORS.inkFaint;
      ctx.font = `700 16px ${FONT_SANS}`;
      ctx.fillText(item.label.toUpperCase(), x, curY);

      ctx.fillStyle = COLORS.ink;
      ctx.font = item.mono ? `700 21px ${FONT_MONO}` : `600 21px ${FONT_SANS}`;
      const textVal = item.value || '—';
      const clipped = textVal.length > 48 ? textVal.slice(0, 45) + '...' : textVal;
      ctx.fillText(clipped, x, curY + 30);

      ctx.strokeStyle = COLORS.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, curY + 50);
      ctx.lineTo(x + colW, curY + 50);
      ctx.stroke();
    }
    curY += rowH;
  }
  return curY + 12;
}

function drawCorporateSealOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  companyName: string,
  cin: string,
  directorFirst: string
) {
  ctx.save();
  ctx.strokeStyle = '#312E81';
  ctx.fillStyle = '#312E81';

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `800 18px ${FONT_SANS}`;
  ctx.fillText('GCAP', cx, cy - 12);
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.fillText('CORPORATE SEAL', cx, cy + 12);
  ctx.font = `600 10px ${FONT_MONO}`;
  ctx.fillText(cin.slice(0, 21), cx, cy + 28);

  // Top label inside rim
  ctx.font = `700 10px ${FONT_SANS}`;
  ctx.fillText(companyName.toUpperCase().slice(0, 26), cx, cy - radius + 24);
  ctx.fillText('OFFICIAL REGISTERED SEAL', cx, cy + radius - 16);

  // Diagonal signature
  ctx.translate(cx, cy);
  ctx.rotate(-0.2);
  ctx.font = `italic 700 22px ${FONT_SERIF}`;
  ctx.fillStyle = 'rgba(49, 46, 129, 0.85)';
  ctx.fillText(directorFirst, 0, 6);
  ctx.restore();
  ctx.textAlign = 'left';
}

export async function generateGCapEbookPdf({
  companyProfile,
  plans,
  rules,
  liveConfig,
  language,
  publicWebsiteMode = false,
  onProgress,
}: GenerateEbookPdfParams): Promise<void> {
  const isHi = language === 'hi';
  const totalPages = 5;

  const companyName = companyProfile.companyName || 'GCap OPC Private Limited';
  const companyNameHi = companyProfile.companyNameHi || 'जीकैप (ओपीसी) प्राइवेट लिमिटेड';
  const cin = companyProfile.cin || 'U66190BR2026OPC088307';
  const dipp = companyProfile.dippNumber || companyProfile.startupIndiaCertNumber || 'DIPP285976';
  const director = companyProfile.authorizedSignatory || 'Amit Kumar';
  const revisionStamp = fmtDateTime(companyProfile.lastUpdated || rules.lastUpdated);

  onProgress?.(10, isHi ? 'कवर पेज तैयार हो रहा है...' : 'Rendering Cover Page...');
  const logoImg = await loadImageSafe([
    PRIMARY_COMPANY_LOGO,
    '/assets/images/gcap_official_logo.png',
    '/assets/images/logo.jpg',
    '/logo.png',
  ]);

  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });

  // =========================================================================
  // PAGE 1: COVER & EXECUTIVE FOREWORD
  // =========================================================================
  {
    const [canvas, ctx] = createPageCanvas();

    // Deep Navy Archival Masthead Band
    ctx.fillStyle = COLORS.navy;
    ctx.fillRect(44, 44, PAGE_W - 88, 560);

    // Subtle gold top & bottom rule inside cover masthead
    ctx.fillStyle = COLORS.goldLight;
    ctx.fillRect(44, 44, PAGE_W - 88, 10);
    ctx.fillRect(44, 598, PAGE_W - 88, 6);

    // Logo frame
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(MARGIN_X, 110, 124, 124, 18);
      ctx.clip();
      ctx.drawImage(logoImg, MARGIN_X, 110, 124, 124);
      ctx.restore();
      ctx.strokeStyle = COLORS.goldLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(MARGIN_X, 110, 124, 124, 18);
      ctx.stroke();
    }

    const titleX = logoImg ? MARGIN_X + 156 : MARGIN_X;
    ctx.fillStyle = '#FCD34D';
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillText(
      isHi ? 'आधिकारिक कॉरपोरेट प्रोस्पेक्टस एवं ई-बुक' : 'OFFICIAL CORPORATE PROSPECTUS & E-BOOK',
      titleX,
      142
    );

    ctx.fillStyle = COLORS.white;
    ctx.font = `800 50px ${FONT_SERIF}`;
    ctx.fillText(isHi ? companyNameHi : companyName, titleX, 206);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `500 22px ${FONT_SANS}`;
    ctx.fillText(
      isHi
        ? companyProfile.taglineHi || 'संपत्ति और धन प्रबंधन प्रणाली'
        : companyProfile.tagline || 'ASSETS & WEALTH MANAGEMENT SYSTEM',
      titleX,
      248
    );

    // Statutory Masthead Strip
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 310);
    ctx.lineTo(PAGE_W - MARGIN_X, 310);
    ctx.stroke();

    const mastMetrics = [
      { k: 'CIN (MCA GOVT OF INDIA)', v: cin },
      { k: 'STARTUP INDIA (DPIIT)', v: dipp },
      { k: 'DIRECTOR & SIGNATORY', v: `${director} (${companyProfile.signatoryDin || 'DIN: 11964641'})` },
    ];
    mastMetrics.forEach((m, idx) => {
      const mx = MARGIN_X + idx * 365;
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.fillText(m.k, mx, 355);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillText(m.v, mx, 392);
    });

    // Edition & Auto-sync callout strip
    ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
    ctx.fillRect(MARGIN_X, 455, CONTENT_W, 92);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, 455, CONTENT_W, 92);

    ctx.fillStyle = '#FDE68A';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillText(
      isHi
        ? `लाइव ऑटो-अपडेटेड संस्करण  •  संस्करण: ${liveConfig?.appVersion || 'v2.5-LIVE'}  •  अंतिम सिंक: ${revisionStamp}`
        : `LIVE AUTO-SYNCHRONIZED EDITION  •  VERSION: ${liveConfig?.appVersion || 'v2.5-LIVE'}  •  SYNCED: ${revisionStamp}`,
      MARGIN_X + 24,
      495
    );
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `400 17px ${FONT_SANS}`;
    ctx.fillText(
      isHi
        ? 'इस दस्तावेज़ में सभी निवेश योजनाएँ, ब्याज दरें, बैंक विवरण और नियम कंपनी सिस्टम के वर्तमान लाइव डेटा से स्वतः अपडेट हैं।'
        : 'All investment schemes, interest schedules, banking details, and compliance policies reflect live system configuration.',
      MARGIN_X + 24,
      526
    );

    // Executive Letter below masthead
    let y = 675;
    ctx.fillStyle = COLORS.gold;
    ctx.font = `700 19px ${FONT_MONO}`;
    ctx.fillText(isHi ? 'प्रबंध निदेशक का संदेश' : 'EXECUTIVE LETTER FROM THE DIRECTOR', MARGIN_X, y);
    y += 42;

    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 34px ${FONT_SERIF}`;
    ctx.fillText(
      isHi
        ? 'पारदर्शिता, पूंजी सुरक्षा और अनुशासित संपत्ति निर्माण'
        : 'Transparency, Capital Protection & Disciplined Wealth Creation',
      MARGIN_X,
      y
    );
    y += 46;

    // Hairline Pull Quote
    ctx.strokeStyle = COLORS.ruleStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y);
    ctx.lineTo(PAGE_W - MARGIN_X, y);
    ctx.stroke();
    y += 38;

    ctx.fillStyle = COLORS.ink;
    ctx.font = `italic 600 24px ${FONT_SERIF}`;
    y = drawTextWrapped(
      ctx,
      isHi
        ? '"प्रत्येक निवेशक को स्पष्ट नियम, लिखित अनुबंध, सुरक्षित बैंकिंग और समयबद्ध रिटर्न का पूरा अधिकार है — यही GCap की नींव है।"'
        : '"Every investor deserves written legal clarity, safeguarded banking channels, and predictable settlement schedules — that is the foundation of GCap."',
      MARGIN_X,
      y,
      CONTENT_W,
      36
    );

    ctx.strokeStyle = COLORS.ruleStrong;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + 10);
    ctx.lineTo(PAGE_W - MARGIN_X, y + 10);
    ctx.stroke();
    y += 54;

    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = `400 22px ${FONT_SANS}`;
    const letter1 = isHi
      ? `${companyNameHi} (${companyName}) भारत सरकार के कॉरपोरेट कार्य मंत्रालय (MCA) में पंजीकृत (CIN: ${cin}) तथा DPIIT Startup India (${dipp}) द्वारा मान्यता प्राप्त एक आधुनिक वित्तीय प्रौद्योगिकी संस्थान है। यह आधिकारिक ई-बुक निवेशकों, सलाहकारों और ऑडिटर्स के लिए कंपनी की संपूर्ण रूपरेखा प्रस्तुत करती है।`
      : `${companyName} is a legally incorporated financial technology institution registered under the Ministry of Corporate Affairs, Government of India (CIN: ${cin}), and recognized under DPIIT Startup India (${dipp}). This corporate prospectus serves as the authoritative guide for investors, partners, and compliance verification.`;
    y = drawTextWrapped(ctx, letter1, MARGIN_X, y, CONTENT_W, 34);
    y += 28;

    // Table of Contents Summary Box
    ctx.fillStyle = COLORS.paperWarm;
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 330);
    ctx.strokeStyle = COLORS.rule;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 330);

    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 22px ${FONT_SERIF}`;
    ctx.fillText(isHi ? 'पुस्तक अनुक्रमणिका (Table of Contents)' : 'Prospectus Index (Table of Contents)', MARGIN_X + 28, y + 46);

    const tocItems = isHi
      ? [
          ['अध्याय 01–02', 'कंपनी परिचय, वैधानिक पंजीकरण (MCA/PAN/TAN) व DPIIT Startup India', 'पृष्ठ 02'],
          ['अध्याय 03', 'सभी लाइव निवेश योजनाएँ (641D, 365D रॉयल्टी, 1-साल RD व 1–5 साल FD)', 'पृष्ठ 03'],
          ['अध्याय 04', publicWebsiteMode ? 'G-Points प्रणाली, आधिकारिक बैंक, निकासी व TDS नियम' : 'G-Points प्रणाली, आधिकारिक बैंक, 6-घंटे चक्र, निकासी व TDS नियम', 'पृष्ठ 04'],
          ['अध्याय 05', 'निवेशक संचालन प्रक्रिया (SOP), सुरक्षा गाइड, सहायता व आधिकारिक मुहर', 'पृष्ठ 05'],
        ]
      : [
          ['Chapters 01–02', 'Corporate Identity, MCA Statutory Profile & DPIIT Startup India', 'Page 02'],
          ['Chapter 03', 'Live Investment Portfolio (641D, 365D Royalty, 1Y RD & 1–5Y FD)', 'Page 03'],
          ['Chapter 04', 'G-Points Economy, Axis Bank Channels, Payout Slabs & Tax Policy', 'Page 04'],
          ['Chapter 05', 'End-to-End Investor SOP, Support Contacts & Corporate Seal', 'Page 05'],
        ];

    tocItems.forEach((row, idx) => {
      const ry = y + 98 + idx * 54;
      ctx.fillStyle = COLORS.gold;
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillText(row[0], MARGIN_X + 28, ry);
      ctx.fillStyle = COLORS.ink;
      ctx.font = `600 19px ${FONT_SANS}`;
      ctx.fillText(row[1], MARGIN_X + 205, ry);
      ctx.fillStyle = COLORS.inkFaint;
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(row[2], PAGE_W - MARGIN_X - 28, ry);
      ctx.textAlign = 'left';
    });

    // Cover Footer
    ctx.fillStyle = COLORS.inkFaint;
    ctx.font = `500 17px ${FONT_SANS}`;
    ctx.fillText(`${companyProfile.registeredAddress || 'Sasaram, Bihar - 821113'}`, MARGIN_X, PAGE_H - 72);
    ctx.textAlign = 'right';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(`1 / ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 72);
    ctx.textAlign = 'left';

    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }

  // =========================================================================
  // PAGE 2: CHAPTERS 01 & 02 - CORPORATE IDENTITY & DPIIT STARTUP INDIA
  // =========================================================================
  onProgress?.(30, isHi ? 'अध्याय 01-02 रेंडर हो रहा है...' : 'Rendering Corporate Identity...');
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderAndFooter(
      ctx,
      companyName,
      isHi ? '01. कॉरपोरेट पहचान एवं वैधानिक मान्यता' : '01. Corporate Profile & Governance',
      2,
      totalPages,
      revisionStamp,
      isHi
    );

    let y = drawChapterHeading(
      ctx,
      '01',
      isHi ? 'कॉरपोरेट पहचान एवं वैधानिक पंजीकरण' : 'Corporate Identity & Statutory Credentials',
      isHi
        ? 'रजिस्ट्रार ऑफ कंपनीज (ROC), आयकर विभाग एवं कॉरपोरेट प्रशासन विवरण'
        : 'Verified Registrar of Companies (ROC), Tax Authority, and Governance Registry',
      152
    );

    y = drawKeyValueGrid(
      ctx,
      [
        { label: isHi ? 'आधिकारिक कंपनी नाम' : 'Registered Legal Name', value: companyName },
        { label: isHi ? 'हिंदी नाम' : 'Hindi Nomenclature', value: companyNameHi },
        { label: isHi ? 'CIN नंबर (MCA)' : 'Corporate ID (CIN)', value: cin, mono: true },
        { label: isHi ? 'कंपनी PAN नंबर' : 'Corporate PAN', value: companyProfile.pan || 'AANCG4365Q', mono: true },
        { label: isHi ? 'TAN नंबर (TDS)' : 'Tax Deduction TAN', value: companyProfile.tan || 'PTNG16977C', mono: true },
        { label: isHi ? 'GSTIN नंबर' : 'GSTIN Registration', value: companyProfile.gstin || '10AANCG4365Q1Z5', mono: true },
        { label: isHi ? 'स्टार्टअप इंडिया (DPIIT)' : 'Startup India Reg', value: companyProfile.dippNumber || 'DIPP285976', mono: true },
        { label: isHi ? 'स्थापना दिनांक' : 'Incorporation Date', value: companyProfile.incorporationDate || '2026-09-23', mono: true },
        { label: isHi ? 'ROC क्षेत्राधिकार' : 'ROC Jurisdiction', value: companyProfile.rocJurisdiction || 'ROC Patna, Bihar' },
        { label: isHi ? 'MSME उद्यम पंजीकरण' : 'MSME Udyam Reg', value: companyProfile.msmeRegistrationNumber || 'UDYAM-BR-00-0883070', mono: true },
        { label: isHi ? 'अधिकृत पूंजी (Authorized)' : 'Authorized Capital', value: (companyProfile.authorizedCapital && !/55\s*,?\s*00|55\s*(crore|cr|करोड़|lakh|लाख)/i.test(companyProfile.authorizedCapital) ? companyProfile.authorizedCapital : '₹10,00,000'), mono: true },
        { label: isHi ? 'प्रदत्त पूंजी (Paid-Up)' : 'Paid-Up Capital', value: companyProfile.paidUpCapital || '₹1,00,000', mono: true },
        { label: isHi ? 'प्रबंध निदेशक' : 'Director & Signatory', value: `${director} (${companyProfile.signatoryDin || 'DIN: 11964641'})` },
        { label: isHi ? 'कंपनी श्रेणी' : 'Entity Classification', value: companyProfile.companyType || 'One Person Private Limited' },
      ],
      y
    );

    // Address box
    ctx.fillStyle = COLORS.paperWarm;
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 118);
    ctx.strokeStyle = COLORS.rule;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 118);
    ctx.fillStyle = COLORS.gold;
    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.fillText(isHi ? 'पंजीकृत एवं कॉरपोरेट कार्यालय का पता' : 'REGISTERED & CORPORATE OFFICE ADDRESS', MARGIN_X + 24, y + 34);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `600 20px ${FONT_SANS}`;
    drawTextWrapped(
      ctx,
      companyProfile.registeredAddress || 'Khari, Babhangawa, Shree Nagur, Sasaram, Bihar - 821113',
      MARGIN_X + 24,
      y + 68,
      CONTENT_W - 48,
      28
    );
    y += 160;

    // Chapter 02: DPIIT Startup India
    y = drawChapterHeading(
      ctx,
      '02',
      isHi ? 'DPIIT Startup India मान्यता एवं पूंजी सुरक्षा' : 'DPIIT Startup India Recognition & Capital Protection',
      isHi
        ? 'वाणिज्य एवं उद्योग मंत्रालय, भारत सरकार द्वारा प्रमाणित स्टार्टअप दर्जा'
        : 'Department for Promotion of Industry and Internal Trade (Govt. of India) Certified Startup',
      y
    );

    y = drawKeyValueGrid(
      ctx,
      [
        { label: isHi ? 'DPIIT प्रमाणपत्र संख्या' : 'DPIIT Recognition Number', value: dipp, mono: true },
        { label: isHi ? 'मान्यता जारी दिनांक' : 'Certificate Issue Date', value: companyProfile.startupIndiaCertIssueDate || '30-09-2026', mono: true },
        { label: isHi ? 'मान्यता वैधता (Valid Upto)' : 'Valid Upto', value: companyProfile.startupIndiaCertValidUpto || '22-09-2036', mono: true },
        { label: isHi ? 'उद्योग व क्षेत्र' : 'Industry & Sector', value: `${companyProfile.industry || 'Finance Technology'} • ${companyProfile.sector || 'Business Finance'}` },
      ],
      y
    );

    ctx.fillStyle = COLORS.paperAccent;
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 175);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 175);

    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 22px ${FONT_SERIF}`;
    ctx.fillText(
      isHi ? '100% मूलधन सुरक्षा एवं डिजिटल लेजर गारंटी' : '100% Principal Protection & Digital Ledger Guarantee',
      MARGIN_X + 24,
      y + 42
    );
    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = `400 19px ${FONT_SANS}`;
    drawTextWrapped(
      ctx,
      isHi
        ? `GCap की नीति के अनुसार सभी योजनाओं में निवेशक का 100% मूलधन (Principal) पूर्णतः सुरक्षित रहता है (${rules.capitalReturnPolicyLabelHi})। प्रत्येक जमा और निकासी के लिए 12-अंकीय UTR ट्रैकिंग, डिजिटल भुगतान वाउचर (Payment Voucher) तथा परिपक्वता पर आधिकारिक हस्ताक्षरित प्रमाणपत्र जारी किया जाता है।`
        : `Under GCap governance policy (${rules.capitalReturnPolicyLabel}), investor principal remains 100% protected through maturity. Every deposit and payout carries 12-digit UTR verification, itemized payment vouchers, and a signed digital Maturity Certificate upon completion.`,
      MARGIN_X + 24,
      y + 78,
      CONTENT_W - 48,
      28
    );

    pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }

  // =========================================================================
  // PAGE 3: CHAPTER 03 - INVESTMENT PLANS & LIVE RETURNS CATALOG
  // =========================================================================
  onProgress?.(52, isHi ? 'अध्याय 03: सभी निवेश योजनाएँ...' : 'Rendering Live Investment Plans...');
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderAndFooter(
      ctx,
      companyName,
      isHi ? '03. सक्रिय निवेश योजनाएँ एवं रिटर्न अनुसूची' : '03. Investment Schemes & Return Schedules',
      3,
      totalPages,
      revisionStamp,
      isHi
    );

    let y = drawChapterHeading(
      ctx,
      '03',
      isHi ? 'निवेश योजना पोर्टफोलियो (लाइव सिंक)' : 'Live Portfolio of Investment Schemes',
      isHi
        ? 'कंपनी की सभी सक्रिय योजनाओं की वर्तमान दरें, अवधि, सीमाएं और उदाहरण रिटर्न'
        : 'Current live rates, minimum/maximum limits, payout schedules, and verified return illustrations',
      152
    );

    const shortRate = rules.shortTerm6hRate ?? 0.041;
    const longRate = rules.longTerm6hRate ?? 0.033;

    // Render every plan dynamically from live `plans`
    plans.slice(0, 5).forEach((plan, idx) => {
      const boxH = 198;
      ctx.fillStyle = idx % 2 === 0 ? COLORS.paperWarm : COLORS.white;
      ctx.fillRect(MARGIN_X, y, CONTENT_W, boxH);
      ctx.strokeStyle = COLORS.rule;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, boxH);

      ctx.fillStyle = COLORS.gold;
      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.fillText(`PLAN 0${idx + 1} • ${plan.id.toUpperCase()}`, MARGIN_X + 22, y + 32);

      ctx.fillStyle = COLORS.ink;
      ctx.font = `700 24px ${FONT_SERIF}`;
      ctx.fillText(isHi ? plan.nameHi : plan.name, MARGIN_X + 22, y + 66);

      // Right-aligned rate badge text (plain editorial typography, no pill clutter)
      let rateSummary = `${plan.dailyRoiPercent}%`;
      if (plan.id === 'short-term') {
        rateSummary = publicWebsiteMode
          ? (isHi ? '641-दिन परिपक्वता लाभ' : '641-Day Maturity Yield')
          : isHi
          ? `${shortRate.toFixed(3)}% / 6h (${(shortRate * 4).toFixed(3)}%/दिन)`
          : `${shortRate.toFixed(3)}% / 6h (${(shortRate * 4).toFixed(3)}%/day)`;
      } else if (plan.id === 'long-term') {
        rateSummary = publicWebsiteMode
          ? (isHi ? '365D टर्म + रॉयल्टी' : '365D Term + Royalty')
          : isHi
          ? `${longRate.toFixed(3)}% / 6h + रॉयल्टी`
          : `${longRate.toFixed(3)}% / 6h + Royalty`;
      } else if (plan.id === 'daily-deposit') {
        rateSummary = isHi ? `${plan.dailyRoiPercent}% वार्षिक RD` : `${plan.dailyRoiPercent}% p.a. RD`;
      } else if (plan.id === 'fixed-deposit') {
        rateSummary = isHi ? `6.9% – 7.5% वार्षिक FD` : `6.9% – 7.5% p.a. FD`;
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.emerald;
      ctx.font = `700 20px ${FONT_MONO}`;
      ctx.fillText(rateSummary, PAGE_W - MARGIN_X - 22, y + 64);
      ctx.textAlign = 'left';

      // Meta line: Duration | Min - Max | Payout
      const maxStr = plan.maxAmount >= 500000000 ? (isHi ? 'असीमित (Unlimited)' : 'Unlimited') : fmtInr(plan.maxAmount);
      ctx.fillStyle = COLORS.inkMuted;
      ctx.font = `700 17px ${FONT_MONO}`;
      ctx.fillText(
        `${isHi ? 'अवधि' : 'Tenure'}: ${plan.durationDays} ${isHi ? 'दिन' : 'Days'}   |   ${isHi ? 'सीमा' : 'Range'}: ${fmtInr(plan.minAmount)} – ${maxStr}   |   ${isHi ? 'भुगतान' : 'Payout'}: ${isHi ? plan.payoutFrequencyHi : plan.payoutFrequency}`,
        MARGIN_X + 22,
        y + 100
      );

      ctx.fillStyle = COLORS.inkMuted;
      ctx.font = `400 18px ${FONT_SANS}`;
      drawTextWrapped(
        ctx,
        isHi ? plan.descriptionHi : plan.description,
        MARGIN_X + 22,
        y + 132,
        CONTENT_W - 44,
        25
      );

      y += boxH + 18;
    });

    // Live Tier Table for Fixed Deposit (1Y - 5Y) & RD Illustration
    y += 6;
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 23px ${FONT_SERIF}`;
    ctx.fillText(
      publicWebsiteMode
        ? isHi
          ? 'FD ब्याज दर तालिका (₹1,00,000 पर उदाहरण) एवं नियमित बचत (RD) नियम'
          : 'Fixed Deposit Interest Tiers (₹1,00,000 Example) & Regular RD Rule'
        : isHi
        ? 'FD ब्याज दर तालिका (₹1,00,000 पर उदाहरण) एवं दैनिक जमा (RD) नियम'
        : 'Fixed Deposit Interest Tiers (₹1,00,000 Example) & Daily RD Rule',
      MARGIN_X,
      y
    );
    y += 22;

    // Table Header
    ctx.fillStyle = COLORS.navy;
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 44);
    ctx.fillStyle = COLORS.white;
    ctx.font = `700 16px ${FONT_MONO}`;
    const colsX = [MARGIN_X + 20, MARGIN_X + 250, MARGIN_X + 460, MARGIN_X + 710, MARGIN_X + 940];
    ctx.fillText(isHi ? 'अवधि (Tenure)' : 'TENURE', colsX[0], y + 28);
    ctx.fillText(isHi ? 'वार्षिक दर' : 'RATE (P.A.)', colsX[1], y + 28);
    ctx.fillText(isHi ? 'निवेश राशि' : 'PRINCIPAL', colsX[2], y + 28);
    ctx.fillText(isHi ? 'अनुमानित लाभ' : 'EST. PROFIT', colsX[3], y + 28);
    ctx.fillText(isHi ? 'परिपक्वता राशि' : 'MATURITY', colsX[4], y + 28);
    y += 44;

    FD_TENURE_TIERS.forEach((tier, idx) => {
      const calc = computeFixedDepositReturn(100000, tier.days, tier.rate);
      ctx.fillStyle = idx % 2 === 0 ? COLORS.paperWarm : COLORS.white;
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 46);
      ctx.strokeStyle = COLORS.rule;
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, 46);

      ctx.fillStyle = COLORS.ink;
      ctx.font = `700 18px ${FONT_SANS}`;
      ctx.fillText(isHi ? `${tier.labelHi} (${tier.days} दिन)` : `${tier.labelEn} (${tier.days}d)`, colsX[0], y + 30);

      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillStyle = tier.isRecommended ? COLORS.emerald : COLORS.ink;
      ctx.fillText(`${tier.rate.toFixed(1)}% p.a.`, colsX[1], y + 30);
      ctx.fillStyle = COLORS.ink;
      ctx.fillText('₹1,00,000', colsX[2], y + 30);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText(`+${fmtInr(calc.totalProfit)}`, colsX[3], y + 30);
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(fmtInr(calc.maturityAmount), colsX[4], y + 30);
      y += 46;
    });

    // RD Summary note underneath
    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = `600 18px ${FONT_SANS}`;
    ctx.fillText(
      publicWebsiteMode
        ? isHi
          ? '• नियमित बचत (RD): ₹1,500/माह किस्त • 1 साल (12 माह) जमा = ₹18,000 → परिपक्वता ~₹18,650 (+₹650 लाभ)'
          : '• Regular Savings (RD): ₹1,500/month installment • 1 Year (12M) deposit = ₹18,000 → Maturity ~₹18,650 (+₹650 gain)'
        : isHi
        ? '• दैनिक जमा (RD): रोज़ ₹50 जमा = ₹1,500/माह किस्त • 1 साल (360 दिन) जमा = ₹18,000 → परिपक्वता ~₹18,650 (+₹650 लाभ)'
        : '• Daily Deposit (RD): ₹50/day = ₹1,500/month installment • 1 Year (360d) deposit = ₹18,000 → Maturity ~₹18,650 (+₹650 gain)',
      MARGIN_X,
      y + 34
    );

    pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }

  // =========================================================================
  // PAGE 4: CHAPTER 04 - G-POINTS, BANKING, PAYOUT SLABS & TAX RULES
  // =========================================================================
  onProgress?.(74, isHi ? 'अध्याय 04: बैंकिंग, जीपी एवं नियम...' : 'Rendering Banking & Payout Rules...');
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderAndFooter(
      ctx,
      companyName,
      isHi ? '04. बैंकिंग, G-Points व निकासी नीति' : '04. Banking, G-Points & Payout Policy',
      4,
      totalPages,
      revisionStamp,
      isHi
    );

    let y = drawChapterHeading(
      ctx,
      '04',
      isHi ? 'G-Points अर्थव्यवस्था, बैंकिंग एवं निकासी नियम' : 'G-Points Economy, Official Banking & Payout Mechanics',
      publicWebsiteMode
        ? isHi
          ? 'वॉलेट स्वैप दर, सत्यापित बैंक खाता, निकासी विंडो और सरकारी टैक्स संरचना'
          : 'Live GP conversion rate, company bank/UPI channels, payout windows, and tax rules'
        : isHi
        ? 'वॉलेट स्वैप दर, सत्यापित बैंक खाता, 6-घंटे के चक्र स्लैब और सरकारी टैक्स संरचना'
        : 'Live GP conversion rate, company bank/UPI channels, fixed IST slabs, and withdrawal deductions',
      152
    );

    const bankName = companyProfile.bankName || rules.companyBankName || 'Axis Bank Ltd.';
    const bankAcc = companyProfile.bankAccountNumber || rules.companyBankAccountNumber || '924010008662307';
    const bankIfsc = companyProfile.bankIfsc || rules.companyBankIfsc || 'UTIB0001219';
    const bankHolder = companyProfile.companyBankAccountHolder || rules.companyBankAccountHolder || companyName;
    const upiId = companyProfile.companyUpiId || rules.companyUpiId || '8603504808@axisbank';

    y = drawKeyValueGrid(
      ctx,
      [
        { label: isHi ? 'GP रूपांतरण दर (Swap Rate)' : 'Live GP Conversion Rate', value: `1 CP = ${(rules.gpRatePerRupee ?? 0.98).toFixed(2)} GP`, mono: true },
        { label: isHi ? 'आधिकारिक बैंक' : 'Official Company Bank', value: `${bankName} (${companyProfile.bankBranch || 'Commercial Branch'})` },
        { label: isHi ? 'बैंक खाता संख्या' : 'Bank Account Number', value: bankAcc, mono: true },
        { label: isHi ? 'IFSC कोड' : 'IFSC Code', value: bankIfsc, mono: true },
        { label: isHi ? 'खाताधारक नाम' : 'Beneficiary Account Name', value: bankHolder },
        { label: isHi ? 'आधिकारिक कंपनी UPI ID' : 'Verified Company UPI ID', value: upiId, mono: true },
        { label: isHi ? 'न्यूनतम जमा (Min Deposit)' : 'Minimum Deposit Limit', value: fmtInr(rules.minDeposit || 10000), mono: true },
        { label: publicWebsiteMode ? (isHi ? 'न्यूनतम / अधिकतम निकासी' : 'Withdrawal Limits') : (isHi ? 'न्यूनतम / दैनिक निकासी' : 'Withdrawal Limits'), value: publicWebsiteMode ? `${fmtInr(rules.minWithdrawal || 500)} – ${fmtInr(rules.maxWithdrawalPerDay || 5000000)}` : `${fmtInr(rules.minWithdrawal || 500)} – ${fmtInr(rules.maxWithdrawalPerDay || 5000000)}/day`, mono: true },
        { label: isHi ? 'सरकारी TDS कटौती' : 'Government TDS Rate', value: `${rules.tdsPercent ?? 5}% (ITR Refundable)`, mono: true },
        { label: isHi ? 'एडमिन व निकासी शुल्क' : 'Admin & Withdrawal Charges', value: `Admin: ${rules.adminFeePercent ?? 0.02}% • Withdraw Fee: ${rules.withdrawalFeePercent ?? 0}%`, mono: true },
      ],
      y
    );

    if (!publicWebsiteMode) {
      // 4 Fixed Cycle Slabs Card
      ctx.fillStyle = COLORS.paperWarm;
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 175);
      ctx.strokeStyle = COLORS.rule;
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, 175);

      ctx.fillStyle = COLORS.gold;
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.fillText(
        isHi ? 'वैश्विक 6-घंटे फिक्स्ड टाइम स्लैब (IST)' : 'SYNCHRONIZED 6-HOUR PAYOUT SLABS (IST)',
        MARGIN_X + 24,
        y + 38
      );

      const slabs = ['02:00 AM IST', '08:00 AM IST', '02:00 PM IST', '08:00 PM IST'];
      slabs.forEach((slab, idx) => {
        const sx = MARGIN_X + 24 + idx * 258;
        ctx.fillStyle = COLORS.white;
        ctx.fillRect(sx, y + 60, 236, 56);
        ctx.strokeStyle = COLORS.ruleStrong;
        ctx.strokeRect(sx, y + 60, 236, 56);
        ctx.fillStyle = COLORS.ink;
        ctx.font = `700 20px ${FONT_MONO}`;
        ctx.fillText(slab, sx + 44, y + 95);
      });

      ctx.fillStyle = COLORS.inkMuted;
      ctx.font = `400 18px ${FONT_SANS}`;
      ctx.fillText(
        isHi
          ? '• 641D और 365D योजनाओं में पहले 24 घंटे का सुरक्षा लॉक पूरा होने के बाद हर 6 घंटे के स्लैब पर ऑटोमैटिक कमाई जुड़ती है।'
          : '• After the initial 24-hour verification lock on 641D/365D plans, ROI settles automatically on every IST time slab.',
        MARGIN_X + 24,
        y + 150
      );
      y += 206;
    } else {
      y += 24;
    }

    // Withdrawal Windows & Referral Program
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 24px ${FONT_SERIF}`;
    ctx.fillText(isHi ? 'मासिक निकासी खिड़की एवं रेफरल नीति' : 'Monthly Withdrawal Windows & Referral Policy', MARGIN_X, y);
    y += 38;

    const rulesBullets = isHi
      ? [
          `1. कमाई निकासी (Earnings Window): ${rules.withdrawalTimingHi}`,
          '2. रॉयल्टी निकासी (Royalty Window): प्रत्येक माह की 6 से 10 तारीख तक (केवल 1825-दिवसीय रॉयल्टी चरण)।',
          '3. UTR सत्यापन: बैंक/UPI द्वारा भुगतान के बाद 12-अंकीय UTR दर्ज करें; एडमिन ऑडिट के तुरंत बाद कैश वॉलेट क्रेडिट होता है।',
          `4. रेफरल कार्यक्रम स्थिति: ${rules.isReferralEnabled ? `सक्रिय — लेवल 1: ${rules.referralL1Percent}% | लेवल 2: ${rules.referralL2Percent}% | लेवल 3: ${rules.referralL3Percent ?? 1}%` : 'वर्तमान में प्रबंधन निर्णय से बंद (Disabled) है।'}`,
          '5. TDS रिफंड: काटा गया 5% सरकारी TDS आपके PAN पर जमा होता है जिसे वार्षिक आयकर रिटर्न (ITR) में क्लेम किया जा सकता है।',
        ]
      : [
          `1. Earnings Withdrawal Window: ${rules.withdrawalTiming}`,
          '2. Royalty Withdrawal Window: 6th to 10th of every month (eligible 1825-Day Royalty holdings).',
          '3. UTR Audit: Enter the 12-digit UTR after transfer; cash balance credits immediately upon Treasury approval.',
          `4. Referral Program Status: ${rules.isReferralEnabled ? `ACTIVE — L1: ${rules.referralL1Percent}% | L2: ${rules.referralL2Percent}% | L3: ${rules.referralL3Percent ?? 1}%` : 'Currently PAUSED by corporate policy.'}`,
          '5. TDS Refund Compliance: Statutory TDS is linked to your PAN and fully claimable during annual ITR filing.',
        ];

    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = `500 19px ${FONT_SANS}`;
    rulesBullets.forEach((b) => {
      y = drawTextWrapped(ctx, b, MARGIN_X, y, CONTENT_W, 28) + 12;
    });

    pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }

  // =========================================================================
  // PAGE 5: CHAPTER 05 - INVESTOR SOP, SUPPORT & CORPORATE SEAL BACK COVER
  // =========================================================================
  onProgress?.(92, isHi ? 'अध्याय 05 व आधिकारिक मुहर...' : 'Rendering SOP & Official Seal...');
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderAndFooter(
      ctx,
      companyName,
      isHi ? '05. संचालन प्रक्रिया (SOP) एवं आधिकारिक मुहर' : '05. Operations SOP & Official Seal',
      5,
      totalPages,
      revisionStamp,
      isHi
    );

    let y = drawChapterHeading(
      ctx,
      '05',
      isHi ? 'निवेशक संचालन प्रक्रिया (SOP) एवं ग्राहक सहायता' : 'Investor Operations SOP, Support & Authorized Signatory',
      isHi
        ? 'अकाउंट बनाने से लेकर परिपक्वता प्रमाणपत्र और बैंक निकासी तक की 6-चरणीय कार्यप्रणाली'
        : 'Six-step operational workflow from KYC verification to maturity settlement and official contacts',
      152
    );

    const sopSteps = isHi
      ? [
          ['चरण 01 • पंजीकरण व KYC', 'मोबाइल नंबर, ईमेल, PAN तथा आधार सत्यापन और व्यक्तिगत बैंक खाता विवरण सुरक्षित दर्ज करें।'],
          ['चरण 02 • फंड जमा (Deposit)', 'कंपनी के Axis Bank / UPI पर भुगतान करें और 12-अंकीय UTR जमा कर एडमिन अनुमोदन प्राप्त करें।'],
          ['चरण 03 • GP स्वैप (CP → GP)', `वर्तमान एक्सचेंज दर (1 CP = ${(rules.gpRatePerRupee ?? 0.98).toFixed(2)} GP) पर CP को G-Points में बदलें।`],
          ['चरण 04 • प्लान सक्रियण', publicWebsiteMode ? '641D शॉर्ट टर्म, 365D लॉन्ग टर्म, 1-साल नियमित RD या 1–5 साल FD चुनें।' : '641D शॉर्ट टर्म, 365D लॉन्ग टर्म, 1-साल दैनिक जमा RD या 1–5 साल FD चुनें।'],
          ['चरण 05 • लाइव कमाई ट्रैकिंग', publicWebsiteMode ? 'सत्यापित डिजिटल पासबुक में परिपक्वता व मासिक RD/FD अनुसूची लाइव देखें।' : '24 घंटे के लॉक के बाद हर 6-घंटे के स्लैब (या RD/FD अनुसूची) पर अर्जित लाभ लाइव देखें।'],
          ['चरण 06 • प्रमाणपत्र व निकासी', 'निर्धारित निकासी खिड़की में बैंक ट्रांसफर प्राप्त करें और परिपक्वता प्रमाणपत्र डाउनलोड करें।'],
        ]
      : [
          ['Step 01 • Onboarding & KYC', 'Register credentials, verify Phone/PAN/Aadhaar, and bind your primary settlement bank account.'],
          ['Step 02 • Treasury Deposit', 'Transfer funds to GCap Axis Bank / UPI and submit the 12-digit UTR for verification.'],
          ['Step 03 • G-Points Swap', `Convert approved CP balance into G-Points at live exchange rate (1 CP = ${(rules.gpRatePerRupee ?? 0.98).toFixed(2)} GP).`],
          ['Step 04 • Scheme Activation', publicWebsiteMode ? 'Activate 641D Short Term, 365D Long Term, 1-Year Regular RD, or 1–5 Year Fixed Deposit.' : 'Activate 641D Short Term, 365D Long Term, 1-Year Daily RD, or 1–5 Year Fixed Deposit.'],
          ['Step 05 • Automated Settlement', publicWebsiteMode ? 'Track verified ledger credits, monthly RD, or maturity schedules in real time.' : 'Track cycle payouts after the 24h verification lock or monthly/maturity schedule in real time.'],
          ['Step 06 • Voucher & Maturity', 'Download itemized payment vouchers, signed Maturity Certificates, and withdraw to your bank.'],
        ];

    sopSteps.forEach((st, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const colW = (CONTENT_W - 24) / 2;
      const bx = MARGIN_X + col * (colW + 24);
      const by = y + row * 124;

      ctx.fillStyle = COLORS.paperWarm;
      ctx.fillRect(bx, by, colW, 108);
      ctx.strokeStyle = COLORS.rule;
      ctx.strokeRect(bx, by, colW, 108);

      ctx.fillStyle = COLORS.gold;
      ctx.font = `700 17px ${FONT_MONO}`;
      ctx.fillText(st[0], bx + 18, by + 30);
      ctx.fillStyle = COLORS.inkMuted;
      ctx.font = `400 17px ${FONT_SANS}`;
      drawTextWrapped(ctx, st[1], bx + 18, by + 58, colW - 36, 23);
    });

    y += 396;

    // Support & Social Desk
    y = drawKeyValueGrid(
      ctx,
      [
        { label: isHi ? 'हेल्पलाइन फोन' : 'Support Phone', value: companyProfile.supportPhone || rules.supportPhone || '+91 8603504808', mono: true },
        { label: isHi ? 'आधिकारिक ईमेल' : 'Official Email', value: companyProfile.supportEmail || rules.supportEmail || 'support@gcapopc.com', mono: true },
        { label: isHi ? 'WhatsApp डेस्क' : 'Admin WhatsApp', value: companyProfile.adminWhatsAppNumber || rules.adminWhatsAppNumber || '+91 8603504808', mono: true },
        { label: isHi ? 'आधिकारिक वेबसाइट' : 'Corporate Website', value: companyProfile.websiteUrl || 'https://www.gcapopc.com', mono: true },
      ],
      y
    );

    if (companyProfile.showYoutube && companyProfile.youtubeUrl) {
      ctx.fillStyle = COLORS.inkMuted;
      ctx.font = `600 17px ${FONT_MONO}`;
      ctx.fillText(`YouTube Official: ${companyProfile.youtubeUrl}`, MARGIN_X, y + 6);
      y += 38;
    }

    // Official Authentication & Corporate Seal Footer Panel
    const sealBoxY = Math.max(y + 18, PAGE_H - 420);
    ctx.fillStyle = COLORS.paperAccent;
    ctx.fillRect(MARGIN_X, sealBoxY, CONTENT_W, 260);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN_X, sealBoxY, CONTENT_W, 260);

    ctx.fillStyle = COLORS.gold;
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillText(isHi ? 'प्रमाणीकरण एवं डिजिटल मुहर' : 'OFFICIAL AUTHENTICATION & SEAL', MARGIN_X + 28, sealBoxY + 42);

    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 28px ${FONT_SERIF}`;
    ctx.fillText(companyName, MARGIN_X + 28, sealBoxY + 84);

    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = `500 19px ${FONT_SANS}`;
    ctx.fillText(
      `${isHi ? 'हस्ताक्षरकर्ता' : 'Authorized Signatory'}: ${director} (${companyProfile.signatoryDesignation || 'Director'})`,
      MARGIN_X + 28,
      sealBoxY + 124
    );
    ctx.fillText(
      `CIN: ${cin}   |   DPIIT: ${dipp}   |   ${companyProfile.sealCity || 'SASARAM (BIHAR)'}`,
      MARGIN_X + 28,
      sealBoxY + 156
    );
    ctx.font = `500 16px ${FONT_MONO}`;
    ctx.fillStyle = COLORS.inkFaint;
    ctx.fillText(
      isHi ? `दस्तावेज़ लाइव सिंक समय: ${revisionStamp}` : `Live Document Sync Timestamp: ${revisionStamp}`,
      MARGIN_X + 28,
      sealBoxY + 216
    );

    drawCorporateSealOnCanvas(
      ctx,
      PAGE_W - MARGIN_X - 130,
      sealBoxY + 130,
      96,
      companyName,
      cin,
      director.split(' ')[0] || 'Amit'
    );

    pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }

  onProgress?.(100, isHi ? 'PDF डाउनलोड प्रारंभ...' : 'Downloading PDF...');
  const dateSlug = new Date().toISOString().slice(0, 10);
  pdf.save(`GCap-Corporate-EBook-${language.toUpperCase()}-${dateSlug}.pdf`);
}
