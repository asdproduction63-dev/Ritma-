import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

/** Berlaku untuk postgres.js (produksi) maupun PGlite (pengembangan dan tes). */
export type Database = PgDatabase<PgQueryResultHKT, Record<string, never>>;
