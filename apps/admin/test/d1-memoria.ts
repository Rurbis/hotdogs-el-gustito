/**
 * D1 de prueba sobre node:sqlite (el mismo motor que D1), con la migración real y el seed.
 * Imita lo que usa el panel: prepare → bind → first / all / run, y batch como transacción.
 * D1 convierte true/false a 1/0 al guardar; node:sqlite no, así que aquí se rechazan para que
 * el código siempre los convierta antes, igual que en producción.
 */
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { seedData } from '../../../db/seed/data.ts';
import { buildSeedSql } from '../../../db/seed/sql.ts';

const MIGRACION = readFileSync(new URL('../../../db/migrations/0001_init.sql', import.meta.url), 'utf8');
const SEED = buildSeedSql(seedData, () => ({ contentType: 'image/webp', bytes: 1000 }));

class Sentencia {
  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
    private readonly valores: SQLInputValue[] = [],
  ) {}

  bind(...valores: unknown[]): Sentencia {
    for (const valor of valores) {
      if (typeof valor === 'boolean' || valor === undefined) {
        throw new TypeError(`Valor que D1 no guarda igual: ${String(valor)} en «${this.sql}»`);
      }
    }
    return new Sentencia(this.db, this.sql, valores as SQLInputValue[]);
  }

  first<T>(): Promise<T | null> {
    return Promise.resolve((this.db.prepare(this.sql).get(...this.valores) as T | undefined) ?? null);
  }

  all<T>(): Promise<{ results: T[] }> {
    return Promise.resolve({ results: this.db.prepare(this.sql).all(...this.valores) as T[] });
  }

  run(): Promise<{ results: never[] }> {
    this.db.prepare(this.sql).run(...this.valores);
    return Promise.resolve({ results: [] });
  }

  /** Para batch: las consultas devuelven filas y las escrituras nada. */
  ejecutar(): { results: unknown[] } {
    const devuelveFilas = /^\s*select\b|\breturning\b/i.test(this.sql);
    if (devuelveFilas) return { results: this.db.prepare(this.sql).all(...this.valores) };
    this.db.prepare(this.sql).run(...this.valores);
    return { results: [] };
  }
}

export function d1EnMemoria() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(MIGRACION);
  sqlite.exec(SEED);

  const d1 = {
    prepare: (sql: string) => new Sentencia(sqlite, sql),
    batch: <T = unknown>(sentencias: Sentencia[]): Promise<{ results: T[] }[]> => {
      sqlite.exec('BEGIN');
      try {
        const resultados = sentencias.map((sentencia) => sentencia.ejecutar() as { results: T[] });
        sqlite.exec('COMMIT');
        return Promise.resolve(resultados);
      } catch (error) {
        sqlite.exec('ROLLBACK');
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
    },
  };
  return { sqlite, d1 };
}
