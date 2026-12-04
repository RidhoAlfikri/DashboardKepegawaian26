import type { FastifyInstance } from 'fastify';
import { upsertEmployee, deleteEmployee, getEmployeeByNip, listEmployees } from '../repository';
import type { EmployeeInput } from '../repository';
import type { ImportedEmployee } from '../excel/import';

export function registerEmployeeRoutes(app: FastifyInstance): void {
  app.post<{ Body: EmployeeInput }>('/api/employees', async (request, reply) => {
    const id = upsertEmployee(app.db, request.body);
    return reply.status(200).send({ id });
  });

  app.delete<{ Params: { id: string } }>('/api/employees/:id', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return reply.status(400).send({ error: 'Invalid id' });
    }
    deleteEmployee(app.db, id);
    return reply.status(200).send({ ok: true });
  });

  app.post<{ Body: { employees: ImportedEmployee[] } }>('/api/employees/import', async (request, reply) => {
    const incoming = request.body.employees ?? [];
    let added = 0;
    let updated = 0;
    for (const employee of incoming) {
      const existing = getEmployeeByNip(app.db, employee.nip);
      if (existing) {
        upsertEmployee(app.db, { ...employee, id: existing.id });
        updated += 1;
      } else {
        upsertEmployee(app.db, employee);
        added += 1;
      }
    }
    return reply.status(200).send({ added, updated });
  });
}