import { useEffect, useState } from 'react';
import { invoke } from '../api';
import { Field, SummaryCards, type Run } from '../components';
import type { Bootstrap } from '../App';
import type { Settings, TaxBracket } from '../core/types';

function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0');
  const m = Math.round(minutes % 60)
    .toString()
    .padStart(2, '0');
  return `${h}:${m}`;
}

function fromHHMM(text: string, fallback: number): number {
  const match = text.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return fallback;
  return Number(match[1]) * 60 + Number(match[2]);
}

const WEIGHT_LABEL: Array<{ key: keyof Settings['weights']; label: string }> = [
  { key: 'tl1', label: 'TL1 (terlambat ringan)' },
  { key: 'tl2', label: 'TL2 (terlambat sedang)' },
  { key: 'tl3', label: 'TL3 (terlambat berat)' },
  { key: 'tl4', label: 'TL4 (terlambat sangat berat)' },
  { key: 'psw1', label: 'PSW1 (pulang cepat ringan)' },
  { key: 'psw2', label: 'PSW2' },
  { key: 'psw3', label: 'PSW3' },
  { key: 'psw4', label: 'PSW4 (pulang cepat berat)' },
  { key: 'td', label: 'TD (tidak hadir)' },
];

export default function SettingsPage({
  boot,
  onChanged,
  run,
}: {
  boot: Bootstrap;
  onChanged: () => Promise<void>;
  run: Run;
}) {
  const [settings, setSettings] = useState<Settings>(boot.settings);
  const [rates, setRates] = useState<Record<number, number>>(boot.classRates);

  useEffect(() => setSettings(boot.settings), [boot.settings]);
  useEffect(() => setRates(boot.classRates), [boot.classRates]);

  const save = async () => {
    const ok = await run(
      () => invoke('settings:save', settings),
      'Pengaturan disimpan.',
    );
    if (ok !== null) await onChanged();
  };

  const saveRate = async (grade: number, amount: number) => {
    await run(() => invoke('classRates:update', { grade, amount }));
    await onChanged();
  };

  const backup = async () => {
    const path = await run(
      () => invoke<string | null>('backup:save'),
      'Cadangan database disimpan.',
    );
    if (path) window.alert(`Cadangan disimpan di:\n${path}`);
  };

  const restore = async () => {
    if (
      !window.confirm(
        'Mengganti database akan menutup data saat ini. Pastikan sudah membuat cadangan. Lanjutkan?',
      )
    ) {
      return;
    }
    const ok = await run(
      () => invoke<boolean | null>('backup:open'),
      'Database dipulihkan.',
    );
    if (ok) await onChanged();
  };

  return (
    <div className="stack">
      <SummaryCards
        items={[
          { label: 'Tarif pajak IV', value: `${(settings.taxRates.IV * 100).toFixed(0)}%` },
          { label: 'Tarif pajak III', value: `${(settings.taxRates.III * 100).toFixed(0)}%` },
          { label: 'Toleransi', value: `${settings.officeHours.tolerance} menit` },
        ]}
      />

      <div className="split">
        <div className="card grow">
          <div className="card-head">
            <h2>Identitas unit dan penanda tangan</h2>
          </div>
          <div className="form-grid">
            <Field label="Nama unit">
              <textarea
                rows={2}
                value={settings.namaUnit}
                onChange={(e) =>
                  setSettings({ ...settings, namaUnit: e.target.value })
                }
              />
            </Field>
            <Field label="Nama pejabat">
              <input
                value={settings.pejabatNama}
                onChange={(e) =>
                  setSettings({ ...settings, pejabatNama: e.target.value })
                }
              />
            </Field>
            <Field label="NIP pejabat">
              <input
                value={settings.pejabatNip}
                onChange={(e) =>
                  setSettings({ ...settings, pejabatNip: e.target.value })
                }
              />
            </Field>
            <Field label="Jabatan pejabat">
              <input
                value={settings.pejabatJabatan}
                onChange={(e) =>
                  setSettings({ ...settings, pejabatJabatan: e.target.value })
                }
              />
            </Field>
          </div>

          <div className="card-head spaced">
            <h2>Jam kantor</h2>
          </div>
          <div className="form-grid two">
            <Field label="Senin–Kamis — masuk">
              <input
                type="time"
                value={toHHMM(settings.officeHours.startMonThu)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    officeHours: {
                      ...settings.officeHours,
                      startMonThu: fromHHMM(
                        e.target.value,
                        settings.officeHours.startMonThu,
                      ),
                    },
                  })
                }
              />
            </Field>
            <Field label="Senin–Kamis — pulang">
              <input
                type="time"
                value={toHHMM(settings.officeHours.endMonThu)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    officeHours: {
                      ...settings.officeHours,
                      endMonThu: fromHHMM(
                        e.target.value,
                        settings.officeHours.endMonThu,
                      ),
                    },
                  })
                }
              />
            </Field>
            <Field label="Jumat — masuk">
              <input
                type="time"
                value={toHHMM(settings.officeHours.startFri)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    officeHours: {
                      ...settings.officeHours,
                      startFri: fromHHMM(e.target.value, settings.officeHours.startFri),
                    },
                  })
                }
              />
            </Field>
            <Field label="Jumat — pulang">
              <input
                type="time"
                value={toHHMM(settings.officeHours.endFri)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    officeHours: {
                      ...settings.officeHours,
                      endFri: fromHHMM(e.target.value, settings.officeHours.endFri),
                    },
                  })
                }
              />
            </Field>
            <Field label="Toleransi (menit)">
              <input
                type="number"
                min={0}
                max={60}
                value={settings.officeHours.tolerance}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    officeHours: {
                      ...settings.officeHours,
                      tolerance: Number(e.target.value),
                    },
                  })
                }
              />
            </Field>
          </div>

          <div className="card-head spaced">
            <h2>Bobot potongan</h2>
          </div>
          <p className="hint">
            Persentase dikalikan besar tunjangan. Nilai ini menghasilkan potongan
            yang sama dengan Excel Oktober 2026.
          </p>
          <div className="form-grid two">
            {WEIGHT_LABEL.map((item) => (
              <Field key={item.key} label={item.label}>
                <div className="input-suffix">
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={(settings.weights[item.key] * 100).toFixed(2)}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        weights: {
                          ...settings.weights,
                          [item.key]: Number(e.target.value) / 100,
                        },
                      })
                    }
                  />
                  <span>%</span>
                </div>
              </Field>
            ))}
          </div>

          <div className="card-head spaced">
            <h2>Tarif pajak</h2>
          </div>
          <div className="form-grid two">
            {(['IV', 'III', 'II', 'I'] as TaxBracket[]).map((bracket) => (
              <Field key={bracket} label={`Golongan ${bracket}`}>
                <div className="input-suffix">
                  <input
                    type="number"
                    step="1"
                    min={0}
                    max={100}
                    value={(settings.taxRates[bracket] * 100).toFixed(0)}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        taxRates: {
                          ...settings.taxRates,
                          [bracket]: Number(e.target.value) / 100,
                        },
                      })
                    }
                  />
                  <span>%</span>
                </div>
              </Field>
            ))}
          </div>

          <div className="modal-actions left">
            <button className="primary" onClick={save}>
              Simpan pengaturan
            </button>
          </div>
        </div>

        <div className="side-card card">
          <div className="card-head">
            <h2>Tarif kelas</h2>
          </div>
          <p className="hint">
            Tarif per grade mengikuti Perpres 6/2024. Ubah hanya bila ada dasar
            baru.
          </p>
          <table className="tight">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Tarif</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(rates)
                .map(([grade, amount]) => ({ grade: Number(grade), amount }))
                .sort((a, b) => b.grade - a.grade)
                .map((row) => (
                  <tr key={row.grade}>
                    <td className="center">{row.grade}</td>
                    <td>
                      <input
                        className="num-input"
                        defaultValue={row.amount}
                        key={row.amount}
                        onBlur={(e) => {
                          const value = Number(e.target.value.replace(/\D/g, ''));
                          if (value > 0 && value !== row.amount) {
                            saveRate(row.grade, value);
                          }
                        }}
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          <div className="card-head spaced">
            <h2>Cadangan data</h2>
          </div>
          <p className="hint">
            Simpan salinan database sebelum mengganti komputer atau melakukan
            perubahan besar.
          </p>
          <div className="button-row">
            <button className="ghost" onClick={backup}>
              Simpan cadangan
            </button>
            <button className="ghost danger" onClick={restore}>
              Pulihkan database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
