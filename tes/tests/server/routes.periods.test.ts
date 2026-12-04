import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('routes periods', () => {
  it('create lalu detail', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const created = await app.inject({ method: 'POST', url: '/api/periods', payload: { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' } });
    const period = created.json();
    const detail = await app.inject({ method: 'GET', url: `/api/periods/${period.id}` });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().period.id).toBe(period.id);
    expect(Array.isArray(detail.json().attendance)).toBe(true);
    await app.close();
  });
  it('detail periode tidak ada -> 404', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/periods/9999' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});