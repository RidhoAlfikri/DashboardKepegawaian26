import XLSX from 'xlsx';
import path from 'node:path';
import { classRates } from '../../src/core/calc';
import {
  classifyDay,
  defaultOfficeHours,
  isWeekend,
  parseAttendanceRows,
  type RawAttendanceRow,
} from '../../src/core/attendance';
import type { AttendanceInput } from '../repository';
import type {
  Employee,
  Holiday,
  PeriodEmployee,
  Settings,
} from '../../src/core/types';

export type ImportedEmployee = {
  nip: string;
  nama: string;
  gol: string;
  eselon: string;
  jabatanStruktural: string;
  jabatanFungsional: string;
  grade: number;
  tarifOverride: number | null;
  aktif: boolean;
};

export type AttendanceImportResult = {
  days: AttendanceInput[];
  unknown: Array<{ nip: string; nama: string; rows: number }>;
  start: string | null;
  end: string | null;
  totalRows: number;
};

function findSheet(wb: XLSX.WorkBook, preferred: string): XLSX.WorkSheet {
  if (wb.Sheets[preferred]) return wb.Sheets[preferred];
  const first = wb.SheetNames[0];
  return wb.Sheets[first];
}

export function readAttendanceFile(filePath: string): RawAttendanceRow[] {
  const wb = XLSX.readFile(filePath, { cellDates: true });
  const ws = findSheet(wb, 'Rekap Presensi');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: null,
  });
  return parseAttendanceRows(rows);
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function readEmployeeFile(filePath: string): ImportedEmployee[] {
  const wb = XLSX.readFile(filePath, { cellDates: true });
  const ws = findSheet(wb, 'rincian');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: true,
    defval: null,
  });

  let headerRow = -1;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    // cari kolom yang mengandung 'nip' (case-insensitive, toleran spasi/newline)
    if (row.some((cell) => normalizeHeader(cell).includes('nip'))) {
      headerRow = i;
      break;
    }
  }
  if (headerRow < 0) {
    // debug: log first 15 rows for troubleshooting
    const preview = rows.slice(0, 15).map((r, idx) =>
      (r ?? []).map((c, ci) => `${ci}:${normalizeHeader(c)}`).join(' | ')
    ).join('\n');
    throw new Error(`Header NIP tidak ditemukan di sheet rincian. Preview:\n${preview}`);
  }

  const header = (rows[headerRow] ?? []).map(normalizeHeader);
  const col = (name: string) => header.indexOf(name);
  const cNip = col('nip');
  const cNama = col('nama');
  const cGol = col('gol');
  const cEselon = col('eselon');
  const cJabStruk = col('jabatan struktural');
  const cJabFung = col('jabatan fungsional');
  const cGrade = col('grade');
  const cBesar = col('besar tunjangan');

  const out: ImportedEmployee[] = [];
  for (let i = headerRow + 1; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const nip = String(row[cNip] ?? '').trim();
    if (!/^\d{8,}$/.test(nip)) continue;
    const grade = Number(row[cGrade]);
    if (!Number.isFinite(grade) || grade < 1 || grade > 17) continue;
    const besar = Number(row[cBesar]);
    const base = Number.isFinite(besar) && besar > 0 ? besar : classRates[grade];
    out.push({
      nip,
      nama: String(row[cNama] ?? '').trim(),
      gol: String(row[cGol] ?? '').trim(),
      eselon: String(row[cEselon] ?? '').trim(),
      jabatanStruktural: String(row[cJabStruk] ?? '').trim(),
      jabatanFungsional: String(row[cJabFung] ?? '').trim(),
      grade,
      tarifOverride: base && base !== classRates[grade] ? base : null,
      aktif: true,
    });
  }
  return out;
}

function* weekdaysBetween(start: string, end: string): Generator<string> {
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  for (
    let d = startDate;
    d.getTime() <= endDate.getTime();
    d = new Date(d.getTime() + 86400000)
  ) {
    const iso = d.toISOString().slice(0, 10);
    if (!isWeekend(iso)) yield iso;
  }
}

export function buildAttendanceImport(input: {
  rows: RawAttendanceRow[];
  periodEmployees: PeriodEmployee[];
  employees: Employee[];
  holidays: Holiday[];
  settings: Settings;
}): AttendanceImportResult {
  const { rows, periodEmployees, employees, holidays, settings } = input;
  const employeeByNip = new Map(employees.map((e) => [e.nip, e]));
  const periodByNip = new Map(periodEmployees.map((e) => [e.nip, e]));
  const holidayDates = new Set(holidays.map((h) => h.tanggal));

  const unknownMap = new Map<string, { nip: string; nama: string; rows: number }>();
  const rowMap = new Map<string, RawAttendanceRow>();
  let start: string | null = null;
  let end: string | null = null;

  for (const row of rows) {
    if (!start || row.tanggal < start) start = row.tanggal;
    if (!end || row.tanggal > end) end = row.tanggal;
    if (!employeeByNip.has(row.nip) || !periodByNip.has(row.nip)) {
      const existing = unknownMap.get(row.nip) ?? {
        nip: row.nip,
        nama: row.nama,
        rows: 0,
      };
      existing.rows += 1;
      unknownMap.set(row.nip, existing);
      continue;
    }
    rowMap.set(`${row.nip}|${row.tanggal}`, row);
  }

  const days: AttendanceInput[] = [];
  if (start && end) {
    for (const pe of periodEmployees) {
      for (const tanggal of weekdaysBetween(start, end)) {
        const periodId = pe.periodId;
        const key = `${pe.nip}|${tanggal}`;
        const raw = rowMap.get(key);
        if (holidayDates.has(tanggal)) {
          days.push(emptyDay(periodId, pe.employeeId, tanggal, 'libur'));
          continue;
        }
        if (!raw) {
          days.push(emptyDay(periodId, pe.employeeId, tanggal, 'kosong'));
          continue;
        }
        const officeHours = {
          ...defaultOfficeHours,
          ...settings.officeHours,
        };
        const cls = classifyDay(raw, officeHours);
        days.push({
          periodId,
          employeeId: pe.employeeId,
          tanggal,
          status: cls.status,
          jamMasuk: raw.jamMasuk,
          jamPulang: raw.jamPulang,
          catatanMasuk: raw.catatanMasuk,
          catatanKeluar: raw.catatanKeluar,
          tlTier: cls.tlTier,
          pswTier: cls.pswTier,
          menitTerlambat: cls.lateMinutes,
          menitPulangCepat: cls.earlyMinutes,
          isOverride: false,
          needsReview: cls.needsReview,
          catatanOperator: cls.note,
        });
      }
    }
  }

  return {
    days,
    unknown: [...unknownMap.values()],
    start,
    end,
    totalRows: rows.length,
  };
}

function emptyDay(
  periodId: number,
  employeeId: number,
  tanggal: string,
  status: 'kosong' | 'libur',
): AttendanceInput {
  return {
    periodId,
    employeeId,
    tanggal,
    status,
    jamMasuk: null,
    jamPulang: null,
    catatanMasuk: '',
    catatanKeluar: '',
    tlTier: 0,
    pswTier: 0,
    menitTerlambat: null,
    menitPulangCepat: null,
    isOverride: false,
    needsReview: status === 'kosong',
    catatanOperator:
      status === 'kosong' ? 'Belum ada catatan presensi — perlu dicek' : '',
  };
}

export function suggestEmployeeName(filePath: string): string {
  return path.basename(filePath);
}
