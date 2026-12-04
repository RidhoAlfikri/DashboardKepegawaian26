import { useMemo, useState } from 'react';
import { invoke } from '../api';
import { SummaryCards, type Run } from '../components';
import type { RawAttendanceRow } from '../core/attendance';
import type { PeriodDetail, Settings } from '../core/types';

type Preview = { path: string; rows: RawAttendanceRow[] };

type ImportResult = {
  inserted: number;
  unknown: Array<{ nip: string; nama: string; rows: number }>;
  start: string | null;
  end: string | null;
  totalRows: number;
};

export default function ImportPage({
  detail,
  settings,
  onChanged,
  run,
}: {
  detail: PeriodDetail | null;
  settings: Settings;
  onChanged: () => Promise<void>;
  run: Run;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [tanggalLibur, setTanggalLibur] = useState('');
  const [keteranganLibur, setKeteranganLibur] = useState('');

  const stats = useMemo(() => {
    if (!preview) return null;
    const nips = new Set(preview.rows.map((r) => r.nip));
    const dates = preview.rows.map((r) => r.tanggal).sort();
    return {
      rows: preview.rows.length,
      employees: nips.size,
      start: dates[0],
      end: dates[dates.length - 1],
    };
  }, [preview]);

  if (!detail) return null;

  const pick = async () => {
    setResult(null);
    const picked = await run(() =>
      invoke<Preview | null>('file:pickAttendance'),
    );
    if (picked) setPreview(picked);
  };

  const doImport = async () => {
    if (!preview) return;
    const existing = detail.attendance.length;
    if (
      existing > 0 &&
      !window.confirm(
        'Periode ini sudah memiliki data presensi. Impor akan mengganti seluruh data presensi periode ini. Lanjutkan?',
      )
    ) {
      return;
    }
    const res = await run(
      () =>
        invoke<ImportResult>('attendance:import', {
          periodId: detail.period.id,
          rows: preview.rows,
        }),
      'Data presensi berhasil diimpor.',
    );
    if (res) {
      setResult(res);
      await onChanged();
    }
  };

  const addHoliday = async () => {
    if (!tanggalLibur) return;
    await run(
      () =>
        invoke('holidays:add', {
          periodId: detail.period.id,
          tanggal: tanggalLibur,
          keterangan: keteranganLibur,
        }),
      'Hari libur ditambahkan. Impor ulang presensi agar hari itu ditandai libur.',
    );
    setTanggalLibur('');
    setKeteranganLibur('');
    await onChanged();
  };

  const removeHoliday = async (tanggal: string) => {
    await run(
      () =>
        invoke('holidays:remove', {
          periodId: detail.period.id,
          tanggal,
        }),
      'Hari libur dihapus.',
    );
    await onChanged();
  };

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Pegawai dalam periode', value: String(detail.employees.length) },
          { label: 'Baris presensi tersimpan', value: String(detail.attendance.length) },
          { label: 'Hari libur', value: String(detail.holidays.length) },
        ]}
      />

      <div className="card">
        <div className="card-head">
          <h2>1. Pilih file Rekap Presensi</h2>
          <button className="primary" onClick={pick}>
            Pilih file Excel…
          </button>
        </div>
        <p className="hint">
          File dari e-Office dengan sheet <b>Rekap Presensi</b>. Jam masuk dan
          pulang dibaca otomatis; tidak perlu mengetik satu per satu.
        </p>

        {preview && stats && (
          <div className="preview">
            <div className="preview-file">{preview.path}</div>
            <div className="preview-stats">
              <span>{stats.rows.toLocaleString('id-ID')} baris</span>
              <span>{stats.employees} NIP unik</span>
              <span>
                {stats.start} s.d. {stats.end}
              </span>
            </div>
            <ul className="plain-list">
              <li>Hari Jumat memakai jam kantor 07.30–17.00.</li>
              <li>
                Toleransi keterlambatan {settings.officeHours.tolerance} menit,
                sesuai pengaturan.
              </li>
              <li>Baris Dinas tidak dihitung terlambat atau pulang cepat.</li>
              <li>
                Hari kerja tanpa catatan akan ditandai perlu dicek, bukan langsung
                dianggap tidak hadir.
              </li>
            </ul>
            <button className="primary" onClick={doImport}>
              Impor dan ganti data periode
            </button>
          </div>
        )}
      </div>

      {result && (
        <div className="card">
          <div className="card-head">
            <h2>2. Hasil impor</h2>
          </div>
          <div className="result-grid">
            <div>
              <div className="summary-label">Baris dibaca</div>
              <div className="summary-value">{result.totalRows}</div>
            </div>
            <div>
              <div className="summary-label">Hari tersimpan</div>
              <div className="summary-value">{result.inserted}</div>
            </div>
            <div>
              <div className="summary-label">Rentang</div>
              <div className="summary-value small-text">
                {result.start} s.d. {result.end}
              </div>
            </div>
            <div>
              <div className="summary-label">NIP tidak dikenal</div>
              <div className="summary-value">{result.unknown.length}</div>
            </div>
          </div>
          {result.unknown.length > 0 && (
            <div className="alert warn">
              <b>NIP berikut tidak ada di master pegawai dan dilewati:</b>
              <ul className="plain-list unknown-list">
                {result.unknown.map((u) => (
                  <li key={u.nip}>
                    {u.nip} — {u.nama} ({u.rows} baris)
                  </li>
                ))}
              </ul>
              <details>
                <summary>Kenapa ini terjadi?</summary>
                <p>
                  File presensi e-Office dapat memuat pegawai dari unit lain.
                  Hanya NIP yang ada di menu <b>Pegawai</b> dan sudah disalin ke
                  periode ini yang dihitung. Tambahkan pegawai bila memang
                  termasuk unit Anda, lalu impor ulang.
                </p>
              </details>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2>Hari libur dan cuti bersama</h2>
        </div>
        <p className="hint">
          Tanggal di sini tidak akan diusulkan sebagai tidak hadir (TD). Setelah
          menambah hari libur, impor ulang presensi untuk menerapkannya.
        </p>
        <div className="inline-form">
          <input
            type="date"
            value={tanggalLibur}
            onChange={(e) => setTanggalLibur(e.target.value)}
          />
          <input
            placeholder="Keterangan (mis. Cuti bersama Natal)"
            value={keteranganLibur}
            onChange={(e) => setKeteranganLibur(e.target.value)}
          />
          <button className="ghost" onClick={addHoliday}>
            Tambah
          </button>
        </div>
        {detail.holidays.length > 0 && (
          <table className="tight">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {detail.holidays.map((holiday) => (
                <tr key={holiday.id}>
                  <td className="mono">{holiday.tanggal}</td>
                  <td>{holiday.keterangan}</td>
                  <td className="actions">
                    <button
                      className="small danger"
                      onClick={() => removeHoliday(holiday.tanggal)}
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
