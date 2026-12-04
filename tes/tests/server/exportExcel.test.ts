import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import {
  buildRincianWorkbook,
  buildPotonganWorkbook,
} from '../../server/excel/export';
import type { PotonganRow, RincianRow } from '../../src/core/report';

const meta = { namaUnit: 'PUSAT DATA', bulan: 10, tahun: 2026 };

const rincian: RincianRow[] = [
  {
    no: 1,
    nip: '197106241997031002',
    nama: 'Farid',
    gol: 'IV/c',
    eselon: 'II.a',
    jabatanStruktural: 'Kepala',
    jabatanFungsional: '',
    grade: 15,
    besarTunjangan: 19280000,
    penambahan: 0,
    potongan: 0,
    jumlahTunjangan: 19280000,
    tunjanganPajak: 2892000,
    jumlahKotor: 22172000,
    pajak: 2892000,
    jumlahBersih: 19280000,
  },
  {
    no: 2,
    nip: '198209122008041002',
    nama: 'Irfan',
    gol: 'IV/a',
    eselon: 'III.a',
    jabatanStruktural: 'Kepala Bidang',
    jabatanFungsional: '',
    grade: 12,
    besarTunjangan: 9896000,
    penambahan: 0,
    potongan: 915380,
    jumlahTunjangan: 8980620,
    tunjanganPajak: 1347093,
    jumlahKotor: 10327713,
    pajak: 1347093,
    jumlahBersih: 8980620,
  },
];

const potongan: PotonganRow[] = [
  {
    no: 1,
    nip: '198209122008041002',
    nama: 'Irfan',
    gol: 'IV/a',
    eselon: 'III.a',
    jabatanStruktural: 'Kepala Bidang',
    jabatanFungsional: '',
    skp: 0,
    kehadiran: 915380,
    hukuman: 0,
    cuti: 0,
    cpns: 0,
    tugasBelajar: 0,
    pembebasanJft: 0,
    jumlahPotongan: 915380,
  },
];

async function roundtrip(wb: ExcelJS.Workbook): Promise<ExcelJS.Workbook> {
  const buffer = await wb.xlsx.writeBuffer();
  const read = new ExcelJS.Workbook();
  await read.xlsx.load(buffer);
  return read;
}

describe('buildRincianWorkbook', () => {
  it('menulis judul, header A–P, dan nilai penuh', async () => {
    const wb = await roundtrip(buildRincianWorkbook(rincian, meta));
    const ws = wb.getWorksheet('rincian')!;
    expect(ws.getCell('A7').value).toBe('DAFTAR RINCIAN TUNJANGAN KINERJA PEGAWAI');
    expect(ws.getCell('A10').value).toBe('No.');
    expect(ws.getCell('P10').value).toBe('Jumlah\nBersih\n14-15');
    expect(ws.getCell('A11').value).toBe(1);
    expect(ws.getCell('B11').value).toBe('197106241997031002');
    expect(ws.getCell('I11').value).toBe(19280000);
    expect(ws.getCell('P11').value).toBe(19280000);
    expect(ws.getCell('K12').value).toBe(915380);
    expect(ws.getCell('L12').value).toBe(8980620);
  });

  it('tidak membulatkan nilai desimal', async () => {
    const values: RincianRow[] = [
      { ...rincian[1], potongan: 804151.25, jumlahTunjangan: 9091848.75 },
    ];
    const wb = await roundtrip(buildRincianWorkbook(values, meta));
    const ws = wb.getWorksheet('rincian')!;
    expect(ws.getCell('K11').value).toBe(804151.25);
    expect(ws.getCell('L11').value).toBe(9091848.75);
  });
});

describe('buildPotonganWorkbook', () => {
  it('menulis header A–O dan kehadiran', async () => {
    const wb = await roundtrip(buildPotonganWorkbook(potongan, meta));
    const ws = wb.getWorksheet('potongan')!;
    expect(ws.getCell('A8').value).toBe('DAFTAR POTONGAN TUNJANGAN KINERJA PEGAWAI');
    expect(ws.getCell('A11').value).toBe('No.');
    expect(ws.getCell('O11').value).toBe('Jumlah\nPotongan');
    expect(ws.getCell('I12').value).toBe(915380);
    expect(ws.getCell('O12').value).toBe(915380);
  });
});
