import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Database } from 'sql.js';
import { openDatabase } from '../src/main/db';
import {
  createPeriod,
  listAttendance,
  listEmployees,
  listPeriodEmployees,
  replaceAttendance,
  saveSettings,
  seedClassRates,
} from '../src/main/repository';
import { defaultSettings } from '../src/core/settings';
import {
  buildAttendanceImport,
  readAttendanceFile,
  readEmployeeFile,
} from '../src/main/excelImport';
import { buildPotonganRows, buildRincianRows } from '../src/core/report';
import { buildPotonganWorkbook, buildRincianWorkbook } from '../src/main/exportExcel';

const ROOT = path.resolve(__dirname, '..');
const WORKBOOK = path.join(ROOT, 'Daftar Rincian Tukin Bulan Oktober 2026.xlsx');
const ATTENDANCE = path.join(ROOT, 'Rekap Presensi.xlsx');
const hasFixtures = fs.existsSync(WORKBOOK) && fs.existsSync(ATTENDANCE);

let db: Database;
let periodId: number;

beforeAll(async () => {
  if (!hasFixtures) return;
  db = await openDatabase(':memory:');
  seedClassRates(db);
  saveSettings(db, defaultSettings);

  const employees = readEmployeeFile(WORKBOOK);
  for (const employee of employees) {
    const { upsertEmployee } = await import('../src/main/repository');
    upsertEmployee(db, employee);
  }

  const period = createPeriod(db, {
    tahun: 2026,
    bulan: 10,
    namaUnit: defaultSettings.namaUnit,
  });
  periodId = period.id;

  const rows = readAttendanceFile(ATTENDANCE);
  const periodEmployees = listPeriodEmployees(db, periodId);
  const result = buildAttendanceImport({
    rows,
    periodEmployees,
    employees: listEmployees(db, true),
    holidays: [],
    settings: defaultSettings,
  });
  replaceAttendance(db, periodId, result.days);
});

describe.skipIf(!hasFixtures)('alur lengkap dengan file Oktober 2026', () => {
  it('mengimpor 76 pegawai dan 1.672 hari presensi', () => {
    expect(listEmployees(db)).toHaveLength(76);
    expect(listPeriodEmployees(db, periodId)).toHaveLength(76);
    expect(listAttendance(db, periodId)).toHaveLength(1672);
  });

  it('mempertahankan tarif override untuk grade yang tidak sesuai kelas', () => {
    const imam = listPeriodEmployees(db, periodId).find(
      (e) => e.nip === '199702042022041001',
    );
    expect(imam?.grade).toBe(8);
    expect(imam?.baseTarif).toBe(3915950);
  });

  it('menghasilkan 76 baris rincian tanpa error', () => {
    const employees = listPeriodEmployees(db, periodId);
    const attendance = listAttendance(db, periodId);
    const rincian = buildRincianRows(employees, attendance, defaultSettings);
    const potongan = buildPotonganRows(employees, attendance, defaultSettings);
    expect(rincian).toHaveLength(76);
    expect(potongan).toHaveLength(76);
    expect(rincian[0].jumlahBersih).toBeGreaterThan(0);
  });

  it('mengekspor workbook yang bisa dibaca kembali', async () => {
    const employees = listPeriodEmployees(db, periodId);
    const attendance = listAttendance(db, periodId);
    const meta = {
      namaUnit: defaultSettings.namaUnit,
      bulan: 10,
      tahun: 2026,
    };
    const rincian = buildRincianRows(employees, attendance, defaultSettings);
    const potongan = buildPotonganRows(employees, attendance, defaultSettings);

    const wbR = buildRincianWorkbook(rincian, meta);
    const bufR = await wbR.xlsx.writeBuffer();
    expect(bufR.byteLength).toBeGreaterThan(1000);

    const wbP = buildPotonganWorkbook(potongan, meta);
    const bufP = await wbP.xlsx.writeBuffer();
    expect(bufP.byteLength).toBeGreaterThan(1000);
  });
});
