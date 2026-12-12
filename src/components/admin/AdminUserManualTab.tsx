import React, { useRef } from 'react';
import {
  BookOpen,
  Printer,
  ShieldCheck,
  Zap,
  Clock,
  Wallet,
  Users,
  Award,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Lock,
  Layers,
  Sparkles,
  HelpCircle,
  Building2,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  FileCheck,
  Smartphone,
  Check,
  CreditCard,
  Gift,
  Coins,
} from 'lucide-react';
import { AppRules, InvestmentPlan, Language } from '../../types';
import { getStoredCompanyProfile } from '../../utils/companyStorage';
import { formatINR } from '../../utils/storage';
import { getStoredRules } from '../../utils/rulesStorage';
import { getStoredPlans } from '../../utils/plansStorage';

interface AdminUserManualTabProps {
  language: Language;
  rules?: AppRules;
  plans?: InvestmentPlan[];
  onBackToHub?: () => void;
}

export const AdminUserManualTab: React.FC<AdminUserManualTabProps> = ({
  language,
  rules,
  plans,
  onBackToHub,
}) => {
  const isHi = language === 'hi';
  const profile = getStoredCompanyProfile();
  const manualPrintRef = useRef<HTMLDivElement>(null);

  const activeRules = rules || getStoredRules();
  const activePlans = plans && plans.length > 0 ? plans : getStoredPlans();

  const handlePrint = () => {
    const content = manualPrintRef.current ? manualPrintRef.current.innerHTML : document.body.innerHTML;
    const printWindow = window.open('', '_blank', 'width=950,height=800');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>GCap OPC Private Limited - Official Operations SOP & User Manual</title>
            <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
            <style>
              @media print {
                @page { margin: 10mm; size: A4 portrait; }
                * {
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                  color-adjust: exact !important;
                }
                body {
                  background: #ffffff !important;
                  color: #000000 !important;
                  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }
                .print\\:hidden { display: none !important; }
                /* High contrast black & white readability rules */
                h1, h2, h3, h4, h5, h6, strong, b, th {
                  color: #000000 !important;
                  font-weight: 900 !important;
                }
                p, td, li, span, div {
                  color: #0f172a !important;
                }
                .text-white, .text-slate-100, .text-slate-200, .text-slate-300, .text-slate-400,
                .text-emerald-300, .text-emerald-400, .text-cyan-300, .text-cyan-400,
                .text-amber-300, .text-amber-400, .text-purple-300, .text-purple-400,
                .text-rose-300, .text-rose-400, .text-teal-300, .text-teal-400 {
                  color: #000000 !important;
                }
                .bg-slate-900, .bg-slate-950, .bg-slate-900\\/80, .bg-slate-950\\/80 {
                  background-color: #f8fafc !important;
                  border-color: #94a3b8 !important;
                }
                svg {
                  color: #0f172a !important;
                  stroke: #0f172a !important;
                }
              }
              body {
                background: #ffffff;
                color: #000000;
                font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                padding: 24px;
              }
            </style>
          </head>
          <body onload="setTimeout(() => { window.focus(); window.print(); window.close(); }, 600);">
            <div class="max-w-4xl mx-auto space-y-6 bg-white text-slate-900 p-8 shadow-2xl rounded-2xl border border-slate-300">
              <div class="flex items-center justify-center gap-4 pb-6 border-b-2 border-emerald-600 mb-6">
                <img src="/assets/images/logo.jpg" onerror="this.src='/logo.png'" alt="GCap Logo" class="w-16 h-16 rounded-2xl object-cover border-2 border-amber-500 shadow-md shrink-0" />
                <div class="text-left">
                  <h1 class="text-2xl font-black text-slate-900">GCap OPC Private Limited</h1>
                  <p class="text-sm font-bold text-emerald-700 mt-0.5">OFFICIAL OPERATIONS SOP & USER MANUAL (DYNAMIC LIVE SYNC)</p>
                  <p class="text-xs text-slate-500 mt-0.5">Generated on: ${new Date().toLocaleString()} | Official Compliance Document</p>
                </div>
              </div>
              ${content}
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
    } else {
      window.print();
    }
  };

  const gpRate = activeRules?.gpRatePerRupee ?? 0.98;

  return (
    <div className="space-y-6" ref={manualPrintRef}>
      {/* Sleek Top Navigation & Toolbar (Screen Only) */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 p-4 rounded-2xl border border-emerald-500/30 shadow-xl flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          {onBackToHub && (
            <button
              onClick={onBackToHub}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-bold text-xs border border-emerald-500/30 transition-all cursor-pointer shadow-md active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isHi ? '← वापस मुख्य एडमिन हब' : '← Back to Admin Hub'}</span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-sm font-black text-white">
              {isHi ? '📖 GCap आधिकारिक मैन्युअल' : '📖 GCap Official Operations SOP'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30 text-[10px]">
              v3.8 PRINT / PDF READY
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-600/30 transition-all cursor-pointer active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>{isHi ? '🖨️ प्रिंट / PDF सेव करें' : '🖨️ Print / Save as PDF'}</span>
          </button>
        </div>
      </div>

      {/* PRINTABLE MANUAL CONTAINER */}
      <div
        ref={manualPrintRef}
        id="user-manual-printable"
        className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-6 sm:p-10 shadow-2xl space-y-10 print:bg-white print:text-black print:border-0 print:p-0 print:shadow-none"
      >
        {/* Document Corporate Header */}
        <div className="border-b-2 border-emerald-500/40 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/assets/images/logo.jpg"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/logo.png';
              }}
              alt="GCap Logo"
              className="w-16 h-16 rounded-2xl object-cover shadow-xl shadow-amber-500/20 border-2 border-amber-300 print:border-black shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white print:text-black tracking-tight">
                  GCap OPC Private Limited
                </h1>
              </div>
              <p className="text-xs sm:text-sm font-bold text-emerald-400 print:text-slate-700 mt-0.5">
                आधिकारिक यूज़र मैन्युअल एवं संपूर्ण कार्यप्रणाली निर्देशिका (Standard Operating Procedure - SOP)
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-400 print:text-slate-600 font-mono space-y-0.5 bg-slate-900/80 print:bg-slate-100 p-3 rounded-xl border border-slate-800 print:border-slate-300">
            <div>दस्तावेज़ संस्करण: <strong className="text-emerald-300 print:text-black">v3.8 (2026 Edition)</strong></div>
            <div>जारी तिथि: <strong className="text-amber-300 print:text-black">{new Date().toLocaleDateString('hi-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</strong></div>
            <div>सुरक्षा प्रमाणन: <strong className="text-emerald-400 print:text-black">100% RBI/MCA Compliant Model</strong></div>
          </div>
        </div>

        {/* Executive Summary Box */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 print:bg-emerald-50 p-6 rounded-2xl border-2 border-emerald-500/30 print:border-emerald-300 shadow-xl space-y-3">
          <div className="flex items-center gap-2 text-amber-400 print:text-emerald-900 font-black text-base">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>1. ऐप का मूल उद्देश्य एवं परिचय (Executive Summary & Platform Purpose)</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-200 print:text-slate-800 leading-relaxed">
            <strong>GCap (जी-कैप) प्लेटफ़ॉर्म</strong> एक अत्याधुनिक, पारदर्शी और 100% सुरक्षित दैनिक पूंजी वृद्धि (Daily Asset Growth) प्रणाली है। इस ऐप का मुख्य उद्देश्य आम एवं संस्थागत निवेशकों को उनके द्वारा जमा की गई पूंजी पर <strong>प्रति 6 घंटे में सुनिश्चित दैनिक लाभ (24-Hour Automated Return Payouts)</strong>, <strong>लॉन्ग टर्म प्लान में रॉयल्टी सुविधा</strong> तथा <strong>641 दिन की परिपक्वता पर 100% मूलधन वापसी (Full Capital Guarantee)</strong> प्रदान करना है। 
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="bg-slate-950/80 print:bg-white p-3 rounded-xl border border-emerald-500/20 print:border-emerald-200">
              <span className="text-[10px] text-slate-400 print:text-slate-600 uppercase font-bold block">पayout फ्रीक्वेंसी</span>
              <strong className="text-emerald-400 print:text-emerald-800 text-xs sm:text-sm font-black">प्रति 6 घंटे (दिन में 4 बार)</strong>
            </div>
            <div className="bg-slate-950/80 print:bg-white p-3 rounded-xl border border-emerald-500/20 print:border-emerald-200">
              <span className="text-[10px] text-slate-400 print:text-slate-600 uppercase font-bold block">निकासी समय (Withdrawal)</span>
              <strong className="text-purple-300 print:text-purple-800 text-xs sm:text-sm font-black">हर माह 1 से 5 तारीख</strong>
            </div>
            <div className="bg-slate-950/80 print:bg-white p-3 rounded-xl border border-emerald-500/20 print:border-emerald-200">
              <span className="text-[10px] text-slate-400 print:text-slate-600 uppercase font-bold block">मूलधन वापसी (Principal Refund)</span>
              <strong className="text-amber-400 print:text-amber-800 text-xs sm:text-sm font-black">100% वापसी (641 दिन)</strong>
            </div>
          </div>
        </div>

        {/* DETAILED STEP-BY-STEP OPERATIONAL GUIDE */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 border-b-2 border-emerald-500/30 pb-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white print:text-black">
                2. कदम-दर-कदम संपूर्ण कार्यप्रणाली निर्देशिका (8 Easy Steps to Use GCap)
              </h2>
              <p className="text-xs text-slate-400 print:text-slate-600">
                नया खाता खोलने से लेकर विथड्रॉल प्राप्त करने तक की संपूर्ण प्रक्रिया:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Step 1 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 font-black text-sm flex items-center justify-center border border-emerald-500/40">
                    01
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    रजिस्ट्रेशन एवं लॉगिन (Registration & Login)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  Step 1
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                1.1 ऐप में <strong>"रजिस्टर करें"</strong> बटन पर क्लिक करें। अपना नाम, 10-अंकों का मोबाइल नंबर और एक सुरक्षित पासवर्ड दर्ज करें।<br />
                1.2 यदि आपके पास किसी मित्र का <strong>Referral Code</strong> है, तो उसे दर्ज करें ताकि अतिरिक्त बोनस प्राप्त हो सके।<br />
                1.3 खाता बनने के उपरांत अपने मोबाइल नंबर व पासवर्ड का उपयोग कर लॉगिन करें।
              </p>
            </div>

            {/* Step 2 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 font-black text-sm flex items-center justify-center border border-cyan-500/40">
                    02
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    वॉलेट में फंड जमा (Deposit & Verification)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                  Step 2
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                2.1 डैशबोर्ड पर <strong>"+ Deposit (जमा करें)"</strong> बटन पर क्लिक करें।<br />
                2.2 स्क्रीन पर दिख रहे कंपनी के <strong>आधिकारिक बैंक खाते या UPI QR कोड</strong> पर इच्छित राशि भेजें।<br />
                2.3 बैंक रसीद से 12-अंकों का <strong>UTR / UPI Transaction Ref ID</strong> दर्ज करके सबमिट करें। एडमिन द्वारा 10-15 मिनट में सत्यापन के बाद राशि आपके <strong>Cash Balance (नकद शेष)</strong> में क्रेडिट कर दी जाती है।
              </p>
            </div>

            {/* Step 3 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 font-black text-sm flex items-center justify-center border border-amber-500/40">
                    03
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    GP पॉइंट्स में स्वैप (Swap Cash to GP Points)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  Step 3
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                3.1 किसी भी प्लान को खरीदने के लिए आपके पास <strong>GP (Growth Points)</strong> होने आवश्यक हैं।<br />
                3.2 <strong>"Swap to GP"</strong> बटन दबाएं और स्वैप करने हेतु राशि दर्ज करें।<br />
                3.3 <strong>वर्तमान स्वैप दर 1 CP = {gpRate} GP Point</strong> है। स्वैप करते ही राशि CP शेष से घटकर तुरंत आपके GP Points वॉलेट में स्थानांतरित हो जाती है।
              </p>
            </div>

            {/* Step 4 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 font-black text-sm flex items-center justify-center border border-purple-500/40">
                    04
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    निवेश प्लान खरीदना व 24h सुरक्षा लॉक (Buy Plan & 24h Lock)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                  Step 4
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                4.1 <strong>Plans</strong> मेन्यू में जाकर अपनी रुचि का प्लान चुनें (उदा. 641-Day Yield Scheme)।<br />
                4.2 <strong>"Invest Now"</strong> पर क्लिक करें। प्लान शुरू होते ही पहले <strong>24 घंटे का सुरक्षा सत्यापन लॉक (Countdown Clock)</strong> लागू होता है।<br />
                4.3 24 घंटे की लॉक अवधि समाप्त होते ही "बधाई" संदेश प्रदर्शित होता है और आपका नियमित 6-घंटे का रिटर्न चक्र सक्रिय हो जाता है।
              </p>
            </div>

            {/* Step 5 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 font-black text-sm flex items-center justify-center border border-emerald-500/40">
                    05
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    प्रति 6 घंटे रिटर्न क्लेम चक्र (6-Hour Payout Engine)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  Step 5
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                5.1 आपका दैनिक रिटर्न दिन में 4 बार (प्रति 6 घंटे: 06:00, 12:00, 18:00, 00:00) स्वतः तैयार होता है।<br />
                5.2 निवेश कार्ड पर <strong>"Claim Return"</strong> बटन दबाकर अपनी 6-घंटे की कमाई तुरंत <strong>Total Earning (कुल कमाई)</strong> में जोड़ें।<br />
                5.3 यदि आप बटन नहीं दबाते हैं, तो भी सिस्टम हर चक्र के अंत में आपका रिटर्न सुरक्षित संचित करता रहता है।
              </p>
            </div>

            {/* Step 6 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 font-black text-sm flex items-center justify-center border border-rose-500/40">
                    06
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    100% बैंक/UPI विथड्रॉल प्रक्रिया (Monthly Withdrawals)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20">
                  Step 6
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                6.1 हर महीने की <strong>1 तारीख से 5 तारीख</strong> तक विथड्रॉल विंडो खुली रहती है।<br />
                6.2 प्रोफ़ाइल में अपना <strong>बैंक खाता संख्या, IFSC कोड या UPI ID</strong> दर्ज करके रखें।<br />
                6.3 <strong>"Withdraw (निकासी)"</strong> पर क्लिक करें और राशि दर्ज करें (न्यूनतम ₹{activeRules?.minWithdrawal ?? 100})। एडमिन अप्रूवल के बाद राशि सीधे 24 घंटों में आपके बैंक खाते में स्थानांतरित हो जाती है।
              </p>
            </div>

            {/* Step 7 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 font-black text-sm flex items-center justify-center border border-teal-500/40">
                    07
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    रेफरल व टीम इंसेंटिव बोनस (Referral & Team Commission)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-300 border border-emerald-500/20">
                  Step 7
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                7.1 अपना रेफरल लिंक या कोड मित्रों के साथ साझा करें।<br />
                7.2 <strong>Level 1 (डायरेक्ट मित्र):</strong> उनके निवेश पर {activeRules?.referralL1Percent ?? 5}% तुरंत बोनस एवं निर्धारित टीम कमीशन प्राप्त होता है। (नोट: रॉयल्टी सिस्टम केवल लॉन्ग टर्म प्लान में लागू होता है।)<br />
                7.3 <strong>Level 2:</strong> {activeRules?.referralL2Percent ?? 3}% बोनस | <strong>Level 3:</strong> {activeRules?.referralL3Percent ?? 1}% बोनस टीम वर्क पर दिया जाता है।
              </p>
            </div>

            {/* Step 8 */}
            <div className="p-5 rounded-2xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 font-black text-sm flex items-center justify-center border border-amber-500/40">
                    08
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-white print:text-black">
                    641 दिन परिपक्वता व मूलधन वापसी (Maturity & Capital Refund)
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  Step 8
                </span>
              </div>
              <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">
                8.1 641 दिनों का प्लान कार्यकाल पूरा होने पर आपका निवेश परिपक्व (Mature) हो जाता है।<br />
                8.2 यूज़र के पास दो विकल्प होते हैं: <strong>(A) प्लान रिन्यू करें</strong> ताकि अगला 641-दिनों का चक्र शुरू हो सके, अथवा <strong>(B) 100% मूलधन + संचित अर्निंग वापस निकालें</strong>।<br />
                8.3 सफलता पूर्वक समाप्त हुए निवेश का <strong>आधिकारिक डिजिटल परिपक्वता प्रमाण पत्र (Certificate)</strong> डाउनलोड किया जा सकता है।
              </p>
            </div>

          </div>
        </div>

        {/* RULES, TIMINGS & SYSTEM LIMITS REFERENCE TABLE */}
        <div className="space-y-4">
          <div className="flex items-center gap-3 border-b-2 border-emerald-500/30 pb-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white print:text-black">
                3. महत्वपूर्ण नियम, सीमाएं एवं समय सारणी (System Policy & Enforced Limits)
              </h2>
              <p className="text-xs text-slate-400 print:text-slate-600">
                ऐप के सभी वित्तीय मापदंडों की विस्तृत तालिका:
              </p>
            </div>
          </div>

          {/* Mobile Card-Based Parameter List (Prevents text jumping/cramping on mobile phones) */}
          <div className="block sm:hidden print:hidden space-y-3">
            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>GP स्वैप दर (Swap Rate)</span>
                </div>
                <span className="font-mono text-xs font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 shrink-0">
                  1 CP = {gpRate} GP
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                कैश जमा स्वीकृत होने के उपरांत तुरंत 1 CP = {gpRate} GP दर से बिना किसी अतिरिक्त चार्ज के GP में बदलें।
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>प्रारंभिक सुरक्षा लॉक (Initial Lock)</span>
                </div>
                <span className="font-mono text-xs font-black text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-md border border-cyan-500/20 shrink-0">
                  24 घंटे
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                नया प्लान शुरू करने के पहले 24 घंटे सुरक्षा जांच चलती है। 24 घंटे बाद ही पहला 6h रिटर्न बनता है।
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>रिटर्न पेआउट चक्र (Payout Slot)</span>
                </div>
                <span className="font-mono text-xs font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 shrink-0">
                  हर 6 घंटे
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                06:00, 12:00, 18:00, 24:00 के निश्चित स्लॉट्स पर रिटर्न क्लेम हेतु तैयार होता है।
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <ArrowUpRight className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>मासिक विथड्रॉल विंडो</span>
                </div>
                <span className="font-mono text-xs font-black text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20 shrink-0">
                  1 से 5 तारीख
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                बैंक निकासी के आवेदन केवल माह की पहली 5 तारीखों में ही स्वीकार किए जाते हैं।
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <Wallet className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>न्यूनतम निकासी राशि (Min Withdraw)</span>
                </div>
                <span className="font-mono text-xs font-black text-white bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700 shrink-0">
                  {formatINR(activeRules?.minWithdrawal ?? 100)}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                वॉलेट में न्यूनतम निर्धारित राशि उपलब्ध होने पर विथड्रॉल बटन सक्रिय होगा।
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>मूलधन गारंटी (Capital Refund)</span>
                </div>
                <span className="font-mono text-xs font-black text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 shrink-0">
                  100% वापसी (641 दिन)
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
                641 दिन परिपक्वता पर आपका पूरा निवेशित मूलधन कैश बैलेंस में 100% वापस क्रेडिट होता है।
              </p>
            </div>
          </div>

          {/* Desktop, Tablet & Print Formatted Table (Strictly Top-Aligned) */}
          <div className="hidden sm:block print:block overflow-x-auto rounded-2xl border border-slate-800 print:border-slate-300 shadow-xl">
            <table className="w-full text-xs text-left border-collapse table-fixed">
              <thead className="bg-slate-900 print:bg-slate-200 text-slate-200 print:text-black font-black uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="p-3.5 border-b border-slate-800 print:border-slate-300 w-[32%] align-top">मापदंड (Policy Parameter)</th>
                  <th className="p-3.5 border-b border-slate-800 print:border-slate-300 w-[28%] align-top">निर्धारित सीमा / वैल्यू</th>
                  <th className="p-3.5 border-b border-slate-800 print:border-slate-300 w-[40%] align-top">विवरण व यूज़र के लिए निर्देश</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 print:divide-slate-300 text-slate-300 print:text-slate-800">
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>GP स्वैप दर (Swap Rate)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-amber-400 print:text-amber-800 font-black">
                    1 CP = {gpRate} GP Point
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    कैश जमा स्वीकृत होने के उपरांत बिना किसी अतिरिक्त चार्ज के तुरंत 1 CP = {gpRate} GP दर से GP में बदलें।
                  </td>
                </tr>
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span>प्रारंभिक सुरक्षा लॉक (Initial Lock)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-cyan-400 print:text-cyan-800 font-black">
                    24 घंटे (Strict 24 Hours)
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    नया प्लान शुरू करने के पहले 24 घंटे सुरक्षा जांच चलती है। 24 घंटे बाद ही पहला 6h रिटर्न बनता है।
                  </td>
                </tr>
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>रिटर्न पेआउट चक्र (Payout Slot)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-emerald-400 print:text-emerald-800 font-black">
                    प्रति 6 घंटे (Every 6 Hours)
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    06:00, 12:00, 18:00, 24:00 के निश्चित स्लॉट्स पर रिटर्न क्लेम हेतु तैयार होता है।
                  </td>
                </tr>
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <ArrowUpRight className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>मासिक विथड्रॉल विंडो (Withdrawal Window)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-purple-400 print:text-purple-800 font-black">
                    1st से 5th तारीख (Monthly)
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    बैंक निकासी के आवेदन केवल माह की पहली 5 तारीखों में ही स्वीकार किए जाते हैं।
                  </td>
                </tr>
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <Wallet className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>न्यूनतम निकासी राशि (Min Withdraw)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-white print:text-black font-black">
                    {formatINR(activeRules?.minWithdrawal ?? 100)}
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    वॉलेट में न्यूनतम निर्धारित राशि उपलब्ध होने पर विथड्रॉल बटन सक्रिय होगा।
                  </td>
                </tr>
                <tr className="hover:bg-slate-900/50">
                  <td className="p-3.5 align-top">
                    <div className="flex items-center gap-2 font-bold text-white print:text-black">
                      <Award className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>मूलधन गारंटी (Capital Refund)</span>
                    </div>
                  </td>
                  <td className="p-3.5 align-top font-mono text-amber-300 print:text-amber-800 font-black">
                    100% वापसी (641 दिन)
                  </td>
                  <td className="p-3.5 align-top leading-relaxed">
                    641 दिन परिपक्वता पर आपका पूरा निवेशित मूलधन कैश बैलेंस में 100% वापस क्रेडिट होता है।
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ACTIVE INVESTMENT SCHEMES MATRIX */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 border-b-2 border-emerald-500/30 pb-3">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white print:text-black">
                4. वर्तमान सक्रिय निवेश योजनाएं एवं विस्तृत रिटर्न (Active Investment Schemes)
              </h2>
              <p className="text-xs text-slate-400 print:text-slate-600">
                GCap प्लेटफॉर्म पर वर्तमान में उपलब्ध मुख्य निवेश श्रेणियां:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activePlans.map((p) => {
              const isShortTerm = p.durationDays > 500 || p.id.includes('short') || p.id.includes('stp');
              const dailyAmt = (100000 * (p.dailyRoiPercent || 0)) / 100;
              
              return (
                <div key={p.id} className={`p-6 rounded-3xl bg-slate-900/80 print:bg-white border-2 ${isShortTerm ? 'border-amber-500/40' : 'border-emerald-500/40'} print:border-slate-300 space-y-4 shadow-2xl relative overflow-hidden`}>
                  <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                    {isShortTerm ? <Zap className="w-20 h-20 text-amber-400" /> : <Award className="w-20 h-20 text-emerald-400" />}
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-3">
                    <div className="space-y-1">
                      <h3 className="font-black text-lg text-white print:text-black uppercase tracking-tight">{isHi && p.nameHi ? p.nameHi : p.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isShortTerm ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'} uppercase`}>
                        {isShortTerm ? (isHi ? 'शॉर्ट टर्म ग्रोथ' : 'SHORT TERM GROWTH') : (isHi ? 'लॉन्ग टर्म एसेट' : 'LONG TERM ASSET')}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className={`text-2xl font-black ${isShortTerm ? 'text-amber-400 print:text-amber-800' : 'text-emerald-400 print:text-emerald-800'} font-mono`}>{p.dailyRoiPercent}%</div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase">{isHi ? 'दैनिक रिटर्न' : 'Daily ROI'}</div>
                    </div>
                  </div>

                  <div className="space-y-3 text-xs text-slate-300 print:text-slate-800">
                    <p className="leading-relaxed min-h-[40px]">
                      {isHi && p.descriptionHi ? p.descriptionHi : (p.description || 'Investment scheme details provided by GCap Corporate guidelines.')}
                    </p>
                    <div className="grid grid-cols-2 gap-3 bg-slate-950/60 print:bg-slate-50 p-3 rounded-2xl border border-slate-800 print:border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-500 block uppercase font-bold">{isHi ? 'न्यूनतम निवेश' : 'Min Amount'}</span>
                        <span className="font-bold text-white print:text-black">{formatINR(p.minAmount)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block uppercase font-bold">{isHi ? 'पेआउट चक्र' : '6h Payout'}</span>
                        <span className={`font-bold ${isShortTerm ? 'text-amber-400 print:text-amber-700' : 'text-emerald-400 print:text-emerald-700'}`}>{(p.dailyRoiPercent / 4).toFixed(3)}%</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block uppercase font-bold">{isHi ? 'कुल अवधि' : 'Tenure'}</span>
                        <span className="font-bold text-white print:text-black">{p.durationDays} {isHi ? 'दिन' : 'Days'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block uppercase font-bold">{isHi ? 'रिटर्न (₹1L पर)' : 'Return (1L)'}</span>
                        <span className="font-bold text-purple-400 print:text-purple-800">+{formatINR(dailyAmt)}/Day</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FREQUENTLY ASKED QUESTIONS & SUPPORT (FAQ) */}
        <div className="space-y-4">
          <div className="flex items-center gap-3 border-b-2 border-emerald-500/30 pb-3">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white print:text-black">
                5. सामान्य प्रश्नोत्तरी एवं समाधान (Frequently Asked Questions - FAQ)
              </h2>
              <p className="text-xs text-slate-400 print:text-slate-600">
                उपयोगकर्ताओं के मुख्य प्रश्नों का त्वरित उत्तर:
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <div className="p-4 rounded-xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-1.5 shadow">
              <h4 className="font-bold text-white print:text-black flex items-center gap-2">
                <span className="text-emerald-400 font-black">Q1.</span> मैंने पैसे जमा (Deposit) कर दिए हैं, लेकिन वॉलेट में नहीं दिख रहे?
              </h4>
              <p className="text-slate-300 print:text-slate-700 leading-relaxed text-xs">
                <strong>उत्तर:</strong> डिपॉजिट रिक्वेस्ट सबमिट करने पर वह तुरंत एडमिन अप्रूवल कतार में जाती है। आपके वॉलेट कार्ड पर <strong>"⏳ सत्यापन प्रक्रियाधीन (Wait for approval)"</strong> का मैसेज दिखेगा। जैसे ही एडमिन आपके UTR नंबर का बैंक स्टेटमेंट से मिलान करके अप्रूव करेंगे, राशि तुरंत आपके नकद शेष (Cash Balance) में जुड़ जाएगी।
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-1.5 shadow">
              <h4 className="font-bold text-white print:text-black flex items-center gap-2">
                <span className="text-emerald-400 font-black">Q2.</span> विथड्रॉल का पैसा बैंक में कब तक आता है?
              </h4>
              <p className="text-slate-300 print:text-slate-700 leading-relaxed text-xs">
                <strong>उत्तर:</strong> हर माह 1 से 5 तारीख के बीच लगाए गए विथड्रॉल अनुरोध एडमिन द्वारा 24 कार्य घंटों के भीतर स्वीकृत कर IMPS/NEFT या UPI द्वारा आपके बैंक खाते में भेज दिए जाते हैं।
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-1.5 shadow">
              <h4 className="font-bold text-white print:text-black flex items-center gap-2">
                <span className="text-emerald-400 font-black">Q3.</span> क्या मैं अपना बैंक खाता या पासवर्ड बदल सकता हूँ?
              </h4>
              <p className="text-slate-300 print:text-slate-700 leading-relaxed text-xs">
                <strong>उत्तर:</strong> हाँ, आप अपने प्रोफाइल सेक्शन में जाकर अपना अकाउंट नंबर, IFSC, UPI ID और पासवर्ड कभी भी बदल सकते हैं। सुरक्षा कारणों से नाम व मोबाइल नंबर बदलने के लिए एडमिन सपोर्ट से संपर्क करना होता है।
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 print:bg-slate-50 border border-slate-800 print:border-slate-300 space-y-1.5 shadow">
              <h4 className="font-bold text-white print:text-black flex items-center gap-2">
                <span className="text-emerald-400 font-black">Q4.</span> 641 दिन बाद मूलधन वापस कैसे प्राप्त करें?
              </h4>
              <p className="text-slate-300 print:text-slate-700 leading-relaxed text-xs">
                <strong>उत्तर:</strong> 641 दिन पूर्ण होने पर निवेश कार्ड पर <strong>"Claim Capital & Close"</strong> का बटन आ जाएगा। इसे दबाते ही आपका 100% मूलधन वापस वॉलेट में आ जाएगा और आप इसे सीधे विथड्रॉ कर सकते हैं या नया प्लान ले सकते हैं।
              </p>
            </div>
          </div>
        </div>

        {/* Corporate Signatory & Official Footer */}
        <div className="pt-8 border-t-2 border-slate-800 print:border-slate-300 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-slate-400 print:text-slate-700">
          <div className="space-y-1 text-left max-w-md">
            <div className="font-black text-sm text-white print:text-black tracking-tight">{profile.companyName}</div>
            <div>कॉर्पोरेट ईमेल: <span className="text-emerald-400 print:text-black font-mono font-semibold">{profile.supportEmail || 'support@gcapopc.com'}</span></div>
            <div>हेल्पलाइन फोन: <span className="text-amber-300 print:text-black font-mono font-semibold">{profile.supportPhone || '+91 8503504808'}</span></div>
            <div className="text-[10px] text-slate-400 print:text-slate-600 leading-snug">पंजीकृत कार्यालय: {profile.registeredAddress}</div>
            <div className="text-[10px] text-slate-500 font-mono">CIN: {profile.cin} • PAN: {profile.pan}</div>
          </div>

          <div className="text-left md:text-right border-t md:border-t-0 pt-4 md:pt-0 w-full md:w-auto">
            <div className="w-40 border-b border-slate-600 print:border-black mb-2 md:ml-auto" />
            <div className="font-black text-xs sm:text-sm text-amber-400 print:text-black">{profile.authorizedSignatory || 'Amit Kumar'}</div>
            <div className="text-[11px] text-slate-300 print:text-slate-800 font-semibold">{profile.signatoryDesignation || 'Director & Authorized Signatory'}</div>
            <div className="text-[10px] text-emerald-400 print:text-slate-600 font-mono mt-0.5">GCap Official System Seal Verified</div>
          </div>
        </div>

      </div>
    </div>
  );
};
