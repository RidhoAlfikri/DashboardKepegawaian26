import type { PotonganRow, RincianRow } from '../../src/core/report';
import { BULAN_NAMES } from './export';
import type { Settings } from '../../src/core/types';

export type ReportKind = 'rincian' | 'potongan';

export type PrintMeta = {
  bulan: number;
  tahun: number;
  settings: Settings;
};

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);
}

function rincianTable(rows: RincianRow[]): string {
  const body = rows
    .map(
      (r) => `<tr>
      <td class="c">${r.no}</td><td>${esc(r.nip)}</td><td>${esc(r.nama)}</td>
      <td class="c">${esc(r.gol)}</td><td class="c">${esc(r.eselon)}</td>
      <td>${esc(r.jabatanStruktural)}</td><td>${esc(r.jabatanFungsional)}</td>
      <td class="c">${r.grade}</td>
      <td class="r">${rupiah(r.besarTunjangan)}</td><td class="r">${rupiah(r.penambahan)}</td>
      <td class="r">${rupiah(r.potongan)}</td><td class="r">${rupiah(r.jumlahTunjangan)}</td>
      <td class="r">${rupiah(r.tunjanganPajak)}</td><td class="r">${rupiah(r.jumlahKotor)}</td>
      <td class="r">${rupiah(r.pajak)}</td><td class="r">${rupiah(r.jumlahBersih)}</td>
    </tr>`,
    )
    .join('');
  const total = (key: keyof RincianRow) =>
    rows.reduce((s, r) => s + (r[key] as number), 0);
  return `<table>
    <thead><tr>
      <th>No.</th><th>NIP</th><th>Nama</th><th>Gol</th><th>Eselon</th>
      <th>Jabatan Struktural</th><th>Jabatan Fungsional</th><th>Grade</th>
      <th>Besar Tunjangan</th><th>Penambahan</th><th>Potongan</th>
      <th>Jumlah Tunjangan</th><th>Tunjangan Pajak</th><th>Jumlah Kotor</th>
      <th>Pajak</th><th>Jumlah Bersih</th>
    </tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr>
      <td colspan="8" class="r">JUMLAH</td>
      <td class="r">${rupiah(total('besarTunjangan'))}</td>
      <td class="r">${rupiah(total('penambahan'))}</td>
      <td class="r">${rupiah(total('potongan'))}</td>
      <td class="r">${rupiah(total('jumlahTunjangan'))}</td>
      <td class="r">${rupiah(total('tunjanganPajak'))}</td>
      <td class="r">${rupiah(total('jumlahKotor'))}</td>
      <td class="r">${rupiah(total('pajak'))}</td>
      <td class="r">${rupiah(total('jumlahBersih'))}</td>
    </tr></tfoot>
  </table>`;
}

function potonganTable(rows: PotonganRow[]): string {
  const body = rows
    .map(
      (r) => `<tr>
      <td class="c">${r.no}</td><td>${esc(r.nip)}</td><td>${esc(r.nama)}</td>
      <td class="c">${esc(r.gol)}</td><td class="c">${esc(r.eselon)}</td>
      <td>${esc(r.jabatanStruktural)}</td><td>${esc(r.jabatanFungsional)}</td>
      <td class="r">${rupiah(r.skp)}</td><td class="r">${rupiah(r.kehadiran)}</td>
      <td class="r">${rupiah(r.hukuman)}</td><td class="r">${rupiah(r.cuti)}</td>
      <td class="r">${rupiah(r.cpns)}</td><td class="r">${rupiah(r.tugasBelajar)}</td>
      <td class="r">${rupiah(r.pembebasanJft)}</td><td class="r">${rupiah(r.jumlahPotongan)}</td>
    </tr>`,
    )
    .join('');
  return `<table>
    <thead><tr>
      <th>No.</th><th>NIP</th><th>Nama</th><th>Gol</th><th>Eselon</th>
      <th>Jabatan Struktural</th><th>Jabatan Fungsional</th>
      <th>SKP</th><th>Kehadiran</th><th>Hukuman Disiplin</th><th>Cuti</th>
      <th>CPNS</th><th>Tugas Belajar</th><th>Pembebasan JFT</th><th>Jumlah Potongan</th>
    </tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr>
      <td colspan="7" class="r">JUMLAH</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.skp, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.kehadiran, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.hukuman, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.cuti, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.cpns, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.tugasBelajar, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.pembebasanJft, 0))}</td>
      <td class="r">${rupiah(rows.reduce((s, r) => s + r.jumlahPotongan, 0))}</td>
    </tr></tfoot>
  </table>`;
}

export function buildReportHtml(
  kind: ReportKind,
  rows: RincianRow[] | PotonganRow[],
  meta: PrintMeta,
): string {
  const title =
    kind === 'rincian'
      ? 'DAFTAR RINCIAN TUNJANGAN KINERJA PEGAWAI'
      : 'DAFTAR POTONGAN TUNJANGAN KINERJA PEGAWAI';
  const table =
    kind === 'rincian'
      ? rincianTable(rows as RincianRow[])
      : potonganTable(rows as PotonganRow[]);
  const periode = `BULAN ${BULAN_NAMES[meta.bulan - 1]} TAHUN ${meta.tahun}`;
  const { settings } = meta;

  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8" />
<title>${title} ${periode}</title>
<style>
  @page { size: A4 landscape; margin: 12mm 10mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 8pt; }
  h1 { font-size: 13pt; text-align: center; margin: 0 0 2mm; }
  h2 { font-size: 9.5pt; text-align: center; margin: 0 0 4mm; font-weight: bold; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 0.5pt solid #555; padding: 1.2mm 1mm; vertical-align: top; }
  th { background: #e8edf5; text-align: center; font-size: 7.5pt; }
  tr { page-break-inside: avoid; }
  .r { text-align: right; white-space: nowrap; }
  .c { text-align: center; }
  tfoot td { font-weight: bold; background: #f3f3f3; }
  .sign { margin-top: 8mm; width: 100%; }
  .sign td { border: none; text-align: center; padding-top: 2mm; }
  .space { height: 18mm; }
</style></head><body>
<h1>${title}</h1>
<h2>${esc(settings.namaUnit)} ${periode}</h2>
${table}
<table class="sign"><tr>
  <td style="width:50%"></td>
  <td style="width:50%">
    ${esc(settings.pejabatJabatan || '')},<br/>
    <div class="space"></div>
    <b><u>${esc(settings.pejabatNama || '....................................')}</u></b><br/>
    ${settings.pejabatNip ? `NIP. ${esc(settings.pejabatNip)}` : 'NIP. ....................................'}
  </td>
</tr></table>
</body></html>`;
}
