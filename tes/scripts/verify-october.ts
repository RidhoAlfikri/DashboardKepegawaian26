import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';
import { classRates, attendancePenalty } from '../src/core/calc';
import { buildRincianRows, countsFromAttendance } from '../src/core/report';
import { defaultSettings } from '../src/core/settings';
import { buildAttendanceImport, readAttendanceFile } from '../server/excel/import';
import type { AttendanceDay, Employee, PeriodEmployee } from '../src/core/types';

const ROOT = path.resolve(import.meta.dirname, '..');
const WORKBOOK = path.join(ROOT, 'Daftar Rincian Tukin Bulan Oktober 2026.xlsx');
const ATTENDANCE = path.join(ROOT, 'Rekap Presensi.xlsx');

type Row = unknown[];

function readRows(file: string, sheetName?: string): Row[] {
  const wb = XLSX.readFile(file, { cellDates: true });
  const name = sheetName && wb.Sheets[sheetName] ? sheetName : wb.SheetNames[0];
  return XLSX.utils.sheet_to_json<Row>(wb.Sheets[name], {
    header: 1,
    raw: true,
    defval: null,
  });
}

function norm(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function headerMap(rows: Row[]): { index: number; map: Record<string, number> } {
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    if (row.some((cell) => norm(cell) === 'nip')) {
      const map: Record<string, number> = {};
      row.forEach((cell, index) => {
        const key = norm(cell);
        if (key) map[key] = index;
      });
      return { index: i, map };
    }
  }
  throw new Error('Header NIP tidak ditemukan');
}

function cell(row: Row, map: Record<string, number>, key: string): unknown {
  const index = map[key];
  return index == null ? null : row[index];
}

function num(row: Row, map: Record<string, number>, key: string): number {
  const value = Number(cell(row, map, key));
  return Number.isFinite(value) ? value : 0;
}

function main(): void {
  if (!fs.existsSync(WORKBOOK)) {
    console.error(`File tidak ditemukan: ${WORKBOOK}`);
    process.exit(1);
  }

  const rincianRows = readRows(WORKBOOK, 'rincian');
  const potonganRows = readRows(WORKBOOK, 'potongan');
  const recapRows = readRows(WORKBOOK, 'Rekapitulasi');

  const rincian = headerMap(rincianRows);
  const potongan = headerMap(potonganRows);
  const recap = headerMap(recapRows);

  const potByNip = new Map<string, Row>();
  for (const row of potonganRows.slice(potongan.index + 1)) {
    const nip = String(cell(row, potongan.map, 'nip') ?? '').trim();
    if (/^\d{8,}$/.test(nip)) potByNip.set(nip, row);
  }

  const employees: PeriodEmployee[] = [];
  const expected = new Map<string, Record<string, number>>();
  let order = 0;

  for (const row of rincianRows.slice(rincian.index + 1)) {
    const nip = String(cell(row, rincian.map, 'nip') ?? '').trim();
    if (!/^\d{8,}$/.test(nip)) continue;
    order += 1;
    const pot = potByNip.get(nip) ?? [];
    employees.push({
      id: order,
      periodId: 1,
      employeeId: order,
      nip,
      nama: String(cell(row, rincian.map, 'nama') ?? '').trim(),
      gol: String(cell(row, rincian.map, 'gol') ?? '').trim(),
      eselon: String(cell(row, rincian.map, 'eselon') ?? '').trim(),
      jabatanStruktural: String(
        cell(row, rincian.map, 'jabatan struktural') ?? '',
      ).trim(),
      jabatanFungsional: String(
        cell(row, rincian.map, 'jabatan fungsional') ?? '',
      ).trim(),
      grade: num(row, rincian.map, 'grade'),
      baseTarif: num(row, rincian.map, 'besar tunjangan'),
      penambahan: num(row, rincian.map, 'penambahan'),
      potSkp: num(pot, potongan.map, 'skp'),
      potHukuman: num(pot, potongan.map, 'hukuman disiplin'),
      potCuti: num(pot, potongan.map, 'cuti'),
      potCpns: num(pot, potongan.map, 'cpns'),
      potTugasBelajar: num(pot, potongan.map, 'tugas belajar'),
      potPembebasanJft: num(pot, potongan.map, 'pembebasan jft'),
      urutan: order,
    });
    expected.set(nip, {
      potongan: num(row, rincian.map, 'potongan'),
      jumlahTunjangan: num(row, rincian.map, 'jumlah tunjangan (9+10)-11'),
      tunjanganPajak: num(row, rincian.map, 'tunjangan pajak'),
      jumlahKotor: num(row, rincian.map, 'jumlah kotor 12+13'),
      pajak: num(row, rincian.map, 'pajak'),
      jumlahBersih: num(row, rincian.map, 'jumlah bersih 14-15'),
      kehadiran: num(pot, potongan.map, 'kehadiran'),
    });
  }

  // Reconstruct one synthetic attendance day per recorded tier count.
  const attendance: AttendanceDay[] = [];
  let dayId = 0;
  for (const row of recapRows.slice(recap.index + 1)) {
    const nip = String(cell(row, recap.map, 'nip') ?? '').trim();
    if (!/^\d{8,}$/.test(nip)) continue;
    const employee = employees.find((e) => e.nip === nip);
    if (!employee) continue;
    const push = (tlTier: 0 | 1 | 2 | 3 | 4, pswTier: 0 | 1 | 2 | 3 | 4, count: number, status: AttendanceDay['status']) => {
      for (let i = 0; i < count; i += 1) {
        dayId += 1;
        attendance.push({
          id: dayId,
          periodId: 1,
          employeeId: employee.employeeId,
          tanggal: `2026-10-${String((dayId % 28) + 1).padStart(2, '0')}`,
          status,
          jamMasuk: null,
          jamPulang: null,
          catatanMasuk: '',
          catatanKeluar: '',
          tlTier,
          pswTier,
          menitTerlambat: null,
          menitPulangCepat: null,
          isOverride: false,
          needsReview: false,
          catatanOperator: '',
        });
      }
    };
    push(1, 0, num(row, recap.map, 'tl1'), 'hadir');
    push(2, 0, num(row, recap.map, 'tl2'), 'hadir');
    push(3, 0, num(row, recap.map, 'tl3'), 'hadir');
    push(4, 0, num(row, recap.map, 'tl4'), 'hadir');
    push(0, 1, num(row, recap.map, 'psw1'), 'hadir');
    push(0, 2, num(row, recap.map, 'psw2'), 'hadir');
    push(0, 3, num(row, recap.map, 'psw3'), 'hadir');
    push(0, 4, num(row, recap.map, 'psw4'), 'hadir');
    push(0, 0, num(row, recap.map, 'tidak hadir'), 'td');
  }

  const computed = buildRincianRows(employees, attendance, defaultSettings);
  const tolerance = 1;

  const failures: string[] = [];
  let maxDiff = 0;
  let total = 0;

  const compare = (label: string, nip: string, actual: number, value: number) => {
    const diff = Math.abs(actual - value);
    if (diff > maxDiff) maxDiff = diff;
    if (diff > tolerance) {
      failures.push(`${nip} ${label}: Excel ${actual}, aplikasi ${value}`);
    }
    total += 1;
  };

  for (const row of computed) {
    const exp = expected.get(row.nip);
    if (!exp) continue;
    compare('Potongan', row.nip, exp.potongan, row.potongan);
    compare('Jumlah Tunjangan', row.nip, exp.jumlahTunjangan, row.jumlahTunjangan);
    compare('Tunjangan Pajak', row.nip, exp.tunjanganPajak, row.tunjanganPajak);
    compare('Jumlah Kotor', row.nip, exp.jumlahKotor, row.jumlahKotor);
    compare('Pajak', row.nip, exp.pajak, row.pajak);
    compare('Jumlah Bersih', row.nip, exp.jumlahBersih, row.jumlahBersih);
  }

  // Kehadiran is checked directly from the recap counts.
  const attendanceByEmployee = new Map<number, AttendanceDay[]>();
  for (const day of attendance) {
    const list = attendanceByEmployee.get(day.employeeId) ?? [];
    list.push(day);
    attendanceByEmployee.set(day.employeeId, list);
  }
  for (const employee of employees) {
    const exp = expected.get(employee.nip);
    if (!exp) continue;
    const counts = countsFromAttendance(
      attendanceByEmployee.get(employee.employeeId) ?? [],
    );
    const penalty = attendancePenalty(employee.baseTarif, counts, defaultSettings);
    compare('Kehadiran', employee.nip, exp.kehadiran, penalty);
  }

  const anomalies = employees.filter(
    (e) => classRates[e.grade] !== e.baseTarif,
  );

  console.log('Verifikasi data Oktober 2026');
  console.log(`  Pegawai diuji        : ${employees.length}`);
  console.log(`  Nilai dibandingkan   : ${total}`);
  console.log(`  Selisih terbesar     : Rp ${maxDiff.toFixed(2)}`);
  console.log(`  Selisih > Rp ${tolerance}     : ${failures.length}`);

  if (anomalies.length) {
    console.log('\nAnomali tarif (base di Excel berbeda dari tarif kelas):');
    for (const e of anomalies) {
      console.log(
        `  ${e.nip} ${e.nama} grade ${e.grade}: Excel Rp ${e.baseTarif.toLocaleString('id-ID')}, kelas Rp ${(classRates[e.grade] ?? 0).toLocaleString('id-ID')}`,
      );
    }
  }

  if (fs.existsSync(ATTENDANCE)) {
    const raw = readRows(ATTENDANCE, 'Rekap Presensi');
    const nips = new Set(
      raw
        .map((row) => String(row[1] ?? '').trim())
        .filter((nip) => /^\d{8,}$/.test(nip)),
    );
    console.log(
      `\nFile presensi: ${raw.length} baris, ${nips.size} NIP unik, siap diimpor.`,
    );

    const parsed = readAttendanceFile(ATTENDANCE);
    const importResult = buildAttendanceImport({
      rows: parsed,
      periodEmployees: employees,
      employees: employees.map((e) => ({
        id: e.employeeId,
        nip: e.nip,
        nama: e.nama,
        gol: e.gol,
        eselon: e.eselon,
        jabatanStruktural: e.jabatanStruktural,
        jabatanFungsional: e.jabatanFungsional,
        grade: e.grade,
        tarifOverride: null,
        aktif: true,
      })),
      holidays: [],
      settings: defaultSettings,
    });
    const byStatus = new Map<string, number>();
    for (const day of importResult.days) {
      byStatus.set(day.status, (byStatus.get(day.status) ?? 0) + 1);
    }
    console.log(
      `  Hasil impor: ${importResult.days.length} hari, rentang ${importResult.start} s.d. ${importResult.end}, ${importResult.unknown.length} NIP di luar master.`,
    );
    console.log(
      `  Status: ${[...byStatus.entries()].map(([k, v]) => `${k}=${v}`).join(', ')}`,
    );
  }

  if (failures.length) {
    console.error('\nGAGAL — rincian berikut tidak cocok:');
    for (const failure of failures.slice(0, 30)) console.error(`  ${failure}`);
    process.exit(1);
  }

  console.log('\nLULUS — perhitungan aplikasi sama dengan Excel Oktober 2026.');
}

main();
