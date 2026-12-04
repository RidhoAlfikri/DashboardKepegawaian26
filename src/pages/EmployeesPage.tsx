import { useMemo, useState } from 'react';
import { invoke } from '../api';
import type { Bootstrap } from '../App';
import { Empty, Field, Modal, SummaryCards, type Run } from '../components';
import type { Employee } from '../core/types';

type Draft = {
  id?: number;
  nip: string;
  nama: string;
  gol: string;
  eselon: string;
  jabatanStruktural: string;
  jabatanFungsional: string;
  grade: number;
  tarifOverride: string;
  aktif: boolean;
};

function toDraft(employee?: Employee): Draft {
  return {
    id: employee?.id,
    nip: employee?.nip ?? '',
    nama: employee?.nama ?? '',
    gol: employee?.gol ?? '',
    eselon: employee?.eselon ?? '',
    jabatanStruktural: employee?.jabatanStruktural ?? '',
    jabatanFungsional: employee?.jabatanFungsional ?? '',
    grade: employee?.grade ?? 1,
    tarifOverride: employee?.tarifOverride ? String(employee.tarifOverride) : '',
    aktif: employee?.aktif ?? true,
  };
}

export default function EmployeesPage({
  boot,
  activeId,
  onChanged,
  run,
}: {
  boot: Bootstrap;
  activeId: number | null;
  onChanged: () => Promise<void>;
  run: Run;
}) {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [importInfo, setImportInfo] = useState<string | null>(null);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return boot.employees.filter(
      (e) =>
        !query ||
        e.nama.toLowerCase().includes(query) ||
        e.nip.includes(query) ||
        e.gol.toLowerCase().includes(query),
    );
  }, [boot.employees, search]);

  const save = async () => {
    if (!draft) return;
    if (!/^\d{8,}$/.test(draft.nip.trim())) {
      window.alert('NIP harus berupa angka minimal 8 digit.');
      return;
    }
    if (draft.grade < 1 || draft.grade > 17) {
      window.alert('Grade harus antara 1 dan 17.');
      return;
    }
    const payload = {
      id: draft.id,
      nip: draft.nip.trim(),
      nama: draft.nama.trim(),
      gol: draft.gol.trim(),
      eselon: draft.eselon.trim(),
      jabatanStruktural: draft.jabatanStruktural.trim(),
      jabatanFungsional: draft.jabatanFungsional.trim(),
      grade: Number(draft.grade),
      tarifOverride: draft.tarifOverride
        ? Number(draft.tarifOverride.replace(/\D/g, ''))
        : null,
      aktif: draft.aktif,
    };
    const ok = await run(
      () => invoke('employees:save', payload),
      'Data pegawai disimpan.',
    );
    if (ok !== null) {
      setDraft(null);
      await onChanged();
    }
  };

  const remove = async (employee: Employee) => {
    if (
      !window.confirm(
        `Hapus ${employee.nama} dari master pegawai? Data periode lama tetap tersimpan.`,
      )
    ) {
      return;
    }
    await run(() => invoke('employees:delete', { id: employee.id }), 'Pegawai dihapus.');
    await onChanged();
  };

  const importExcel = async () => {
    const picked = await run(() =>
      invoke<{ path: string; employees: unknown[] } | null>('file:pickEmployees'),
    );
    if (!picked) return;
    const result = await run(
      () =>
        invoke<{ added: number; updated: number }>('employees:import', {
          employees: picked.employees,
        }),
      'Impor pegawai selesai.',
    );
    if (result) {
      setImportInfo(
        `${result.added} pegawai baru, ${result.updated} diperbarui dari ${picked.path}`,
      );
      if (activeId) {
        await run(() => invoke('periods:snapshot', { id: activeId }));
      }
      await onChanged();
    }
  };

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Total pegawai', value: String(boot.employees.length) },
          {
            label: 'Aktif',
            value: String(boot.employees.filter((e) => e.aktif).length),
            tone: 'good',
          },
          {
            label: 'Nonaktif',
            value: String(boot.employees.filter((e) => !e.aktif).length),
          },
        ]}
      />

      <div className="toolbar">
        <input
          className="search"
          placeholder="Cari nama, NIP, atau golongan…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="toolbar-actions">
          <button className="ghost" onClick={importExcel}>
            Impor dari Excel Rincian
          </button>
          <button className="primary" onClick={() => setDraft(toDraft())}>
            Tambah pegawai
          </button>
        </div>
      </div>

      {importInfo && <div className="alert info">{importInfo}</div>}

      <div className="card">
        {rows.length === 0 ? (
          <Empty title="Tidak ada pegawai">
            Tambahkan pegawai secara manual atau impor dari file Daftar Rincian
            Tukin.
          </Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>NIP</th>
                <th>Nama</th>
                <th>Gol</th>
                <th>Eselon</th>
                <th>Grade</th>
                <th>Tarif</th>
                <th>Status</th>
                <th className="actions-col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((employee) => (
                <tr key={employee.id}>
                  <td className="mono">{employee.nip}</td>
                  <td>
                    <b>{employee.nama}</b>
                    <div className="muted small-text">
                      {employee.jabatanStruktural || employee.jabatanFungsional || '—'}
                    </div>
                  </td>
                  <td>{employee.gol}</td>
                  <td>{employee.eselon}</td>
                  <td className="center">{employee.grade}</td>
                  <td className="right">
                    {new Intl.NumberFormat('id-ID').format(
                      employee.tarifOverride ?? boot.classRates[employee.grade] ?? 0,
                    )}
                    {employee.tarifOverride && <span className="tag warn">override</span>}
                  </td>
                  <td>
                    <span className={`pill ${employee.aktif ? 'final' : 'muted'}`}>
                      {employee.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="small" onClick={() => setDraft(toDraft(employee))}>
                      Ubah
                    </button>
                    <button className="small danger" onClick={() => remove(employee)}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {draft && (
        <Modal
          title={draft.id ? 'Ubah pegawai' : 'Tambah pegawai'}
          onClose={() => setDraft(null)}
        >
          <div className="form-grid two">
            <Field label="NIP">
              <input
                value={draft.nip}
                onChange={(e) => setDraft({ ...draft, nip: e.target.value })}
                placeholder="18 digit"
              />
            </Field>
            <Field label="Nama lengkap">
              <input
                value={draft.nama}
                onChange={(e) => setDraft({ ...draft, nama: e.target.value })}
              />
            </Field>
            <Field label="Golongan">
              <input
                value={draft.gol}
                onChange={(e) => setDraft({ ...draft, gol: e.target.value })}
                placeholder="IV/c"
              />
            </Field>
            <Field label="Eselon">
              <input
                value={draft.eselon}
                onChange={(e) => setDraft({ ...draft, eselon: e.target.value })}
                placeholder="III.a"
              />
            </Field>
            <Field label="Grade (1–17)">
              <input
                type="number"
                min={1}
                max={17}
                value={draft.grade}
                onChange={(e) => setDraft({ ...draft, grade: Number(e.target.value) })}
              />
            </Field>
            <Field
              label="Tarif override (opsional)"
              hint={`Tarif grade ${draft.grade}: Rp ${new Intl.NumberFormat('id-ID').format(
                boot.classRates[draft.grade] ?? 0,
              )}`}
            >
              <input
                value={draft.tarifOverride}
                onChange={(e) =>
                  setDraft({ ...draft, tarifOverride: e.target.value })
                }
                placeholder="Kosongkan untuk memakai tarif grade"
              />
            </Field>
            <Field label="Jabatan struktural">
              <input
                value={draft.jabatanStruktural}
                onChange={(e) =>
                  setDraft({ ...draft, jabatanStruktural: e.target.value })
                }
              />
            </Field>
            <Field label="Jabatan fungsional">
              <input
                value={draft.jabatanFungsional}
                onChange={(e) =>
                  setDraft({ ...draft, jabatanFungsional: e.target.value })
                }
              />
            </Field>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.aktif}
              onChange={(e) => setDraft({ ...draft, aktif: e.target.checked })}
            />
            Pegawai aktif (disalin ke periode baru)
          </label>
          <div className="modal-actions">
            <button className="ghost" onClick={() => setDraft(null)}>
              Batal
            </button>
            <button className="primary" onClick={save}>
              Simpan
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
