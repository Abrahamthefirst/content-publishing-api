/**
 * Standalone export-path check:  pnpm otel:smoke
 *
 * Emits one parent + one child span and flushes. If these show up in Jaeger,
 * your SDK config, exporter URL and collector are all fine - so any missing
 * app spans are an instrumentation problem, not a pipeline problem. Always
 * bisect in that order.
 */
import "dotenv/config";
import { otelSDK } from "../telemetry";
import { getTracer, withSpan } from "./tracing";

const tracer = getTracer("smoke");

await withSpan(tracer, "smoke.parent", { "smoke.run": "1" }, async () => {
  await withSpan(tracer, "smoke.child", { "db.system": "postgresql" }, async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
});

// shutdown() force-flushes the BatchSpanProcessor. Without it a short-lived
// process exits before the batch timer (5s by default) ever fires, and the
// spans are silently lost - a very common "why is nothing showing up".
await otelSDK.shutdown();
console.log("flushed");
