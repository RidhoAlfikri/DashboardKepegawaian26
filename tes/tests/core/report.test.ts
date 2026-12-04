import { describe, it, expect } from 'vitest';
import {
  buildRincianRows,
  buildPotonganRows,
  buildRecapRows,
  countsFromAttendance,
} from '../../src/core/report';
import { defaultSettings } from '../../src/core/settings';
import type { AttendanceDay, PeriodEmployee } from '../../src/core/types';

const employee = (over: Partial<PeriodEmployee> = {}): PeriodEmployee => ({
  id: 1,
  periodId: 1,
  employeeId: 101,
  nip: '197806211997032002',
  nama: 'Ani Sunarti',
  gol: 'IV/b',
  eselon: 'III.a',
  jabatanStruktural: 'Kepala Bidang',
  jabatanFungsional: '',
  grade: 12,
  baseTarif: 9896000,
  penambahan: 0,
  potSkp: 0,
  potHukuman: 0,
  potCuti: 0,
  potCpns: 0,
  potTugasBelajar: 0,
  potPembebasanJft: 0,
  urutan: 1,
  ...over,
});

const day = (over: Partial<AttendanceDay> = {}): AttendanceDay => ({
  id: 1,
  periodId: 1,
  employeeId: 101,
  tanggal: '2026-10-01',
  status: 'hadir',
  jamMasuk: '08:00',
  jamPulang: '16:30',
  catatanMasuk: '',
  catatanKeluar: '',
  tlTier: 0,
  pswTier: 0,
  menitTerlambat: 0,
  menitPulangCepat: 0,
  isOverride: false,
  needsReview: false,
  catatanOperator: '',
  ...over,
});

describe('countsFromAttendance', () => {
  it('menghitung tier dan TD', () => {
    const c = countsFromAttendance([
      day({ tlTier: 1 }),
      day({ tlTier: 2, pswTier: 4 }),
      day({ status: 'td' }),
      day({ status: 'dinas' }),
    ]);
    expect(c.tl1).toBe(1);
    expect(c.tl2).toBe(1);
    expect(c.psw4).toBe(1);
    expect(c.td).toBe(1);
  });
});

describe('buildRincianRows', () => {
  it('Ani: TL2 + PSW4 = 247.400, pajak 15%', () => {
    const rows = buildRincianRows(
      [employee()],
      [day({ tlTier: 2 }), day({ pswTier: 4 })],
      defaultSettings,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].potongan).toBe(247400);
    expect(rows[0].jumlahTunjangan).toBe(9648600);
    expect(rows[0].tunjanganPajak).toBeCloseTo(1447290, 5);
    expect(rows[0].pajak).toBeCloseTo(1447290, 5);
    expect(rows[0].jumlahBersih).toBeCloseTo(9648600, 5);
  });

  it('memasukkan potongan lain ke total dan membatasi pada besar tunjangan', () => {
    const rows = buildRincianRows(
      [employee({ potSkp: 1000000, potPembebasanJft: 9000000 })],
      [],
      defaultSettings,
    );
    expect(rows[0].potongan).toBe(9896000);
    expect(rows[0].jumlahTunjangan).toBe(0);
  });

  it('melempar error bila tarif tidak dikenal', () => {
    expect(() =>
      buildRincianRows([employee({ baseTarif: 0 })], [], defaultSettings),
    ).toThrow(/tidak dikenal/);
  });
});

describe('buildPotonganRows', () => {
  it('memisahkan kehadiran dari kategori lain', () => {
    const rows = buildPotonganRows(
      [employee({ potSkp: 50000 })],
      [day({ tlTier: 2 }), day({ pswTier: 4 })],
      defaultSettings,
    );
    expect(rows[0].kehadiran).toBe(247400);
    expect(rows[0].skp).toBe(50000);
    expect(rows[0].jumlahPotongan).toBe(297400);
  });
});

describe('buildRecapRows', () => {
  it('menghitung status dan persentase', () => {
    const rows = buildRecapRows(
      [employee()],
      [
        day({ tanggal: '2026-10-01', tlTier: 2 }),
        day({ tanggal: '2026-10-02', status: 'dinas' }),
        day({ tanggal: '2026-10-05', status: 'td' }),
        day({ tanggal: '2026-10-06', status: 'libur' }),
      ],
      defaultSettings,
    );
    expect(rows[0].hadir).toBe(1);
    expect(rows[0].dinas).toBe(1);
    expect(rows[0].td).toBe(1);
    expect(rows[0].hariKerja).toBe(3);
    expect(rows[0].attendancePercent).toBeCloseTo(4, 5);
    expect(rows[0].potonganKehadiran).toBeCloseTo(395840, 5);
  });
});
