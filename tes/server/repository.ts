import type { DatabaseSync } from 'node:sqlite';
import { classRates } from '../src/core/calc';
import { defaultSettings } from '../src/core/settings';
import type { Employee, Period, PeriodEmployee } from '../src/core/types';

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
