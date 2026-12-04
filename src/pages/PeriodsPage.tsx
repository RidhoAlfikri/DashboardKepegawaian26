import { useState } from 'react';
import { invoke } from '../api';
import { BULAN, periodeLabel, type Bootstrap } from '../App';
import { Empty, Field, SummaryCards, type Run } from '../components';
import type { Period } from '../core/types';

export default function PeriodsPage({
  boot,
  activeId,
  onSelect,
  onChanged,
  run,
}: {
  boot: Bootstrap;
  activeId: number | null;
  onSelect: (id: number) => void;
  onChanged: () => Promise<void>;
  run: Run;
}) {
  const now = new Date();
  const [tahun, setTahun] = useState(now.getFullYear());
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [namaUnit, setNamaUnit] = useState(boot.settings.namaUnit);

  const create = async () => {
    const period = await run(
      () =>
        invoke<Period>('periods:create', {
          tahun,
          bulan,
          namaUnit,
        }),
      'Periode berhasil dibuat.',
    );
    if (period) {
      await onChanged();
      await onSelect(period.id);
    }
  };

  const toggleStatus = async (period: Period) => {
    const next = period.status === 'final' ? 'draft' : 'final';
    if (
      next === 'draft' &&
      !window.confirm('Buka kembali periode final untuk direvisi?')
    ) {
      return;
    }
    await run(
      () => invoke('periods:status', { id: period.id, status: next }),
      next === 'final' ? 'Periode ditandai final.' : 'Periode dibuka kembali.',
    );
    await onChanged();
  };

  const remove = async (period: Period) => {
    if (
      !window.confirm(
        `Hapus periode ${periodeLabel(period)} beserta seluruh data presensinya?`,
      )
    ) {
      return;
    }
    await run(() => invoke('periods:delete', { id: period.id }), 'Periode dihapus.');
    await onChanged();
  };

  const totalFinal = boot.periods.filter((p) => p.status === 'final').length;

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Jumlah periode', value: String(boot.periods.length) },
          { label: 'Periode final', value: String(totalFinal), tone: 'good' },
          { label: 'Pegawai aktif', value: String(boot.employees.filter((e) => e.aktif).length) },
        ]}
      />

      <div className="split">
        <div className="card grow">
          <div className="card-head">
            <h2>Daftar periode</h2>
          </div>
          {boot.periods.length === 0 ? (
            <Empty title="Belum ada periode">
              Buat periode pertama di panel sebelah kanan.
            </Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Unit</th>
                  <th>Status</th>
                  <th className="actions-col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {boot.periods.map((period) => (
                  <tr
                    key={period.id}
                    className={period.id === activeId ? 'selected-row' : ''}
                  >
                    <td>
                      <b>{periodeLabel(period)}</b>
                      {period.id === activeId && <span className="tag">aktif</span>}
                    </td>
                    <td className="muted">{period.namaUnit}</td>
                    <td>
                      <span className={`pill ${period.status}`}>
                        {period.status === 'final' ? 'Final' : 'Draft'}
                      </span>
                    </td>
                    <td className="actions">
                      <button className="small" onClick={() => onSelect(period.id)}>
                        Buka
                      </button>
                      <button className="small ghost" onClick={() => toggleStatus(period)}>
                        {period.status === 'final' ? 'Buka kembali' : 'Finalkan'}
                      </button>
                      <button className="small danger" onClick={() => remove(period)}>
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card side-card">
          <div className="card-head">
            <h2>Periode baru</h2>
          </div>
          <div className="form-grid">
            <Field label="Tahun">
              <input
                type="number"
                min={2020}
                max={2100}
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
              />
            </Field>
            <Field label="Bulan">
              <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
                {BULAN.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nama unit" hint="Tampil pada judul laporan dan PDF.">
              <textarea
                rows={3}
                value={namaUnit}
                onChange={(e) => setNamaUnit(e.target.value)}
              />
            </Field>
          </div>
          <p className="hint">
            Saat periode dibuat, data pegawai aktif dan tarifnya disalin sebagai
            snapshot. Perubahan master pegawai setelah itu tidak mengubah periode
            ini.
          </p>
          <button className="primary" onClick={create}>
            Buat periode
          </button>
        </div>
      </div>
    </div>
  );
}
