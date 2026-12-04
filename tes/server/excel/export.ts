import ExcelJS from 'exceljs';
import type { PotonganRow, RincianRow } from '../../src/core/report';

export const BULAN_NAMES = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

export type ReportMeta = {
  namaUnit: string;
  bulan: number;
  tahun: number;
};

const RINCIAN_HEADERS = [
  'No.',
  'NIP',
  'Nama',
  'Gol',
  'Eselon',
  'Jabatan Struktural',
  'Jabatan Fungsional',
  'Grade',
  'Besar\nTunjangan',
  'Penambahan',
  'Potongan',
  'Jumlah\nTunjangan\n(9+10)-11',
  'Tunjangan\nPajak',
  'Jumlah\nKotor\n12+13',
  'Pajak',
  'Jumlah\nBersih\n14-15',
];

const POTONGAN_HEADERS = [
  'No.',
  'NIP',
  'Nama',
  'Gol',
  'Eselon',
  'Jabatan Struktural',
  'Jabatan Fungsional',
  'SKP',
  'Kehadiran',
  'Hukuman\nDisiplin',
  'Cuti',
  'CPNS',
  'Tugas\nBelajar',
  'Pembebasan\nJFT',
  'Jumlah\nPotongan',
];

const MONEY_FORMAT = '#,##0.00';
const WIDTHS_RINCIAN = [5, 22, 32, 7, 8, 38, 26, 7, 15, 14, 14, 16, 14, 15, 14, 16];
const WIDTHS_POTONGAN = [5, 22, 32, 7, 8, 38, 26, 13, 14, 14, 13, 13, 14, 15, 15];

const THIN = { style: 'thin' as const, color: { argb: 'FF000000' } };
const BORDER: Partial<ExcelJS.Borders> = {
  top: THIN,
  left: THIN,
  bottom: THIN,
  right: THIN,
};

function titleBlock(
  ws: ExcelJS.Worksheet,
  title: string,
  meta: ReportMeta,
  headerRow: number,
  lastColumn: number,
  headers: string[],
): void {
  ws.mergeCells(headerRow - 3, 1, headerRow - 3, lastColumn);
  const titleCell = ws.getCell(headerRow - 3, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 14 };
  titleCell.alignment = { horizontal: 'center' };

  ws.mergeCells(headerRow - 2, 1, headerRow - 2, lastColumn);
  const unitCell = ws.getCell(headerRow - 2, 1);
  unitCell.value = `${meta.namaUnit} BULAN ${BULAN_NAMES[meta.bulan - 1]} TAHUN ${meta.tahun}`;
  unitCell.font = { bold: true, size: 11 };
  unitCell.alignment = { horizontal: 'center' };

  const header = ws.getRow(headerRow);
  headers.forEach((text, index) => {
    const cell = header.getCell(index + 1);
    cell.value = text;
    cell.font = { bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = BORDER;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
  });
  header.height = 36;
}

function applyWidths(ws: ExcelJS.Worksheet, widths: number[]): void {
  widths.forEach((width, index) => {
    ws.getColumn(index + 1).width = width;
  });
}

export function buildRincianWorkbook(rows: RincianRow[], meta: ReportMeta): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dashboard Tukin';
  wb.created = new Date();
  const ws = wb.addWorksheet('rincian', {
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true },
  });
  titleBlock(
    ws,
    'DAFTAR RINCIAN TUNJANGAN KINERJA PEGAWAI',
    meta,
    10,
    RINCIAN_HEADERS.length,
    RINCIAN_HEADERS,
  );
  applyWidths(ws, WIDTHS_RINCIAN);

  let rowIndex = 11;
  for (const row of rows) {
    const values = [
      row.no,
      row.nip,
      row.nama,
      row.gol,
      row.eselon,
      row.jabatanStruktural,
      row.jabatanFungsional,
      row.grade,
      row.besarTunjangan,
      row.penambahan,
      row.potongan,
      row.jumlahTunjangan,
      row.tunjanganPajak,
      row.jumlahKotor,
      row.pajak,
      row.jumlahBersih,
    ];
    values.forEach((value, index) => {
      const cell = ws.getCell(rowIndex, index + 1);
      cell.value = value as ExcelJS.CellValue;
      cell.border = BORDER;
      if (index >= 8) cell.numFmt = MONEY_FORMAT;
      if (index === 1) cell.numFmt = '@';
      cell.alignment = { vertical: 'middle' };
    });
    rowIndex += 1;
  }

  const total = ws.getRow(rowIndex);
  total.getCell(1).value = 'JUMLAH';
  total.getCell(1).font = { bold: true };
  ws.mergeCells(rowIndex, 1, rowIndex, 8);
  const sums = [
    rows.reduce((s, r) => s + r.besarTunjangan, 0),
    rows.reduce((s, r) => s + r.penambahan, 0),
    rows.reduce((s, r) => s + r.potongan, 0),
    rows.reduce((s, r) => s + r.jumlahTunjangan, 0),
    rows.reduce((s, r) => s + r.tunjanganPajak, 0),
    rows.reduce((s, r) => s + r.jumlahKotor, 0),
    rows.reduce((s, r) => s + r.pajak, 0),
    rows.reduce((s, r) => s + r.jumlahBersih, 0),
  ];
  sums.forEach((value, index) => {
    const cell = total.getCell(9 + index);
    cell.value = value;
    cell.numFmt = MONEY_FORMAT;
    cell.font = { bold: true };
    cell.border = BORDER;
  });

  return wb;
}

export function buildPotonganWorkbook(
  rows: PotonganRow[],
  meta: ReportMeta,
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dashboard Tukin';
  wb.created = new Date();
  const ws = wb.addWorksheet('potongan', {
    pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true },
  });
  titleBlock(
    ws,
    'DAFTAR POTONGAN TUNJANGAN KINERJA PEGAWAI',
    meta,
    11,
    POTONGAN_HEADERS.length,
    POTONGAN_HEADERS,
  );
  applyWidths(ws, WIDTHS_POTONGAN);

  let rowIndex = 12;
  for (const row of rows) {
    const values = [
      row.no,
      row.nip,
      row.nama,
      row.gol,
      row.eselon,
      row.jabatanStruktural,
      row.jabatanFungsional,
      row.skp,
      row.kehadiran,
      row.hukuman,
      row.cuti,
      row.cpns,
      row.tugasBelajar,
      row.pembebasanJft,
      row.jumlahPotongan,
    ];
    values.forEach((value, index) => {
      const cell = ws.getCell(rowIndex, index + 1);
      cell.value = value as ExcelJS.CellValue;
      cell.border = BORDER;
      if (index >= 7) cell.numFmt = MONEY_FORMAT;
      if (index === 1) cell.numFmt = '@';
      cell.alignment = { vertical: 'middle' };
    });
    rowIndex += 1;
  }

  const total = ws.getRow(rowIndex);
  ws.mergeCells(rowIndex, 1, rowIndex, 7);
  total.getCell(1).value = 'JUMLAH';
  total.getCell(1).font = { bold: true };
  const sums = [
    rows.reduce((s, r) => s + r.skp, 0),
    rows.reduce((s, r) => s + r.kehadiran, 0),
    rows.reduce((s, r) => s + r.hukuman, 0),
    rows.reduce((s, r) => s + r.cuti, 0),
    rows.reduce((s, r) => s + r.cpns, 0),
    rows.reduce((s, r) => s + r.tugasBelajar, 0),
    rows.reduce((s, r) => s + r.pembebasanJft, 0),
    rows.reduce((s, r) => s + r.jumlahPotongan, 0),
  ];
  sums.forEach((value, index) => {
    const cell = total.getCell(8 + index);
    cell.value = value;
    cell.numFmt = MONEY_FORMAT;
    cell.font = { bold: true };
    cell.border = BORDER;
  });

  return wb;
}

export function buildWorkbookBuffer(wb: ExcelJS.Workbook): Promise<ExcelJS.Buffer> {
  return wb.xlsx.writeBuffer();
}
