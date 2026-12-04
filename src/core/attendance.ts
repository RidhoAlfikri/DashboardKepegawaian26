export type DayStatus =
  | 'hadir'
  | 'dinas'
  | 'ijin'
  | 'cuti_tahunan'
  | 'cuti_besar'
  | 'cuti_sakit'
  | 'cuti_alasan_penting'
  | 'cuti_bersalin'
  | 'cuti_diluar'
  | 'td'
  | 'kosong'
  | 'libur';

export type RawAttendanceRow = {
  nip: string;
  nama: string;
  tanggal: string;
  jamMasuk: string | null;
  jamPulang: string | null;
  catatanMasuk: string;
  catatanKeluar: string;
  jamKerja: string;
  unit?: string;
};

export type OfficeHours = {
  startMonThu: number;
  endMonThu: number;
  startFri: number;
  endFri: number;
  tolerance: number;
};

export const defaultOfficeHours: OfficeHours = {
  startMonThu: 8 * 60,
  endMonThu: 16 * 60 + 30,
  startFri: 7 * 60 + 30,
  endFri: 17 * 60,
  tolerance: 15,
};

export type DayClassification = {
  status: DayStatus;
  lateMinutes: number | null;
  earlyMinutes: number | null;
  tlTier: 0 | 1 | 2 | 3 | 4;
  pswTier: 0 | 1 | 2 | 3 | 4;
  needsReview: boolean;
  note: string;
};

export function parseTime(value: unknown): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return value.getHours() * 60 + value.getMinutes();
  }
  if (typeof value === 'number') {
    // Excel fraction of a day
    if (value >= 0 && value < 1) return Math.round(value * 24 * 60);
    return null;
  }
  const text = String(value).trim();
  if (!text || text === '-' || text.toLowerCase() === 'null') return null;
  const match = text.match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function normalizeDate(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof value === 'number') {
    // Excel serial date (1900 system)
    const utc = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return normalizeDate(utc);
  }
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${m}-${d}`;
  }
  return null;
}

export function dayOfWeek(tanggal: string): number {
  const [y, m, d] = tanggal.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isWeekend(tanggal: string): boolean {
  const dow = dayOfWeek(tanggal);
  return dow === 0 || dow === 6;
}

export function parseAttendanceRows(rows: unknown[][]): RawAttendanceRow[] {
  const out: RawAttendanceRow[] = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const nip = String(row[1] ?? '').trim();
    if (!/^\d{8,}$/.test(nip)) continue;
    const tanggal = normalizeDate(row[4]);
    if (!tanggal) continue;
    out.push({
      nip,
      nama: String(row[2] ?? '').trim(),
      tanggal,
      jamMasuk: parseTimeText(row[5]),
      jamPulang: parseTimeText(row[10]),
      catatanMasuk: String(row[9] ?? '').trim(),
      catatanKeluar: String(row[14] ?? '').trim(),
      jamKerja: String(row[15] ?? '').trim(),
      unit: String(row[3] ?? '').trim(),
    });
  }
  return out;
}

function parseTimeText(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const h = String(value.getHours()).padStart(2, '0');
    const m = String(value.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
  const text = String(value).trim();
  if (!text || text === '-') return null;
  const match = text.match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

const LEAVE_PATTERNS: Array<{ status: DayStatus; pattern: RegExp }> = [
  { status: 'dinas', pattern: /\bdinas\b/i },
  { status: 'cuti_tahunan', pattern: /cuti\s*tahunan|cuti\s* tahunan/i },
  { status: 'cuti_besar', pattern: /cuti\s*besar/i },
  { status: 'cuti_sakit', pattern: /cuti\s*sakit|sakit/i },
  { status: 'cuti_alasan_penting', pattern: /cuti\s*alasan\s*penting|alasan\s*penting/i },
  { status: 'cuti_bersalin', pattern: /cuti\s*bersalin|melahirkan/i },
  { status: 'cuti_diluar', pattern: /diluar\s*tanggungan|di\s*luar\s*tanggungan/i },
  { status: 'ijin', pattern: /\bijin\b|\bizin\b/i },
];

function detectStatus(row: RawAttendanceRow): DayStatus | null {
  const haystack = [row.catatanMasuk, row.catatanKeluar, row.jamKerja]
    .filter(Boolean)
    .join(' | ');
  for (const item of LEAVE_PATTERNS) {
    if (item.pattern.test(haystack)) return item.status;
  }
  return null;
}

export function lateTier(minutes: number, tolerance = 15): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= tolerance) return 0;
  if (minutes <= 30) return 1;
  if (minutes <= 60) return 2;
  if (minutes <= 90) return 3;
  return 4;
}

export function earlyTier(minutes: number, tolerance = 15): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= tolerance) return 0;
  if (minutes <= 60) return 1;
  if (minutes <= 90) return 2;
  return 3;
}

export function classifyDay(
  row: RawAttendanceRow,
  officeHours: OfficeHours = defaultOfficeHours,
): DayClassification {
  if (isWeekend(row.tanggal)) {
    return {
      status: 'libur',
      lateMinutes: null,
      earlyMinutes: null,
      tlTier: 0,
      pswTier: 0,
      needsReview: false,
      note: 'Akhir pekan',
    };
  }

  const detected = detectStatus(row);
  if (detected) {
    return {
      status: detected,
      lateMinutes: null,
      earlyMinutes: null,
      tlTier: 0,
      pswTier: 0,
      needsReview: false,
      note: `Terdeteksi ${detected}`,
    };
  }

  const inMin = parseTime(row.jamMasuk);
  const outMin = parseTime(row.jamPulang);
  const isFriday = dayOfWeek(row.tanggal) === 5;
  const start = isFriday ? officeHours.startFri : officeHours.startMonThu;
  const end = isFriday ? officeHours.endFri : officeHours.endMonThu;

  if (inMin == null && outMin == null) {
    return {
      status: 'kosong',
      lateMinutes: null,
      earlyMinutes: null,
      tlTier: 0,
      pswTier: 0,
      needsReview: true,
      note: 'Tidak ada jam masuk/pulang',
    };
  }

  const lateMinutes = inMin == null ? null : Math.max(0, inMin - start);
  const earlyMinutes = outMin == null ? null : Math.max(0, end - outMin);
  const tlTier = lateMinutes == null ? 0 : lateTier(lateMinutes, officeHours.tolerance);
  const pswTier =
    outMin == null
      ? 4
      : earlyTier(earlyMinutes ?? 0, officeHours.tolerance);

  return {
    status: 'hadir',
    lateMinutes,
    earlyMinutes,
    tlTier,
    pswTier,
    needsReview: inMin == null || outMin == null,
    note:
      inMin == null
        ? 'Jam masuk kosong'
        : outMin == null
          ? 'Jam pulang kosong'
          : '',
  };
}
