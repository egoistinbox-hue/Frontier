import wasmUrl from "../assets/marine.wasm?url";
import GrowthWorker from "./growth.worker?worker&inline";
import { MarineModule, type GrowthSettings, type SpeciesEntry, type Specimen } from "./growth";

async function readModuleBytes(): Promise<ArrayBuffer> {
  if (wasmUrl.startsWith("data:")) {
    const binary = atob(wasmUrl.slice(wasmUrl.indexOf(",") + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  return (await fetch(wasmUrl)).arrayBuffer();
}

type Waiting = { resolve: (result: never) => void; reject: (reason: Error) => void };

/** Grows specimens in a worker. Falls back to the page itself where workers are blocked. */
export class GrowthClient {
  private worker?: Worker;
  private local?: MarineModule;
  private ticket = 0;
  private readonly waiting = new Map<number, Waiting>();

  async load(): Promise<SpeciesEntry[]> {
    const bytes = await readModuleBytes();
    try {
      this.worker = new GrowthWorker();
      this.worker.onmessage = (event: MessageEvent<{ ticket: number; result?: never; error?: string }>) => {
        const entry = this.waiting.get(event.data.ticket);
        this.waiting.delete(event.data.ticket);
        if (event.data.error) entry?.reject(new Error(event.data.error));
        else entry?.resolve(event.data.result as never);
      };
      return await Promise.race([
        this.ask<SpeciesEntry[]>({ kind: "load", bytes }),
        new Promise<never>((_, reject) => {
          this.worker!.onerror = () => reject(new Error("worker blocked"));
          setTimeout(() => reject(new Error("worker silent")), 12000);
        }),
      ]);
    } catch {
      this.worker?.terminate();
      this.worker = undefined;
      this.local = await MarineModule.load(await readModuleBytes());
      return this.local.readRegister();
    }
  }

  async grow(species: number, settings: GrowthSettings): Promise<Specimen> {
    if (this.local) return this.local.grow(species, settings);
    return this.ask<Specimen>({ kind: "grow", species, settings });
  }

  dispose() {
    this.worker?.terminate();
    this.waiting.clear();
  }

  private ask<Result>(request: Record<string, unknown>): Promise<Result> {
    const ticket = ++this.ticket;
    return new Promise<Result>((resolve, reject) => {
      this.waiting.set(ticket, { resolve: resolve as (result: never) => void, reject });
      this.worker!.postMessage({ ticket, ...request });
    });
  }
}
