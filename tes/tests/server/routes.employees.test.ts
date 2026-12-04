import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';
import { listEmployees } from '../../server/repository';

const emp = { nip: '199001012020011001', nama: 'Budi', gol: 'III/a', eselon: '', jabatanStruktural: '',
  jabatanFungsional: '', grade: 8, tarifOverride: null, aktif: true };

describe('routes employees', () => {
  it('POST membuat pegawai', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/employees', payload: emp });
    expect(res.statusCode).toBe(200);
    expect(res.json().id).toBeGreaterThan(0);
    await app.close();
  });
  it('import menghitung added', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/employees/import', payload: { employees: [emp] } });
    expect(res.json()).toEqual({ added: 1, updated: 0 });
    await app.close();
  });
});