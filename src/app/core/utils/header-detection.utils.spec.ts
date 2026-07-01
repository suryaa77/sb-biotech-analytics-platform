import {
  detectHeaderRowByTokens,
  isLikelyTransactionDataRow,
  matchHeaderTokenCategories,
  suggestHeaderRow,
  suggestHeaderRowHeuristic,
} from './header-detection.utils';

const SB_BIOTECH_SALE = [
  ['1-Apr-26 to 30-Jun-26', '', '', '', '', '', ''],
  ['Date', '', '', 'Vch Type', 'Vch No.', 'Debit', 'Credit'],
  ['02-Apr-26', 'RK AQUA FEEDS AND NEEDS, MACHILIPATNAM', 'PSM', 'Sales', 'SBB2/26-27', '', '141020.00'],
  ['03-Apr-26', 'SRINIVASA AGENCIES, RAYAKUDURU', 'VEN', 'Credit Note', '1', '48000.00', ''],
];

const SB_BIOTECH_COLLECTION = [
  ['1-Apr-26 to 30-Jun-26', '', '', '', '', '', ''],
  ['Date', 'Particulars', '', 'Vch Type', 'Vch No.', 'Debit', 'Credit'],
  ['', '', '', '', '', 'Amount', 'Amount'],
  ['2026-04-06', 'SRI VENKATESWARA AQUA FEEDS, BANTUMILLI', 'BAL', 'Receipt', '2', '', '24756'],
];

const SB_BIOTECH_TARGETS = [
  ['EMPLOYEE ', 'Q1', 'Q2', 'Q3', 'Q4'],
  ['CHA', '800000', '1150000', '800000', '800000'],
];

const LEGACY_FLAT = [
  ['Date', 'EmployeeCode', 'EmployeeName', 'DealerName', 'Sales', 'Collections'],
  ['2026-06-01', 'E001', 'Ravi', 'Aqua Traders', '125000', '100000'],
];

const LEGACY_NO_VOUCHER = [
  ['Date', 'Party Name', 'Debit', 'Credit'],
  ['2026-06-01', 'Aqua Traders', '0', '125000'],
];

const MERGED_TITLE = [
  ['Quarterly Sales Report'],
  ['Date', 'Dealer', 'Amount'],
  ['2026-06-01', 'Aqua Traders', '50000'],
];

const BLANK_BEFORE_HEADER = [
  [''],
  ['Date', 'Party', 'Debit', 'Credit'],
  ['2026-06-01', 'Aqua Traders', '', '1000'],
];

describe('header-detection.utils', () => {
  describe('SB BIOTECH quarterly workbook', () => {
    it('selects row 1 on SALE sheet (not first transaction row)', () => {
      expect(suggestHeaderRow(SB_BIOTECH_SALE)).toBe(1);
      expect(detectHeaderRowByTokens(SB_BIOTECH_SALE)).toBe(1);
    });

    it('rejects transaction row 2 as a header candidate', () => {
      expect(isLikelyTransactionDataRow(SB_BIOTECH_SALE[2])).toBe(true);
    });

    it('matches multiple token categories on true header row', () => {
      const cats = matchHeaderTokenCategories(SB_BIOTECH_SALE[1]);
      expect(cats.has('date')).toBe(true);
      expect(cats.has('voucher')).toBe(true);
      expect(cats.has('amount')).toBe(true);
      expect(cats.size).toBeGreaterThanOrEqual(2);
    });
  });

  describe('COLLECTION sheet', () => {
    it('selects row 1 before sub-header Amount row', () => {
      expect(suggestHeaderRow(SB_BIOTECH_COLLECTION)).toBe(1);
    });
  });

  describe('TARGETS sheet', () => {
    it('selects row 0 with employee and target tokens', () => {
      expect(suggestHeaderRow(SB_BIOTECH_TARGETS)).toBe(0);
    });
  });

  describe('legacy and alternate layouts', () => {
    it('selects row 0 for flat legacy workbook', () => {
      expect(suggestHeaderRow(LEGACY_FLAT)).toBe(0);
    });

    it('selects row 0 for workbook without voucher type column', () => {
      expect(suggestHeaderRow(LEGACY_NO_VOUCHER)).toBe(0);
    });

    it('selects row 1 when merged title row precedes headers', () => {
      expect(suggestHeaderRow(MERGED_TITLE)).toBe(1);
    });

    it('selects row 1 when a blank row precedes headers', () => {
      expect(suggestHeaderRow(BLANK_BEFORE_HEADER)).toBe(1);
    });
  });

  describe('heuristic fallback', () => {
    it('does not pick transaction rows when heuristic runs', () => {
      const rows = [
        ['x'],
        ['Date', 'Dealer', 'Amount'],
        ['2026-01-01', 'Some Dealer Name, City', '999'],
      ];
      expect(suggestHeaderRowHeuristic(rows)).toBe(1);
    });
  });
});
