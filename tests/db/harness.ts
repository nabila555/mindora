import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { PGlite, type Transaction } from "@electric-sql/pglite";

const root = join(import.meta.dirname, "..", "..");
const migrationsDir = join(root, "supabase", "migrations");

/** All migrations in the order Supabase applies them (by filename timestamp). */
export function readMigrations(): { name: string; sql: string }[] {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(migrationsDir, name), "utf8") }));
}

export type TestDb = {
  db: PGlite;
  /** Creates an auth user (as Supabase Auth would), firing the sign-up trigger. */
  createUser: (email: string, metadata?: Record<string, unknown>) => Promise<string>;
  /** Runs `fn` as a signed-in user, the way PostgREST does, then rolls back. */
  asUser: <T>(userId: string, fn: (tx: Transaction) => Promise<T>) => Promise<T>;
  /** Runs `fn` as a signed-out visitor, then rolls back. */
  asAnon: <T>(fn: (tx: Transaction) => Promise<T>) => Promise<T>;
  /** Runs `fn` as a signed-in user and keeps the changes. */
  asUserCommit: <T>(userId: string, fn: (tx: Transaction) => Promise<T>) => Promise<T>;
};

class Rollback extends Error {
  constructor(public readonly value: unknown) {
    super("rollback");
  }
}

async function inRole<T>(
  db: PGlite,
  role: "anon" | "authenticated",
  claims: Record<string, unknown>,
  fn: (tx: Transaction) => Promise<T>,
  commit: boolean,
): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      await tx.exec(`set local role ${role}`);
      const value = await fn(tx);
      if (!commit) throw new Rollback(value);
      return value;
    });
  } catch (error) {
    if (error instanceof Rollback) return error.value as T;
    throw error;
  }
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite();
  await db.exec(readFileSync(join(import.meta.dirname, "supabase-stub.sql"), "utf8"));
  for (const migration of readMigrations()) {
    try {
      await db.exec(migration.sql);
    } catch (error) {
      throw new Error(`Migration ${migration.name} failed: ${String(error)}`);
    }
  }

  return {
    db,
    async createUser(email, metadata = {}) {
      const result = await db.query<{ id: string }>(
        "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
        [email, JSON.stringify(metadata)],
      );
      const row = result.rows[0];
      if (!row) throw new Error("User insert returned no row");
      return row.id;
    },
    asUser: (userId, fn) =>
      inRole(db, "authenticated", { sub: userId, role: "authenticated" }, fn, false),
    asUserCommit: (userId, fn) =>
      inRole(db, "authenticated", { sub: userId, role: "authenticated" }, fn, true),
    asAnon: (fn) => inRole(db, "anon", { role: "anon" }, fn, false),
  };
}
