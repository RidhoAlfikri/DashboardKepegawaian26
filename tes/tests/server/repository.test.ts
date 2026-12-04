import { describe, it, expect } from 'vitest';
import { openDatabase } from '../../server/db';
import {
  seedClassRates,
  upsertEmployee,
  listEmployees,
  createPeriod,
  snapshotEmployees,
  listPeriodEmployees,
} from '../../server/repository';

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
