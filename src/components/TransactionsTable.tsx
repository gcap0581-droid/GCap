import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  Sparkles,
  Receipt,
  CheckCircle2,
  Clock,
  Zap,
  XCircle,
  AlertCircle,
  Filter,
  Printer,
  Download,
  FileText,
  RefreshCw,
  ArrowRightLeft,
  Send,
} from 'lucide-react';
import { Transaction, TransactionType, Language, UserProfile } from '../types';
import { formatINR } from '../utils/storage';
import { getStoredCompanyProfile } from '../utils/companyStorage';
import { printDocument } from '../utils/printHelper';

interface TransactionsTableProps {
  transactions: Transaction[];
  language: Language;
  user?: UserProfile | null;
  onViewVoucher?: (tx: Transaction) => void;
}

export const TransactionsTable: React.FC<TransactionsTableProps> = ({
  transactions,
  language,
  user,
  onViewVoucher,
}) => {
  const isHi = language === 'hi';
  const [filter, setFilter] = useState<string>('ALL');

  const companyProfile = getStoredCompanyProfile();

  // On user panel, transactions passed from App.tsx are already filtered using findUserAndAllAliases.
  // If transactions length is under 50, use it directly to guarantee no user transactions (like withdrawals) are falsely dropped!
  const userTransactions = React.useMemo(() => {
    if (!transactions) return [];
    if (!user || transactions.length < 50) return transactions;

    const uId = String(user.id || '').toLowerCase().trim();
    const uLogin = String(user.loginId || '').toLowerCase().trim();
    const uPhone = String(user.phone || '').replace(/[^0-9]/g, '');
    const uPhone10 = uPhone.length >= 10 ? uPhone.slice(-10) : uPhone;

    return transactions.filter((t) => {
      if (!t) return false;
      const tUserId = String(t.userId || '').toLowerCase().trim();
      const tUserLoginId = String(t.userLoginId || '').toLowerCase().trim();
      const tUserPhone = String(t.userPhone || '').replace(/[^0-9]/g, '');
      const tPhone10 = tUserPhone.length >= 10 ? tUserPhone.slice(-10) : tUserPhone;
      const tNote = (String(t.note || '') + ' ' + String(t.noteHi || '') + ' ' + String(t.destinationDetails || '')).toLowerCase();

      const matchesId = Boolean(uId && tUserId && (tUserId === uId || tUserId.includes(uId) || uId.includes(tUserId)));
      const matchesLogin = Boolean(uLogin && tUserLoginId && (tUserLoginId === uLogin || tUserLoginId === uId || uLogin === tUserId));
      const matchesPhone = Boolean((uPhone10 && tPhone10 && tPhone10 === uPhone10) || (uPhone10 && tUserId.includes(uPhone10)));
      const matchesNote = Boolean((uLogin && uLogin.length >= 4 && tNote.includes(uLogin)) || (uPhone10 && uPhone10.length >= 6 && tNote.includes(uPhone10)));

      return matchesId || matchesLogin || matchesPhone || matchesNote;
    });
  }, [transactions, user]);

  // Stats for statement PDF
  const successDeposits = userTransactions
    .filter((t) => t.type === 'DEPOSIT' && t.status === 'SUCCESS')
    .reduce((sum, t) => sum + t.amount, 0);

  const successWithdrawals = userTransactions
    .filter((t) => t.type === 'WITHDRAWAL' && t.status === 'SUCCESS')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalInvestments = userTransactions
    .filter((t) => t.type === 'INVEST')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalReturnsPaid = userTransactions
    .filter((t) => t.type === 'RETURN_PAYOUT' && t.status === 'SUCCESS')
    .reduce((sum, t) => sum + t.amount, 0);

  const handleExportPDF = () => {
    printDocument('statement-print-canvas', `GCap-Statement-${user?.loginId || 'Investor'}`);
  };

  const userName = user?.name || 'Valued Investor';
  const userLoginId = user?.loginId || 'N/A';
  const userPhone = user?.phone || 'N/A';

  const filteredTransactions = React.useMemo(() => {
    const list = (userTransactions || []).filter((t) => {
      if (!t) return false;
      if (filter === 'ALL') return true;
      if (filter === 'PENDING') return t.status === 'PENDING';
      if (filter === 'SWAP_GP') return t.type === 'SWAP_GP' || t.type === 'SWAP_GP_TO_CP';
      return t.type === filter;
    });

    // Priority Sort: Major user transactions (WITHDRAWAL, DEPOSIT, INVEST, SWAP_GP, SWAP_GP_TO_CP, or PENDING) sit at the top of ALL tab,
    // so automated cycle payouts never flood or bury user withdrawals and deposits!
    return list.sort((a, b) => {
      const isMajorA = a.status === 'PENDING' || a.type === 'WITHDRAWAL' || a.type === 'DEPOSIT' || a.type === 'INVEST' || a.type === 'SWAP_GP' || a.type === 'SWAP_GP_TO_CP';
      const isMajorB = b.status === 'PENDING' || b.type === 'WITHDRAWAL' || b.type === 'DEPOSIT' || b.type === 'INVEST' || b.type === 'SWAP_GP' || b.type === 'SWAP_GP_TO_CP';

      if (isMajorA !== isMajorB) {
        return isMajorB ? 1 : -1;
      }

      const timeA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
      const timeB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
      return timeB - timeA;
    });
  }, [userTransactions, filter]);

  const getTypeIcon = (tx: Transaction) => {
    switch (tx.type) {
      case 'DEPOSIT':
        return <ArrowDownLeft className="w-4 h-4 text-emerald-400" />;
      case 'INVEST':
        return <TrendingUp className="w-4 h-4 text-blue-400" />;
      case 'RETURN_PAYOUT':
        return <Sparkles className="w-4 h-4 text-amber-400" />;
      case 'WITHDRAWAL':
        return <ArrowUpRight className="w-4 h-4 text-purple-400" />;
      case 'CAPITAL_RETURN':
        return <CheckCircle2 className="w-4 h-4 text-cyan-400" />;
      case 'SWAP_GP':
        return <RefreshCw className="w-4 h-4 text-teal-400" />;
      case 'SWAP_GP_TO_CP':
        return <RefreshCw className="w-4 h-4 text-amber-400" />;
      case 'TRANSFER':
        if (tx.id.includes('-recv-') || (tx.note || '').toLowerCase().includes('received') || (tx.noteHi || '').includes('प्राप्त')) {
          return <ArrowDownLeft className="w-4 h-4 text-emerald-400" />;
        }
        return <ArrowUpRight className="w-4 h-4 text-indigo-400" />;
      case 'REFERRAL_BONUS':
        return <Sparkles className="w-4 h-4 text-pink-400" />;
      default:
        return <Receipt className="w-4 h-4 text-slate-400" />;
    }
  };

  const getTypeLabel = (tx: Transaction) => {
    switch (tx.type) {
      case 'DEPOSIT':
        return isHi ? 'फंड जमा (Deposit)' : 'Funds Added';
      case 'INVEST':
        return isHi ? 'निवेश आवंटन (Invest)' : 'Plan Investment';
      case 'RETURN_PAYOUT':
        return isHi ? 'दैनिक रिटर्न (Return Payout)' : 'Daily Return Paid';
      case 'WITHDRAWAL':
        return isHi ? 'बैंक/UPI निकासी (Withdrawal)' : 'Withdrawal';
      case 'CAPITAL_RETURN':
        return isHi ? 'मूलधन वापसी (Capital Return)' : 'Capital Returned';
      case 'SWAP_GP':
        return isHi ? 'GP कनवर्ट/स्वैप (GP Swap)' : 'GP Swap';
      case 'SWAP_GP_TO_CP':
        return isHi ? 'GP ➔ CP रूपांतरण' : 'GP ➔ CP Swap';
      case 'TRANSFER':
        if (tx.id.includes('-recv-') || (tx.note || '').toLowerCase().includes('received') || (tx.noteHi || '').includes('प्राप्त')) {
          return isHi ? 'GP प्राप्त हुआ (Received GP)' : 'GP Received';
        }
        return isHi ? 'GP ट्रांसफर (Sent GP)' : 'P2P GP Sent';
      case 'REFERRAL_BONUS':
        return isHi ? 'रेफरल बोनस (Referral Bonus)' : 'Referral Bonus';
      default:
        return isHi ? 'लेनदेन (Transaction)' : 'Transaction';
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between flex-1 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {isHi ? 'लेनदेन का इतिहास (Transactions)' : 'Transaction Ledger & History'}
              </h3>
              <p className="text-xs text-slate-400">
                {isHi
                  ? 'जमा, रिटर्न भुगतान और निकासी का संपूर्ण ब्योरा'
                  : 'Complete audit trail of all deposits, return payouts, and withdrawals'}
              </p>
            </div>
          </div>

          <button
            id="btn-export-statement"
            onClick={handleExportPDF}
            className="self-start sm:self-center py-1.5 px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs inline-flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-emerald-500/10 active:scale-95"
            title={isHi ? 'लेनदेन विवरण PDF में सहेजें' : 'Save transaction history as PDF'}
          >
            <Printer className="w-4 h-4 text-slate-950 font-bold" />
            <span>{isHi ? 'खाता विवरण (PDF)' : 'Export Statement (PDF)'}</span>
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: isHi ? 'सभी' : 'All' },
            { id: 'PENDING', label: isHi ? '⏳ लंबित' : '⏳ Pending' },
            { id: 'DEPOSIT', label: isHi ? 'जमा' : 'Deposits' },
            { id: 'RETURN_PAYOUT', label: isHi ? 'रिटर्न' : 'Returns' },
            { id: 'INVEST', label: isHi ? 'निवेश' : 'Investments' },
            { id: 'WITHDRAWAL', label: isHi ? 'निकासी' : 'Withdrawals' },
            { id: 'TRANSFER', label: isHi ? 'GP ट्रांसफर' : 'GP Transfers' },
            { id: 'SWAP_GP', label: isHi ? 'GP स्वैप' : 'GP Swaps' },
          ].map((item) => (
            <button
              key={item.id}
              id={`btn-tx-filter-${item.id}`}
              onClick={() => setFilter(item.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                filter === item.id
                  ? 'bg-emerald-600 text-white font-bold shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filteredTransactions.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-xs">
          {isHi ? 'इस श्रेणी में कोई लेनदेन नहीं मिला।' : 'No transactions found under this filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile View: Premium Spacious Cards to avoid squishing */}
          <div className="sm:hidden space-y-3.5">
            {filteredTransactions.map((tx, idx) => {
              const isReceivedTransfer = tx.type === 'TRANSFER' && (tx.id.includes('-recv-') || (tx.note || '').toLowerCase().includes('received') || (tx.noteHi || '').includes('प्राप्त'));
              const isPositive = tx.type === 'DEPOSIT' || tx.type === 'RETURN_PAYOUT' || tx.type === 'CAPITAL_RETURN' || tx.type === 'REFERRAL_BONUS' || isReceivedTransfer;
              const formattedDate = new Date(tx.timestamp || tx.date).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div 
                  key={`${tx.id || 'tx'}-${idx}`} 
                  className="p-4 rounded-xl bg-slate-800/20 border border-slate-800/40 hover:bg-slate-800/30 transition-all flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Left: Icon & Description details */}
                    <div className="flex gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-800/80 border border-slate-700/30 flex items-center justify-center shrink-0 mt-0.5 shadow-sm text-slate-300">
                        {getTypeIcon(tx)}
                      </div>
                      <div className="space-y-1">
                        <div className="font-bold text-white text-[13px] flex flex-wrap items-center gap-1.5 leading-snug">
                          <span>{getTypeLabel(tx)}</span>
                          {tx.type === 'WITHDRAWAL' && tx.withdrawalSource && (
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-black ${
                                tx.withdrawalSource === 'ROYALTY'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/20'
                                  : 'bg-purple-500/20 text-purple-300 border border-purple-500/20'
                              }`}
                            >
                              {tx.withdrawalSource === 'ROYALTY' ? 'Royalty' : 'Earning'}
                            </span>
                          )}
                          {tx.type === 'TRANSFER' && (
                            <span className="text-[9px] font-mono px-1 rounded font-black bg-indigo-500/20 text-indigo-300 border border-indigo-500/20">
                              {(tx.method || '').includes('CP') || (tx.method || '').includes('Cash') ? 'GP➔CP' : 'GP'}
                            </span>
                          )}
                          {tx.type === 'SWAP_GP' && (
                            <span className="text-[9px] font-mono px-1 rounded font-black bg-teal-500/20 text-teal-300 border border-teal-500/20">
                              CP➔GP
                            </span>
                          )}
                          {tx.type === 'SWAP_GP_TO_CP' && (
                            <span className="text-[9px] font-mono px-1 rounded font-black bg-amber-500/20 text-amber-300 border border-amber-500/20">
                              GP➔CP
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300 leading-normal font-medium">
                          {isHi ? (tx.noteHi || tx.note) : (tx.note || tx.noteHi)}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span>ID: {tx.referenceId}</span>
                            {tx.method && <span className="text-slate-600">• {tx.method}</span>}
                          </div>
                          <div className="text-[10px] text-slate-400 font-sans">
                            {formattedDate}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Amount & Status Badge */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0 text-right">
                      {tx.type === 'TRANSFER' ? (
                        (tx.method || '').includes('CP') || (tx.method || '').includes('Cash') ? (
                          <span className="font-mono font-black text-sm text-emerald-400">
                            +{Number(tx.amount || 0).toLocaleString('en-IN')} CP
                          </span>
                        ) : (
                          <span className={`font-mono font-black text-sm ${isReceivedTransfer ? 'text-emerald-400' : 'text-indigo-300'}`}>
                            {isReceivedTransfer ? '+' : '-'}{tx.gpEarned || tx.amount} GP
                          </span>
                        )
                      ) : tx.type === 'SWAP_GP' ? (
                        <span className="font-mono font-black text-sm text-teal-300">
                          +{tx.gpEarned || tx.amount} GP
                        </span>
                      ) : tx.type === 'SWAP_GP_TO_CP' ? (
                        <span className="font-mono font-black text-sm text-amber-300">
                          +{Number(tx.amount || 0).toLocaleString('en-IN')} CP
                        </span>
                      ) : (
                        <span className={`font-mono font-black text-sm ${isPositive ? 'text-emerald-400' : 'text-slate-200'}`}>
                          {isPositive ? '+' : '-'}{formatINR(tx.amount)}
                        </span>
                      )}

                      {(tx.status === 'SUCCESS' || tx.status === 'APPROVED' || tx.status === 'APPROVED_PENDING_TRANSFER') && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>{isHi ? 'सफल' : 'Success'}</span>
                        </span>
                      )}
                      {tx.status === 'PENDING' && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 animate-pulse">
                          <span>{isHi ? 'लंबित' : 'Pending'}</span>
                        </span>
                      )}
                      {tx.status === 'REJECTED' && (
                        <div className="flex flex-col items-end gap-1">
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                            <span>{isHi ? 'अस्वीकृत' : 'Rejected'}</span>
                          </span>
                          {(tx.rejectReason || tx.rejectReasonHi) && (
                            <div className="text-[10px] text-rose-300/90 leading-tight bg-rose-950/40 p-1 rounded border border-rose-900/40 max-w-[130px] text-right">
                              {isHi && tx.rejectReasonHi ? tx.rejectReasonHi : (tx.rejectReason || tx.rejectReasonHi)}
                            </div>
                          )}
                        </div>
                      )}

                      {tx.type === 'WITHDRAWAL' && (tx.status === 'SUCCESS' || tx.status === 'APPROVED') && onViewVoucher && (
                        <button
                          onClick={() => onViewVoucher(tx)}
                          className="mt-1 px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-bold text-[10px] flex items-center gap-0.5 transition-all cursor-pointer"
                        >
                          <Receipt className="w-3 h-3 text-purple-400" />
                          <span>{isHi ? 'वाउचर' : 'Receipt'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop/Tablet Table View: Keep for wide screens with proper spacing */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800 text-[11px] uppercase tracking-wider">
                  <th className="pb-3 pl-2 font-medium">{isHi ? 'प्रकार / विवरण' : 'Type & Description'}</th>
                  <th className="pb-3 px-3 font-medium">{isHi ? 'रेफरेंस / विधि' : 'Ref / Method'}</th>
                  <th className="pb-3 px-3 font-medium">{isHi ? 'तारीख' : 'Date & Time'}</th>
                  <th className="pb-3 px-3 font-medium">{isHi ? 'स्थिति' : 'Status'}</th>
                  <th className="pb-3 pr-2 text-right font-medium">{isHi ? 'राशि (Amount)' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {filteredTransactions.map((tx, idx) => {
                  const isReceivedTransfer = tx.type === 'TRANSFER' && (tx.id.includes('-recv-') || (tx.note || '').toLowerCase().includes('received') || (tx.noteHi || '').includes('प्राप्त'));
                  const isPositive = tx.type === 'DEPOSIT' || tx.type === 'RETURN_PAYOUT' || tx.type === 'CAPITAL_RETURN' || tx.type === 'REFERRAL_BONUS' || isReceivedTransfer;
                  const formattedDate = new Date(tx.timestamp || tx.date).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr key={`${tx.id || 'tx'}-${idx}`} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                            {getTypeIcon(tx)}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              <span>{getTypeLabel(tx)}</span>
                              {tx.type === 'WITHDRAWAL' && tx.withdrawalSource && (
                                <span
                                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${
                                    tx.withdrawalSource === 'ROYALTY'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  }`}
                                >
                                  {tx.withdrawalSource === 'ROYALTY'
                                    ? (isHi ? 'रॉयल्टी (6-10 तारीख)' : 'Royalty (6th-10th)')
                                    : (isHi ? 'अर्निंग (1-5 तारीख)' : 'Earning (1st-5th)')}
                                </span>
                              )}
                              {tx.type === 'TRANSFER' && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                  {(tx.method || '').includes('CP') || (tx.method || '').includes('Cash') ? 'GP ➔ CP' : 'GP'}
                                </span>
                              )}
                              {tx.type === 'SWAP_GP' && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                                  CP ➔ GP
                                </span>
                              )}
                              {tx.type === 'SWAP_GP_TO_CP' && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  GP ➔ CP
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {isHi ? (tx.noteHi || tx.note) : (tx.note || tx.noteHi)}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-mono text-slate-300">{tx.referenceId}</div>
                        {tx.method && (
                          <div className="text-[10px] text-slate-500">{tx.method}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-slate-400 font-mono whitespace-nowrap">
                        {formattedDate}
                      </td>

                      <td className="py-3.5 px-3">
                        {(tx.status === 'SUCCESS' || tx.status === 'APPROVED' || tx.status === 'APPROVED_PENDING_TRANSFER') && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/15 px-2.5 py-1 rounded-full border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>{isHi ? 'सफल' : 'Success'}</span>
                          </span>
                        )}
                        {tx.status === 'PENDING' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-full border border-amber-500/30 animate-pulse">
                            <Clock className="w-3 h-3 text-amber-400" />
                            <span>{isHi ? 'सत्यापन जारी (Pending)' : 'Pending'}</span>
                          </span>
                        )}
                        {tx.status === 'REJECTED' && (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 bg-rose-500/15 px-2.5 py-1 rounded-full border border-rose-500/30">
                              <XCircle className="w-3 h-3 text-rose-400" />
                              <span>{isHi ? 'अस्वीकृत (Rejected)' : 'Rejected'}</span>
                            </span>
                            {(tx.rejectReason || tx.rejectReasonHi) && (
                              <div className="flex items-start gap-1 text-[10px] text-rose-300/90 max-w-[200px] leading-tight bg-rose-950/40 p-1 rounded border border-rose-900/40">
                                <AlertCircle className="w-3 h-3 text-rose-400 shrink-0 mt-0.5" />
                                <span>{isHi && tx.rejectReasonHi ? tx.rejectReasonHi : (tx.rejectReason || tx.rejectReasonHi)}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 pr-2 text-right">
                        <div className="flex flex-col items-end gap-1">
                          {tx.type === 'TRANSFER' ? (
                            (tx.method || '').includes('CP') || (tx.method || '').includes('Cash') ? (
                              <span className="font-mono font-bold text-sm text-emerald-400">
                                +{Number(tx.amount || 0).toLocaleString('en-IN')} CP
                              </span>
                            ) : (
                              <span className={`font-mono font-bold text-sm ${isReceivedTransfer ? 'text-emerald-400' : 'text-indigo-300'}`}>
                                {isReceivedTransfer ? '+' : '-'}{tx.gpEarned || tx.amount} GP
                              </span>
                            )
                          ) : tx.type === 'SWAP_GP' ? (
                            <span className="font-mono font-bold text-sm text-teal-300">
                              +{tx.gpEarned || tx.amount} GP
                            </span>
                          ) : tx.type === 'SWAP_GP_TO_CP' ? (
                            <span className="font-mono font-bold text-sm text-amber-300">
                              +{Number(tx.amount || 0).toLocaleString('en-IN')} CP
                            </span>
                          ) : (
                            <span className={`font-mono font-bold text-sm ${isPositive ? 'text-emerald-400' : 'text-slate-200'}`}>
                              {isPositive ? '+' : '-'}{formatINR(tx.amount)}
                            </span>
                          )}

                          {tx.type === 'WITHDRAWAL' && (tx.status === 'SUCCESS' || tx.status === 'APPROVED') && onViewVoucher && (
                            <button
                              onClick={() => onViewVoucher(tx)}
                              className="px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-bold text-[10px] flex items-center gap-1 transition-all cursor-pointer"
                              title={isHi ? 'TDS वाउचर देखें व प्रिंट करें' : 'View & Print Payment Voucher'}
                            >
                              <Receipt className="w-3 h-3 text-purple-400" />
                              <span>{isHi ? '🧾 वाउचर' : 'Receipt'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HIDDEN PRINT STATEMENT CANVAS */}
      <div id="statement-print-canvas" className="hidden">
        <div className="p-8 bg-white text-slate-900 font-sans" style={{ color: '#0f172a' }}>
          {/* Header */}
          <div className="text-center pb-6 border-b-2 border-slate-900">
            <h1 className="text-2xl font-black tracking-wider text-slate-950 uppercase font-serif">
              {companyProfile.companyName}
            </h1>
            {companyProfile.companyNameHi && (
              <p className="text-xs font-bold text-slate-700 mt-1 font-sans">
                {companyProfile.companyNameHi}
              </p>
            )}
            <div className="mt-2 text-[10px] text-slate-600 font-mono space-y-0.5">
              <p>CIN: {companyProfile.cin} | PAN: {companyProfile.pan} | GSTIN: {companyProfile.gstin}</p>
              <p>Registered Office: {companyProfile.registeredAddress}</p>
              <p>Website: {companyProfile.websiteUrl} | Email: {companyProfile.supportEmail}</p>
            </div>
          </div>

          {/* Statement Title & Timestamp */}
          <div className="my-6 flex justify-between items-end border-b pb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 uppercase">
                Official Account Statement & Ledger
              </h2>
              <p className="text-[11px] text-slate-600 font-bold font-sans">
                आधिकारिक लेनदेन खाता विवरण एवं खाता बही
              </p>
            </div>
            <div className="text-right text-[10px] text-slate-600 font-mono">
              <p><strong>Generated On:</strong> {new Date().toLocaleString('en-IN', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
              })}</p>
              <p><strong>Statement Period:</strong> All Time / लाइफटाइम</p>
            </div>
          </div>

          {/* User Details Block */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl mb-6 text-xs font-sans">
            <div>
              <span className="text-slate-500 uppercase block text-[9px] font-bold tracking-wider">Account Holder Name</span>
              <span className="font-extrabold text-slate-900 text-sm">{userName}</span>
            </div>
            <div>
              <span className="text-slate-500 uppercase block text-[9px] font-bold tracking-wider">Login / Investor ID</span>
              <span className="font-mono font-bold text-slate-900">{userLoginId}</span>
            </div>
            <div>
              <span className="text-slate-500 uppercase block text-[9px] font-bold tracking-wider">Registered Mobile</span>
              <span className="font-mono font-bold text-slate-900">{userPhone}</span>
            </div>
            <div>
              <span className="text-slate-500 uppercase block text-[9px] font-bold tracking-wider">Document Status</span>
              <span className="text-emerald-700 font-extrabold uppercase">Officially Verified Ledger</span>
            </div>
          </div>

          {/* Summary Statistics */}
          <div className="grid grid-cols-4 gap-3 mb-6 font-sans">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <span className="text-[9px] text-slate-500 uppercase block font-bold">Total Deposited</span>
              <span className="text-sm font-black text-slate-900 font-mono">{formatINR(successDeposits)}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <span className="text-[9px] text-slate-500 uppercase block font-bold">Total Investments</span>
              <span className="text-sm font-black text-slate-900 font-mono">{formatINR(totalInvestments)}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <span className="text-[9px] text-slate-500 uppercase block font-bold">Total Returns Paid</span>
              <span className="text-sm font-black text-slate-900 font-mono">{formatINR(totalReturnsPaid)}</span>
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-center">
              <span className="text-[9px] text-emerald-800 uppercase block font-bold">Net Outflows</span>
              <span className="text-sm font-black text-emerald-900 font-mono">{formatINR(successWithdrawals)}</span>
            </div>
          </div>

          {/* Transaction Ledger Table */}
          <div className="mb-8 font-sans">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-800 font-bold uppercase tracking-wider text-[9px]">
                  <th className="py-2 px-2">Date & Time</th>
                  <th className="py-2 px-2">Type / Description</th>
                  <th className="py-2 px-2">Reference ID</th>
                  <th className="py-2 px-2">Method</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {transactions.map((tx, idx) => {
                  const isPositive = tx.type === 'DEPOSIT' || tx.type === 'RETURN_PAYOUT' || tx.type === 'CAPITAL_RETURN';
                  const formattedDate = new Date(tx.timestamp || tx.date).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <tr key={`${tx.id || 'tx'}-${idx}`} className="text-slate-800">
                      <td className="py-2 px-2 whitespace-nowrap">{formattedDate}</td>
                      <td className="py-2 px-2">
                        <div className="font-bold">{getTypeLabel(tx)}</div>
                        <div className="text-[9px] text-slate-500 font-sans">{isHi ? tx.noteHi : tx.note}</div>
                      </td>
                      <td className="py-2 px-2 text-[11px] font-mono">{tx.referenceId}</td>
                      <td className="py-2 px-2 capitalize">{tx.method || 'Internal Transfer'}</td>
                      <td className="py-2 px-2">
                        <span className={`font-bold text-[9px] px-1.5 py-0.5 rounded ${
                          tx.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                          tx.status === 'PENDING' ? 'bg-amber-100 text-amber-800 border border-amber-200' : 
                          'bg-rose-100 text-rose-800 border border-rose-200'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className={`py-2 px-2 text-right font-bold text-sm ${isPositive ? 'text-emerald-700' : 'text-slate-900'}`}>
                        {isPositive ? '+' : '-'}{formatINR(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Signatory Section */}
          <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-300 text-center text-xs mt-12 font-sans">
            <div>
              <div className="relative inline-block">
                <span className="font-serif italic font-bold text-slate-800 text-sm">
                  {companyProfile.authorizedSignatory}
                </span>
                {/* Seal overlay */}
                <div className="absolute -top-6 -left-12 w-20 h-20 rounded-full border border-dashed border-emerald-600/30 flex flex-col items-center justify-center p-1 text-[8px] font-black uppercase text-emerald-700/40 text-center leading-tight rotate-12 select-none pointer-events-none">
                  <span>GCAP TRUST</span>
                  <span className="font-mono text-[6px] text-slate-400">SEAL & SIGN</span>
                  <span>MUMBAI</span>
                </div>
              </div>
              <div className="w-36 h-0.5 bg-slate-400 mx-auto mb-1 mt-2"></div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                Authorized Signatory
              </span>
              <span className="text-[8px] text-slate-400 block font-mono">
                {companyProfile.signatoryDesignation}
              </span>
            </div>
            <div>
              <div className="h-8 flex items-center justify-center text-slate-600 font-bold font-sans">
                [ AUTOMATED COMPTROLLER VERIFICATION ]
              </div>
              <div className="w-36 h-0.5 bg-slate-400 mx-auto mb-1"></div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                GCap Financial Comptroller
              </span>
              <span className="text-[8px] text-slate-400 block font-mono">
                System Audited Ledgers
              </span>
            </div>
          </div>

          {/* Legal Footnote */}
          <div className="mt-8 text-center text-[8px] text-slate-400 border-t pt-4 font-mono leading-relaxed">
            <p>This is a computer-generated, officially sealed account statement requiring no physical signatures for validity. All balances are subject to trust terms.</p>
            <p className="mt-0.5">यह एक कंप्यूटर जनित खाता विवरण है जिस पर हस्ताक्षर की आवश्यकता नहीं है। सभी विसंगतियाँ 7 दिनों में सूचित की जानी चाहिए।</p>
          </div>
        </div>
      </div>
    </div>
  );
};
