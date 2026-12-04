import type { AttendanceCounts, CalcConfig, TaxBracket } from './calc';
import type { DayStatus, OfficeHours } from './attendance';

export type Employee = {
  id: number;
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

export type Period = {
  id: number;
  tahun: number;
  bulan: number;
  namaUnit: string;
  status: 'draft' | 'final';
  createdAt: string;
};

export type PeriodEmployee = {
  id: number;
  periodId: number;
  employeeId: number;
  nip: string;
  nama: string;
  gol: string;
  eselon: string;
  jabatanStruktural: string;
  jabatanFungsional: string;
  grade: number;
  baseTarif: number;
  penambahan: number;
  potSkp: number;
  potHukuman: number;
  potCuti: number;
  potCpns: number;
  potTugasBelajar: number;
  potPembebasanJft: number;
  urutan: number;
};

export type AttendanceDay = {
  id: number;
  periodId: number;
  employeeId: number;
  tanggal: string;
  status: DayStatus;
  jamMasuk: string | null;
  jamPulang: string | null;
  catatanMasuk: string;
  catatanKeluar: string;
  tlTier: 0 | 1 | 2 | 3 | 4;
  pswTier: 0 | 1 | 2 | 3 | 4;
  menitTerlambat: number | null;
  menitPulangCepat: number | null;
  isOverride: boolean;
  needsReview: boolean;
  catatanOperator: string;
};

export type Settings = {
  taxRates: Record<TaxBracket, number>;
  weights: AttendanceCounts;
  officeHours: OfficeHours;
  namaUnit: string;
  pejabatNama: string;
  pejabatNip: string;
  pejabatJabatan: string;
};

export type Holiday = {
  id: number;
  periodId: number;
  tanggal: string;
  keterangan: string;
};

export type DatabaseSnapshot = {
  employees: Employee[];
  periods: Period[];
  classRates: Record<number, number>;
  settings: Settings;
};

export type PeriodDetail = {
  period: Period;
  employees: PeriodEmployee[];
  attendance: AttendanceDay[];
  holidays: Holiday[];
};

export type { AttendanceCounts, CalcConfig, TaxBracket, DayStatus, OfficeHours };
