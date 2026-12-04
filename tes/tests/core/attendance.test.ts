import { describe, it, expect } from 'vitest';
import {
  parseAttendanceRows,
  classifyDay,
  lateTier,
  earlyTier,
  parseTime,
  normalizeDate,
  defaultOfficeHours,
} from '../../src/core/attendance';

const row = (over: Record<string, unknown> = {}) => ({
  nip: '197106241997031002',
  nama: 'Farid',
  tanggal: '2026-10-01',
  jamMasuk: '07:15',
  jamPulang: '16:45',
  catatanMasuk: '',
  catatanKeluar: '',
  jamKerja: '09:30',
  ...over,
});

describe('parseTime', () => {
  it('membaca HH:MM dan HH:MM:SS', () => {
    expect(parseTime('07:15')).toBe(435);
    expect(parseTime('07:15:22')).toBe(435);
    expect(parseTime('')).toBeNull();
    expect(parseTime(null)).toBeNull();
  });
});

describe('normalizeDate', () => {
  it('membaca ISO dan dd/mm/yyyy', () => {
    expect(normalizeDate('2026-10-01')).toBe('2026-10-01');
    expect(normalizeDate('01/10/2026')).toBe('2026-10-01');
  });
});

describe('parseAttendanceRows', () => {
  it('melewati header dan baris tanpa NIP valid', () => {
    const rows = [
      ['#', 'NIP/NIK', 'Nama'],
      [1, '197106241997031002', 'Farid', '', '2026-10-01', '07:15', '', '', '', '', '16:45'],
      [2, 'x', 'Bukan'],
    ];
    const parsed = parseAttendanceRows(rows as unknown[][]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].nip).toBe('197106241997031002');
    expect(parsed[0].jamMasuk).toBe('07:15');
  });
});

describe('lateTier / earlyTier', () => {
  it('toleransi 15 menit dan ambang TL', () => {
    expect(lateTier(15)).toBe(0);
    expect(lateTier(16)).toBe(1);
    expect(lateTier(30)).toBe(1);
    expect(lateTier(31)).toBe(2);
    expect(lateTier(60)).toBe(2);
    expect(lateTier(61)).toBe(3);
    expect(lateTier(90)).toBe(3);
    expect(lateTier(91)).toBe(4);
  });
  it('ambang PSW', () => {
    expect(earlyTier(15)).toBe(0);
    expect(earlyTier(16)).toBe(1);
    expect(earlyTier(60)).toBe(1);
    expect(earlyTier(61)).toBe(2);
    expect(earlyTier(91)).toBe(3);
  });
});

describe('classifyDay', () => {
  it('07:15-16:45 tidak terlambat dan tidak pulang cepat', () => {
    const d = classifyDay(row());
    expect(d.tlTier).toBe(0);
    expect(d.pswTier).toBe(0);
    expect(d.status).toBe('hadir');
  });

  it('Selasa 08:17 menghasilkan TL1', () => {
    const d = classifyDay(row({ tanggal: '2026-10-06', jamMasuk: '08:17' }));
    expect(d.lateMinutes).toBe(17);
    expect(d.tlTier).toBe(1);
  });

  it('Senin 08:05 masih dalam toleransi', () => {
    const d = classifyDay(row({ jamMasuk: '08:05' }));
    expect(d.lateMinutes).toBe(5);
    expect(d.tlTier).toBe(0);
  });

  it('Jumat 08:05 dihitung terlambat 35 menit (mulai 07.30)', () => {
    const d = classifyDay(row({ tanggal: '2026-10-02', jamMasuk: '08:05' }));
    expect(d.lateMinutes).toBe(35);
    expect(d.tlTier).toBe(2);
  });

  it('Dinas tidak dihitung terlambat', () => {
    const d = classifyDay(
      row({ catatanMasuk: 'Dinas', jamMasuk: null, jamPulang: null }),
    );
    expect(d.status).toBe('dinas');
    expect(d.lateMinutes).toBeNull();
    expect(d.tlTier).toBe(0);
  });

  it('jam pulang kosong menghasilkan PSW4 dan perlu dicek', () => {
    const d = classifyDay(row({ jamPulang: null }));
    expect(d.pswTier).toBe(4);
    expect(d.needsReview).toBe(true);
  });

  it('tidak ada jam sama sekali = kosong, bukan otomatis TD', () => {
    const d = classifyDay(row({ jamMasuk: null, jamPulang: null }));
    expect(d.status).toBe('kosong');
    expect(d.needsReview).toBe(true);
  });

  it('Sabtu = libur', () => {
    const d = classifyDay(row({ tanggal: '2026-10-03' }));
    expect(d.status).toBe('libur');
  });

  it('memakai jam kantor default', () => {
    expect(defaultOfficeHours.startFri).toBe(450);
    expect(defaultOfficeHours.endFri).toBe(1020);
  });
});
