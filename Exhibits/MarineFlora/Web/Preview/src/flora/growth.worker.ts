import { MarineModule, type GrowthSettings } from "./growth";

type Request =
  | { ticket: number; kind: "load"; bytes: ArrayBuffer }
  | { ticket: number; kind: "grow"; species: number; settings: GrowthSettings };

let module: MarineModule | undefined;
const scope = self as unknown as { postMessage(message: unknown, transfer?: Transferable[]): void; onmessage: ((event: MessageEvent<Request>) => void) | null };

scope.onmessage = async (event) => {
  const request = event.data;
  try {
    if (request.kind === "load") {
      module = await MarineModule.load(request.bytes);
      scope.postMessage({ ticket: request.ticket, result: module.readRegister() });
      return;
    }
    if (!module) throw new Error("The growth module is not loaded");
    const grown = module.grow(request.species, request.settings);
    scope.postMessage({ ticket: request.ticket, result: grown }, [grown.positions.buffer, grown.normals.buffer, grown.pigments.buffer, grown.misc.buffer, grown.indices.buffer]);
  } catch (error) {
    scope.postMessage({ ticket: request.ticket, error: String(error) });
  }
};
