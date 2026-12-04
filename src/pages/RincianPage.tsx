import { useMemo } from 'react';
import { Money, SummaryCards, type Run } from '../components';
import { buildRincianRows, type RincianRow } from '../core/report';
import type { PeriodDetail, Settings } from '../core/types';
import { reportMeta, useReportActions } from './PotonganPage';

export default function RincianPage({
  detail,
  settings,
  classRates,
  run,
}: {
  detail: PeriodDetail;
  settings: Settings;
  classRates: Record<number, number>;
  run: Run;
}) {
  const rows = useMemo(
    () => buildRincianRows(detail.employees, detail.attendance, settings),
    [detail, settings],
  );
  const { exportExcel, printPdf, lastPath } = useReportActions(run);
  const meta = reportMeta(detail, settings);

  const totals = useMemo(
    () => ({
      bruto: rows.reduce((s, r) => s + r.besarTunjangan, 0),
      potongan: rows.reduce((s, r) => s + r.potongan, 0),
      bersih: rows.reduce((s, r) => s + r.jumlahBersih, 0),
      pajak: rows.reduce((s, r) => s + r.pajak, 0),
    }),
    [rows],
  );

  const anomalies = rows.filter(
    (row) => classRates[row.grade] !== row.besarTunjangan,
  );

  const sum = (key: keyof RincianRow) =>
    rows.reduce((s, r) => s + (r[key] as number), 0);

  return (
    <div className="stack">
      <SummaryCards
        items={[
          {
            label: 'Besar tunjangan',
            value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.bruto)}`,
          },
          {
            label: 'Total potongan',
            value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.potongan)}`,
            tone: 'warn',
          },
          {
            label: 'Jumlah bersih',
            value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.bersih)}`,
            tone: 'good',
          },
        ]}
      />

      <div className="toolbar">
        <p className="hint inline-hint">
          Angka dihitung ulang setiap kali rekap atau potongan berubah. Tidak ada
          input manual di halaman ini.
        </p>
        <div className="toolbar-actions">
          <button className="ghost" onClick={() => exportExcel('rincian', rows, meta)}>
            Ekspor Excel
          </button>
          <button className="ghost" onClick={() => printPdf('rincian', rows, meta)}>
            Cetak PDF
          </button>
        </div>
      </div>
      {lastPath && <div className="alert info">Tersimpan: {lastPath}</div>}

      {anomalies.length > 0 && (
        <div className="alert warn">
          <b>Tarif tidak sesuai kelas:</b>
          <ul className="plain-list">
            {anomalies.map((row) => (
              <li key={row.nip}>
                {row.nama} (grade {row.grade}) memakai Rp{' '}
                {new Intl.NumberFormat('id-ID').format(row.besarTunjangan)}, bukan
                tarif kelas Rp{' '}
                {new Intl.NumberFormat('id-ID').format(classRates[row.grade] ?? 0)}.
                Periksa tarif override pegawai.
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card scroll-x">
        <table className="rincian-table">
          <thead>
            <tr>
              <th>No</th>
              <th>NIP</th>
              <th>Nama</th>
              <th>Gol</th>
              <th>Eselon</th>
              <th>Jabatan Struktural</th>
              <th>Jabatan Fungsional</th>
              <th>Grade</th>
              <th className="right">Besar Tunjangan</th>
              <th className="right">Penambahan</th>
              <th className="right">Potongan</th>
              <th className="right">Jumlah Tunjangan</th>
              <th className="right">Tunjangan Pajak</th>
              <th className="right">Jumlah Kotor</th>
              <th className="right">Pajak</th>
              <th className="right">Jumlah Bersih</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.nip}>
                <td className="center muted">{row.no}</td>
                <td className="mono">{row.nip}</td>
                <td>
                  <b>{row.nama}</b>
                </td>
                <td>{row.gol}</td>
                <td>{row.eselon}</td>
                <td className="small-text">{row.jabatanStruktural}</td>
                <td className="small-text">{row.jabatanFungsional}</td>
                <td className="center">{row.grade}</td>
                <td className="right">
                  <Money value={row.besarTunjangan} />
                </td>
                <td className="right">
                  <Money value={row.penambahan} />
                </td>
                <td className="right">
                  <Money value={row.potongan} />
                </td>
                <td className="right">
                  <Money value={row.jumlahTunjangan} />
                </td>
                <td className="right">
                  <Money value={row.tunjanganPajak} />
                </td>
                <td className="right">
                  <Money value={row.jumlahKotor} />
                </td>
                <td className="right">
                  <Money value={row.pajak} />
                </td>
                <td className="right strong">
                  <Money value={row.jumlahBersih} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={8} className="right">
                JUMLAH
              </td>
              {(
                [
                  'besarTunjangan',
                  'penambahan',
                  'potongan',
                  'jumlahTunjangan',
                  'tunjanganPajak',
                  'jumlahKotor',
                  'pajak',
                  'jumlahBersih',
                ] as Array<keyof RincianRow>
              ).map((key) => (
                <td key={key} className="right">
                  <Money value={sum(key)} />
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
