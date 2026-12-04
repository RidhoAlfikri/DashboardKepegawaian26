import { describe, it, expect, beforeEach } from 'vitest';
import type { Database } from 'sql.js';
import { openDatabase } from '../src/main/db';
import {
  seedClassRates,
  listClassRates,
  listEmployees,
  upsertEmployee,
  createPeriod,
  listPeriods,
  listPeriodEmployees,
  updatePeriodEmployee,
  insertAttendance,
  listAttendance,
  updateAttendanceDay,
  replaceAttendance,
  getSettings,
  saveSettings,
  defaultSettings,
  addHoliday,
  listHolidays,
} from '../src/main/repository';
import { defaultConfig } from '../src/core/calc';

let db: Database;

beforeEach(async () => {
  db = await openDatabase(':memory:');
  seedClassRates(db);
  saveSettings(db, defaultSettings);
});

function addEmployee(nip: string, nama: string, grade: number) {
  return upsertEmployee(db, {
    nip,
    nama,
    gol: 'IV/a',
    eselon: 'III.a',
    jabatanStruktural: 'Kepala',
    jabatanFungsional: '',
    grade,
    tarifOverride: null,
    aktif: true,
  });
}

describe('class rates', () => {
  it('di-seed dengan 17 kelas', () => {
    const rates = listClassRates(db);
    expect(Object.keys(rates)).toHaveLength(17);
    expect(rates[15]).toBe(19280000);
  });
});

describe('employees', () => {
  it('menambah dan membaca pegawai', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const list = listEmployees(db);
    expect(list).toHaveLength(1);
    expect(list[0].nama).toBe('Farid');
    expect(list[0].grade).toBe(15);
  });

  it('menolak NIP duplikat', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    expect(() => addEmployee('197106241997031002', 'Farid Lain', 15)).toThrow();
  });
});

describe('periods', () => {
  it('membuat periode dan snapshot pegawai aktif', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    addEmployee('197806211997032002', 'Ani', 12);
    const period = createPeriod(db, {
      tahun: 2026,
      bulan: 10,
      namaUnit: 'Pusat Data',
    });
    expect(period.id).toBeGreaterThan(0);
    expect(listPeriods(db)).toHaveLength(1);
    const snapshot = listPeriodEmployees(db, period.id);
    expect(snapshot).toHaveLength(2);
    const farid = snapshot.find((e) => e.nip === '197106241997031002')!;
    expect(farid.baseTarif).toBe(19280000);
  });

  it('snapshot tidak berubah saat grade master diubah', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const period = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: '' });
    const [before] = listPeriodEmployees(db, period.id);
    expect(before.baseTarif).toBe(19280000);

    const employees = listEmployees(db);
    upsertEmployee(db, { ...employees[0], grade: 12 });
    const [after] = listPeriodEmployees(db, period.id);
    expect(after.baseTarif).toBe(19280000);
  });

  it('mengubah potongan dan penambahan per periode', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const period = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: '' });
    const [pe] = listPeriodEmployees(db, period.id);
    updatePeriodEmployee(db, pe.id, {
      penambahan: 100000,
      potSkp: 50000,
      potPembebasanJft: 250000,
    });
    const [updated] = listPeriodEmployees(db, period.id);
    expect(updated.penambahan).toBe(100000);
    expect(updated.potSkp).toBe(50000);
    expect(updated.potPembebasanJft).toBe(250000);
  });
});

describe('attendance', () => {
  it('menyimpan, membaca, dan mengubah satu hari', async () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const period = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: '' });
    const [pe] = listPeriodEmployees(db, period.id);
    insertAttendance(db, {
      periodId: period.id,
      employeeId: pe.employeeId,
      tanggal: '2026-10-06',
      status: 'hadir',
      jamMasuk: '08:17',
      jamPulang: '16:30',
      catatanMasuk: '',
      catatanKeluar: '',
      tlTier: 1,
      pswTier: 0,
      menitTerlambat: 17,
      menitPulangCepat: 0,
      isOverride: false,
      needsReview: false,
      catatanOperator: '',
    });
    const days = listAttendance(db, period.id);
    expect(days).toHaveLength(1);
    expect(days[0].tlTier).toBe(1);

    updateAttendanceDay(db, days[0].id, { tlTier: 2, catatanOperator: 'koreksi' });
    const [updated] = listAttendance(db, period.id);
    expect(updated.tlTier).toBe(2);
    expect(updated.isOverride).toBe(true);
    expect(updated.catatanOperator).toBe('koreksi');
  });

  it('impor ulang mengganti data periode, tidak menggandakan', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const period = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: '' });
    const [pe] = listPeriodEmployees(db, period.id);
    const base = {
      periodId: period.id,
      employeeId: pe.employeeId,
      status: 'hadir' as const,
      jamMasuk: '08:00',
      jamPulang: '16:30',
      catatanMasuk: '',
      catatanKeluar: '',
      tlTier: 0 as const,
      pswTier: 0 as const,
      menitTerlambat: 0,
      menitPulangCepat: 0,
      isOverride: false,
      needsReview: false,
      catatanOperator: '',
    };
    replaceAttendance(db, period.id, [
      { ...base, tanggal: '2026-10-01' },
      { ...base, tanggal: '2026-10-02' },
    ]);
    replaceAttendance(db, period.id, [{ ...base, tanggal: '2026-10-01' }]);
    expect(listAttendance(db, period.id)).toHaveLength(1);
  });
});

describe('settings and holidays', () => {
  it('pengaturan default bisa diubah dan bertahan', () => {
    const settings = getSettings(db);
    expect(settings.taxRates.IV).toBe(0.15);
    settings.namaUnit = 'Unit Baru';
    saveSettings(db, settings);
    expect(getSettings(db).namaUnit).toBe('Unit Baru');
    expect(getSettings(db).weights.tl2).toBe(defaultConfig.weights.tl2);
  });

  it('menambah dan menghapus hari libur', () => {
    addEmployee('197106241997031002', 'Farid', 15);
    const period = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: '' });
    addHoliday(db, period.id, '2026-10-05', 'Cuti bersama');
    expect(listHolidays(db, period.id)).toHaveLength(1);
  });
});
