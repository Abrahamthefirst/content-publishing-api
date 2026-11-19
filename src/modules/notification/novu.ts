import { createRequire } from "node:module";

type NovuNest = typeof import("@novu/framework/nest");

// @novu/framework 2.13.2's ESM Nest build imports "@nestjs/common/constants"
// without a file extension, which Node's ESM loader rejects at startup. Load the
// CommonJS build instead. `workflow` comes from the same build so the workflows
// and NovuModule share one copy of the framework. Revisit when upgrading Novu.
const novu = createRequire(import.meta.url)("@novu/framework/nest") as NovuNest;

export const { NovuModule, workflow } = novu;
