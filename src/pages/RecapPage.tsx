import { useMemo, useState } from 'react';
import { invoke } from '../api';
import { Money, Modal, SummaryCards, type Run } from '../components';
import { buildRecapRows, type RecapRow } from '../core/report';
import type { AttendanceDay, DayStatus, PeriodDetail, Settings } from '../core/types';

const STATUS_LABEL: Record<DayStatus, string> = {
  hadir: 'Hadir',
  dinas: 'Dinas',
  ijin: 'Ijin',
  cuti_tahunan: 'Cuti tahunan',
  cuti_besar: 'Cuti besar',
  cuti_sakit: 'Cuti sakit',
  cuti_alasan_penting: 'Cuti alasan penting',
  cuti_bersalin: 'Cuti bersalin',
  cuti_diluar: 'Cuti di luar tanggungan',
  td: 'Tidak hadir (TD)',
  kosong: 'Belum ada catatan',
  libur: 'Libur',
};

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function dayName(tanggal: string): string {
  const [y, m, d] = tanggal.split('-').map(Number);
  return DAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function shortDate(tanggal: string): string {
  const [, m, d] = tanggal.split('-');
  return `${d}/${m}`;
}

export default function RecapPage({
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
  const [search, setSearch] = useState('');
  const [onlyReview, setOnlyReview] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const rows = useMemo(
    () => buildRecapRows(detail.employees, detail.attendance, settings),
    [detail, settings],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (!query ||
          row.nama.toLowerCase().includes(query) ||
          row.nip.includes(query)) &&
        (!onlyReview || row.needsReview > 0),
    );
  }, [rows, search, onlyReview]);

  const days = useMemo(() => {
    if (selectedId == null) return [];
    return detail.attendance
      .filter((day) => day.employeeId === selectedId)
      .slice()
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [detail.attendance, selectedId]);

  const selected = rows.find((row) => row.employeeId === selectedId) ?? null;

  const totals = useMemo(
    () => ({
      needsReview: rows.reduce((s, r) => s + r.needsReview, 0),
      potongan: rows.reduce((s, r) => s + r.potonganKehadiran, 0),
      td: rows.reduce((s, r) => s + r.td, 0),
    }),
    [rows],
  );

  const updateDay = async (day: AttendanceDay, patch: Partial<AttendanceDay>) => {
    await run(() =>
      invoke('attendance:update', { id: day.id, patch }),
    );
    await onChanged();
  };

  const changeStatus = async (day: AttendanceDay, status: DayStatus) => {
    const cleared =
      status === 'hadir'
        ? {}
        : { tlTier: 0 as const, pswTier: 0 as const, menitTerlambat: null, menitPulangCepat: null };
    await updateDay(day, { status, ...cleared });
  };

  const renderTier = (row: RecapRow) =>
    [row.tl1, row.tl2, row.tl3, row.tl4].map((value, index) => (
      <td key={index} className={value ? 'tier active' : 'tier'}>
        {value || '·'}
      </td>
    ));

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Pegawai', value: String(rows.length) },
          {
            label: 'Hari perlu dicek',
            value: String(totals.needsReview),
            tone: totals.needsReview ? 'warn' : 'good',
          },
          { label: 'Total TD', value: String(totals.td), tone: totals.td ? 'bad' : 'good' },
          { label: 'Potongan kehadiran', value: `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(totals.potongan)}` },
        ]}
      />

      <div className="toolbar">
        <input
          className="search"
          placeholder="Cari nama atau NIP…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="checkbox inline">
          <input
            type="checkbox"
            checked={onlyReview}
            onChange={(e) => setOnlyReview(e.target.checked)}
          />
          Hanya yang perlu dicek
        </label>
      </div>

      <div className="card">
        <table className="recap-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama</th>
              <th colSpan={4} className="group-head">
                Terlambat
              </th>
              <th colSpan={4} className="group-head">
                Pulang cepat
              </th>
              <th>TD</th>
              <th>Hadir</th>
              <th>Dinas</th>
              <th>Ijin</th>
              <th>Cuti</th>
              <th>%</th>
              <th>Potongan</th>
              <th />
            </tr>
            <tr className="sub-head">
              <th />
              <th />
              <th>TL1</th>
              <th>TL2</th>
              <th>TL3</th>
              <th>TL4</th>
              <th>PSW1</th>
              <th>PSW2</th>
              <th>PSW3</th>
              <th>PSW4</th>
              <th colSpan={7} />
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.employeeId}>
                <td className="center muted">{row.no}</td>
                <td>
                  <b>{row.nama}</b>
                  <div className="muted small-text">
                    {row.nip} · Gol {row.gol} · Grade {row.grade}
                  </div>
                </td>
                {renderTier(row)}
                <td className={row.td ? 'tier active bad' : 'tier'}>{row.td || '·'}</td>
                <td className="center">{row.hadir}</td>
                <td className="center">{row.dinas}</td>
                <td className="center">{row.ijin}</td>
                <td className="center">
                  {row.cutiTahunan + row.cutiBesar + row.cutiSakit + row.cutiAlasanPenting + row.cutiBersalin + row.cutiDiluar}
                </td>
                <td className="right">{row.attendancePercent.toFixed(2)}%</td>
                <td className="right">
                  <Money value={row.potonganKehadiran} />
                </td>
                <td className="actions">
                  {row.needsReview > 0 && (
                    <span className="dot warn" title={`${row.needsReview} hari perlu dicek`} />
                  )}
                  <button className="small" onClick={() => setSelectedId(row.employeeId)}>
                    Periksa hari
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <Modal
          title={`Hari kehadiran — ${selected.nama}`}
          onClose={() => setSelectedId(null)}
          wide
        >
          <div className="day-toolbar">
            <span className="muted">
              {days.length} hari · {selected.needsReview} perlu dicek
            </span>
            <span className="muted">
              Potongan kehadiran: <Money value={selected.potonganKehadiran} /> (
              {selected.attendancePercent.toFixed(2)}%)
            </span>
          </div>
          <div className="day-list">
            <table className="tight">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Masuk</th>
                  <th>Pulang</th>
                  <th>Status</th>
                  <th>TL</th>
                  <th>PSW</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr
                    key={day.id}
                    className={day.needsReview ? 'needs-review' : ''}
                  >
                    <td className="mono">
                      {shortDate(day.tanggal)}{' '}
                      <span className="muted">{dayName(day.tanggal)}</span>
                    </td>
                    <td className="mono">{day.jamMasuk ?? '—'}</td>
                    <td className="mono">{day.jamPulang ?? '—'}</td>
                    <td>
                      <select
                        value={day.status}
                        onChange={(e) =>
                          changeStatus(day, e.target.value as DayStatus)
                        }
                      >
                        {Object.entries(STATUS_LABEL).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={day.tlTier}
                        disabled={day.status !== 'hadir'}
                        onChange={(e) =>
                          updateDay(day, {
                            tlTier: Number(e.target.value) as AttendanceDay['tlTier'],
                          })
                        }
                      >
                        {[0, 1, 2, 3, 4].map((tier) => (
                          <option key={tier} value={tier}>
                            {tier === 0 ? '—' : `TL${tier}`}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={day.pswTier}
                        disabled={day.status !== 'hadir'}
                        onChange={(e) =>
                          updateDay(day, {
                            pswTier: Number(e.target.value) as AttendanceDay['pswTier'],
                          })
                        }
                      >
                        {[0, 1, 2, 3, 4].map((tier) => (
                          <option key={tier} value={tier}>
                            {tier === 0 ? '—' : `PSW${tier}`}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="muted small-text">{day.catatanOperator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Usulan otomatis berasal dari jam masuk/pulang. Koreksi di sini
            menggantikan usulan dan langsung mengubah potongan.
          </p>
        </Modal>
      )}
    </div>
  );
}
