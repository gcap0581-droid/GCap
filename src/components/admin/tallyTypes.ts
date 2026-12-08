export type TallyNature = 'ASSETS' | 'LIABILITIES' | 'INCOME' | 'EXPENSES';

export interface TallyGroup {
  id: string;
  name: string;
  nameHi: string;
  parent: string;
  nature: TallyNature;
  isPrimary?: boolean;
}

export interface TallyLedger {
  id: string;
  name: string;
  alias?: string; // e.g., user loginId
  groupId: string;
  groupName: string;
  openingBalance: number;
  openingType: 'Dr' | 'Cr';
  gstin?: string;
  pan?: string;
  state?: string;
  phone?: string;
  email?: string;
  bankAccount?: string;
  ifsc?: string;
  isUserLedger?: boolean;
  userId?: string;
  isSystem?: boolean;
}

export interface TallyUnit {
  id: string;
  symbol: string;
  formalName: string;
  uqc: string;
  decimalPlaces: number;
}

export interface TallyGodown {
  id: string;
  name: string;
  parent: string;
  address?: string;
  kind: 'GODOWN' | 'CATEGORY';
}

export interface TallyCostCentre {
  id: string;
  name: string;
  category: string;
  parent: string;
}

export interface TallyStockItem {
  id: string;
  name: string;
  hsn: string;
  category: string;
  unitId: string;
  unitSymbol: string;
  godownId: string;
  godownName: string;
  gstRate: number;
  openingQty: number;
  openingRate: number;
}

export type TallyVoucherType =
  | 'CONTRA'
  | 'PAYMENT'
  | 'RECEIPT'
  | 'JOURNAL'
  | 'SALES'
  | 'PURCHASE'
  | 'CREDIT_NOTE'
  | 'DEBIT_NOTE';

export interface TallyVoucherItemLine {
  itemId: string;
  itemName: string;
  qty: number;
  unitSymbol: string;
  rate: number;
  gstRate: number;
  amount: number;
}

export interface TallyVoucher {
  id: string;
  voucherNo: string;
  voucherType: TallyVoucherType;
  date: string; // YYYY-MM-DD
  timestamp: number;
  drLedgerId: string;
  drLedgerName: string;
  crLedgerId: string;
  crLedgerName: string;
  amount: number;
  gstAmount?: number;
  costCentreId?: string;
  costCentreName?: string;
  narration: string;
  items?: TallyVoucherItemLine[];
  isAutoSynced?: boolean;
  sourceTxnId?: string;
}

export interface TallyFeatures {
  maintainAccounts: boolean;
  billWiseEntry: boolean;
  costCentres: boolean;
  interestCalculation: boolean;
  maintainInventory: boolean;
  integrateAccountsInventory: boolean;
  multipleGodowns: boolean;
  enableGst: boolean;
  gstin: string;
  gstState: string;
  enableTds: boolean;
  tdsRatePercent: number;
  financialYearFrom: string;
}

export interface TallyPersistentState {
  groups: TallyGroup[];
  customLedgers: TallyLedger[];
  units: TallyUnit[];
  godowns: TallyGodown[];
  costCentres: TallyCostCentre[];
  stockItems: TallyStockItem[];
  vouchers: TallyVoucher[];
  features: TallyFeatures;
  updatedAt?: string;
}

export const DEFAULT_TALLY_GROUPS: TallyGroup[] = [
  { id: 'grp-capital', name: 'Capital Account', nameHi: 'पूंजी खाता (Capital Account)', parent: 'Primary', nature: 'LIABILITIES', isPrimary: true },
  { id: 'grp-loans', name: 'Loans (Liability)', nameHi: 'ऋण देयता (Loans Liability)', parent: 'Primary', nature: 'LIABILITIES', isPrimary: true },
  { id: 'grp-curr-liab', name: 'Current Liabilities', nameHi: 'चालू देयताएं (Current Liabilities)', parent: 'Primary', nature: 'LIABILITIES', isPrimary: true },
  { id: 'grp-creditors', name: 'Sundry Creditors', nameHi: 'विविध लेनदार / निवेशक (Sundry Creditors)', parent: 'Current Liabilities', nature: 'LIABILITIES', isPrimary: true },
  { id: 'grp-duties', name: 'Duties & Taxes', nameHi: 'कर व शुल्क (Duties & Taxes)', parent: 'Current Liabilities', nature: 'LIABILITIES', isPrimary: true },
  { id: 'grp-fixed-assets', name: 'Fixed Assets', nameHi: 'स्थायी संपत्ति (Fixed Assets)', parent: 'Primary', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-investments', name: 'Investments', nameHi: 'निवेश (Investments)', parent: 'Primary', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-curr-assets', name: 'Current Assets', nameHi: 'चालू संपत्ति (Current Assets)', parent: 'Primary', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-bank', name: 'Bank Accounts', nameHi: 'बैंक खाते (Bank Accounts)', parent: 'Current Assets', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-cash', name: 'Cash-in-Hand', nameHi: 'नकद शेष (Cash-in-Hand)', parent: 'Current Assets', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-debtors', name: 'Sundry Debtors', nameHi: 'विविध देनदार (Sundry Debtors)', parent: 'Current Assets', nature: 'ASSETS', isPrimary: true },
  { id: 'grp-sales', name: 'Sales Accounts', nameHi: 'बिक्री खाता (Sales Accounts)', parent: 'Primary', nature: 'INCOME', isPrimary: true },
  { id: 'grp-purchase', name: 'Purchase Accounts', nameHi: 'खरीद खाता (Purchase Accounts)', parent: 'Primary', nature: 'EXPENSES', isPrimary: true },
  { id: 'grp-direct-inc', name: 'Direct Incomes', nameHi: 'प्रत्यक्ष आय (Direct Incomes)', parent: 'Primary', nature: 'INCOME', isPrimary: true },
  { id: 'grp-indirect-inc', name: 'Indirect Incomes', nameHi: 'अप्रत्यक्ष आय (Indirect Incomes)', parent: 'Primary', nature: 'INCOME', isPrimary: true },
  { id: 'grp-direct-exp', name: 'Direct Expenses', nameHi: 'प्रत्यक्ष व्यय (Direct Expenses)', parent: 'Primary', nature: 'EXPENSES', isPrimary: true },
  { id: 'grp-indirect-exp', name: 'Indirect Expenses', nameHi: 'अप्रत्यक्ष व्यय (Indirect Expenses)', parent: 'Primary', nature: 'EXPENSES', isPrimary: true },
];

export const DEFAULT_TALLY_UNITS: TallyUnit[] = [
  { id: 'unit-nos', symbol: 'Nos', formalName: 'Numbers', uqc: 'NOS-NUMBERS', decimalPlaces: 0 },
  { id: 'unit-pcs', symbol: 'Pcs', formalName: 'Pieces', uqc: 'PCS-PIECES', decimalPlaces: 0 },
  { id: 'unit-kg', symbol: 'Kg', formalName: 'Kilograms', uqc: 'KGS-KILOGRAMS', decimalPlaces: 2 },
  { id: 'unit-box', symbol: 'Box', formalName: 'Boxes', uqc: 'BOX-BOX', decimalPlaces: 0 },
  { id: 'unit-ltr', symbol: 'Ltr', formalName: 'Litres', uqc: 'LTR-LITRES', decimalPlaces: 2 },
  { id: 'unit-srv', symbol: 'Srv', formalName: 'Services', uqc: 'OTH-OTHERS', decimalPlaces: 0 },
];

export const DEFAULT_TALLY_GODOWNS: TallyGodown[] = [
  { id: 'gd-main', name: 'Main Location (Sasaram HQ)', parent: 'Primary', address: 'Sasaram, Rohtas, Bihar - 821113', kind: 'GODOWN' },
  { id: 'gd-patna', name: 'Patna Regional Hub', parent: 'Primary', address: 'Boring Road, Patna, Bihar', kind: 'GODOWN' },
  { id: 'gd-vault', name: 'Digital Asset Vault', parent: 'Primary', address: 'Cloud Treasury Reserve', kind: 'GODOWN' },
  { id: 'cat-fin', name: 'Financial & Investment Plans', parent: 'Primary', kind: 'CATEGORY' },
  { id: 'cat-office', name: 'Office & Corporate Assets', parent: 'Primary', kind: 'CATEGORY' },
  { id: 'cat-it', name: 'IT & Software Services', parent: 'Primary', kind: 'CATEGORY' },
];

export const DEFAULT_TALLY_COST_CENTRES: TallyCostCentre[] = [
  { id: 'cc-hq', name: 'Head Office (Sasaram)', category: 'Primary Cost Category', parent: 'Primary' },
  { id: 'cc-treasury', name: 'Treasury & Payout Desk', category: 'Primary Cost Category', parent: 'Primary' },
  { id: 'cc-ops', name: 'Operations & Compliance', category: 'Primary Cost Category', parent: 'Primary' },
];

export const DEFAULT_TALLY_STOCK_ITEMS: TallyStockItem[] = [
  {
    id: 'stk-641d',
    name: '641-Day Short Term Asset Unit',
    hsn: '997159',
    category: 'Financial & Investment Plans',
    unitId: 'unit-nos',
    unitSymbol: 'Nos',
    godownId: 'gd-vault',
    godownName: 'Digital Asset Vault',
    gstRate: 0,
    openingQty: 10,
    openingRate: 100000,
  },
  {
    id: 'stk-365d',
    name: '365-Day Long Term Royalty Unit',
    hsn: '997159',
    category: 'Financial & Investment Plans',
    unitId: 'unit-nos',
    unitSymbol: 'Nos',
    godownId: 'gd-vault',
    godownName: 'Digital Asset Vault',
    gstRate: 0,
    openingQty: 20,
    openingRate: 10000,
  },
  {
    id: 'stk-dd180',
    name: 'Daily Deposit 1-Year RD Plan Unit',
    hsn: '997159',
    category: 'Financial & Investment Plans',
    unitId: 'unit-nos',
    unitSymbol: 'Nos',
    godownId: 'gd-vault',
    godownName: 'Digital Asset Vault',
    gstRate: 0,
    openingQty: 50,
    openingRate: 500,
  },
  {
    id: 'stk-fd24m',
    name: 'Fixed Deposit (1-5Y @ 6.9%-7.5% p.a.) Plan Unit',
    hsn: '997159',
    category: 'Financial & Investment Plans',
    unitId: 'unit-nos',
    unitSymbol: 'Nos',
    godownId: 'gd-vault',
    godownName: 'Digital Asset Vault',
    gstRate: 0,
    openingQty: 15,
    openingRate: 5000,
  },
  {
    id: 'stk-consult',
    name: 'Wealth Advisory & Portfolio Setup',
    hsn: '998311',
    category: 'IT & Software Services',
    unitId: 'unit-srv',
    unitSymbol: 'Srv',
    godownId: 'gd-main',
    godownName: 'Main Location (Sasaram HQ)',
    gstRate: 18,
    openingQty: 100,
    openingRate: 1000,
  },
  {
    id: 'stk-kit',
    name: 'Corporate Stationery & Seal Kit',
    hsn: '482010',
    category: 'Office & Corporate Assets',
    unitId: 'unit-box',
    unitSymbol: 'Box',
    godownId: 'gd-main',
    godownName: 'Main Location (Sasaram HQ)',
    gstRate: 12,
    openingQty: 25,
    openingRate: 550,
  },
];

export const DEFAULT_SYSTEM_LEDGERS: TallyLedger[] = [
  {
    id: 'led-cash',
    name: 'Cash',
    alias: 'Cash-in-Hand',
    groupId: 'grp-cash',
    groupName: 'Cash-in-Hand',
    openingBalance: 150000,
    openingType: 'Dr',
    isSystem: true,
  },
  {
    id: 'led-axis-bank',
    name: 'Axis Bank Ltd. (924010008662307)',
    alias: '8603504808@axisbank',
    groupId: 'grp-bank',
    groupName: 'Bank Accounts',
    openingBalance: 5730000,
    openingType: 'Dr',
    bankAccount: '924010008662307',
    ifsc: 'UTIB0001219',
    isSystem: true,
  },
  {
    id: 'led-capital',
    name: 'Share Capital & Reserve A/c',
    alias: 'GCAP-CAP',
    groupId: 'grp-capital',
    groupName: 'Capital Account',
    openingBalance: 5880000,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-investment-pool',
    name: 'Active Investment Schemes Pool',
    alias: 'INV-POOL',
    groupId: 'grp-investments',
    groupName: 'Investments',
    openingBalance: 0,
    openingType: 'Dr',
    isSystem: true,
  },
  {
    id: 'led-roi-payout',
    name: 'Plan ROI & Royalty Payouts',
    alias: 'ROI-EXP',
    groupId: 'grp-direct-exp',
    groupName: 'Direct Expenses',
    openingBalance: 0,
    openingType: 'Dr',
    isSystem: true,
  },
  {
    id: 'led-tds-payable',
    name: 'TDS Payable (Sec 194A/194H)',
    alias: 'TDS-5%',
    groupId: 'grp-duties',
    groupName: 'Duties & Taxes',
    openingBalance: 0,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-cgst',
    name: 'Output CGST @ 9%',
    alias: 'CGST',
    groupId: 'grp-duties',
    groupName: 'Duties & Taxes',
    openingBalance: 0,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-sgst',
    name: 'Output SGST @ 9%',
    alias: 'SGST',
    groupId: 'grp-duties',
    groupName: 'Duties & Taxes',
    openingBalance: 0,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-admin-fee',
    name: 'Admin & Processing Fee Income',
    alias: 'ADMIN-FEE',
    groupId: 'grp-indirect-inc',
    groupName: 'Indirect Incomes',
    openingBalance: 0,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-sales-srv',
    name: 'Advisory & Plan Sales A/c',
    alias: 'SALES',
    groupId: 'grp-sales',
    groupName: 'Sales Accounts',
    openingBalance: 0,
    openingType: 'Cr',
    isSystem: true,
  },
  {
    id: 'led-purchase-srv',
    name: 'Operational Purchase A/c',
    alias: 'PURCHASE',
    groupId: 'grp-purchase',
    groupName: 'Purchase Accounts',
    openingBalance: 0,
    openingType: 'Dr',
    isSystem: true,
  },
  {
    id: 'led-office-exp',
    name: 'Office & Admin Expenses',
    alias: 'OFF-EXP',
    groupId: 'grp-indirect-exp',
    groupName: 'Indirect Expenses',
    openingBalance: 0,
    openingType: 'Dr',
    isSystem: true,
  },
];

export const DEFAULT_TALLY_FEATURES: TallyFeatures = {
  maintainAccounts: true,
  billWiseEntry: true,
  costCentres: true,
  interestCalculation: true,
  maintainInventory: true,
  integrateAccountsInventory: true,
  multipleGodowns: true,
  enableGst: true,
  gstin: '10AANCG4365Q1Z5',
  gstState: 'Bihar (10)',
  enableTds: true,
  tdsRatePercent: 5,
  financialYearFrom: '2026-04-01',
};

export const DEFAULT_TALLY_STATE: TallyPersistentState = {
  groups: DEFAULT_TALLY_GROUPS,
  customLedgers: [],
  units: DEFAULT_TALLY_UNITS,
  godowns: DEFAULT_TALLY_GODOWNS,
  costCentres: DEFAULT_TALLY_COST_CENTRES,
  stockItems: DEFAULT_TALLY_STOCK_ITEMS,
  vouchers: [],
  features: DEFAULT_TALLY_FEATURES,
};
