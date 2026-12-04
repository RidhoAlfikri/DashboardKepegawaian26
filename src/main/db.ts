import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

let sqlPromise: Promise<SqlJsStatic> | null = null;

function locateWasm(file: string): string {
  const candidates: string[] = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, file));
  }
  try {
    candidates.push(require.resolve(`sql.js/dist/${file}`));
  } catch {
    candidates.push(path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[candidates.length - 1];
}

export function getSql(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: locateWasm });
  }
  return sqlPromise;
}

export async function openDatabase(filePath: string): Promise<Database> {
  const SQL = await getSql();
  if (filePath !== ':memory:' && fs.existsSync(filePath)) {
    const data = fs.readFileSync(filePath);
    return new SQL.Database(new Uint8Array(data));
  }
  const db = new SQL.Database();
  migrate(db);
  return db;
}

export function persistDatabase(db: Database, filePath: string): void {
  if (filePath === ':memory:') return;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, Buffer.from(db.export()));
}

export function migrate(db: Database): void {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nip TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      gol TEXT NOT NULL DEFAULT '',
      eselon TEXT NOT NULL DEFAULT '',
      jabatan_struktural TEXT NOT NULL DEFAULT '',
      jabatan_fungsional TEXT NOT NULL DEFAULT '',
      grade INTEGER NOT NULL,
      tarif_override INTEGER,
      aktif INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS class_rates (
      grade INTEGER PRIMARY KEY,
      amount INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tahun INTEGER NOT NULL,
      bulan INTEGER NOT NULL,
      nama_unit TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      UNIQUE (tahun, bulan)
    );

    CREATE TABLE IF NOT EXISTS period_employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_id INTEGER NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
      employee_id INTEGER NOT NULL REFERENCES employees(id),
      nip TEXT NOT NULL,
      nama TEXT NOT NULL,
      gol TEXT NOT NULL DEFAULT '',
      eselon TEXT NOT NULL DEFAULT '',
      jabatan_struktural TEXT NOT NULL DEFAULT '',
      jabatan_fungsional TEXT NOT NULL DEFAULT '',
      grade INTEGER NOT NULL,
      base_tarif INTEGER NOT NULL,
      penambahan INTEGER NOT NULL DEFAULT 0,
      pot_skp INTEGER NOT NULL DEFAULT 0,
      pot_hukuman INTEGER NOT NULL DEFAULT 0,
      pot_cuti INTEGER NOT NULL DEFAULT 0,
      pot_cpns INTEGER NOT NULL DEFAULT 0,
      pot_tugas_belajar INTEGER NOT NULL DEFAULT 0,
      pot_pembebasan_jft INTEGER NOT NULL DEFAULT 0,
      urutan INTEGER NOT NULL DEFAULT 0,
      UNIQUE (period_id, employee_id)
    );

    CREATE TABLE IF NOT EXISTS attendance_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_id INTEGER NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
      employee_id INTEGER NOT NULL REFERENCES employees(id),
      tanggal TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'hadir',
      jam_masuk TEXT,
      jam_pulang TEXT,
      catatan_masuk TEXT NOT NULL DEFAULT '',
      catatan_keluar TEXT NOT NULL DEFAULT '',
      tl_tier INTEGER NOT NULL DEFAULT 0,
      psw_tier INTEGER NOT NULL DEFAULT 0,
      menit_terlambat INTEGER,
      menit_pulang_cepat INTEGER,
      is_override INTEGER NOT NULL DEFAULT 0,
      needs_review INTEGER NOT NULL DEFAULT 0,
      catatan_operator TEXT NOT NULL DEFAULT '',
      UNIQUE (period_id, employee_id, tanggal)
    );

    CREATE TABLE IF NOT EXISTS period_holidays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_id INTEGER NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
      tanggal TEXT NOT NULL,
      keterangan TEXT NOT NULL DEFAULT '',
      UNIQUE (period_id, tanggal)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_attendance_period ON attendance_days(period_id);
    CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance_days(period_id, employee_id);
    CREATE INDEX IF NOT EXISTS idx_period_employees ON period_employees(period_id);
  `);
}
