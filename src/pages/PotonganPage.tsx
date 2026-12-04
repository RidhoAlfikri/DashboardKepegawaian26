import { useEffect, useMemo, useState } from 'react';
import { invoke } from '../api';
import { Money, SummaryCards, type Run } from '../components';
import { buildPotonganRows, type PotonganRow } from '../core/report';
import type { PeriodDetail, Settings } from '../core/types';

function NumCell({
  value,
  onCommit,
  disabled,
}: {
  value: number;
  onCommit: (value: number) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <input
      className="num-input"
      value={text}
      disabled={disabled}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const parsed = Number(text.replace(/[^\d.-]/g, ''));
        if (Number.isFinite(parsed) && parsed !== value) onCommit(parsed);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

const CATEGORY_LABEL: Array<{ key: keyof PotonganRow; label: string }> = [
  { key: 'skp', label: 'SKP' },
  { key: 'kehadiran', label: 'Kehadiran' },
  { key: 'hukuman', label: 'Hukuman Disiplin' },
  { key: 'cuti', label: 'Cuti' },
  { key: 'cpns', label: 'CPNS' },
  { key: 'tugasBelajar', label: 'Tugas Belajar' },
  { key: 'pembebasanJft', label: 'Pembebasan JFT' },
];

export function reportMeta(detail: PeriodDetail, settings: Settings) {
  return {
    namaUnit: detail.period.namaUnit || settings.namaUnit,
    bulan: detail.period.bulan,
    tahun: detail.period.tahun,
    settings,
  };
}

export function useReportActions(run: Run) {
  const [lastPath, setLastPath] = useState<string | null>(null);

  const exportExcel = async (
    kind: 'rincian' | 'potongan',
    rows: unknown[],
    meta: unknown,
  ) => {
    const path = await run(
      () => invoke<string | null>('export:excel', { kind, rows, meta }),
      'File Excel disimpan.',
    );
    if (path) setLastPath(path);
  };

  const printPdf = async (
    kind: 'rincian' | 'potongan',
    rows: unknown[],
    meta: unknown,
  ) => {
    const path = await run(
      () => invoke<string | null>('print:pdf', { kind, rows, meta }),
      'PDF disimpan.',
    );
    if (path) setLastPath(path);
  };

  return { exportExcel, printPdf, lastPath };
}

export default function PotonganPage({
  detail,
  settings,
  onChanged,
  run,
}: {
  detail: PeriodDetail;
  settings: Settings;
  onChanged: () => Promise<void>;
  run: Run;
}) {
  const rows = useMemo(
    () => buildPotonganRows(detail.employees, detail.attendance, settings),
    [detail, settings],
  );
  const byNip = useMemo(
    () => new Map(detail.employees.map((e) => [e.nip, e])),
    [detail.employees],
  );
  const { exportExcel, printPdf, lastPath } = useReportActions(run);
  const meta = reportMeta(detail, settings);

  const save = async (nip: string, patch: Record<string, number>) => {
    const employee = byNip.get(nip);
    if (!employee) return;
    await run(() => invoke('periodEmployee:update', { id: employee.id, patch }));
    await onChanged();
  };

  const totals = useMemo(() => {
    const sum = (key: keyof PotonganRow) =>
      rows.reduce((s, r) => s + (r[key] as number), 0);
    return {
      kehadiran: sum('kehadiran'),
      jumlah: sum('jumlahPotongan'),
    };
  }, [rows]);

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Pegawai', value: String(rows.length) },
          {
            label: 'Potongan kehadiran',
            value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.kehadiran)}`,
          },
          {
            label: 'Total potongan',
            value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.jumlah)}`,
            tone: 'warn',
          },
        ]}
      />

      <div className="toolbar">
        <p className="hint inline-hint">
          Kolom Kehadiran dihitung otomatis dari rekap. Kolom lain diisi nominal
          rupiah; kosongkan dengan 0.
        </p>
        <div className="toolbar-actions">
          <button
            className="ghost"
            onClick={() => exportExcel('potongan', rows, meta)}
          >
            Ekspor Excel
          </button>
          <button className="ghost" onClick={() => printPdf('potongan', rows, meta)}>
            Cetak PDF
          </button>
        </div>
      </div>
      {lastPath && <div className="alert info">Tersimpan: {lastPath}</div>}

      <div className="card">
        <table className="potongan-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama</th>
              <th>Gol</th>
              {CATEGORY_LABEL.map((category) => (
                <th key={category.key}>{category.label}</th>
              ))}
              <th>Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.nip}>
                <td className="center muted">{row.no}</td>
                <td>
                  <b>{row.nama}</b>
                  <div className="muted small-text">{row.nip}</div>
                </td>
                <td>{row.gol}</td>
                <td className="right">
                  <NumCell
                    value={row.skp}
                    onCommit={(value) => save(row.nip, { potSkp: value })}
                  />
                </td>
                <td className="right readonly">
                  <Money value={row.kehadiran} />
                </td>
                <td className="right">
                  <NumCell
                    value={row.hukuman}
                    onCommit={(value) => save(row.nip, { potHukuman: value })}
                  />
                </td>
                <td className="right">
                  <NumCell
                    value={row.cuti}
                    onCommit={(value) => save(row.nip, { potCuti: value })}
                  />
                </td>
                <td className="right">
                  <NumCell
                    value={row.cpns}
                    onCommit={(value) => save(row.nip, { potCpns: value })}
                  />
                </td>
                <td className="right">
                  <NumCell
                    value={row.tugasBelajar}
                    onCommit={(value) => save(row.nip, { potTugasBelajar: value })}
                  />
                </td>
                <td className="right">
                  <NumCell
                    value={row.pembebasanJft}
                    onCommit={(value) => save(row.nip, { potPembebasanJft: value })}
                  />
                </td>
                <td className="right strong">
                  <Money value={row.jumlahPotongan} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="right">
                JUMLAH
              </td>
              <td className="right">
                <Money value={rows.reduce((s, r) => s + r.kehadiran, 0)} />
              </td>
              <td colSpan={5} />
              <td className="right">
                <Money value={totals.jumlah} />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
