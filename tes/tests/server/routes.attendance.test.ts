import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('routes attendance/holidays', () => {
  it('tambah lalu hapus hari libur', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const p = (await app.inject({ method: 'POST', url: '/api/periods', payload: { tahun: 2026, bulan: 10, namaUnit: 'X' } })).json();
    await app.inject({ method: 'POST', url: `/api/periods/${p.id}/holidays`, payload: { tanggal: '2026-10-01', keterangan: 'Libur' } });
    const detail = await app.inject({ method: 'GET', url: `/api/periods/${p.id}` });
    expect(detail.json().holidays).toHaveLength(1);
    await app.inject({ method: 'DELETE', url: `/api/periods/${p.id}/holidays/2026-10-01` });
    const after = await app.inject({ method: 'GET', url: `/api/periods/${p.id}` });
    expect(after.json().holidays).toHaveLength(0);
    await app.close();
  });
});