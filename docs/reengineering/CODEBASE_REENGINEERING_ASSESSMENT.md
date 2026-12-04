# Codebase Reengineering Assessment
**Modernisasi Tech Stack — Node.js + Vanilla JS + npm + SQLite**

> **Document Version:** 1.0  
> **Status:** Draft — For Review  
> **Last Updated:** 2026-12-04  
> **Owner:** [Nama Owner / Tech Lead]  
> **Stakeholders:** [Daftar stakeholder: Tech Lead, PM, Engineering Manager, CTO]

---

## 📋 Executive Summary (Non-Technical Audience)

### Mengapa Reengineering Sekarang?
| Driver | Deskripsi | Dampak Jika Tidak Dilakukan |
|--------|-----------|----------------------------|
| **Tech Stack Outdated** | Framework/library tidak lagi di-maintain, security vulnerability | Security risk, hiring difficulty, vendor lock-in |
| **Developer Velocity Menurun** | Build lambat, test flaky, debugging sulit, complex toolchain | Time-to-market lambat, bug production meningkat |
| **Over-Engineering** | Terlalu banyak abstraction, build steps, dependencies | Cognitive load tinggi, onboarding lama, brittle |
| **Technical Debt Akumulasi** | Spaghetti code, duplication, no tests | Maintenance cost naik 40-60% per tahun |

### Hasil yang Diharapkan (Outcome) — **Simple by Design**
- ✅ **Modern Stack**: Node.js 22 LTS + Vanilla JS (ES Modules) — zero build, zero framework fatigue
- ✅ **Velocity ↑**: **No build step**, native test runner, hot reload via `--watch`, deploy = copy files
- ✅ **Maintainability**: Flat module structure, shared Zod schemas (BE/FE), JSDoc for types
- ✅ **Observability**: Pino JSON logs, native coverage, GitHub Actions CI
- ✅ **Infrastructure**: **Single binary/file deploy** — Node process + SQLite file (+ static assets)

### Investasi & Timeline Ringkas — **50% Lebih Cepat & Murah**
| Phase | Durasi | Effort (Person-Weeks) | Risk Level |
|-------|--------|----------------------|------------|
| **Phase 0: Discovery & Baseline** | 1 minggu | 1-2 | Low |
| **Phase 1: Foundation & Tooling** | 2 minggu | 3-4 | Low |
| **Phase 2: Core Migration (Strangler Fig)** | 5-7 minggu | 5-7 | Medium |
| **Phase 3: Validation & Cutover** | 1-2 minggu | 2-3 | Medium |
| **Total** | **9-12 minggu** | **11-16** | — |

> ⚠️ **Catatan**: Estimasi ini berdasarkan codebase < 50k LOC dengan baseline minimal. **No TypeScript, no bundler, no separate FE build** mengurangi complexity signifikan. Discovery phase (Phase 0) akan memvalidasi angka ini.

---

## 🔍 Phase 0: Discovery & Current State Assessment

*Bagian ini untuk **Technical Audience** — detail teknis untuk planning*

### 0.1 Codebase Inventory
| Metric | Current Value | Target | Notes |
|--------|--------------|--------|-------|
| **Total LOC** | [TBD post-discovery] | — | Gunakan `cloc` atau `tokei` |
| **Languages** | [e.g., TypeScript 70%, Python 20%, SQL 10%] | [Target stack] | Identifikasi polyglot |
| **Frameworks** | [e.g., Express.js v4, React 17, Django 3.x] | [Target versions] | Check EOL status |
| **Dependencies** | [Jumlah deps, outdated count] | 0 critical, < 5 high | `npm audit` / `pip-audit` |
| **Test Coverage** | [%] | > 80% | Unit + Integration |
| **Build Time** | [menit] | < 2 menit | CI/CD pipeline |
| **Deploy Frequency** | [per minggu/bulan] | Daily/on-demand | Target CD |

### 0.2 Architecture Snapshot (As-Is)
```
[DRAWING: Mermaid diagram di sini - gunakan visual companion atau draw.io]
Contoh:
```mermaid
graph TD
    A[Client] --> B[API Gateway / Load Balancer]
    B --> C[Monolith Service]
    C --> D[(Database)]
    C --> E[External APIs]
    C --> F[Message Queue]
```

**Komponen Kunci:**
| Component | Tech | Responsibility | Pain Points |
|-----------|------|----------------|-------------|
| `api/` | Express.js | REST endpoints | No validation layer, callback hell |
| `services/` | Plain JS | Business logic | Tight coupling, no DI |
| `data/` | Raw SQL / ORM | Data access | N+1 queries, no migration tool |
| `worker/` | Cron jobs | Background tasks | No retry, no observability |

### 0.3 Technical Debt Inventory
| Category | Count | Severity | Example Locations |
|----------|-------|----------|-------------------|
| **Dead Code** | [TBD] | Medium | Unused endpoints, orphaned modules |
| **Duplicate Logic** | [TBD] | High | Copy-paste validation, repeated DB queries |
| **God Classes/Modules** | [TBD] | High | `utils/index.ts` 2000+ lines |
| **Missing Tests** | [TBD] | Critical | 0% coverage di critical path |
| **Security Issues** | [TBD] | Critical | SQL injection risk, no rate limiting |
| **Outdated Dependencies** | [TBD] | High | CVE-2024-xxxx di transitive deps |

### 0.4 Operational Baseline
| Metric | Current | Target | Measurement Tool |
|--------|---------|--------|------------------|
| **MTTR (Mean Time to Recovery)** | [jam] | < 30 min | Incident logs |
| **Change Failure Rate** | [%] | < 15% | Deploy tracking |
| **Lead Time (Commit → Prod)** | [hari] | < 1 hari | CI/CD metrics |
| **Availability (SLA)** | [%] | 99.9% | Uptime monitor |

---

## 🎯 Target State Architecture (To-Be)

### 1.1 Technology Stack Decision

#### Options Considered
| Option | Stack | Pros | Cons | Decision |
|--------|-------|------|------|----------|
| **A: Incremental Upgrade** | Upgrade existing framework versions only | Low risk, fast | Tech debt remains, limited modern features | ❌ Rejected |
| **B: Full Rewrite (Greenfield)** | New stack from scratch | Clean architecture | High risk, long timeline, feature freeze | ❌ Rejected |
| **C: Strangler Fig Migration** | Gradual migration, old + new coexist | Low risk, incremental value, reversible | Complexity dual-run, routing overhead | ✅ **Selected** |
| **D: Modular Monolith First** | Extract modules, then decide micro vs mono | Flexibility, testable boundaries | Requires discipline | 🔄 Backup |

#### Selected Stack (Target)
| Layer | Current | Target | Rationale |
|-------|---------|--------|-----------|
| **Runtime** | Node.js 18 | **Node.js 22 LTS** | LTS support, performance, native fetch, test runner |
| **Backend Framework** | Express v4 | **Fastify** (minimal) / **Native http + Router** | Low overhead, schema validation, plugin ecosystem; atau native Node untuk zero-dep |
| **Frontend** | [Current FE] | **Vanilla JS (ES Modules)** | Zero build step, no framework overhead, browser-native |
| **Language** | JS/TS mixed | **JavaScript (ESM) + JSDoc** | Type hints via JSDoc, no compile step, IDE support |
| **Database** | Raw SQL / Old ORM | **SQLite (better-sqlite3 / libsql)** | File-based, zero-config, ACID, 100k+ ops/sec, portable |
| **DB Access** | Raw SQL / ORM | **Kysely** (query builder) / **Raw SQL** | Type-safe-ish via JSDoc, minimal, flexible |
| **Validation** | Manual / Joi | **Zod** (shared schema) / **Standard Schema** | Schema-first, inference, works in JS + JSDoc |
| **Testing** | Jest (minimal) | **Node.js native test runner (`node --test`)** | Zero config, built-in, TAP output, coverage via `c8` |
| **Build/Dev** | Webpack/tsc | **None (Vanilla) / esbuild untuk backend only** | No bundler for FE; fast single-file bundle for backend if needed |
| **Observability** | Console.log | **Pino** (structured JSON logs) | Lightweight, fast, child loggers, pretty print dev |
| **CI/CD** | Basic GitHub Actions | **GitHub Actions (npm scripts)** | Simple, matrix test, lint, coverage, deploy |
| **API Docs** | None / Swagger manual | **OpenAPI 3.1 via Zod + scalar/openapi** | Generate from Zod schemas, render with Scalar UI |
| **Package Manager** | npm/yarn/pnpm | **npm (workspaces)** | Native, workspaces for monorepo, no extra tool |

### 1.2 Target Architecture Diagram
```
[MERMAID DIAGRAM - Target State]
```mermaid
graph TD
    subgraph Client["Client Layer (Vanilla JS + HTML/CSS)"]
        A[index.html + ES Modules] --> B[/assets/*.js]
        B --> C[/api/*]
    end
    
    subgraph Server["Node.js Backend (Single Process)"]
        D[Fastify / Native HTTP] --> E[Router + Middleware]
        E --> F[Auth Module]
        E --> G[User Module]
        E --> H[Core Business Module]
        E --> I[Integration Module]
    end
    
    subgraph Data["Data Layer"]
        J[(SQLite File)] --> K[Kysely / Raw SQL]
        L[File Uploads / Assets] --> M[Static Serve]
    end
    
    subgraph Observability["Observability"]
        N[Pino JSON Logs] --> O[c8 Coverage]
        O --> P[GitHub Actions CI]
    end
    
    Client --> Server
    Server --> Data
    Server --> Observability
```

**Key Simplifications:**
- **No separate frontend build** — Vanilla JS served as static files via `fastify-static` or native `serve-static`
- **Single Node process** — API + static serving in one process (can split later if needed)
- **SQLite file-based** — No separate DB server, trivial backup/copy, embedded
- **No Redis/Queue initially** — Add only when proven needed (YAGNI)

### 1.3 Module Boundaries (Lightweight Modular)
| Module | Path | Responsibility | Public API (Route Prefix) | Data Tables |
|--------|------|----------------|---------------------------|-------------|
| `config` | `src/config/` | Env validation, constants | — | — |
| `logger` | `src/lib/logger.js` | Pino setup, child loggers | — | — |
| `db` | `src/db/` | SQLite client, Kysely, migrations | — | `schema_migrations` |
| `schemas` | `src/schemas/` | Zod schemas (shared BE/FE) | — | — |
| `auth` | `src/modules/auth/` | JWT, sessions, bcrypt, RBAC | `POST /api/auth/*` | `users`, `sessions` |
| `users` | `src/modules/users/` | Profile, preferences | `GET/PUT /api/users/me` | `users` |
| `core` | `src/modules/core/` | [Business domain utama] | `/api/core/*` | [domain tables] |
| `integrations` | `src/modules/integrations/` | External API clients, webhooks | `POST /api/webhooks/*` | `webhook_logs` |
| `utils` | `src/lib/utils.js` | Helpers (date, id, validation) | — | — |

**Frontend (Vanilla JS) Structure:**
```
public/
├── index.html           # Entry point
├── assets/
│   ├── js/
│   │   ├── app.js       # Main bootstrap
│   │   ├── api.js       # Fetch wrapper (uses Zod schemas via JSDoc)
│   │   ├── auth.js      # Auth state, login/logout UI
│   │   └── components/  # Vanilla components (optional)
│   └── css/
│       └── style.css
└── favicon.ico
```

---

## 🗺️ Migration Roadmap (Phased Approach)

### Phase 0: Discovery & Baseline (Week 1-2)
**Goal**: Validasi asumsi, baseline metrics, risk identification

| Task | Owner | Deliverable | Exit Criteria |
|------|-------|-------------|---------------|
| Codebase scan (cloc, deps, complexity) | Tech Lead | `DISCOVERY_REPORT.md` | All metrics captured |
| Dependency audit (security, license, maintenance) | Dev | `DEP_AUDIT.csv` | 0 critical, mitigation plan for high |
| Architecture mapping (manual + tools) | Architect | `ARCH_AS_IS.mmd` | All components mapped |
| Test coverage baseline | QA/Dev | Coverage report | Current % documented |
| Performance profiling (load test) | DevOps | `PERF_BASELINE.json` | p50/p95/p99 captured |
| Stakeholder interviews | PM | `PAIN_POINTS.md` | Top 10 pain points ranked |

> **Gate 0 → 1**: Discovery report approved, scope locked, team aligned.

---

### Phase 1: Foundation & Tooling (Week 3-5)
**Goal**: Siapkan infrastruktur modern *tanpa* ubah business logic — **Zero/Minimal Build**

| Task | Owner | Deliverable | Exit Criteria |
|------|-------|-------------|---------------|
| **1.1** Setup ESM + `package.json` `"type": "module"` | Dev | `package.json` | All imports use `.js` extension |
| **1.2** Setup ESLint (flat config) + Prettier | Dev | `eslint.config.js`, `.prettierrc` | `npm run lint` passes |
| **1.3** Setup Node native test runner + `c8` coverage | Dev/QA | `test/` folder, `npm test` | `npm test -- --coverage` > 80% |
| **1.4** Setup Pino logger (structured JSON + pretty dev) | Dev | `src/lib/logger.js` | `logger.info({msg: 'hi'})` works |
| **1.5** Setup SQLite + Kysely (or raw SQL + migrations) | Dev | `src/db/{client,schema,migrations}.js` | `npm run db:migrate` runs clean |
| **1.6** Setup Zod schemas (shared backend/frontend) | Dev | `src/schemas/` | `z.object({...})` validated both sides |
| **1.7** Setup OpenAPI generation from Zod | Dev | `scripts/generate-openapi.js` | `npm run docs` → `openapi.json` |
| **1.8** CI/CD: GitHub Actions (lint, test, coverage, build) | DevOps | `.github/workflows/ci.yml` | Green on PR, coverage badge |
| **1.9** Dev DX: `npm run dev` (concurrently: backend + static serve) | Dev | `package.json` scripts | One command starts all |
| **1.10** Feature flags (simple env-based) | Dev | `src/lib/flags.js` | `flags.isEnabled('new-auth')` |

> **Gate 1 → 2**: All foundation tooling passing in CI, team productive with new DX.

---

### Phase 2: Core Migration - Strangler Fig (Week 6-11)
**Goal**: Migrasi modul per modul, old/new coexistence

#### Strategy: Route-Based Strangling
```
[DIAGRAM: Routing Layer]
```mermaid
graph LR
    Request --> Router{Feature Flag<br>/ Header / Path}
    Router -->|v1| Old[Legacy Express]
    Router -->|v2| New[Fastify Module]
    Old --> DB[(Database)]
    New --> DB
```

#### Migration Sequence (Priority Order)
| Sprint | Module | Approach | Risk | Rollback Plan |
|--------|--------|----------|------|---------------|
| **2.1** | `config` + `logger` + `db` | Setup new foundation, migrate DB connection | Low | Keep old DB client |
| **2.2** | `schemas` (Zod) | Define all API schemas, generate OpenAPI | Low | No runtime impact |
| **2.3** | `auth` | Rewrite auth (JWT, bcrypt, sessions) | Medium | Feature flag + parallel run |
| **2.4** | `users` | CRUD + profile, shared schemas | Low | Proxy to old endpoints |
| **2.5** | `core` - Read APIs | Query handlers, Kysely/Raw SQL | Medium | Read-only = safe |
| **2.6** | `core` - Write APIs | Commands, transactions, validation | High | Shadow traffic + compare |
| **2.7** | `integrations` | HTTP clients, webhook handlers | Low | Fallback to old |
| **2.8** | **Frontend** | Migrate to Vanilla JS + ES Modules | Medium | Serve old + new via path |

#### Per-Module Migration Checklist
- [ ] Zod schema defined in `src/schemas/`
- [ ] Database migration applied (`npm run db:migrate`)
- [ ] Module implemented in `src/modules/<name>/`
- [ ] Tests written (`test/modules/<name>.test.js`) — coverage > 80%
- [ ] Contract test: old vs new response parity (snapshot)
- [ ] Feature flag gated rollout (10% → 50% → 100%)
- [ ] Pino logging instrumented (request ID, timing)
- [ ] OpenAPI spec updated (`npm run docs`)
- [ ] Legacy route marked deprecated, removal PR ready

---

### Phase 3: Validation & Cutover (Week 12-14)
**Goal**: Full cutover, legacy removal, stabilization — **Simple Stack = Simpler Validation**

| Task | Owner | Deliverable | Exit Criteria |
|------|-------|-------------|---------------|
| **3.1** Full test suite (unit + integration) | Dev/QA | `npm test -- --coverage` | > 80% coverage, 0 failures |
| **3.2** Load test (k6/autocannon) | DevOps | `PERF_COMPARISON.json` | p95 < 200ms, 1000 RPS+ |
| **3.3** Security audit (npm audit, SAST) | Dev | `npm audit`, `node --check` | 0 critical/high, no `--check` errors |
| **3.4** SQLite backup/restore drill | DevOps | `BACKUP_RESTORE.md` | Restore < 1 min, data integrity |
| **3.5** Legacy code removal | Dev | PR removing old code | 0 references to legacy |
| **3.6** Runbook: deploy, migrate, rollback | DevOps | `RUNBOOK.md` | New dev can follow in < 30 min |
| **3.7** Team knowledge transfer | Tech Lead | Live demo + Q&A | All devs run dev/prod locally |
| **3.8** Retrospective | All | `RETRO.md` | Lessons learned, process improvements |

> **Gate 3 → Done**: Production stable 2 weeks, all metrics green, team confident.

---

## ⚠️ Risk Register & Mitigation (Updated for Simple Stack)

| Risk | Likelihood | Impact | Mitigation | Contingency |
|------|------------|--------|------------|-------------|
| **Scope creep during migration** | High | High | Strict phase gates, no new features during reeng | Freeze scope per phase |
| **Data migration errors (SQLite)** | Medium | Critical | Dual-write + comparison, idempotent scripts, `.bak` before migrate | Point-in-time file copy restore |
| **Performance regression** | Low | Medium | Continuous benchmarking in CI (autocannon) | Feature flag instant rollback |
| **Team knowledge gap (Vanilla JS, native test)** | Low | Low | Pair programming, 1-day spike, native APIs = less to learn | Extend Phase 1 by 1 week |
| **Third-party integration breakage** | Low | High | Contract tests, mock servers (MSW) | Adapter pattern isolates |
| **SQLite locking/contention at scale** | Low | Medium | WAL mode, connection pooling, read replicas later | Migrate to PostgreSQL when needed |
| **Dependency on key person** | Medium | High | Documentation, pairing, bus factor ≥ 2 | Cross-training |
| **Vanilla JS maintenance at scale** | Medium | Medium | Component pattern, shared utils, migrate to framework if needed | Document "when to add framework" criteria |
| **No TypeScript = refactoring fear** | Medium | Medium | JSDoc + Zod schemas + IDE inference, strict ESLint | Adopt TS later if pain > cost |

---

## 💰 Cost-Benefit Analysis (Business Case) — **Lower Cost, Faster Delivery**

### Investment (Estimated) — *Simpler Stack = Less Effort*
| Category | Cost (Person-Weeks) | Rate/Week | Total |
|----------|---------------------|-----------|-------|
| Engineering (2 devs × 10 wks) | 20 | $[rate] | $[amount] |
| DevOps (1 × 4 wks) | 4 | $[rate] | $[amount] |
| QA (1 × 3 wks) | 3 | $[rate] | $[amount] |
| PM/Coordination | 2 | $[rate] | $[amount] |
| **Infrastructure (CI only, no K8s/monitoring stack)** | — | — | **$0-500/mo** |
| **Training/Spikes** | — | — | **Minimal (native APIs)** |
| **Buffer (15%)** | — | — | $[amount] |
| **TOTAL** | **29 pw** | — | **$[TOTAL ≈ 50% of original]** |

### Expected Returns (Annual)
| Benefit | Calculation | Annual Value |
|---------|-------------|--------------|
| **Developer velocity ↑ 40%** | 2 FTE × 40% × $rate × 52 wks | $[amount] |
| **Bug reduction 60%** | Simpler codebase, native test runner | $[amount] |
| **Faster onboarding** | New dev productive in **2 days** (no build, no TS) | $[amount] |
| **Infrastructure cost ↓ 80%** | Single Node process + SQLite file, no Redis/DB server | $[amount] |
| **Security incident avoidance** | Fewer deps = smaller attack surface | — |
| **TOTAL ANNUAL** | | **$[TOTAL]** |

> **Payback Period**: ~**2-3 months** (vs 6-9 months)  
> **3-Year NPV**: **Higher** due to lower ongoing maintenance cost  
> **Break-even**: Sprint 3-4 (Phase 1 complete = usable modern foundation)

---

## ✅ Success Criteria (Definition of Done) — **Simple Stack Metrics**

### Technical Metrics
| Metric | Baseline | Target | Measurement |
|--------|----------|--------|-------------|
| **Build time (CI)** | [min] | **< 30 sec** (no build, just test+lint) | GitHub Actions |
| **Test coverage** | [%] | **> 80%** (critical > 95%) | `c8` / native coverage |
| **Deploy frequency** | [/mo] | **Daily / on-demand** | Deploy logs |
| **Change failure rate** | [%] | **< 10%** | Incident tracking |
| **MTTR** | [hrs] | **< 15 min** (simpler stack = faster debug) | Incident logs |
| **API p95 latency** | [ms] | **< 100 ms** (Fastify + SQLite) | autocannon / k6 |
| **Bundle size (FE)** | [kB] | **< 50 kB gzipped** (Vanilla, no framework) | `gzip-size` |
| **Node process memory** | [MB] | **< 100 MB** | `process.memoryUsage()` |
| **Cold start** | [ms] | **< 500 ms** | `time node index.js` |

### Quality Gates (Per Phase)
- **Phase 0**: Discovery report signed off by Tech Lead + PM
- **Phase 1**: `npm run lint && npm test -- --coverage` green, team runs `npm run dev` productively
- **Phase 2**: Each module > 80% coverage, contract tests passing, feature flag 100% no regression
- **Phase 3**: Load test passes (1000 RPS), `npm audit` clean, legacy code **0%** (fully removed)

### Business Metrics
- [ ] Zero critical security vulnerabilities
- [ ] **Onboarding time for new dev < 2 days** (clone → `npm i` → `npm run dev` → coding)
- [ ] Feature lead time reduced by **≥ 50%** (no build, no TS, simpler mental model)
- [ ] Production incidents reduced by **≥ 60%** (fewer moving parts)
- [ ] **Infrastructure cost < $20/mo** (single VM, SQLite file, no managed services)

---

## 📎 Appendices

### Appendix A: Discovery Tools & Commands (Node + Vanilla + SQLite)
```bash
# Code stats
npx cloc . --exclude-dir=node_modules,dist,build,public
npx tokei .

# Dependency audit
npm audit --audit-level=high
npx depcheck  # unused deps

# Complexity
npx complexity-report --dir src

# JSDoc + TypeCheck (via TypeScript compiler check only)
npx tsc --noEmit --checkJs --allowJs --target ES2022 --module NodeNext --moduleResolution NodeNext

# Test coverage baseline (native)
npm test -- --coverage --experimental-test-coverage

# SQLite analysis
sqlite3 data/app.db ".schema"
sqlite3 data/app.db "ANALYZE;"

# Bundle size (if using esbuild for backend)
npx esbuild src/index.js --bundle --platform=node --outfile=dist/index.js --analyze
```

### Appendix B: Migration Patterns Reference (Simple Stack)
- **Strangler Fig**: <https://martinfowler.com/bliki/StranglerFigApplication.html>
- **Branch by Abstraction**: <https://martinfowler.com/bliki/BranchByAbstraction.html>
- **Parallel Run / Shadow Traffic**: Run old + new, compare outputs
- **Feature Flags**: Simple env-based (`process.env.FEATURE_X`) or `src/lib/flags.js`
- **SQLite Migration**: <https://github.com/nalgeon/sqldef> or custom `migrations/` folder
- **Vanilla JS Module Pattern**: <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- **Node Native Test Runner**: <https://nodejs.org/docs/latest/api/test.html>

### Appendix C: Team Capacity Planning (Lean Team)
| Person | Phase 0 | Phase 1 | Phase 2 | Phase 3 | Total Weeks |
|--------|---------|---------|---------|---------|-------------|
| Tech Lead / Dev 1 | 1.0 | 1.0 | 1.0 | 0.5 | 3.5 |
| Dev 2 | 0.5 | 1.0 | 1.0 | 0.5 | 3.0 |
| DevOps (part-time) | 0.5 | 0.5 | 0.5 | 0.5 | 2.0 |
| QA (part-time) | 0.5 | 0.5 | 0.5 | 1.0 | 2.5 |
| **Total Person-Weeks** | **2.5** | **3.0** | **3.0** | **2.5** | **~11 pw** |

---

## 📦 Appendix D: Target `package.json` Scripts & Structure

### `package.json` (Root — npm Workspaces)
```json
{
  "name": "myapp",
  "version": "1.0.0",
  "type": "module",
  "private": true,
  "workspaces": [
    "packages/*"
  ],
  "scripts": {
    "dev": "concurrently \"npm:dev:server\" \"npm:dev:assets\"",
    "dev:server": "node --watch --env-file=.env src/server.js",
    "dev:assets": "npx serve public -p 3000 -s",
    "start": "node --env-file=.env src/server.js",
    "test": "node --test --experimental-test-coverage test/**/*.test.js",
    "test:watch": "node --watch --test test/**/*.test.js",
    "lint": "eslint . --cache",
    "lint:fix": "npm run lint -- --fix",
    "db:migrate": "node src/db/migrate.js",
    "db:seed": "node src/db/seed.js",
    "db:studio": "npx @sqlite.org/sqlite3-cli data/app.db",
    "docs": "node scripts/generate-openapi.js",
    "docs:serve": "npx @scalar/cli serve openapi.json",
    "build": "npm run lint && npm test && npm run build:server",
    "build:server": "esbuild src/server.js --bundle --platform=node --outfile=dist/server.js --external:better-sqlite3",
    "deploy": "npm run build && rsync -avz dist/ user@server:/app/ && ssh user@server 'cd /app && npm ci --production && pm2 restart ecosystem.config.js'"
  },
  "devDependencies": {
    "concurrently": "^8.2.0",
    "esbuild": "^0.21.0",
    "eslint": "^8.57.0",
    "serve": "^14.2.0",
    "@scalar/cli": "^1.0.0"
  },
  "dependencies": {
    "fastify": "^4.28.0",
    "better-sqlite3": "^9.4.0",
    "kysely": "^0.27.0",
    "zod": "^3.23.0",
    "pino": "^9.0.0",
    "pino-pretty": "^11.0.0",
    "bcrypt": "^5.1.0",
    "jsonwebtoken": "^9.0.0",
    "c8": "^10.0.0"
  },
  "engines": { "node": ">=22.0.0" }
}
```

### Project Structure (Target)
```
myapp/
├── package.json              # Root workspace
├── .env.example              # Template env vars
├── .eslintrc.json            # ESLint flat config
├── .github/workflows/ci.yml  # CI pipeline
├── data/                     # SQLite files (gitignored)
│   └── app.db
├── public/                   # Static assets (served as-is)
│   ├── index.html
│   ├── assets/
│   │   ├── js/
│   │   │   ├── app.js
│   │   │   ├── api.js        # Fetch wrapper + Zod via JSDoc
│   │   │   ├── auth.js
│   │   │   └── components/
│   │   └── css/style.css
│   └── favicon.ico
├── src/
│   ├── server.js             # Entry point
│   ├── config/               # Env validation (Zod)
│   ├── lib/
│   │   ├── logger.js         # Pino setup
│   │   ├── flags.js          # Feature flags
│   │   └── utils.js          # Helpers
│   ├── db/
│   │   ├── client.js         # Kysely + better-sqlite3
│   │   ├── schema.sql        # DDL
│   │   ├── migrate.js        # Migration runner
│   │   └── seed.js           # Dev seed data
│   ├── schemas/              # Shared Zod schemas (BE + FE via JSDoc)
│   │   ├── auth.js
│   │   ├── user.js
│   │   └── core.js
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── routes.js
│   │   │   ├── service.js
│   │   │   └── auth.test.js
│   │   ├── users/
│   │   ├── core/
│   │   └── integrations/
│   └── plugins/              # Fastify plugins (auth, rate-limit, etc.)
├── test/
│   ├── setup.js              # Global test setup
│   ├── fixtures/
│   └── integration/
└── scripts/
    └── generate-openapi.js   # Zod → OpenAPI 3.1
```

### Key npm Workflows
| Command | Purpose |
|---------|---------|
| `npm run dev` | Start backend (watch) + frontend static server |
| `npm test` | Run all tests with coverage (native) |
| `npm run db:migrate` | Apply pending SQLite migrations |
| `npm run docs` | Generate OpenAPI from Zod, serve with Scalar UI |
| `npm run build` | Lint + Test + Bundle server (esbuild) |
| `npm run deploy` | Build + rsync + pm2 restart (simple VPS deploy) |

---

## 📝 Approval & Sign-Off

| Role | Name | Signature | Date | Comments |
|------|------|-----------|------|----------|
| **Tech Lead** | | | | |
| **Engineering Manager** | | | | |
| **Product Manager** | | | | |
| **CTO / VP Engineering** | | | | |

---

> **Document Control**  
> This document lives in `docs/reengineering/CODEBASE_REENGINEERING_ASSESSMENT.md`  
> Changes tracked via Git. Major revisions require re-approval.  
> Next review: [Date + 2 weeks from approval]