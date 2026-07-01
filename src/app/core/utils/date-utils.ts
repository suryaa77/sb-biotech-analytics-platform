import { SalesRow } from '../models/data.models';
import { ReviewContext } from '../models/review-context.models';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Normalize workbook dates to ISO YYYY-MM-DD. Never uses today's date. */
export function normalizeDate(value: unknown): string {
  if (value == null || value === '') return '';
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'number' && value > 30000 && value < 60000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + value * 86400000);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }

  const s = String(value).trim();
  if (!s || s === '-' || s === '—') return '';

  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  const dmy = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${pad2(dmy[2])}-${pad2(dmy[1])}`;
  }

  const dmyText = s.match(/^(\d{1,2})[\/\-.](\w{3})[\/\-.](\d{4})$/i);
  if (dmyText) {
    const monthIdx = MONTH_NAMES.findIndex(
      (m) => m.toLowerCase() === dmyText[2].slice(0, 3).toLowerCase()
    );
    if (monthIdx >= 0) {
      return `${dmyText[3]}-${pad2(monthIdx + 1)}-${pad2(dmyText[1])}`;
    }
  }

  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);

  return '';
}

export function formatDisplayDate(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${pad2(d)} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function pad2(n: string | number): string {
  return String(n).padStart(2, '0');
}

export function calendarQuarterFromMonth(month: number): 1 | 2 | 3 | 4 {
  return Math.ceil(month / 3) as 1 | 2 | 3 | 4;
}

export function quarterLabelFromParts(q: number, fy: number): string {
  return `Q${q} FY${fy}`;
}

function calendarQuarter(month: number): 1 | 2 | 3 | 4 {
  return calendarQuarterFromMonth(month);
}

function quarterLabel(q: number, fy: number): string {
  return quarterLabelFromParts(q, fy);
}

/**
 * Derives review period exclusively from workbook transaction dates.
 * Quarter is based on calendar quarters within the financial year of the data.
 */
export function buildReviewContext(
  sales: SalesRow[],
  workbookName: string,
  uploadedAt: Date
): ReviewContext {
  const validDates = sales
    .map((r) => normalizeDate(r.date))
    .filter((d) => d.length === 10);

  const months = [...new Set(validDates.map((d) => d.slice(0, 7)))].sort();
  const years = [...new Set(validDates.map((d) => Number(d.slice(0, 4))))].sort();

  if (!validDates.length) {
    return {
      quarter: '—',
      financialYear: 0,
      quarterLabel: 'Period not detected',
      startDate: '',
      endDate: '',
      reviewPeriodLabel: 'Review period could not be determined from dates',
      workbookName,
      uploadedAt: uploadedAt.toISOString(),
      months: [],
      years: [],
      hasMixedQuarters: false,
      hasMixedYears: false,
    };
  }

  const sorted = [...validDates].sort();
  const startDate = sorted[0];
  const endDate = sorted[sorted.length - 1];

  const quarterWeights = new Map<string, number>();
  const yearWeights = new Map<number, number>();

  for (const row of sales) {
    const d = normalizeDate(row.date);
    if (d.length !== 10) continue;
    const month = Number(d.slice(5, 7));
    const year = Number(d.slice(0, 4));
    const q = calendarQuarter(month);
    const key = quarterLabel(q, year);
    quarterWeights.set(key, (quarterWeights.get(key) ?? 0) + row.sales + row.collections);
    yearWeights.set(year, (yearWeights.get(year) ?? 0) + 1);
  }

  const dominantQuarter =
    [...quarterWeights.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? quarterLabel(
      calendarQuarter(Number(startDate.slice(5, 7))),
      Number(startDate.slice(0, 4))
    );

  const dominantYear =
    [...yearWeights.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? Number(startDate.slice(0, 4));

  const qMatch = dominantQuarter.match(/^Q(\d) FY(\d{4})$/);
  const quarter = qMatch ? `Q${qMatch[1]}` : dominantQuarter;
  const financialYear = qMatch ? Number(qMatch[2]) : dominantYear;

  const uniqueQuarters = new Set(
    validDates.map((d) => quarterLabel(calendarQuarter(Number(d.slice(5, 7))), Number(d.slice(0, 4))))
  );

  let reviewPeriodLabel: string;
  if (months.length === 1) {
    reviewPeriodLabel = formatMonthLabel(months[0]);
  } else if (months.length > 1) {
    reviewPeriodLabel = `${formatMonthLabel(months[0])} – ${formatMonthLabel(months[months.length - 1])}`;
  } else {
    reviewPeriodLabel = `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`;
  }

  return {
    quarter,
    financialYear,
    quarterLabel: dominantQuarter,
    startDate,
    endDate,
    reviewPeriodLabel,
    workbookName,
    uploadedAt: uploadedAt.toISOString(),
    months,
    years,
    hasMixedQuarters: uniqueQuarters.size > 1,
    hasMixedYears: years.length > 1,
  };
}
