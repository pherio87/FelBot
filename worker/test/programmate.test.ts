/**
 * Attivita' programmate: il container va svegliato solo se c'e' lavoro.
 * Ogni chiamata ne azzera il timer di spegnimento, quindi una ogni 10 minuti
 * a vuoto lo terrebbe acceso per sempre.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const chiamate: unknown[] = [];
vi.mock("cloudflare:workers", () => {
  class Base { constructor(public ctx: unknown, public env: unknown) {} }
  return { DurableObject: Base, WorkerEntrypoint: Base };
});
vi.mock("@cloudflare/containers", async (originale) => ({
  ...(await originale<object>()),
  getContainer: () => ({
    fetch: async (r: Request) => { chiamate.push(await r.json()); return new Response("{}"); },
  }),
}));

import worker from "../src/index";

const OGNI_10_MINUTI = "*/10 * * * *";
const NOTTE = "30 3 * * *";

/** D1 finto: tabella kv e conteggio della coda. */
function db(kv: Record<string, string>, discovered: number) {
  return {
    prepare: (sql: string) => {
      let k = /k = '(\w+)'/.exec(sql)?.[1];
      const st = {
        bind: (v: string) => { k = v; return st; },
        first: async () => sql.includes("FROM kv") ? (k! in kv ? { v: kv[k!] } : null) : { discovered, in_lavorazione: 0 },
      };
      return st;
    },
  };
}

async function programma(cron: string, kv: Record<string, string>, discovered = 0) {
  const attese: Promise<unknown>[] = [];
  await worker.scheduled!({ cron } as any, { DB: db(kv, discovered) } as any,
    { waitUntil: (p: Promise<unknown>) => attese.push(p) } as any);
  await Promise.all(attese);
}

beforeEach(() => { chiamate.length = 0; });

describe("attivita' programmate", () => {
  const concluso = { crawler_attivo: "1", last_run_finished: "2026-12-29T10:00:00" };
  it("niente da fare: il container resta spento", async () => {
    await programma(OGNI_10_MINUTI, concluso);
    expect(chiamate).toEqual([]);
  });
  it("giro aperto → prosegue", async () => {
    await programma(OGNI_10_MINUTI, { ...concluso, giro_corrente: "{}" });
    expect(chiamate).toEqual([{ modo: "continua" }]);
  });
  it("documenti in coda → prosegue", async () => {
    await programma(OGNI_10_MINUTI, concluso, 3);
    expect(chiamate).toEqual([{ modo: "continua" }]);
  });
  it("prima indicizzazione mai conclusa → prosegue", async () => {
    await programma(OGNI_10_MINUTI, { crawler_attivo: "1" });
    expect(chiamate).toEqual([{ modo: "continua" }]);
  });
  it("il giro notturno parte sempre", async () => {
    await programma(NOTTE, concluso);
    expect(chiamate).toEqual([{ modo: "notte" }]);
  });
  it("crawler disattivato → nulla, nemmeno di notte", async () => {
    await programma(NOTTE, { last_run_finished: "x" }, 5);
    await programma(OGNI_10_MINUTI, { crawler_attivo: "0", giro_corrente: "{}" }, 5);
    expect(chiamate).toEqual([]);
  });
});
