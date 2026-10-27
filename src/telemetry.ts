import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";

const traceExporter = new OTLPTraceExporter({
  // The SDK also reads OTEL_EXPORTER_OTLP_ENDPOINT itself, but note the
  // difference: the env var is the *base* URL (…:4318) and the SDK appends
  // /v1/traces. Set explicitly here so the two conventions can't disagree.
  url:
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
    "http://localhost:4318/v1/traces",
});

export const otelSDK = new NodeSDK({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: "content-publishing-api",
    [ATTR_SERVICE_VERSION]: process.env.npm_package_version ?? "0.0.0",
    "deployment.environment.name": process.env.NODE_ENV ?? "development",
  }),
  traceExporter,
  instrumentations: [
    getNodeAutoInstrumentations({
      // Every fs call would become a span. Enormous volume, near-zero value.
      "@opentelemetry/instrumentation-fs": { enabled: false },
      "@opentelemetry/instrumentation-http": {
        ignoreIncomingRequestHook: (req) =>
          req.url === "/health" || req.url === "/favicon.ico",
      },
    }),
  ],
});

// Started at MODULE EVALUATION time, not from main.ts's body.
// ESM evaluates imports in order before running any body statement, so as long
// as `import "./telemetry"` is the first import in main.ts, this runs before
// express/@nestjs/core are loaded — which is what lets the instrumentation
// hooks patch them on the way in.
otelSDK.start();

const shutdown = (signal: string) => () => {
  otelSDK
    .shutdown()
    .then(() => console.log(`OTel SDK terminated on ${signal}`))
    .catch((error) => console.error("Error terminating OTel SDK", error))
    .finally(() => process.exit(0));
};

process.on("SIGTERM", shutdown("SIGTERM"));
process.on("SIGINT", shutdown("SIGINT"));
