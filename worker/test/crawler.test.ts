/**
 * Le richieste del container a http://felbot.interno devono arrivare a
 * gestisciInterno, mai a internet. Qui gira il vero ContainerProxy della
 * libreria; di finto c'e' solo il modulo "cloudflare:workers" del runtime.
 */
import { afterEach, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => {
  class Base {
    constructor(public ctx: unknown, public env: unknown) {}
  }
  return { DurableObject: Base, WorkerEntrypoint: Base };
});
vi.mock("../src/interno", () => ({
  gestisciInterno: async (req: Request) => new Response(`interno ${new URL(req.url).pathname}`),
}));

import { ContainerProxy } from "@cloudflare/containers";
import { Crawler } from "../src/crawler";

afterEach(() => vi.unstubAllGlobals());

function proxy() {
  const props = { className: Crawler.name, containerId: "x", enableInternet: true, interceptAll: false };
  return new (ContainerProxy as any)({ props }, {}) as { fetch(r: Request): Promise<Response> };
}

it("felbot.interno arriva al Worker e non esce su internet", async () => {
  const internet = vi.fn(async () => new Response("origin error", { status: 530 }));
  vi.stubGlobal("fetch", internet);
  const r = await proxy().fetch(new Request("http://felbot.interno/stato", { method: "POST" }));
  expect(internet).not.toHaveBeenCalled();
  expect(r.status).toBe(200);
  expect(await r.text()).toBe("interno /stato");
});
