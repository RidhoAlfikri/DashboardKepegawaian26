import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from './api';
import type {
  Employee,
  Period,
  PeriodDetail,
  Settings,
} from './core/types';
import PeriodsPage from './pages/PeriodsPage';
import EmployeesPage from './pages/EmployeesPage';
import ImportPage from './pages/ImportPage';
import RecapPage from './pages/RecapPage';
import PotonganPage from './pages/PotonganPage';
import RincianPage from './pages/RincianPage';
import SettingsPage from './pages/SettingsPage';

export type Bootstrap = {
  employees: Employee[];
  periods: Period[];
  settings: Settings;
  classRates: Record<number, number>;
};

export type PageKey =
  | 'periods'
  | 'employees'
  | 'import'
  | 'recap'
  | 'potongan'
  | 'rincian'
  | 'settings';

const NAV: Array<{ key: PageKey; label: string; needsPeriod: boolean }> = [
  { key: 'periods', label: 'Periode', needsPeriod: false },
  { key: 'employees', label: 'Pegawai', needsPeriod: false },
  { key: 'import', label: 'Impor Presensi', needsPeriod: true },
  { key: 'recap', label: 'Rekap Kehadiran', needsPeriod: true },
  { key: 'potongan', label: 'Potongan Tukin', needsPeriod: true },
  { key: 'rincian', label: 'Rincian Tukin', needsPeriod: true },
  { key: 'settings', label: 'Pengaturan', needsPeriod: false },
];

const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function periodeLabel(period: Period | null): string {
  if (!period) return 'Belum ada periode aktif';
  return `${BULAN[period.bulan - 1]} ${period.tahun}`;
}

export default function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [detail, setDetail] = useState<PeriodDetail | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [page, setPage] = useState<PageKey>('periods');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    const data = await invoke<Bootstrap>('bootstrap');
    setBoot(data);
    return data;
  }, []);

  const loadDetail = useCallback(async (periodId: number | null) => {
    if (!periodId) {
      setDetail(null);
      return null;
    }
    const data = await invoke<PeriodDetail>('period:detail', { id: periodId });
    setDetail(data);
    return data;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const data = await loadBootstrap();
        if (data.periods.length > 0) {
          setActiveId(data.periods[0].id);
          await loadDetail(data.periods[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
  }, [loadBootstrap, loadDetail]);

  const reload = useCallback(async () => {
    await loadBootstrap();
    await loadDetail(activeId);
  }, [activeId, loadBootstrap, loadDetail]);

  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | null> => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const result = await fn();
        if (success) setNotice(success);
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const selectPeriod = useCallback(
    async (id: number) => {
      setActiveId(id);
      await run(() => loadDetail(id));
    },
    [loadDetail, run],
  );

  const activePeriod = useMemo(
    () => boot?.periods.find((p) => p.id === activeId) ?? null,
    [boot, activeId],
  );

  const go = (key: PageKey) => setPage(key);

  if (!boot) {
    return (
      <div className="boot">
        <div className="boot-card">
          <h1>Dashboard Tukin</h1>
          <p>{error ?? 'Memuat data…'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">TK</div>
          <div>
            <div className="brand-title">Dashboard Tukin</div>
            <div className="brand-sub">ATR / BPN</div>
          </div>
        </div>
        <nav>
          {NAV.map((item) => {
            const disabled = item.needsPeriod && !activePeriod;
            const isActive = page === item.key;
            return (
              <button
                key={item.key}
                className={`nav-item${isActive ? ' active' : ''}`}
                disabled={disabled}
                onClick={() => go(item.key)}
                title={disabled ? 'Buat atau pilih periode terlebih dahulu' : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-period">
          <div className="label">Periode aktif</div>
          <div className="value">{periodeLabel(activePeriod)}</div>
          {activePeriod && (
            <div className={`pill ${activePeriod.status}`}>
              {activePeriod.status === 'final' ? 'Final' : 'Draft'}
            </div>
          )}
        </div>
      </aside>

      <main className="content">
        <header className="topbar">
          <div>
            <h1>{NAV.find((n) => n.key === page)?.label}</h1>
            <p className="muted">
              {activePeriod
                ? `${activePeriod.namaUnit || boot.settings.namaUnit} — ${periodeLabel(activePeriod)}`
                : 'Pilih atau buat periode untuk mulai bekerja'}
            </p>
          </div>
          <div className="topbar-right">
            {busy && <span className="busy">Menyimpan…</span>}
            {activePeriod && (
              <select
                value={activePeriod.id}
                onChange={(e) => selectPeriod(Number(e.target.value))}
              >
                {boot.periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {periodeLabel(p)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        {error && (
          <div className="alert error">
            {error}
            <button className="link" onClick={() => setError(null)}>
              tutup
            </button>
          </div>
        )}
        {notice && (
          <div className="alert success">
            {notice}
            <button className="link" onClick={() => setNotice(null)}>
              tutup
            </button>
          </div>
        )}

        <section className="page">
          {page === 'periods' && (
            <PeriodsPage
              boot={boot}
              activeId={activeId}
              onSelect={selectPeriod}
              onChanged={reload}
              run={run}
            />
          )}
          {page === 'employees' && (
            <EmployeesPage
              boot={boot}
              activeId={activeId}
              onChanged={reload}
              run={run}
            />
          )}
          {page === 'import' && activePeriod && (
            <ImportPage
              key={activePeriod.id}
              detail={detail}
              settings={boot.settings}
              onChanged={reload}
              run={run}
            />
          )}
          {page === 'recap' && activePeriod && detail && (
            <RecapPage
              key={activePeriod.id}
              detail={detail}
              settings={boot.settings}
              onChanged={reload}
              run={run}
            />
          )}
          {page === 'potongan' && activePeriod && detail && (
            <PotonganPage
              key={activePeriod.id}
              detail={detail}
              settings={boot.settings}
              onChanged={reload}
              run={run}
            />
          )}
          {page === 'rincian' && activePeriod && detail && (
            <RincianPage
              key={activePeriod.id}
              detail={detail}
              settings={boot.settings}
              classRates={boot.classRates}
              run={run}
            />
          )}
          {page === 'settings' && (
            <SettingsPage boot={boot} onChanged={reload} run={run} />
          )}
        </section>
      </main>
    </div>
  );
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function rupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export { BULAN };
