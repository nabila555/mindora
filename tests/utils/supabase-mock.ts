/**
 * A stand-in for the Supabase client's query builder in unit tests.
 *
 * Every builder method (select, eq, insert, …) is recorded and returns the
 * builder, which resolves to the next queued result for that table when
 * awaited. One queued result is reused for every later query on the table.
 */

export type QueryResult = { data: unknown; error: unknown };
export type QueryCall = { table: string; method: string; args: unknown[] };

export function mockSupabase(results: Record<string, QueryResult | QueryResult[]> = {}) {
  const calls: QueryCall[] = [];
  const queues = new Map<string, QueryResult[]>(
    Object.entries(results).map(([table, value]) => [
      table,
      Array.isArray(value) ? [...value] : [value],
    ]),
  );

  function next(table: string): QueryResult {
    const queue = queues.get(table);
    if (!queue || queue.length === 0) return { data: null, error: null };
    return queue.length > 1 ? queue.shift()! : queue[0]!;
  }

  function builder(table: string): unknown {
    const proxy: unknown = new Proxy(
      {},
      {
        get(_target, property) {
          if (property === "then") {
            const result = next(table);
            return (
              resolve: (value: QueryResult) => unknown,
              reject: (reason: unknown) => unknown,
            ) => Promise.resolve(result).then(resolve, reject);
          }
          return (...args: unknown[]) => {
            calls.push({ table, method: String(property), args });
            return proxy;
          };
        },
      },
    );
    return proxy;
  }

  const client = {
    from: (table: string) => builder(table),
    /** Recorded under the table name `rpc:<function>`, method `rpc`. */
    rpc: (fn: string, args?: unknown) => {
      const table = `rpc:${fn}`;
      calls.push({ table, method: "rpc", args: [args] });
      return builder(table);
    },
  };

  /** Calls of one method on one table, e.g. `called("notes", "insert")`. */
  const called = (table: string, method: string) =>
    calls.filter((call) => call.table === table && call.method === method).map((call) => call.args);

  return { client, calls, called };
}
