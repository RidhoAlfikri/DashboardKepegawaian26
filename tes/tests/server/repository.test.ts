import { describe, it, expect } from 'vitest';
import { openDatabase } from '../../server/db';
import {
  seedClassRates,
  upsertEmployee,
  listEmployees,
  createPeriod,
  snapshotEmployees,
  listPeriodEmployees,
  listAttendance,
  replaceAttendance,
  updateAttendanceDay,
  listHolidays,
  addHoliday,
  getSettings,
  saveSettings,
} from '../../server/repository';
import { defaultSettings } from '../../src/core/settings';

const emp = (nip: string, grade: number) => ({
  nip,
  nama: `Pegawai ${nip}`,
  gol: 'III/a',
  eselon: '',
  jabatanStruktural: '',
  jabatanFungsional: '',
  grade,
  tarifOverride: null,
  aktif: true,
});

describe('repository employees/periods', () => {
  it('seed class rates berisi grade 1..17', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const rates = db.prepare('SELECT COUNT(*) c FROM class_rates').get() as any;
    expect(Number(rates.c)).toBe(17);
  });
  it('upsert lalu list employee', () => {
    const db = openDatabase(':memory:');
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    expect(id).toBeGreaterThan(0);
    expect(listEmployees(db)).toHaveLength(1);
  });
  it('createPeriod menyalin pegawai aktif (snapshot)', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    upsertEmployee(db, emp('199001012020011001', 8));
    upsertEmployee(db, emp('199001012020011002', 9));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' });
    expect(listPeriodEmployees(db, p.id)).toHaveLength(2);
  });
  it('snapshot tidak menggandakan pegawai', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    expect(snapshotEmployees(db, p.id)).toBe(0);
    expect(listPeriodEmployees(db, p.id)).toHaveLength(1);
  });
});

describe('repository attendance/holidays/settings', () => {
  it('replaceAttendance mengganti, bukan menggandakan', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    const day = { periodId: p.id, employeeId: id, tanggal: '2026-10-01', status: 'hadir' as const,
      jamMasuk: '08:05', jamPulang: '16:30', catatanMasuk: '', catatanKeluar: '',
      tlTier: 0 as const, pswTier: 0 as const, menitTerlambat: 0, menitPulangCepat: 0,
      isOverride: false, needsReview: false, catatanOperator: '' };
    replaceAttendance(db, p.id, [day]);
    replaceAttendance(db, p.id, [day]);
    expect(listAttendance(db, p.id)).toHaveLength(1);
  });
  it('updateAttendanceDay menandai is_override', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    replaceAttendance(db, p.id, [{ periodId: p.id, employeeId: id, tanggal: '2026-10-02', status: 'hadir',
      jamMasuk: '08:00', jamPulang: '16:30', catatanMasuk: '', catatanKeluar: '', tlTier: 0, pswTier: 0,
      menitTerlambat: 0, menitPulangCepat: 0, isOverride: false, needsReview: false, catatanOperator: '' } as any]);
    const row = listAttendance(db, p.id)[0];
    updateAttendanceDay(db, row.id, { status: 'dinas' });
    expect(listAttendance(db, p.id)[0].isOverride).toBe(true);
  });
  it('settings round-trip', () => {
    const db = openDatabase(':memory:');
    saveSettings(db, { ...defaultSettings, namaUnit: 'Pusdatin' });
    expect(getSettings(db).namaUnit).toBe('Pusdatin');
  });
});
