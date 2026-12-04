import type { DatabaseSync } from 'node:sqlite';
import { classRates } from '../src/core/calc';
import { defaultSettings } from '../src/core/settings';
import type {
  AttendanceDay,
  Employee,
  Holiday,
  Period,
  PeriodEmployee,
  Settings,
} from '../src/core/types';

export { defaultSettings };

type SqlParam = string | number | null | Uint8Array;

function all<T>(db: DatabaseSync, sql: string, params: SqlParam[] = []): T[] {
  return db.prepare(sql).all(...params) as T[];
}

function one<T>(db: DatabaseSync, sql: string, params: SqlParam[] = []): T | null {
  const row = db.prepare(sql).get(...params) as T | undefined;
  return row ?? null;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function seedClassRates(db: DatabaseSync): void {
  for (const [grade, amount] of Object.entries(classRates)) {
    db.prepare('INSERT OR IGNORE INTO class_rates (grade, amount) VALUES (?, ?)').run(
      Number(grade),
      Number(amount),
    );
  }
}

export function listClassRates(db: DatabaseSync): Record<number, number> {
  const rows = all<{ grade: number; amount: number }>(
    db,
    'SELECT grade, amount FROM class_rates ORDER BY grade DESC',
  );
  const out: Record<number, number> = {};
  for (const row of rows) out[Number(row.grade)] = Number(row.amount);
  return out;
}

export function upsertClassRate(db: DatabaseSync, grade: number, amount: number): void {
  db.prepare(
    'INSERT INTO class_rates (grade, amount) VALUES (?, ?) ON CONFLICT(grade) DO UPDATE SET amount = excluded.amount',
  ).run(grade, amount);
}

/* ---------------------------------- settings --------------------------------- */

export function getSettings(db: DatabaseSync): Settings {
  const rows = all<{ key: string; value: string }>(db, 'SELECT key, value FROM settings');
  const settings: Settings = JSON.parse(JSON.stringify(defaultSettings));
  for (const row of rows) {
    try {
      (settings as unknown as Record<string, unknown>)[row.key] = JSON.parse(row.value);
    } catch {
      /* ignore malformed value */
    }
  }
  return settings;
}

export function saveSettings(db: DatabaseSync, settings: Settings): void {
  for (const [key, value] of Object.entries(settings)) {
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    ).run(key, JSON.stringify(value));
  }
}

/* --------------------------------- employees --------------------------------- */

function mapEmployee(row: Record<string, unknown>): Employee {
  return {
    id: Number(row.id),
    nip: String(row.nip),
    nama: String(row.nama),
    gol: String(row.gol ?? ''),
    eselon: String(row.eselon ?? ''),
    jabatanStruktural: String(row.jabatan_struktural ?? ''),
    jabatanFungsional: String(row.jabatan_fungsional ?? ''),
    grade: Number(row.grade),
    tarifOverride:
      row.tarif_override == null ? null : Number(row.tarif_override),
    aktif: Boolean(row.aktif),
  };
}

export function listEmployees(db: DatabaseSync, includeInactive = false): Employee[] {
  const sql = includeInactive
    ? 'SELECT * FROM employees ORDER BY nama'
    : 'SELECT * FROM employees WHERE aktif = 1 ORDER BY nama';
  return all<Record<string, unknown>>(db, sql).map(mapEmployee);
}

export function getEmployee(db: DatabaseSync, id: number): Employee | null {
  const row = one<Record<string, unknown>>(db, 'SELECT * FROM employees WHERE id = ?', [id]);
  return row ? mapEmployee(row) : null;
}

export function getEmployeeByNip(db: DatabaseSync, nip: string): Employee | null {
  const row = one<Record<string, unknown>>(db, 'SELECT * FROM employees WHERE nip = ?', [nip]);
  return row ? mapEmployee(row) : null;
}

export type EmployeeInput = Omit<Employee, 'id'> & { id?: number };

export function upsertEmployee(db: DatabaseSync, employee: EmployeeInput): number {
  if (employee.id) {
    db.prepare(
      `UPDATE employees SET nip=?, nama=?, gol=?, eselon=?, jabatan_struktural=?,
        jabatan_fungsional=?, grade=?, tarif_override=?, aktif=? WHERE id=?`,
    ).run(
      employee.nip,
      employee.nama,
      employee.gol,
      employee.eselon,
      employee.jabatanStruktural,
      employee.jabatanFungsional,
      employee.grade,
      employee.tarifOverride,
      employee.aktif ? 1 : 0,
      employee.id,
    );
    return employee.id;
  }
  const result = db.prepare(
    `INSERT INTO employees (nip, nama, gol, eselon, jabatan_struktural,
      jabatan_fungsional, grade, tarif_override, aktif) VALUES (?,?,?,?,?,?,?,?,?)`,
  ).run(
    employee.nip,
    employee.nama,
    employee.gol,
    employee.eselon,
    employee.jabatanStruktural,
    employee.jabatanFungsional,
    employee.grade,
    employee.tarifOverride,
    employee.aktif ? 1 : 0,
  );
  return Number(result.lastInsertRowid);
}

export function deleteEmployee(db: DatabaseSync, id: number): void {
  db.prepare('DELETE FROM employees WHERE id = ?').run(id);
}

/* ---------------------------------- periods ---------------------------------- */

function mapPeriod(row: Record<string, unknown>): Period {
  return {
    id: Number(row.id),
    tahun: Number(row.tahun),
    bulan: Number(row.bulan),
    namaUnit: String(row.nama_unit ?? ''),
    status: String(row.status) === 'final' ? 'final' : 'draft',
    createdAt: String(row.created_at ?? ''),
  };
}

export function listPeriods(db: DatabaseSync): Period[] {
  return all<Record<string, unknown>>(
    db,
    'SELECT * FROM periods ORDER BY tahun DESC, bulan DESC',
  ).map(mapPeriod);
}

export function getPeriod(db: DatabaseSync, id: number): Period | null {
  const row = one<Record<string, unknown>>(db, 'SELECT * FROM periods WHERE id = ?', [id]);
  return row ? mapPeriod(row) : null;
}

export function createPeriod(
  db: DatabaseSync,
  input: { tahun: number; bulan: number; namaUnit: string },
): Period {
  const result = db.prepare(
    'INSERT INTO periods (tahun, bulan, nama_unit, status, created_at) VALUES (?,?,?,?,?)',
  ).run(input.tahun, input.bulan, input.namaUnit, 'draft', nowIso());
  const id = Number(result.lastInsertRowid);
  snapshotEmployees(db, id);
  return getPeriod(db, id)!;
}

export function updatePeriodStatus(
  db: DatabaseSync,
  id: number,
  status: 'draft' | 'final',
): void {
  db.prepare('UPDATE periods SET status = ? WHERE id = ?').run(status, id);
}

export function deletePeriod(db: DatabaseSync, id: number): void {
  db.prepare('DELETE FROM attendance_days WHERE period_id = ?').run(id);
  db.prepare('DELETE FROM period_holidays WHERE period_id = ?').run(id);
  db.prepare('DELETE FROM period_employees WHERE period_id = ?').run(id);
  db.prepare('DELETE FROM periods WHERE id = ?').run(id);
}

/**
 * Copies the current active employees into the period, so later changes to the
 * master data do not silently change an old period's report.
 */
export function snapshotEmployees(db: DatabaseSync, periodId: number): number {
  const period = getPeriod(db, periodId);
  if (!period) return 0;
  const rates = listClassRates(db);
  const employees = listEmployees(db);
  let inserted = 0;
  employees.forEach((emp, index) => {
    const base = emp.tarifOverride ?? rates[emp.grade];
    if (base == null) return;
    const existing = one<{ id: number }>(
      db,
      'SELECT id FROM period_employees WHERE period_id = ? AND employee_id = ?',
      [periodId, emp.id],
    );
    if (existing) return;
    db.prepare(
      `INSERT INTO period_employees (period_id, employee_id, nip, nama, gol, eselon,
        jabatan_struktural, jabatan_fungsional, grade, base_tarif, urutan)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      periodId,
      emp.id,
      emp.nip,
      emp.nama,
      emp.gol,
      emp.eselon,
      emp.jabatanStruktural,
      emp.jabatanFungsional,
      emp.grade,
      base,
      index + 1,
    );
    inserted += 1;
  });
  return inserted;
}

/* ------------------------------ period employees ----------------------------- */

function mapPeriodEmployee(row: Record<string, unknown>): PeriodEmployee {
  return {
    id: Number(row.id),
    periodId: Number(row.period_id),
    employeeId: Number(row.employee_id),
    nip: String(row.nip),
    nama: String(row.nama),
    gol: String(row.gol ?? ''),
    eselon: String(row.eselon ?? ''),
    jabatanStruktural: String(row.jabatan_struktural ?? ''),
    jabatanFungsional: String(row.jabatan_fungsional ?? ''),
    grade: Number(row.grade),
    baseTarif: Number(row.base_tarif),
    penambahan: Number(row.penambahan),
    potSkp: Number(row.pot_skp),
    potHukuman: Number(row.pot_hukuman),
    potCuti: Number(row.pot_cuti),
    potCpns: Number(row.pot_cpns),
    potTugasBelajar: Number(row.pot_tugas_belajar),
    potPembebasanJft: Number(row.pot_pembebasan_jft),
    urutan: Number(row.urutan),
  };
}

export function listPeriodEmployees(db: DatabaseSync, periodId: number): PeriodEmployee[] {
  return all<Record<string, unknown>>(
    db,
    'SELECT * FROM period_employees WHERE period_id = ? ORDER BY urutan, nama',
    [periodId],
  ).map(mapPeriodEmployee);
}

export type PeriodEmployeePatch = Partial<
  Pick<
    PeriodEmployee,
    | 'penambahan'
    | 'potSkp'
    | 'potHukuman'
    | 'potCuti'
    | 'potCpns'
    | 'potTugasBelajar'
    | 'potPembebasanJft'
    | 'baseTarif'
    | 'urutan'
  >
>;

const PERIOD_EMPLOYEE_COLUMNS: Record<keyof PeriodEmployeePatch, string> = {
  penambahan: 'penambahan',
  potSkp: 'pot_skp',
  potHukuman: 'pot_hukuman',
  potCuti: 'pot_cuti',
  potCpns: 'pot_cpns',
  potTugasBelajar: 'pot_tugas_belajar',
  potPembebasanJft: 'pot_pembebasan_jft',
  baseTarif: 'base_tarif',
  urutan: 'urutan',
};

export function updatePeriodEmployee(
  db: DatabaseSync,
  id: number,
  patch: PeriodEmployeePatch,
): void {
  const sets: string[] = [];
  const params: SqlParam[] = [];
  for (const [key, column] of Object.entries(PERIOD_EMPLOYEE_COLUMNS)) {
    const value = (patch as Record<string, unknown>)[key];
    if (value !== undefined) {
      sets.push(`${column} = ?`);
      params.push(value as SqlParam);
    }
  }
  if (!sets.length) return;
  params.push(id);
  db.prepare(`UPDATE period_employees SET ${sets.join(', ')} WHERE id = ?`).run(...params);
}

/* --------------------------------- attendance -------------------------------- */

function mapAttendance(row: Record<string, unknown>): AttendanceDay {
  return {
    id: Number(row.id),
    periodId: Number(row.period_id),
    employeeId: Number(row.employee_id),
    tanggal: String(row.tanggal),
    status: String(row.status) as AttendanceDay['status'],
    jamMasuk: row.jam_masuk == null ? null : String(row.jam_masuk),
    jamPulang: row.jam_pulang == null ? null : String(row.jam_pulang),
    catatanMasuk: String(row.catatan_masuk ?? ''),
    catatanKeluar: String(row.catatan_keluar ?? ''),
    tlTier: Number(row.tl_tier) as AttendanceDay['tlTier'],
    pswTier: Number(row.psw_tier) as AttendanceDay['pswTier'],
    menitTerlambat:
      row.menit_terlambat == null ? null : Number(row.menit_terlambat),
    menitPulangCepat:
      row.menit_pulang_cepat == null ? null : Number(row.menit_pulang_cepat),
    isOverride: Boolean(row.is_override),
    needsReview: Boolean(row.needs_review),
    catatanOperator: String(row.catatan_operator ?? ''),
  };
}

export function listAttendance(db: DatabaseSync, periodId: number): AttendanceDay[] {
  return all<Record<string, unknown>>(
    db,
    'SELECT * FROM attendance_days WHERE period_id = ? ORDER BY tanggal, employee_id',
    [periodId],
  ).map(mapAttendance);
}

export type AttendanceInput = Omit<AttendanceDay, 'id'> & { id?: number };

export function insertAttendance(db: DatabaseSync, day: AttendanceInput): number {
  const result = db.prepare(
    `INSERT INTO attendance_days (period_id, employee_id, tanggal, status, jam_masuk,
      jam_pulang, catatan_masuk, catatan_keluar, tl_tier, psw_tier, menit_terlambat,
      menit_pulang_cepat, is_override, needs_review, catatan_operator)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(period_id, employee_id, tanggal) DO UPDATE SET
      status=excluded.status, jam_masuk=excluded.jam_masuk, jam_pulang=excluded.jam_pulang,
      catatan_masuk=excluded.catatan_masuk, catatan_keluar=excluded.catatan_keluar,
      tl_tier=excluded.tl_tier, psw_tier=excluded.psw_tier,
      menit_terlambat=excluded.menit_terlambat, menit_pulang_cepat=excluded.menit_pulang_cepat,
      needs_review=excluded.needs_review`,
  ).run(
    day.periodId,
    day.employeeId,
    day.tanggal,
    day.status,
    day.jamMasuk,
    day.jamPulang,
    day.catatanMasuk,
    day.catatanKeluar,
    day.tlTier,
    day.pswTier,
    day.menitTerlambat,
    day.menitPulangCepat,
    day.isOverride ? 1 : 0,
    day.needsReview ? 1 : 0,
    day.catatanOperator,
  );
  return Number(result.lastInsertRowid);
}

export function replaceAttendance(
  db: DatabaseSync,
  periodId: number,
  days: AttendanceInput[],
): number {
  db.prepare('DELETE FROM attendance_days WHERE period_id = ?').run(periodId);
  for (const day of days) insertAttendance(db, day);
  return days.length;
}

export function updateAttendanceDay(
  db: DatabaseSync,
  id: number,
  patch: Partial<
    Pick<
      AttendanceDay,
      | 'status'
      | 'jamMasuk'
      | 'jamPulang'
      | 'tlTier'
      | 'pswTier'
      | 'menitTerlambat'
      | 'menitPulangCepat'
      | 'catatanOperator'
      | 'needsReview'
    >
  >,
): void {
  const columns: Record<string, string> = {
    status: 'status',
    jamMasuk: 'jam_masuk',
    jamPulang: 'jam_pulang',
    tlTier: 'tl_tier',
    pswTier: 'psw_tier',
    menitTerlambat: 'menit_terlambat',
    menitPulangCepat: 'menit_pulang_cepat',
    catatanOperator: 'catatan_operator',
    needsReview: 'needs_review',
  };
  const sets: string[] = ['is_override = 1'];
  const params: SqlParam[] = [];
  for (const [key, column] of Object.entries(columns)) {
    const value = (patch as Record<string, unknown>)[key];
    if (value !== undefined) {
      sets.push(`${column} = ?`);
      params.push(value as SqlParam);
    }
  }
  params.push(id);
  db.prepare(`UPDATE attendance_days SET ${sets.join(', ')} WHERE id = ?`).run(...params);
}

/* ---------------------------------- holidays --------------------------------- */

export function listHolidays(db: DatabaseSync, periodId: number): Holiday[] {
  return all<Record<string, unknown>>(
    db,
    'SELECT * FROM period_holidays WHERE period_id = ? ORDER BY tanggal',
    [periodId],
  ).map((row) => ({
    id: Number(row.id),
    periodId: Number(row.period_id),
    tanggal: String(row.tanggal),
    keterangan: String(row.keterangan ?? ''),
  }));
}

export function addHoliday(
  db: DatabaseSync,
  periodId: number,
  tanggal: string,
  keterangan: string,
): void {
  db.prepare(
    'INSERT OR REPLACE INTO period_holidays (period_id, tanggal, keterangan) VALUES (?,?,?)',
  ).run(periodId, tanggal, keterangan);
}

export function removeHoliday(db: DatabaseSync, periodId: number, tanggal: string): void {
  db.prepare('DELETE FROM period_holidays WHERE period_id = ? AND tanggal = ?').run(
    periodId,
    tanggal,
  );
}
