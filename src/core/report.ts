import {
  attendancePenalty,
  computeRincian,
  type AttendanceCounts,
  type CalcConfig,
} from './calc';
import { emptyCounts } from './calc';
import type {
  AttendanceDay,
  PeriodEmployee,
  Settings,
} from './types';

export type RincianRow = {
  no: number;
  nip: string;
  nama: string;
  gol: string;
  eselon: string;
  jabatanStruktural: string;
  jabatanFungsional: string;
  grade: number;
  besarTunjangan: number;
  penambahan: number;
  potongan: number;
  jumlahTunjangan: number;
  tunjanganPajak: number;
  jumlahKotor: number;
  pajak: number;
  jumlahBersih: number;
};

export type PotonganRow = {
  no: number;
  nip: string;
  nama: string;
  gol: string;
  eselon: string;
  jabatanStruktural: string;
  jabatanFungsional: string;
  skp: number;
  kehadiran: number;
  hukuman: number;
  cuti: number;
  cpns: number;
  tugasBelajar: number;
  pembebasanJft: number;
  jumlahPotongan: number;
};

export type RecapRow = AttendanceCounts & {
  no: number;
  employeeId: number;
  nip: string;
  nama: string;
  gol: string;
  grade: number;
  hadir: number;
  dinas: number;
  ijin: number;
  cutiTahunan: number;
  cutiBesar: number;
  cutiSakit: number;
  cutiAlasanPenting: number;
  cutiBersalin: number;
  cutiDiluar: number;
  hariKerja: number;
  needsReview: number;
  attendancePercent: number;
  potonganKehadiran: number;
};

export function countsFromAttendance(days: AttendanceDay[]): AttendanceCounts {
  const counts = emptyCounts();
  for (const day of days) {
    if (day.tlTier >= 1 && day.tlTier <= 4) {
      counts[`tl${day.tlTier}` as 'tl1' | 'tl2' | 'tl3' | 'tl4'] += 1;
    }
    if (day.pswTier >= 1 && day.pswTier <= 4) {
      counts[`psw${day.pswTier}` as 'psw1' | 'psw2' | 'psw3' | 'psw4'] += 1;
    }
    if (day.status === 'td') counts.td += 1;
  }
  return counts;
}

export function configFromSettings(settings: Settings): CalcConfig {
  return { weights: settings.weights, taxRates: settings.taxRates };
}

function groupAttendance(days: AttendanceDay[]): Map<number, AttendanceDay[]> {
  const map = new Map<number, AttendanceDay[]>();
  for (const day of days) {
    const list = map.get(day.employeeId) ?? [];
    list.push(day);
    map.set(day.employeeId, list);
  }
  return map;
}

function otherPotongan(employee: PeriodEmployee): number {
  return (
    employee.potSkp +
    employee.potHukuman +
    employee.potCuti +
    employee.potCpns +
    employee.potTugasBelajar +
    employee.potPembebasanJft
  );
}

export function buildRincianRows(
  employees: PeriodEmployee[],
  attendance: AttendanceDay[],
  settings: Settings,
): RincianRow[] {
  const config = configFromSettings(settings);
  const grouped = groupAttendance(attendance);
  return employees
    .slice()
    .sort((a, b) => a.urutan - b.urutan)
    .map((employee, index) => {
      if (!employee.baseTarif || employee.baseTarif <= 0) {
        throw new Error(`Tarif untuk ${employee.nama} (${employee.nip}) tidak dikenal`);
      }
      const counts = countsFromAttendance(grouped.get(employee.employeeId) ?? []);
      const result = computeRincian(
        {
          base: employee.baseTarif,
          penambahan: employee.penambahan,
          potonganLain: otherPotongan(employee),
          counts,
          golongan: employee.gol,
        },
        config,
      );
      return {
        no: index + 1,
        nip: employee.nip,
        nama: employee.nama,
        gol: employee.gol,
        eselon: employee.eselon,
        jabatanStruktural: employee.jabatanStruktural,
        jabatanFungsional: employee.jabatanFungsional,
        grade: employee.grade,
        besarTunjangan: employee.baseTarif,
        penambahan: employee.penambahan,
        potongan: result.totalPotongan,
        jumlahTunjangan: result.jumlahTunjangan,
        tunjanganPajak: result.tunjanganPajak,
        jumlahKotor: result.jumlahKotor,
        pajak: result.pajak,
        jumlahBersih: result.jumlahBersih,
      };
    });
}

export function buildPotonganRows(
  employees: PeriodEmployee[],
  attendance: AttendanceDay[],
  settings: Settings,
): PotonganRow[] {
  const config = configFromSettings(settings);
  const grouped = groupAttendance(attendance);
  return employees
    .slice()
    .sort((a, b) => a.urutan - b.urutan)
    .map((employee, index) => {
      const counts = countsFromAttendance(grouped.get(employee.employeeId) ?? []);
      const kehadiran = attendancePenalty(employee.baseTarif, counts, config);
      const raw = otherPotongan(employee) + kehadiran;
      const jumlahPotongan = Math.min(raw, employee.baseTarif);
      return {
        no: index + 1,
        nip: employee.nip,
        nama: employee.nama,
        gol: employee.gol,
        eselon: employee.eselon,
        jabatanStruktural: employee.jabatanStruktural,
        jabatanFungsional: employee.jabatanFungsional,
        skp: employee.potSkp,
        kehadiran,
        hukuman: employee.potHukuman,
        cuti: employee.potCuti,
        cpns: employee.potCpns,
        tugasBelajar: employee.potTugasBelajar,
        pembebasanJft: employee.potPembebasanJft,
        jumlahPotongan,
      };
    });
}

export function buildRecapRows(
  employees: PeriodEmployee[],
  attendance: AttendanceDay[],
  settings: Settings,
): RecapRow[] {
  const config = configFromSettings(settings);
  const grouped = groupAttendance(attendance);
  return employees
    .slice()
    .sort((a, b) => a.urutan - b.urutan)
    .map((employee, index) => {
      const days = grouped.get(employee.employeeId) ?? [];
      const counts = countsFromAttendance(days);
      const status = (s: string) => days.filter((d) => d.status === s).length;
      const hadir = days.filter((d) => d.status === 'hadir').length;
      const dinas = status('dinas');
      const ijin = status('ijin');
      const cutiTahunan = status('cuti_tahunan');
      const cutiBesar = status('cuti_besar');
      const cutiSakit = status('cuti_sakit');
      const cutiAlasanPenting = status('cuti_alasan_penting');
      const cutiBersalin = status('cuti_bersalin');
      const cutiDiluar = status('cuti_diluar');
      const hariKerja = days.filter((d) => d.status !== 'libur').length;
      const penalty = attendancePenalty(employee.baseTarif, counts, config);
      const pct =
        employee.baseTarif > 0
          ? Math.round((penalty / employee.baseTarif) * 1000000) / 10000
          : 0;
      return {
        no: index + 1,
        employeeId: employee.employeeId,
        nip: employee.nip,
        nama: employee.nama,
        gol: employee.gol,
        grade: employee.grade,
        ...counts,
        hadir,
        dinas,
        ijin,
        cutiTahunan,
        cutiBesar,
        cutiSakit,
        cutiAlasanPenting,
        cutiBersalin,
        cutiDiluar,
        hariKerja,
        needsReview: days.filter((d) => d.needsReview).length,
        attendancePercent: pct,
        potonganKehadiran: penalty,
      };
    });
}
