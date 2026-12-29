import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { Base, Consulta } from "../servicio";

const DE = new URL("../migraciones/", import.meta.url),
  SQL = readdirSync(DE)
    .sort()
    .map((f) => readFileSync(new URL(f, DE), "utf8"))
    .join("\n");
interface Lista extends Consulta {
  corre(): { results: unknown[] };
}
/** Una D1 de mentira sobre SQLite de verdad: las mismas tablas, los mismos CHECK y la tanda en una sola transacción. */
export function baseDePrueba(): Base & { db: DatabaseSync; cuenta: { consultas: number } } {
  const db = new DatabaseSync(":memory:"),
    cuenta = { consultas: 0 };
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(SQL);
  const prepara = (sql: string, x: SQLInputValue[] = []): Lista => ({
    bind: (...y: unknown[]) => prepara(sql, y as SQLInputValue[]),
    corre: () => {
      cuenta.consultas++;
      return { results: db.prepare(sql).all(...x) };
    },
    all: async <T>() => prepara(sql, x).corre() as { results: T[] },
    first: async <T>() => (prepara(sql, x).corre().results[0] as T | undefined) ?? null,
  });
  return {
    db,
    cuenta,
    prepare: (sql) => prepara(sql),
    async batch(C) {
      db.exec("BEGIN");
      try {
        const r = (C as Lista[]).map((c) => c.corre());
        db.exec("COMMIT");
        return r;
      } catch (x) {
        db.exec("ROLLBACK");
        throw x;
      }
    },
  };
}
