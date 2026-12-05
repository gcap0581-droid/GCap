import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Layers,
  Scale,
  Warehouse,
  Briefcase,
  Package,
  Plus,
  Search,
  FileText,
  Receipt,
  ArrowLeftRight,
  Sliders,
  BarChart3,
  TrendingUp,
  Download,
  Printer,
  Edit3,
  Trash2,
  X,
  Check,
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import {
  ActiveInvestment,
  CompanyProfile,
  CompanyTreasury,
  Language,
  Transaction,
  UserProfile,
  Wallet,
} from '../../types';
import { formatINR } from '../../utils/storage';
import { apiFetch } from '../../utils/apiConfig';
import {
  fetchTallyStateFromFirestore,
  saveTallyStateToFirestore,
  subscribeTallyStateFromFirestore,
} from '../../lib/firestoreBridge';
import {
  DEFAULT_SYSTEM_LEDGERS,
  DEFAULT_TALLY_STATE,
  TallyCostCentre,
  TallyFeatures,
  TallyGodown,
  TallyGroup,
  TallyLedger,
  TallyNature,
  TallyPersistentState,
  TallyStockItem,
  TallyUnit,
  TallyVoucher,
  TallyVoucherItemLine,
  TallyVoucherType,
} from './tallyTypes';

interface TallyPrimeWorkspaceProps {
  adminUser?: UserProfile | null;
  language: Language;
  users: UserProfile[];
  investments: ActiveInvestment[];
  transactions: Transaction[];
  treasury?: CompanyTreasury | null;
  wallets?: Record<string, Wallet>;
  companyProfile?: CompanyProfile;
}

type TallyScreen =
  | 'GATEWAY'
  | 'MASTERS'
  | 'VOUCHER_ENTRY'
  | 'DAY_BOOK'
  | 'LEDGER_BOOK'
  | 'REPORTS';

type MasterCategory = 'LEDGERS' | 'GROUPS' | 'UNITS' | 'GODOWNS' | 'COST_CENTRES' | 'STOCK_ITEMS';
type ReportTab = 'TRIAL_BALANCE' | 'PNL' | 'BALANCE_SHEET' | 'STOCK_SUMMARY' | 'GST_TDS';

const TALLY_LOCAL_KEY = 'gcap_tally_prime_state_v1';

function safeDateStr(ts?: number, dateStr?: string): string {
  if (dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) return dateStr.slice(0, 10);
  if (ts && !Number.isNaN(ts)) return new Date(ts).toISOString().slice(0, 10);
  if (dateStr) {
    const parsed = new Date(dateStr);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export const TallyPrimeWorkspace: React.FC<TallyPrimeWorkspaceProps> = ({
  adminUser,
  language,
  users = [],
  transactions = [],
  treasury,
  companyProfile,
}) => {
  const isHi = language === 'hi';
  const isStrictAdmin = adminUser?.role === 'ADMIN';

  const [tallyState, setTallyState] = useState<TallyPersistentState>(() => {
    try {
      const raw = localStorage.getItem(TALLY_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_TALLY_STATE,
          ...parsed,
          features: { ...DEFAULT_TALLY_STATE.features, ...(parsed.features || {}) },
        };
      }
    } catch {}
    return DEFAULT_TALLY_STATE;
  });

  const [screen, setScreen] = useState<TallyScreen>('GATEWAY');
  const [masterCat, setMasterCat] = useState<MasterCategory>('LEDGERS');
  const [reportTab, setReportTab] = useState<ReportTab>('TRIAL_BALANCE');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('ALL');
  const [selectedLedgerId, setSelectedLedgerId] = useState<string>('led-axis-bank');

  // Voucher Entry State
  const [voucherType, setVoucherType] = useState<TallyVoucherType>('PAYMENT');
  const [voucherDate, setVoucherDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [drLedgerId, setDrLedgerId] = useState<string>('led-office-exp');
  const [crLedgerId, setCrLedgerId] = useState<string>('led-axis-bank');
  const [voucherAmount, setVoucherAmount] = useState<string>('');
  const [voucherCostCentreId, setVoucherCostCentreId] = useState<string>('cc-hq');
  const [voucherNarration, setVoucherNarration] = useState<string>('');
  const [voucherItems, setVoucherItems] = useState<TallyVoucherItemLine[]>([]);
  const [dayBookTypeFilter, setDayBookTypeFilter] = useState<string>('ALL');
  const [dayBookDateFilter, setDayBookDateFilter] = useState<string>('');

  // Modals
  const [featuresModalOpen, setFeaturesModalOpen] = useState(false);
  const [masterModalOpen, setMasterModalOpen] = useState(false);
  const [editingMasterId, setEditingMasterId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Form states for Master Create/Alter modal
  const [formName, setFormName] = useState('');
  const [formAlias, setFormAlias] = useState('');
  const [formGroupId, setFormGroupId] = useState('grp-creditors');
  const [formOpeningBal, setFormOpeningBal] = useState('0');
  const [formOpeningType, setFormOpeningType] = useState<'Dr' | 'Cr'>('Cr');
  const [formPhone, setFormPhone] = useState('');
  const [formGstin, setFormGstin] = useState('');
  const [formNature, setFormNature] = useState<TallyNature>('LIABILITIES');
  const [formParent, setFormParent] = useState('Current Liabilities');
  const [formUqc, setFormUqc] = useState('NOS-NUMBERS');
  const [formDecimals, setFormDecimals] = useState('0');
  const [formKind, setFormKind] = useState<'GODOWN' | 'CATEGORY'>('GODOWN');
  const [formAddress, setFormAddress] = useState('');
  const [formHsn, setFormHsn] = useState('997159');
  const [formUnitId, setFormUnitId] = useState('unit-nos');
  const [formGodownId, setFormGodownId] = useState('gd-main');
  const [formGstRate, setFormGstRate] = useState('18');
  const [formQty, setFormQty] = useState('0');
  const [formRate, setFormRate] = useState('0');
  const [formCategory, setFormCategory] = useState('Primary Cost Category');

  // F11 Features draft
  const [featuresDraft, setFeaturesDraft] = useState<TallyFeatures>(tallyState.features);

  // Load and subscribe in real-time to Firebase Firestore + Server API (Admin only)
  useEffect(() => {
    if (!isStrictAdmin || !adminUser?.id) return;
    let active = true;

    const mergeWithDefaults = (incoming: any): TallyPersistentState => ({
      ...DEFAULT_TALLY_STATE,
      ...incoming,
      features: {
        ...DEFAULT_TALLY_STATE.features,
        ...(incoming?.features || {}),
      },
    });

    const getTs = (s?: any) => {
      if (!s?.updatedAt) return 0;
      const t = new Date(s.updatedAt).getTime();
      return Number.isNaN(t) ? 0 : t;
    };

    const applyIfNewer = (incoming: any) => {
      if (!active || !incoming) return;
      const normalized = mergeWithDefaults(incoming);
      setTallyState((prev) => {
        const prevTs = getTs(prev);
        const incTs = getTs(normalized);
        if (prevTs > incTs && prevTs > 0) return prev;
        try {
          localStorage.setItem(TALLY_LOCAL_KEY, JSON.stringify(normalized));
        } catch {}
        setFeaturesDraft(normalized.features);
        return normalized;
      });
    };

    // 1. Real-time Firestore listener so edits from any device/URL reflect immediately
    const unsubFirestore = subscribeTallyStateFromFirestore((remoteTally) => {
      applyIfNewer(remoteTally);
    });

    // 2. Fetch authoritative state from Firebase + Server API in parallel
    (async () => {
      try {
        const [fsTally, apiTally] = await Promise.all([
          fetchTallyStateFromFirestore().catch(() => null),
          apiFetch(`/api/tally/state?userId=${encodeURIComponent(adminUser.id)}&fresh=1`, {
            headers: { 'x-user-id': adminUser.id },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => (d?.success ? d.tallyState : null))
            .catch(() => null),
        ]);

        if (!active) return;

        const fsTs = getTs(fsTally);
        const apiTs = getTs(apiTally);
        const chosen = fsTally && (!apiTally || fsTs >= apiTs) ? fsTally : apiTally;

        if (chosen) {
          const merged = mergeWithDefaults(chosen);
          applyIfNewer(merged);
          // If Firestore didn't have it or server was newer, push to Firestore
          if (!fsTally || apiTs > fsTs) {
            saveTallyStateToFirestore(merged).catch(() => {});
          }
        } else {
          // Neither Firebase nor server has saved state yet -> seed Firebase with current state
          const initialSeed: TallyPersistentState = {
            ...tallyState,
            updatedAt: tallyState.updatedAt || new Date().toISOString(),
          };
          saveTallyStateToFirestore(initialSeed).catch(() => {});
          apiFetch('/api/tally/state', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-user-id': adminUser.id,
            },
            body: JSON.stringify({ userId: adminUser.id, tallyState: initialSeed }),
          }).catch(() => {});
        }
      } catch {}
    })();

    return () => {
      active = false;
      unsubFirestore();
    };
  }, [isStrictAdmin, adminUser?.id]);

  const persistTallyState = async (next: TallyPersistentState, toastMsg?: string) => {
    if (!isStrictAdmin || !adminUser?.id) return;
    const stamped: TallyPersistentState = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    setTallyState(stamped);
    try {
      localStorage.setItem(TALLY_LOCAL_KEY, JSON.stringify(stamped));
    } catch {}
    if (toastMsg) {
      setStatusNotice(toastMsg);
      setTimeout(() => setStatusNotice(''), 3000);
    }
    await Promise.allSettled([
      saveTallyStateToFirestore(stamped),
      apiFetch('/api/tally/state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': adminUser.id,
        },
        body: JSON.stringify({ userId: adminUser.id, tallyState: stamped }),
      }),
    ]);
  };

  // Keyboard shortcuts (Tally Prime style)
  useEffect(() => {
    if (!isStrictAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        if (masterModalOpen) setMasterModalOpen(false);
        else if (featuresModalOpen) setFeaturesModalOpen(false);
        else if (screen !== 'GATEWAY') setScreen('GATEWAY');
        return;
      }
      if (inInput) return;
      if (e.key === 'F4') {
        e.preventDefault();
        setVoucherType('CONTRA');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F5') {
        e.preventDefault();
        setVoucherType('PAYMENT');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F6') {
        e.preventDefault();
        setVoucherType('RECEIPT');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F7') {
        e.preventDefault();
        setVoucherType('JOURNAL');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F8') {
        e.preventDefault();
        setVoucherType('SALES');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F9') {
        e.preventDefault();
        setVoucherType('PURCHASE');
        setScreen('VOUCHER_ENTRY');
      } else if (e.key === 'F11') {
        e.preventDefault();
        setFeaturesDraft(tallyState.features);
        setFeaturesModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStrictAdmin, masterModalOpen, featuresModalOpen, screen, tallyState.features]);

  // 1. Build Unified Ledgers List = System Ledgers + Auto User Ledgers (by Login ID) + Custom Ledgers
  const allLedgers: TallyLedger[] = useMemo(() => {
    const userLedgers: TallyLedger[] = (users || [])
      .filter((u) => u && u.id && u.role !== 'ADMIN')
      .map((u) => {
        const login = String(u.loginId || u.phone || u.id).trim();
        return {
          id: `led-usr-${u.id}`,
          name: `${u.name} (${login})`,
          alias: login,
          groupId: 'grp-creditors',
          groupName: 'Sundry Creditors',
          openingBalance: 0,
          openingType: 'Cr' as const,
          phone: u.phone,
          email: u.email,
          pan: u.panNumber,
          bankAccount: u.bankDetails?.accountNumber,
          ifsc: u.bankDetails?.ifscCode,
          isUserLedger: true,
          userId: u.id,
        };
      });

    const sysLedgers = DEFAULT_SYSTEM_LEDGERS.map((l) => {
      if (l.id === 'led-axis-bank' && treasury && typeof treasury.balance === 'number') {
        return { ...l, openingBalance: treasury.balance };
      }
      return l;
    });

    const custom = tallyState.customLedgers || [];
    return [...sysLedgers, ...userLedgers, ...custom];
  }, [users, tallyState.customLedgers, treasury]);

  // 2. Map GCap Platform Transactions cleanly to Double-Entry Tally Vouchers
  const autoSyncedVouchers: TallyVoucher[] = useMemo(() => {
    const validUserIds = new Set((users || []).map((u) => u?.id).filter(Boolean));

    const findUserLedger = (t: Transaction): TallyLedger | undefined => {
      if (t.userId && validUserIds.has(t.userId)) {
        return allLedgers.find((l) => l.userId === t.userId);
      }
      if (t.userLoginId) {
        const clean = String(t.userLoginId).toLowerCase().trim();
        return allLedgers.find((l) => l.alias?.toLowerCase() === clean);
      }
      return undefined;
    };

    return (transactions || [])
      .filter((t) => t && t.status !== 'REJECTED' && t.status !== 'FAILED' && Number(t.amount) > 0)
      .slice(0, 400)
      .map((t, idx) => {
        const uLedger = findUserLedger(t);
        const partyId = uLedger?.id || 'led-capital';
        const partyName = uLedger?.name || t.userName || 'Investor A/c';
        const amt = Number(t.amount) || 0;
        const dateStr = safeDateStr(t.timestamp, t.date);

        let vType: TallyVoucherType = 'JOURNAL';
        let drId = 'led-axis-bank';
        let drName = 'Axis Bank Ltd. (924010008662307)';
        let crId = partyId;
        let crName = partyName;

        if (t.type === 'DEPOSIT' || t.type === 'ADMIN_ADD') {
          vType = 'RECEIPT';
          drId = 'led-axis-bank';
          drName = 'Axis Bank Ltd. (924010008662307)';
          crId = partyId;
          crName = partyName;
        } else if (t.type === 'WITHDRAWAL' || t.type === 'WITHDRAW' || t.type === 'ADMIN_DEDUCT') {
          vType = 'PAYMENT';
          drId = partyId;
          drName = partyName;
          crId = 'led-axis-bank';
          crName = 'Axis Bank Ltd. (924010008662307)';
        } else if (t.type === 'INVEST') {
          vType = 'JOURNAL';
          drId = 'led-investment-pool';
          drName = 'Active Investment Schemes Pool';
          crId = partyId;
          crName = partyName;
        } else if (t.type === 'RETURN_PAYOUT' || t.type === 'REFERRAL_BONUS') {
          vType = 'JOURNAL';
          drId = 'led-roi-payout';
          drName = 'Plan ROI & Royalty Payouts';
          crId = partyId;
          crName = partyName;
        } else if (t.type === 'SWAP_GP') {
          vType = 'CONTRA';
          drId = partyId;
          drName = partyName;
          crId = 'led-cash';
          crName = 'Cash';
        }

        return {
          id: `v-auto-${t.id}`,
          voucherNo: t.referenceId || `GC-${1001 + idx}`,
          voucherType: vType,
          date: dateStr,
          timestamp: t.timestamp || Date.now(),
          drLedgerId: drId,
          drLedgerName: drName,
          crLedgerId: crId,
          crLedgerName: crName,
          amount: amt,
          narration: t.noteHi && isHi ? t.noteHi : (t.note || `${t.type} - ${partyName}`),
          isAutoSynced: true,
          sourceTxnId: t.id,
        };
      });
  }, [transactions, allLedgers, users, isHi]);

  const allVouchers: TallyVoucher[] = useMemo(() => {
    const combined = [...(tallyState.vouchers || []), ...autoSyncedVouchers];
    return combined.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [tallyState.vouchers, autoSyncedVouchers]);

  // 3. Compute Ledger Balances (Opening + Debit - Credit)
  const ledgerBalances = useMemo(() => {
    const map: Record<
      string,
      { openingSigned: number; totalDr: number; totalCr: number; closingSigned: number; closingAbs: number; closingType: 'Dr' | 'Cr' }
    > = {};

    allLedgers.forEach((l) => {
      const op = l.openingType === 'Dr' ? Number(l.openingBalance || 0) : -Number(l.openingBalance || 0);
      map[l.id] = {
        openingSigned: op,
        totalDr: 0,
        totalCr: 0,
        closingSigned: op,
        closingAbs: Math.abs(op),
        closingType: op >= 0 ? 'Dr' : 'Cr',
      };
    });

    allVouchers.forEach((v) => {
      const amt = Number(v.amount) || 0;
      if (map[v.drLedgerId]) {
        map[v.drLedgerId].totalDr += amt;
        map[v.drLedgerId].closingSigned += amt;
      }
      if (map[v.crLedgerId]) {
        map[v.crLedgerId].totalCr += amt;
        map[v.crLedgerId].closingSigned -= amt;
      }
    });

    Object.keys(map).forEach((k) => {
      const item = map[k];
      item.closingAbs = Math.abs(Math.round(item.closingSigned * 100) / 100);
      item.closingType = item.closingSigned >= 0 ? 'Dr' : 'Cr';
    });

    return map;
  }, [allLedgers, allVouchers]);

  // 4. Financial Statements Calculations
  const financialTotals = useMemo(() => {
    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalIncome = 0;
    let totalExpenses = 0;
    let trialDr = 0;
    let trialCr = 0;

    const groupTotals: Record<string, { group: TallyGroup; dr: number; cr: number }> = {};
    tallyState.groups.forEach((g) => {
      groupTotals[g.id] = { group: g, dr: 0, cr: 0 };
    });

    allLedgers.forEach((l) => {
      const bal = ledgerBalances[l.id];
      if (!bal) return;
      if (bal.closingType === 'Dr') {
        trialDr += bal.closingAbs;
      } else {
        trialCr += bal.closingAbs;
      }
      const grp = tallyState.groups.find((g) => g.id === l.groupId);
      if (grp) {
        if (!groupTotals[grp.id]) groupTotals[grp.id] = { group: grp, dr: 0, cr: 0 };
        if (bal.closingType === 'Dr') groupTotals[grp.id].dr += bal.closingAbs;
        else groupTotals[grp.id].cr += bal.closingAbs;

        if (grp.nature === 'ASSETS') totalAssets += bal.closingSigned;
        else if (grp.nature === 'LIABILITIES') totalLiabilities += -bal.closingSigned;
        else if (grp.nature === 'INCOME') totalIncome += -bal.closingSigned;
        else if (grp.nature === 'EXPENSES') totalExpenses += bal.closingSigned;
      }
    });

    const netProfit = totalIncome - totalExpenses;
    const totalStockValue = tallyState.stockItems.reduce(
      (sum, item) => sum + (Number(item.openingQty) || 0) * (Number(item.openingRate) || 0),
      0
    );

    const salesVouchers = allVouchers.filter((v) => v.voucherType === 'SALES');
    const purchaseVouchers = allVouchers.filter((v) => v.voucherType === 'PURCHASE');
    const outputGst = salesVouchers.reduce((s, v) => s + (Number(v.gstAmount) || 0), 0);
    const inputGst = purchaseVouchers.reduce((s, v) => s + (Number(v.gstAmount) || 0), 0);
    const totalTds = transactions.reduce((s, t) => s + (Number(t.tdsAmount) || 0), 0);

    return {
      totalAssets,
      totalLiabilities,
      totalIncome,
      totalExpenses,
      netProfit,
      trialDr,
      trialCr,
      totalStockValue,
      outputGst,
      inputGst,
      totalTds,
      groupTotals: Object.values(groupTotals),
    };
  }, [allLedgers, ledgerBalances, tallyState.groups, tallyState.stockItems, allVouchers, transactions]);

  // Filtered ledgers for search/group filter
  const filteredLedgers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLedgers.filter((l) => {
      if (selectedGroupFilter !== 'ALL' && l.groupId !== selectedGroupFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        (l.alias && l.alias.toLowerCase().includes(q)) ||
        l.groupName.toLowerCase().includes(q) ||
        (l.phone && l.phone.toLowerCase().includes(q))
      );
    });
  }, [allLedgers, searchQuery, selectedGroupFilter]);

  const godownCount = tallyState.godowns.filter((g) => g.kind === 'GODOWN').length;
  const categoryCount = tallyState.godowns.filter((g) => g.kind === 'CATEGORY').length;

  // Open Master Create/Edit Modal
  const openCreateMaster = (cat: MasterCategory) => {
    setMasterCat(cat);
    setEditingMasterId(null);
    setFormName('');
    setFormAlias('');
    setFormGroupId('grp-creditors');
    setFormOpeningBal('0');
    setFormOpeningType('Cr');
    setFormPhone('');
    setFormGstin('');
    setFormNature('LIABILITIES');
    setFormParent('Current Liabilities');
    setFormUqc('NOS-NUMBERS');
    setFormDecimals('0');
    setFormKind('GODOWN');
    setFormAddress('');
    setFormHsn('997159');
    setFormUnitId(tallyState.units[0]?.id || 'unit-nos');
    setFormGodownId(tallyState.godowns.find((g) => g.kind === 'GODOWN')?.id || 'gd-main');
    setFormGstRate('18');
    setFormQty('10');
    setFormRate('1000');
    setFormCategory('Primary Cost Category');
    setMasterModalOpen(true);
  };

  const handleSaveMaster = () => {
    if (!formName.trim()) return;

    if (masterCat === 'LEDGERS') {
      const grp = tallyState.groups.find((g) => g.id === formGroupId);
      const newLedger: TallyLedger = {
        id: editingMasterId || `led-cust-${Date.now()}`,
        name: formName.trim(),
        alias: formAlias.trim() || undefined,
        groupId: formGroupId,
        groupName: grp?.name || 'Sundry Creditors',
        openingBalance: Number(formOpeningBal) || 0,
        openingType: formOpeningType,
        phone: formPhone.trim() || undefined,
        gstin: formGstin.trim() || undefined,
      };
      const updated = editingMasterId
        ? tallyState.customLedgers.map((l) => (l.id === editingMasterId ? newLedger : l))
        : [newLedger, ...tallyState.customLedgers];
      persistTallyState(
        { ...tallyState, customLedgers: updated },
        isHi ? `लेजर "${newLedger.name}" सुरक्षित हो गया` : `Ledger "${newLedger.name}" saved`
      );
    } else if (masterCat === 'GROUPS') {
      const newGroup: TallyGroup = {
        id: editingMasterId || `grp-cust-${Date.now()}`,
        name: formName.trim(),
        nameHi: formName.trim(),
        parent: formParent,
        nature: formNature,
      };
      const updated = editingMasterId
        ? tallyState.groups.map((g) => (g.id === editingMasterId ? newGroup : g))
        : [...tallyState.groups, newGroup];
      persistTallyState(
        { ...tallyState, groups: updated },
        isHi ? `ग्रुप "${newGroup.name}" सुरक्षित हो गया` : `Group "${newGroup.name}" saved`
      );
    } else if (masterCat === 'UNITS') {
      const newUnit: TallyUnit = {
        id: editingMasterId || `unit-${Date.now()}`,
        symbol: formName.trim(),
        formalName: formAlias.trim() || formName.trim(),
        uqc: formUqc,
        decimalPlaces: Number(formDecimals) || 0,
      };
      const updated = editingMasterId
        ? tallyState.units.map((u) => (u.id === editingMasterId ? newUnit : u))
        : [...tallyState.units, newUnit];
      persistTallyState(
        { ...tallyState, units: updated },
        isHi ? `यूनिट "${newUnit.symbol}" सुरक्षित हो गई` : `Unit "${newUnit.symbol}" saved`
      );
    } else if (masterCat === 'GODOWNS') {
      const newGd: TallyGodown = {
        id: editingMasterId || `gd-${Date.now()}`,
        name: formName.trim(),
        parent: formParent || 'Primary',
        address: formAddress.trim() || undefined,
        kind: formKind,
      };
      const updated = editingMasterId
        ? tallyState.godowns.map((g) => (g.id === editingMasterId ? newGd : g))
        : [...tallyState.godowns, newGd];
      persistTallyState(
        { ...tallyState, godowns: updated },
        isHi ? `"${newGd.name}" सुरक्षित हो गया` : `"${newGd.name}" saved`
      );
    } else if (masterCat === 'COST_CENTRES') {
      const newCc: TallyCostCentre = {
        id: editingMasterId || `cc-${Date.now()}`,
        name: formName.trim(),
        category: formCategory,
        parent: 'Primary',
      };
      const updated = editingMasterId
        ? tallyState.costCentres.map((c) => (c.id === editingMasterId ? newCc : c))
        : [...tallyState.costCentres, newCc];
      persistTallyState(
        { ...tallyState, costCentres: updated },
        isHi ? `कॉस्ट सेंटर "${newCc.name}" सुरक्षित हो गया` : `Cost Centre "${newCc.name}" saved`
      );
    } else if (masterCat === 'STOCK_ITEMS') {
      const unitObj = tallyState.units.find((u) => u.id === formUnitId);
      const gdObj = tallyState.godowns.find((g) => g.id === formGodownId);
      const newItem: TallyStockItem = {
        id: editingMasterId || `stk-${Date.now()}`,
        name: formName.trim(),
        hsn: formHsn.trim() || '997159',
        category: formCategory || 'General',
        unitId: formUnitId,
        unitSymbol: unitObj?.symbol || 'Nos',
        godownId: formGodownId,
        godownName: gdObj?.name || 'Main Location',
        gstRate: Number(formGstRate) || 0,
        openingQty: Number(formQty) || 0,
        openingRate: Number(formRate) || 0,
      };
      const updated = editingMasterId
        ? tallyState.stockItems.map((s) => (s.id === editingMasterId ? newItem : s))
        : [...tallyState.stockItems, newItem];
      persistTallyState(
        { ...tallyState, stockItems: updated },
        isHi ? `स्टॉक आइटम "${newItem.name}" सुरक्षित हो गया` : `Stock Item "${newItem.name}" saved`
      );
    }

    setMasterModalOpen(false);
  };

  const handleDeleteCustomMaster = (cat: MasterCategory, id: string) => {
    if (cat === 'LEDGERS') {
      persistTallyState(
        { ...tallyState, customLedgers: tallyState.customLedgers.filter((l) => l.id !== id) },
        isHi ? 'लेजर हटाया गया' : 'Ledger deleted'
      );
    } else if (cat === 'GROUPS') {
      persistTallyState(
        { ...tallyState, groups: tallyState.groups.filter((g) => g.id !== id) },
        isHi ? 'ग्रुप हटाया गया' : 'Group deleted'
      );
    } else if (cat === 'UNITS') {
      persistTallyState(
        { ...tallyState, units: tallyState.units.filter((u) => u.id !== id) },
        isHi ? 'यूनिट हटाई गई' : 'Unit deleted'
      );
    } else if (cat === 'GODOWNS') {
      persistTallyState(
        { ...tallyState, godowns: tallyState.godowns.filter((g) => g.id !== id) },
        isHi ? 'गोदाम/श्रेणी हटाई गई' : 'Godown/Category deleted'
      );
    } else if (cat === 'COST_CENTRES') {
      persistTallyState(
        { ...tallyState, costCentres: tallyState.costCentres.filter((c) => c.id !== id) },
        isHi ? 'कॉस्ट सेंटर हटाया गया' : 'Cost Centre deleted'
      );
    } else if (cat === 'STOCK_ITEMS') {
      persistTallyState(
        { ...tallyState, stockItems: tallyState.stockItems.filter((s) => s.id !== id) },
        isHi ? 'स्टॉक आइटम हटाया गया' : 'Stock Item deleted'
      );
    }
  };

  // Add Stock Line in Sales/Purchase Voucher
  const handleAddVoucherItemLine = () => {
    const firstItem = tallyState.stockItems[0];
    if (!firstItem) return;
    setVoucherItems((prev) => [
      ...prev,
      {
        itemId: firstItem.id,
        itemName: firstItem.name,
        qty: 1,
        unitSymbol: firstItem.unitSymbol,
        rate: firstItem.openingRate,
        gstRate: firstItem.gstRate,
        amount: firstItem.openingRate,
      },
    ]);
  };

  const computedItemSubtotal = voucherItems.reduce((s, it) => s + it.qty * it.rate, 0);
  const computedItemGst = tallyState.features.enableGst
    ? voucherItems.reduce((s, it) => s + (it.qty * it.rate * it.gstRate) / 100, 0)
    : 0;
  const effectiveVoucherAmount =
    voucherItems.length > 0 ? Math.round((computedItemSubtotal + computedItemGst) * 100) / 100 : Number(voucherAmount) || 0;

  const handleSaveVoucher = () => {
    if (effectiveVoucherAmount <= 0 || !drLedgerId || !crLedgerId || drLedgerId === crLedgerId) {
      setStatusNotice(
        isHi
          ? 'कृपया अलग-अलग डेबिट (Dr) व क्रेडिट (Cr) लेजर और सही राशि दर्ज करें।'
          : 'Please select distinct Debit and Credit ledgers and a valid amount.'
      );
      setTimeout(() => setStatusNotice(''), 3000);
      return;
    }

    const drL = allLedgers.find((l) => l.id === drLedgerId);
    const crL = allLedgers.find((l) => l.id === crLedgerId);
    const cc = tallyState.costCentres.find((c) => c.id === voucherCostCentreId);

    const newVoucher: TallyVoucher = {
      id: `v-man-${Date.now()}`,
      voucherNo: `${voucherType.slice(0, 3)}-${tallyState.vouchers.length + 101}`,
      voucherType,
      date: voucherDate,
      timestamp: new Date(`${voucherDate}T12:00:00`).getTime() || Date.now(),
      drLedgerId,
      drLedgerName: drL?.name || drLedgerId,
      crLedgerId,
      crLedgerName: crL?.name || crLedgerId,
      amount: effectiveVoucherAmount,
      gstAmount: computedItemGst > 0 ? Math.round(computedItemGst * 100) / 100 : undefined,
      costCentreId: cc?.id,
      costCentreName: cc?.name,
      narration: voucherNarration.trim() || `${voucherType} voucher entry`,
      items: voucherItems.length > 0 ? voucherItems : undefined,
      isAutoSynced: false,
    };

    persistTallyState(
      { ...tallyState, vouchers: [newVoucher, ...tallyState.vouchers] },
      isHi
        ? `वाउचर #${newVoucher.voucherNo} (${formatINR(newVoucher.amount)}) सफलतापूर्वक दर्ज हुआ`
        : `Voucher #${newVoucher.voucherNo} (${formatINR(newVoucher.amount)}) saved`
    );

    setVoucherAmount('');
    setVoucherNarration('');
    setVoucherItems([]);
  };

  const handleExportCsv = () => {
    const rows = [
      ['Voucher No', 'Date', 'Type', 'Debit Ledger', 'Credit Ledger', 'Amount', 'Narration'],
      ...allVouchers.map((v) => [
        v.voucherNo,
        v.date,
        v.voucherType,
        `"${v.drLedgerName.replace(/"/g, '""')}"`,
        `"${v.crLedgerName.replace(/"/g, '""')}"`,
        String(v.amount),
        `"${(v.narration || '').replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tally-daybook-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Day Book Filtered
  const filteredDayBook = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVouchers.filter((v) => {
      if (dayBookTypeFilter !== 'ALL' && v.voucherType !== dayBookTypeFilter) return false;
      if (dayBookDateFilter && v.date !== dayBookDateFilter) return false;
      if (!q) return true;
      return (
        v.voucherNo.toLowerCase().includes(q) ||
        v.drLedgerName.toLowerCase().includes(q) ||
        v.crLedgerName.toLowerCase().includes(q) ||
        v.narration.toLowerCase().includes(q)
      );
    });
  }, [allVouchers, dayBookTypeFilter, dayBookDateFilter, searchQuery]);

  // Selected Ledger Statement
  const selectedLedger = allLedgers.find((l) => l.id === selectedLedgerId) || allLedgers[0];
  const selectedLedgerTxns = useMemo(() => {
    if (!selectedLedger) return [];
    const matching = allVouchers
      .filter((v) => v.drLedgerId === selectedLedger.id || v.crLedgerId === selectedLedger.id)
      .slice()
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    let running =
      selectedLedger.openingType === 'Dr'
        ? Number(selectedLedger.openingBalance || 0)
        : -Number(selectedLedger.openingBalance || 0);

    return matching.map((v) => {
      const isDr = v.drLedgerId === selectedLedger.id;
      const drAmt = isDr ? v.amount : 0;
      const crAmt = !isDr ? v.amount : 0;
      running += drAmt - crAmt;
      return {
        ...v,
        particulars: isDr ? `To ${v.crLedgerName}` : `By ${v.drLedgerName}`,
        drAmt,
        crAmt,
        runningAbs: Math.abs(Math.round(running * 100) / 100),
        runningType: running >= 0 ? ('Dr' as const) : ('Cr' as const),
      };
    });
  }, [selectedLedger, allVouchers]);

  const companyTitle = companyProfile?.companyName || 'GCap OPC Private Limited';

  if (!isStrictAdmin) return null;

  return (
    <div className="bg-[#0B1220] border border-slate-800 rounded-xl overflow-hidden text-slate-100 shadow-2xl">
      {/* TALLY PRIME TOP RIBBON */}
      <div className="bg-[#0F1B33] border-b border-amber-500/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-amber-400 text-slate-950 font-black flex items-center justify-center text-sm shrink-0">
            TP
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
              <span>{isHi ? 'टैली प्राइम ERP' : 'TallyPrime ERP'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300 truncate">{companyTitle}</span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-2">
              <span>FY {tallyState.features.financialYearFrom} to 2027-03-31</span>
              <span aria-hidden="true">·</span>
              <span>GSTIN: {companyProfile?.gstin || tallyState.features.gstin}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setFeaturesDraft(tallyState.features);
              setFeaturesModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isHi ? 'F11: कंपनी फीचर्स' : 'F11: Features'}</span>
          </button>
          <button
            onClick={() => openCreateMaster('LEDGERS')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isHi ? '+ नया लेजर जोड़ें' : '+ Create Ledger'}</span>
          </button>
        </div>
      </div>

      {/* PRIMARY TALLY NAVIGATION STRIP */}
      <div className="bg-[#0D1628] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'GATEWAY', label: isHi ? 'गेटवे (Gateway)' : 'Gateway' },
            { id: 'MASTERS', label: isHi ? 'मास्टर्स (Masters)' : 'Masters' },
            { id: 'VOUCHER_ENTRY', label: isHi ? 'वाउचर (Vouchers)' : 'Vouchers' },
            { id: 'DAY_BOOK', label: isHi ? 'रोजनामचा (Day Book)' : 'Day Book' },
            { id: 'LEDGER_BOOK', label: isHi ? 'लेजर स्टेटमेंट' : 'Ledger Statement' },
            { id: 'REPORTS', label: isHi ? 'रिपोर्ट्स (P&L / BS)' : 'Financial Reports' },
          ].map((nav) => (
            <button
              key={nav.id}
              onClick={() => setScreen(nav.id as TallyScreen)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                screen === nav.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {nav.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          {screen !== 'GATEWAY' && (
            <button
              onClick={() => setScreen('GATEWAY')}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Esc: Gateway</span>
            </button>
          )}
          <button
            onClick={handleExportCsv}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3 h-3" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
          <span>{statusNotice}</span>
          <button onClick={() => setStatusNotice('')} className="text-emerald-300 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ==================== SCREEN 1: GATEWAY OF TALLY ==================== */}
      {screen === 'GATEWAY' && (
        <div className="p-4 sm:p-5 space-y-6">
          {/* 6 Master Summary Cards matching Tally Prime */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                cat: 'LEDGERS' as MasterCategory,
                title: isHi ? 'लेजर खाते' : 'Ledgers',
                count: allLedgers.length,
                icon: BookOpen,
                accent: 'text-amber-400',
              },
              {
                cat: 'GROUPS' as MasterCategory,
                title: isHi ? 'अकाउंट ग्रुप्स' : 'Account Groups',
                count: tallyState.groups.length,
                icon: Layers,
                accent: 'text-sky-400',
              },
              {
                cat: 'UNITS' as MasterCategory,
                title: isHi ? 'इकाइयाँ (Units)' : 'Units',
                count: tallyState.units.length,
                icon: Scale,
                accent: 'text-emerald-400',
              },
              {
                cat: 'GODOWNS' as MasterCategory,
                title: isHi ? 'गोदाम व श्रेणी' : 'Godowns / Cat',
                count: `${godownCount} / ${categoryCount}`,
                icon: Warehouse,
                accent: 'text-cyan-400',
              },
              {
                cat: 'COST_CENTRES' as MasterCategory,
                title: isHi ? 'कॉस्ट सेंटर्स' : 'Cost Centres',
                count: tallyState.costCentres.length,
                icon: Briefcase,
                accent: 'text-rose-400',
              },
              {
                cat: 'STOCK_ITEMS' as MasterCategory,
                title: isHi ? 'स्टॉक आइटम' : 'Stock Items',
                count: tallyState.stockItems.length,
                icon: Package,
                accent: 'text-indigo-400',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.cat}
                  onClick={() => {
                    setMasterCat(card.cat);
                    setScreen('MASTERS');
                  }}
                  className="bg-[#111C33] hover:bg-[#162442] border border-slate-800 hover:border-amber-400/50 rounded-xl p-3.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-medium text-slate-300 truncate">{card.title}</span>
                    <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-white">{card.count}</div>
                </button>
              );
            })}
          </div>

          {/* Split Layout: Gateway Menu + Live Ledger Quick Lookup */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Gateway Menu Column */}
            <div className="lg:col-span-5 bg-[#10192D] border border-slate-800 rounded-xl overflow-hidden">
              <div className="bg-[#16233E] px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300">
                  {isHi ? 'गेटवे ऑफ टैली (Gateway of Tally)' : 'Gateway of Tally'}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">F4–F11</span>
              </div>

              <div className="p-3 space-y-4">
                <div>
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                    {isHi ? 'मास्टर्स (Masters)' : 'Masters'}
                  </div>
                  <div className="space-y-1">
                    {[
                      { label: isHi ? 'लेजर बनाएं / देखें (Ledgers)' : 'Ledgers (Create & Alter)', action: () => { setMasterCat('LEDGERS'); setScreen('MASTERS'); } },
                      { label: isHi ? 'अकाउंट ग्रुप्स (Account Groups)' : 'Account Groups', action: () => { setMasterCat('GROUPS'); setScreen('MASTERS'); } },
                      { label: isHi ? 'इकाइयाँ / यूनिट्स (Units of Measure)' : 'Units of Measure', action: () => { setMasterCat('UNITS'); setScreen('MASTERS'); } },
                      { label: isHi ? 'स्टॉक आइटम व गोदाम (Inventory)' : 'Stock Items & Godowns', action: () => { setMasterCat('STOCK_ITEMS'); setScreen('MASTERS'); } },
                    ].map((item, i) => (
                      <button
                        key={i}
                        onClick={item.action}
                        className="w-full px-3 py-2 rounded-lg hover:bg-amber-400/10 hover:text-amber-300 text-left text-xs font-medium text-slate-200 flex items-center justify-between cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                    {isHi ? 'ट्रांजैक्शन व वाउचर (Transactions)' : 'Transactions'}
                  </div>
                  <div className="space-y-1">
                    {[
                      { label: isHi ? 'वाउचर एंट्री (F4–F9 Accounting Vouchers)' : 'Accounting Vouchers (F4–F9)', action: () => setScreen('VOUCHER_ENTRY') },
                      { label: isHi ? 'रोजनामचा (Day Book)' : 'Day Book', action: () => setScreen('DAY_BOOK') },
                      { label: isHi ? 'लेजर खाता बही (Ledger Statement)' : 'Account Books -> Ledger', action: () => setScreen('LEDGER_BOOK') },
                    ].map((item, i) => (
                      <button
                        key={i}
                        onClick={item.action}
                        className="w-full px-3 py-2 rounded-lg hover:bg-amber-400/10 hover:text-amber-300 text-left text-xs font-medium text-slate-200 flex items-center justify-between cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                    {isHi ? 'वित्तीय व जीएसटी रिपोर्ट्स (Reports)' : 'Reports'}
                  </div>
                  <div className="space-y-1">
                    {[
                      { label: isHi ? 'बैलेंस शीट (Balance Sheet)' : 'Balance Sheet', tab: 'BALANCE_SHEET' as ReportTab },
                      { label: isHi ? 'लाभ-हानि खाता (Profit & Loss A/c)' : 'Profit & Loss A/c', tab: 'PNL' as ReportTab },
                      { label: isHi ? 'तलपट (Trial Balance)' : 'Trial Balance', tab: 'TRIAL_BALANCE' as ReportTab },
                      { label: isHi ? 'स्टॉक सारांश (Stock Summary)' : 'Stock Summary', tab: 'STOCK_SUMMARY' as ReportTab },
                      { label: isHi ? 'GST व TDS रिपोर्ट (GSTR-1/2/3B & TDS)' : 'GST & TDS Reports', tab: 'GST_TDS' as ReportTab },
                    ].map((item, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setReportTab(item.tab);
                          setScreen('REPORTS');
                        }}
                        className="w-full px-3 py-2 rounded-lg hover:bg-amber-400/10 hover:text-amber-300 text-left text-xs font-medium text-slate-200 flex items-center justify-between cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Ledger Search & Key Financial Snapshot */}
            <div className="lg:col-span-7 space-y-4">
              {/* Quick Totals Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#10192D] border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{isHi ? 'बैंक व नकद' : 'Bank & Cash'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    {formatINR(
                      (ledgerBalances['led-axis-bank']?.closingAbs || 0) +
                        (ledgerBalances['led-cash']?.closingAbs || 0)
                    )}
                  </div>
                </div>
                <div className="bg-[#10192D] border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{isHi ? 'कुल वाउचर' : 'Total Vouchers'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-white mt-1">{allVouchers.length}</div>
                </div>
                <div className="bg-[#10192D] border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{isHi ? 'शुद्ध लाभ/हानि' : 'Net Profit / Loss'}</div>
                  <div className={`text-sm font-bold font-mono tabular-nums mt-1 ${financialTotals.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatINR(Math.abs(financialTotals.netProfit))} {financialTotals.netProfit >= 0 ? 'Cr' : 'Dr'}
                  </div>
                </div>
                <div className="bg-[#10192D] border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{isHi ? 'स्टॉक मूल्य' : 'Stock Value'}</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-amber-300 mt-1">
                    {formatINR(financialTotals.totalStockValue)}
                  </div>
                </div>
              </div>

              {/* Quick Ledger Search Table (Includes every User Login ID Ledger) */}
              <div className="bg-[#10192D] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">
                    {isHi ? 'सभी लेजर खाते (Login ID व सिस्टम लेजर)' : 'All Ledger Accounts (Users & System)'}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isHi ? 'नाम या Login ID खोजें...' : 'Search name or Login ID...'}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
                  {filteredLedgers.map((l) => {
                    const bal = ledgerBalances[l.id];
                    return (
                      <button
                        key={l.id}
                        onClick={() => {
                          setSelectedLedgerId(l.id);
                          setScreen('LEDGER_BOOK');
                        }}
                        className="w-full px-4 py-2.5 hover:bg-slate-800/60 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{l.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {l.groupName}
                            {l.alias ? ` · ID: ${l.alias}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold font-mono tabular-nums text-amber-300">
                            {formatINR(bal?.closingAbs || 0)} {bal?.closingType || 'Dr'}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isHi ? 'लेजर खोलें' : 'Open A/c'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {filteredLedgers.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-400">
                      {isHi ? 'कोई लेजर खाता नहीं मिला।' : 'No ledger account found.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 2: MASTERS (CHART OF ACCOUNTS) ==================== */}
      {screen === 'MASTERS' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {[
                { id: 'LEDGERS', label: `${isHi ? 'लेजर' : 'Ledgers'} (${allLedgers.length})` },
                { id: 'GROUPS', label: `${isHi ? 'ग्रुप्स' : 'Groups'} (${tallyState.groups.length})` },
                { id: 'UNITS', label: `${isHi ? 'यूनिट्स' : 'Units'} (${tallyState.units.length})` },
                { id: 'GODOWNS', label: `${isHi ? 'गोदाम/श्रेणी' : 'Godowns/Cat'} (${tallyState.godowns.length})` },
                { id: 'COST_CENTRES', label: `${isHi ? 'कॉस्ट सेंटर' : 'Cost Centres'} (${tallyState.costCentres.length})` },
                { id: 'STOCK_ITEMS', label: `${isHi ? 'स्टॉक आइटम' : 'Stock Items'} (${tallyState.stockItems.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setMasterCat(t.id as MasterCategory)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    masterCat === t.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => openCreateMaster(masterCat)}
              className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isHi ? '+ नया जोड़ें' : '+ Create New'}</span>
            </button>
          </div>

          {masterCat === 'LEDGERS' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isHi ? 'लेजर नाम या Login ID से खोजें...' : 'Search ledger or Login ID...'}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-white"
                  />
                </div>
                <select
                  value={selectedGroupFilter}
                  onChange={(e) => setSelectedGroupFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="ALL">{isHi ? 'सभी ग्रुप्स (All Groups)' : 'All Groups'}</option>
                  {tallyState.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {isHi ? g.nameHi : g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#16233E] text-slate-300">
                    <tr>
                      <th className="px-4 py-2.5">{isHi ? 'लेजर नाम' : 'Ledger Name'}</th>
                      <th className="px-4 py-2.5">{isHi ? 'Login ID / कोड' : 'Alias / Login ID'}</th>
                      <th className="px-4 py-2.5">{isHi ? 'अंडर ग्रुप' : 'Under Group'}</th>
                      <th className="px-4 py-2.5 text-right">{isHi ? 'क्लोजिंग बैलेंस' : 'Closing Balance'}</th>
                      <th className="px-4 py-2.5 text-right">{isHi ? 'कार्रवाई' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                    {filteredLedgers.map((l) => {
                      const bal = ledgerBalances[l.id];
                      const isCustom = !l.isSystem && !l.isUserLedger;
                      return (
                        <tr key={l.id} className="hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-semibold text-white">{l.name}</td>
                          <td className="px-4 py-2.5 font-mono text-slate-300">{l.alias || '—'}</td>
                          <td className="px-4 py-2.5 text-slate-300">{l.groupName}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-amber-300">
                            {formatINR(bal?.closingAbs || 0)} {bal?.closingType || 'Dr'}
                          </td>
                          <td className="px-4 py-2.5 text-right space-x-2">
                            <button
                              onClick={() => {
                                setSelectedLedgerId(l.id);
                                setScreen('LEDGER_BOOK');
                              }}
                              className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
                            >
                              {isHi ? 'देखें' : 'View'}
                            </button>
                            {isCustom && (
                              <button
                                onClick={() => handleDeleteCustomMaster('LEDGERS', l.id)}
                                className="text-rose-400 hover:text-rose-300 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {masterCat === 'GROUPS' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'ग्रुप नाम' : 'Group Name'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'अंडर' : 'Parent'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'प्रकृति (Nature)' : 'Nature'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'लेजर संख्या' : 'Ledgers'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'कार्रवाई' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.groups.map((g) => {
                    const count = allLedgers.filter((l) => l.groupId === g.id).length;
                    return (
                      <tr key={g.id} className="hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-semibold text-white">{isHi ? g.nameHi : g.name}</td>
                        <td className="px-4 py-2.5 text-slate-300">{g.parent}</td>
                        <td className="px-4 py-2.5 text-amber-300 font-mono">{g.nature}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{count}</td>
                        <td className="px-4 py-2.5 text-right">
                          {!g.isPrimary && (
                            <button
                              onClick={() => handleDeleteCustomMaster('GROUPS', g.id)}
                              className="text-rose-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {masterCat === 'UNITS' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'प्रतीक (Symbol)' : 'Symbol'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'पूरा नाम' : 'Formal Name'}</th>
                    <th className="px-4 py-2.5">UQC</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'दशमलव' : 'Decimals'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'हटाएं' : 'Delete'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.units.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-bold text-amber-300">{u.symbol}</td>
                      <td className="px-4 py-2.5 text-white">{u.formalName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-300">{u.uqc}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{u.decimalPlaces}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteCustomMaster('UNITS', u.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {masterCat === 'GODOWNS' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'नाम' : 'Name'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'प्रकार' : 'Type'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'पता / विवरण' : 'Address / Details'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'हटाएं' : 'Delete'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.godowns.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-semibold text-white">{g.name}</td>
                      <td className="px-4 py-2.5 text-sky-300">{g.kind === 'GODOWN' ? (isHi ? 'गोदाम' : 'Godown') : (isHi ? 'श्रेणी' : 'Category')}</td>
                      <td className="px-4 py-2.5 text-slate-300">{g.address || g.parent}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteCustomMaster('GODOWNS', g.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {masterCat === 'COST_CENTRES' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'कॉस्ट सेंटर नाम' : 'Cost Centre Name'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'श्रेणी' : 'Category'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'हटाएं' : 'Delete'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.costCentres.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-semibold text-white">{c.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">{c.category}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteCustomMaster('COST_CENTRES', c.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {masterCat === 'STOCK_ITEMS' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'आइटम नाम' : 'Stock Item'}</th>
                    <th className="px-4 py-2.5">HSN/SAC</th>
                    <th className="px-4 py-2.5">{isHi ? 'गोदाम' : 'Godown'}</th>
                    <th className="px-4 py-2.5 text-right">GST %</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'मात्रा' : 'Qty'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'दर' : 'Rate'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'कुल मूल्य' : 'Value'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'हटाएं' : 'Delete'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.stockItems.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-semibold text-white">{s.name}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-300">{s.hsn}</td>
                      <td className="px-4 py-2.5 text-slate-300">{s.godownName}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.gstRate}%</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {s.openingQty} {s.unitSymbol}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(s.openingRate)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-amber-300">
                        {formatINR(s.openingQty * s.openingRate)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteCustomMaster('STOCK_ITEMS', s.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== SCREEN 3: ACCOUNTING VOUCHER ENTRY (F4–F9) ==================== */}
      {screen === 'VOUCHER_ENTRY' && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Voucher Type Function Keys Ribbon */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
            {(
              [
                { type: 'CONTRA', label: 'F4: Contra' },
                { type: 'PAYMENT', label: 'F5: Payment' },
                { type: 'RECEIPT', label: 'F6: Receipt' },
                { type: 'JOURNAL', label: 'F7: Journal' },
                { type: 'SALES', label: 'F8: Sales' },
                { type: 'PURCHASE', label: 'F9: Purchase' },
                { type: 'CREDIT_NOTE', label: 'Credit Note' },
                { type: 'DEBIT_NOTE', label: 'Debit Note' },
              ] as { type: TallyVoucherType; label: string }[]
            ).map((vt) => (
              <button
                key={vt.type}
                onClick={() => {
                  setVoucherType(vt.type);
                  if (vt.type === 'RECEIPT') {
                    setDrLedgerId('led-axis-bank');
                    setCrLedgerId(allLedgers.find((l) => l.isUserLedger)?.id || 'led-capital');
                  } else if (vt.type === 'PAYMENT') {
                    setDrLedgerId(allLedgers.find((l) => l.isUserLedger)?.id || 'led-office-exp');
                    setCrLedgerId('led-axis-bank');
                  } else if (vt.type === 'CONTRA') {
                    setDrLedgerId('led-cash');
                    setCrLedgerId('led-axis-bank');
                  } else if (vt.type === 'SALES') {
                    setDrLedgerId(allLedgers.find((l) => l.isUserLedger)?.id || 'led-cash');
                    setCrLedgerId('led-sales-srv');
                  } else if (vt.type === 'PURCHASE') {
                    setDrLedgerId('led-purchase-srv');
                    setCrLedgerId('led-axis-bank');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  voucherType === vt.type
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {vt.label}
              </button>
            ))}
          </div>

          <div className="bg-[#10192D] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-sm font-bold text-amber-300">
                  {voucherType} {isHi ? 'वाउचर प्रविष्टि' : 'Voucher Creation'}
                </div>
                <div className="text-[11px] text-slate-400">
                  No. {voucherType.slice(0, 3)}-{tallyState.vouchers.length + 101}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                <input
                  type="date"
                  value={voucherDate}
                  onChange={(e) => setVoucherDate(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-emerald-300">
                  {isHi ? 'डेबिट खाता (By / Dr Account)' : 'Debit Account (By / Dr)'}
                </label>
                <select
                  value={drLedgerId}
                  onChange={(e) => setDrLedgerId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {allLedgers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.groupName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-rose-300">
                  {isHi ? 'क्रेडिट खाता (To / Cr Account)' : 'Credit Account (To / Cr)'}
                </label>
                <select
                  value={crLedgerId}
                  onChange={(e) => setCrLedgerId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  {allLedgers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.groupName})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Item Invoice rows for Sales / Purchase */}
            {(voucherType === 'SALES' || voucherType === 'PURCHASE') && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">
                    {isHi ? 'स्टॉक आइटम विवरण (Item Invoice)' : 'Stock Item Lines (Optional)'}
                  </span>
                  <button
                    onClick={handleAddVoucherItemLine}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold cursor-pointer"
                  >
                    + {isHi ? 'आइटम जोड़ें' : 'Add Item'}
                  </button>
                </div>

                {voucherItems.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                    <select
                      value={line.itemId}
                      onChange={(e) => {
                        const found = tallyState.stockItems.find((s) => s.id === e.target.value);
                        if (!found) return;
                        setVoucherItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? {
                                  ...it,
                                  itemId: found.id,
                                  itemName: found.name,
                                  unitSymbol: found.unitSymbol,
                                  rate: found.openingRate,
                                  gstRate: found.gstRate,
                                  amount: it.qty * found.openingRate,
                                }
                              : it
                          )
                        );
                      }}
                      className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                    >
                      {tallyState.stockItems.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={line.qty}
                      onChange={(e) => {
                        const q = Number(e.target.value) || 0;
                        setVoucherItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, qty: q, amount: q * it.rate } : it))
                        );
                      }}
                      className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      placeholder="Qty"
                    />
                    <input
                      type="number"
                      value={line.rate}
                      onChange={(e) => {
                        const r = Number(e.target.value) || 0;
                        setVoucherItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, rate: r, amount: it.qty * r } : it))
                        );
                      }}
                      className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white font-mono"
                      placeholder="Rate"
                    />
                    <div className="text-xs font-mono text-amber-300 text-right">
                      {formatINR(line.qty * line.rate)} (+{line.gstRate}%)
                    </div>
                    <button
                      onClick={() => setVoucherItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-400 hover:text-rose-300 text-right cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">{isHi ? 'राशि (₹ Amount)' : 'Amount (₹)'}</label>
                <input
                  type="number"
                  value={voucherItems.length > 0 ? effectiveVoucherAmount : voucherAmount}
                  disabled={voucherItems.length > 0}
                  onChange={(e) => setVoucherAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-bold font-mono text-amber-300"
                />
              </div>

              {tallyState.features.costCentres && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">{isHi ? 'कॉस्ट सेंटर' : 'Cost Centre'}</label>
                  <select
                    value={voucherCostCentreId}
                    onChange={(e) => setVoucherCostCentreId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    {tallyState.costCentres.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">{isHi ? 'विवरण (Narration)' : 'Narration'}</label>
                <input
                  type="text"
                  value={voucherNarration}
                  onChange={(e) => setVoucherNarration(e.target.value)}
                  placeholder={isHi ? 'वाउचर विवरण लिखें...' : 'Enter voucher narration...'}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                onClick={handleSaveVoucher}
                className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isHi ? 'वाउचर सेव करें (Accept)' : 'Accept & Save Voucher'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 4: DAY BOOK (रोजनामचा) ==================== */}
      {screen === 'DAY_BOOK' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-amber-300">
              {isHi ? 'रोजनामचा (Day Book)' : 'Day Book'} · {filteredDayBook.length} {isHi ? 'प्रविष्टियाँ' : 'entries'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dayBookDateFilter}
                onChange={(e) => setDayBookDateFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
              />
              <select
                value={dayBookTypeFilter}
                onChange={(e) => setDayBookTypeFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="ALL">{isHi ? 'सभी वाउचर' : 'All Vouchers'}</option>
                <option value="RECEIPT">Receipt (F6)</option>
                <option value="PAYMENT">Payment (F5)</option>
                <option value="CONTRA">Contra (F4)</option>
                <option value="JOURNAL">Journal (F7)</option>
                <option value="SALES">Sales (F8)</option>
                <option value="PURCHASE">Purchase (F9)</option>
              </select>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isHi ? 'खोजें...' : 'Search...'}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#16233E] text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">{isHi ? 'दिनांक' : 'Date'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'वाउचर नं' : 'Vch No.'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'प्रकार' : 'Type'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'डेबिट (Dr)' : 'Debit A/c'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'क्रेडिट (Cr)' : 'Credit A/c'}</th>
                  <th className="px-3 py-2.5 text-right">{isHi ? 'राशि (₹)' : 'Amount'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                {filteredDayBook.slice(0, 150).map((v) => (
                  <tr key={v.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono text-slate-300 whitespace-nowrap">{v.date}</td>
                    <td className="px-3 py-2 font-mono text-amber-300 whitespace-nowrap">{v.voucherNo}</td>
                    <td className="px-3 py-2 font-semibold text-sky-300">{v.voucherType}</td>
                    <td className="px-3 py-2 text-white">{v.drLedgerName}</td>
                    <td className="px-3 py-2 text-slate-300">{v.crLedgerName}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-emerald-300">
                      {formatINR(v.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 5: LEDGER STATEMENT ==================== */}
      {screen === 'LEDGER_BOOK' && selectedLedger && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#10192D] border border-slate-800 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-slate-300">{isHi ? 'लेजर चुनें:' : 'Select Ledger:'}</label>
              <select
                value={selectedLedger.id}
                onChange={(e) => setSelectedLedgerId(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-300"
              >
                {allLedgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} — {l.groupName}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-200">
              {isHi ? 'क्लोजिंग शेष:' : 'Closing Balance:'}{' '}
              <span className="font-bold text-amber-300">
                {formatINR(ledgerBalances[selectedLedger.id]?.closingAbs || 0)}{' '}
                {ledgerBalances[selectedLedger.id]?.closingType || 'Dr'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#16233E] text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">{isHi ? 'दिनांक' : 'Date'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'विवरण (Particulars)' : 'Particulars'}</th>
                  <th className="px-3 py-2.5">{isHi ? 'वाउचर' : 'Vch Type / No.'}</th>
                  <th className="px-3 py-2.5 text-right">{isHi ? 'डेबिट (Dr)' : 'Debit'}</th>
                  <th className="px-3 py-2.5 text-right">{isHi ? 'क्रेडिट (Cr)' : 'Credit'}</th>
                  <th className="px-3 py-2.5 text-right">{isHi ? 'बैलेंस' : 'Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                <tr className="bg-slate-900/80 font-semibold">
                  <td className="px-3 py-2 font-mono text-slate-400">{tallyState.features.financialYearFrom}</td>
                  <td className="px-3 py-2 text-amber-300">{isHi ? 'प्रारंभिक शेष (Opening Balance)' : 'Opening Balance'}</td>
                  <td className="px-3 py-2 text-slate-400">—</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {selectedLedger.openingType === 'Dr' ? formatINR(selectedLedger.openingBalance) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {selectedLedger.openingType === 'Cr' ? formatINR(selectedLedger.openingBalance) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-300">
                    {formatINR(selectedLedger.openingBalance)} {selectedLedger.openingType}
                  </td>
                </tr>
                {selectedLedgerTxns.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono text-slate-300 whitespace-nowrap">{row.date}</td>
                    <td className="px-3 py-2">
                      <div className="text-white font-medium">{row.particulars}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-md">{row.narration}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {row.voucherType} · {row.voucherNo}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-300">
                      {row.drAmt > 0 ? formatINR(row.drAmt) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-300">
                      {row.crAmt > 0 ? formatINR(row.crAmt) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                      {formatINR(row.runningAbs)} {row.runningType}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 6: FINANCIAL & GST REPORTS ==================== */}
      {screen === 'REPORTS' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 w-fit">
            {[
              { id: 'TRIAL_BALANCE', label: isHi ? 'तलपट (Trial Balance)' : 'Trial Balance' },
              { id: 'PNL', label: isHi ? 'लाभ-हानि (Profit & Loss)' : 'Profit & Loss A/c' },
              { id: 'BALANCE_SHEET', label: isHi ? 'बैलेंस शीट (Balance Sheet)' : 'Balance Sheet' },
              { id: 'STOCK_SUMMARY', label: isHi ? 'स्टॉक सारांश' : 'Stock Summary' },
              { id: 'GST_TDS', label: isHi ? 'GST व TDS रिपोर्ट' : 'GST & TDS' },
            ].map((rt) => (
              <button
                key={rt.id}
                onClick={() => setReportTab(rt.id as ReportTab)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  reportTab === rt.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          {reportTab === 'TRIAL_BALANCE' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'ग्रुप / विवरण' : 'Account Group'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'डेबिट (Dr ₹)' : 'Debit (₹)'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'क्रेडिट (Cr ₹)' : 'Credit (₹)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {financialTotals.groupTotals
                    .filter((g) => g.dr > 0 || g.cr > 0)
                    .map((g) => (
                      <tr key={g.group.id} className="hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-semibold text-white">
                          {isHi ? g.group.nameHi : g.group.name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-300">
                          {g.dr > 0 ? formatINR(g.dr) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-300">
                          {g.cr > 0 ? formatINR(g.cr) : '—'}
                        </td>
                      </tr>
                    ))}
                  <tr className="bg-[#16233E] font-bold text-amber-300">
                    <td className="px-4 py-3">{isHi ? 'महायोग (Grand Total)' : 'Grand Total'}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(financialTotals.trialDr)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(financialTotals.trialCr)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {reportTab === 'PNL' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#0F172A]">
                <div className="bg-[#16233E] px-4 py-2.5 text-xs font-bold text-rose-300">
                  {isHi ? 'व्यय पक्ष (Expenses - Dr)' : 'Expenses (Dr)'}
                </div>
                <div className="divide-y divide-slate-800">
                  {financialTotals.groupTotals
                    .filter((g) => g.group.nature === 'EXPENSES' && g.dr > 0)
                    .map((g) => (
                      <div key={g.group.id} className="px-4 py-2.5 flex justify-between text-xs">
                        <span>{isHi ? g.group.nameHi : g.group.name}</span>
                        <span className="font-mono tabular-nums">{formatINR(g.dr)}</span>
                      </div>
                    ))}
                  {financialTotals.netProfit > 0 && (
                    <div className="px-4 py-2.5 flex justify-between text-xs font-bold text-emerald-300">
                      <span>{isHi ? 'शुद्ध लाभ (Net Profit)' : 'Net Profit'}</span>
                      <span className="font-mono tabular-nums">{formatINR(financialTotals.netProfit)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#0F172A]">
                <div className="bg-[#16233E] px-4 py-2.5 text-xs font-bold text-emerald-300">
                  {isHi ? 'आय पक्ष (Income - Cr)' : 'Income (Cr)'}
                </div>
                <div className="divide-y divide-slate-800">
                  {financialTotals.groupTotals
                    .filter((g) => g.group.nature === 'INCOME' && g.cr > 0)
                    .map((g) => (
                      <div key={g.group.id} className="px-4 py-2.5 flex justify-between text-xs">
                        <span>{isHi ? g.group.nameHi : g.group.name}</span>
                        <span className="font-mono tabular-nums">{formatINR(g.cr)}</span>
                      </div>
                    ))}
                  {financialTotals.netProfit < 0 && (
                    <div className="px-4 py-2.5 flex justify-between text-xs font-bold text-rose-300">
                      <span>{isHi ? 'शुद्ध हानि (Net Loss)' : 'Net Loss'}</span>
                      <span className="font-mono tabular-nums">{formatINR(Math.abs(financialTotals.netProfit))}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {reportTab === 'BALANCE_SHEET' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#0F172A]">
                <div className="bg-[#16233E] px-4 py-2.5 text-xs font-bold text-amber-300">
                  {isHi ? 'दायित्व (Liabilities)' : 'Liabilities'}
                </div>
                <div className="divide-y divide-slate-800">
                  {financialTotals.groupTotals
                    .filter((g) => g.group.nature === 'LIABILITIES' && (g.cr > 0 || g.dr > 0))
                    .map((g) => (
                      <div key={g.group.id} className="px-4 py-2.5 flex justify-between text-xs">
                        <span>{isHi ? g.group.nameHi : g.group.name}</span>
                        <span className="font-mono tabular-nums">{formatINR(Math.abs(g.cr - g.dr))}</span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#0F172A]">
                <div className="bg-[#16233E] px-4 py-2.5 text-xs font-bold text-sky-300">
                  {isHi ? 'संपत्तियाँ (Assets)' : 'Assets'}
                </div>
                <div className="divide-y divide-slate-800">
                  {financialTotals.groupTotals
                    .filter((g) => g.group.nature === 'ASSETS' && (g.dr > 0 || g.cr > 0))
                    .map((g) => (
                      <div key={g.group.id} className="px-4 py-2.5 flex justify-between text-xs">
                        <span>{isHi ? g.group.nameHi : g.group.name}</span>
                        <span className="font-mono tabular-nums">{formatINR(Math.abs(g.dr - g.cr))}</span>
                      </div>
                    ))}
                  <div className="px-4 py-2.5 flex justify-between text-xs">
                    <span>{isHi ? 'अंतिम स्टॉक (Closing Stock)' : 'Closing Stock'}</span>
                    <span className="font-mono tabular-nums">{formatINR(financialTotals.totalStockValue)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {reportTab === 'STOCK_SUMMARY' && (
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#16233E] text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5">{isHi ? 'स्टॉक आइटम' : 'Particulars'}</th>
                    <th className="px-4 py-2.5">{isHi ? 'गोदाम' : 'Godown'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'मात्रा' : 'Closing Qty'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'दर' : 'Rate'}</th>
                    <th className="px-4 py-2.5 text-right">{isHi ? 'कुल मूल्य (₹)' : 'Closing Value'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-[#0F172A]">
                  {tallyState.stockItems.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-semibold text-white">{s.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">{s.godownName}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {s.openingQty} {s.unitSymbol}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(s.openingRate)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-amber-300">
                        {formatINR(s.openingQty * s.openingRate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportTab === 'GST_TDS' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#10192D] border border-slate-800 rounded-xl p-4 space-y-1">
                <div className="text-xs text-slate-400">GSTR-1 (Output GST on Sales)</div>
                <div className="text-lg font-bold font-mono tabular-nums text-amber-300">
                  {formatINR(financialTotals.outputGst)}
                </div>
              </div>
              <div className="bg-[#10192D] border border-slate-800 rounded-xl p-4 space-y-1">
                <div className="text-xs text-slate-400">GSTR-2 (Input Tax Credit)</div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-300">
                  {formatINR(financialTotals.inputGst)}
                </div>
              </div>
              <div className="bg-[#10192D] border border-slate-800 rounded-xl p-4 space-y-1">
                <div className="text-xs text-slate-400">TDS Payable (5% Sec 194A/H)</div>
                <div className="text-lg font-bold font-mono tabular-nums text-rose-300">
                  {formatINR(financialTotals.totalTds)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MODAL: F11 COMPANY FEATURES ==================== */}
      {featuresModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-slate-700 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-amber-300">
                {isHi ? 'F11: कंपनी फीचर्स (Company Features)' : 'F11: Company Features Configuration'}
              </h3>
              <button onClick={() => setFeaturesModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {[
                { key: 'maintainAccounts', label: isHi ? 'अकाउंट्स मेन्टेन करें (Maintain Accounts)' : 'Maintain Accounts' },
                { key: 'billWiseEntry', label: isHi ? 'बिल-वाइज एंट्री (Enable Bill-wise Entry)' : 'Enable Bill-wise Entry' },
                { key: 'costCentres', label: isHi ? 'कॉस्ट सेंटर्स सक्रिय करें (Enable Cost Centres)' : 'Enable Cost Centres' },
                { key: 'maintainInventory', label: isHi ? 'इन्वेंटरी मेन्टेन करें (Maintain Inventory)' : 'Maintain Inventory' },
                { key: 'multipleGodowns', label: isHi ? 'मल्टीपल गोदाम (Multiple Godowns)' : 'Multiple Godowns' },
                { key: 'enableGst', label: isHi ? 'GST (Goods & Services Tax) सक्रिय करें' : 'Enable GST' },
                { key: 'enableTds', label: isHi ? 'TDS (Tax Deducted at Source) सक्रिय करें' : 'Enable TDS' },
              ].map((row) => (
                <label key={row.key} className="flex items-center justify-between py-1.5 border-b border-slate-800/70 cursor-pointer">
                  <span className="text-slate-200">{row.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean((featuresDraft as any)[row.key])}
                    onChange={(e) =>
                      setFeaturesDraft((prev) => ({ ...prev, [row.key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>
              ))}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={featuresDraft.gstin}
                    onChange={(e) => setFeaturesDraft((prev) => ({ ...prev, gstin: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Financial Year From</label>
                  <input
                    type="date"
                    value={featuresDraft.financialYearFrom}
                    onChange={(e) =>
                      setFeaturesDraft((prev) => ({ ...prev, financialYearFrom: e.target.value }))
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setFeaturesModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  persistTallyState(
                    { ...tallyState, features: featuresDraft },
                    isHi ? 'F11 कंपनी फीचर्स सुरक्षित हो गए' : 'F11 Features saved'
                  );
                  setFeaturesModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {isHi ? 'सेव करें (Ctrl+A)' : 'Save Features'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: CREATE / ALTER MASTER ==================== */}
      {masterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-slate-700 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-amber-300">
                {isHi ? 'नया मास्टर जोड़ें:' : 'Create Master:'} {masterCat}
              </h3>
              <button onClick={() => setMasterModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">
                  {masterCat === 'UNITS' ? (isHi ? 'प्रतीक (जैसे Nos, Kg)' : 'Symbol (e.g. Nos)') : (isHi ? 'नाम (Name)' : 'Name')}
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  placeholder={isHi ? 'नाम दर्ज करें...' : 'Enter name...'}
                />
              </div>

              {masterCat === 'LEDGERS' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'अंडर ग्रुप (Group)' : 'Under Group'}</label>
                      <select
                        value={formGroupId}
                        onChange={(e) => setFormGroupId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {tallyState.groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'Login ID / उपनाम' : 'Alias / Login ID'}</label>
                      <input
                        type="text"
                        value={formAlias}
                        onChange={(e) => setFormAlias(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-slate-300 mb-1">{isHi ? 'प्रारंभिक शेष (Opening Bal)' : 'Opening Balance'}</label>
                      <input
                        type="number"
                        value={formOpeningBal}
                        onChange={(e) => setFormOpeningBal(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1">Dr / Cr</label>
                      <select
                        value={formOpeningType}
                        onChange={(e) => setFormOpeningType(e.target.value as 'Dr' | 'Cr')}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        <option value="Dr">Dr</option>
                        <option value="Cr">Cr</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {masterCat === 'GROUPS' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">{isHi ? 'प्रकृति (Nature)' : 'Nature'}</label>
                    <select
                      value={formNature}
                      onChange={(e) => setFormNature(e.target.value as TallyNature)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    >
                      <option value="ASSETS">ASSETS</option>
                      <option value="LIABILITIES">LIABILITIES</option>
                      <option value="INCOME">INCOME</option>
                      <option value="EXPENSES">EXPENSES</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">{isHi ? 'पैरेंट ग्रुप' : 'Parent Group'}</label>
                    <input
                      type="text"
                      value={formParent}
                      onChange={(e) => setFormParent(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    />
                  </div>
                </div>
              )}

              {masterCat === 'UNITS' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">{isHi ? 'पूरा नाम' : 'Formal Name'}</label>
                    <input
                      type="text"
                      value={formAlias}
                      onChange={(e) => setFormAlias(e.target.value)}
                      placeholder="Numbers"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">UQC</label>
                    <input
                      type="text"
                      value={formUqc}
                      onChange={(e) => setFormUqc(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                    />
                  </div>
                </div>
              )}

              {masterCat === 'GODOWNS' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">{isHi ? 'प्रकार' : 'Type'}</label>
                    <select
                      value={formKind}
                      onChange={(e) => setFormKind(e.target.value as 'GODOWN' | 'CATEGORY')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    >
                      <option value="GODOWN">{isHi ? 'गोदाम (Godown)' : 'Godown'}</option>
                      <option value="CATEGORY">{isHi ? 'श्रेणी (Category)' : 'Stock Category'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">{isHi ? 'पता' : 'Address'}</label>
                    <input
                      type="text"
                      value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                    />
                  </div>
                </div>
              )}

              {masterCat === 'COST_CENTRES' && (
                <div>
                  <label className="block text-slate-300 mb-1">{isHi ? 'श्रेणी' : 'Category'}</label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                  />
                </div>
              )}

              {masterCat === 'STOCK_ITEMS' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1">HSN / SAC</label>
                      <input
                        type="text"
                        value={formHsn}
                        onChange={(e) => setFormHsn(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1">GST %</label>
                      <input
                        type="number"
                        value={formGstRate}
                        onChange={(e) => setFormGstRate(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'यूनिट' : 'Unit'}</label>
                      <select
                        value={formUnitId}
                        onChange={(e) => setFormUnitId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {tallyState.units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.symbol} ({u.formalName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'गोदाम' : 'Godown'}</label>
                      <select
                        value={formGodownId}
                        onChange={(e) => setFormGodownId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {tallyState.godowns
                          .filter((g) => g.kind === 'GODOWN')
                          .map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'मात्रा (Opening Qty)' : 'Opening Qty'}</label>
                      <input
                        type="number"
                        value={formQty}
                        onChange={(e) => setFormQty(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1">{isHi ? 'दर (Rate ₹)' : 'Rate (₹)'}</label>
                      <input
                        type="number"
                        value={formRate}
                        onChange={(e) => setFormRate(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setMasterModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                onClick={handleSaveMaster}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {isHi ? 'सेव करें' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
