/** Lo que se usa de D1. El binding real cumple con esta forma, y el de las pruebas también. */
export interface SentenciaD1 {
  bind(...valores: unknown[]): SentenciaD1;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface BaseD1 {
  prepare(sql: string): SentenciaD1;
  batch(sentencias: SentenciaD1[]): Promise<{ results: unknown[] }[]>;
}
