import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('GET /api/bootstrap', () => {
  it('mengembalikan bentuk bootstrap', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('employees');
    expect(body).toHaveProperty('periods');
    expect(body).toHaveProperty('settings');
    expect(body).toHaveProperty('classRates');
    await app.close();
  });
  it('error handler mengembalikan JSON', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
