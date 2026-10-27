import { trace, SpanStatusCode, type Span, type Tracer } from "@opentelemetry/api";

/**
 * A tracer is just a named factory for spans. The name shows up as
 * `otel.library.name` on every span it creates, so you can tell "this span came
 * from our code" apart from "this span came from the pg instrumentation".
 *
 * Convention: one tracer per module/component, not one per file or one global.
 */
export const getTracer = (name: string): Tracer =>
  trace.getTracer(`content-publishing-api.${name}`);

/**
 * Wraps the boilerplate every manually-instrumented function needs:
 *  - startActiveSpan, so child spans (including auto-instrumented pg spans)
 *    parent themselves correctly
 *  - record the exception + set ERROR status on throw
 *  - end() in finally, because an un-ended span is never exported
 *
 * Note we DON'T swallow the error - telemetry must never change behaviour.
 */
export async function withSpan<T>(
  tracer: Tracer,
  name: string,
  attributes: Record<string, string | number | boolean>,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await fn(span);
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      span.end();
    }
  });
}
