/**
 * Why an AI call produced no usable result. AI features are optional, so
 * callers catch AiError and degrade (skip the suggestion, retry later) rather
 * than failing the user's request.
 */
export type AiErrorReason =
  /** No API key configured, network failure, rate limit, or provider outage. Worth retrying later. */
  | "unavailable"
  /** The model declined the request on safety grounds. Retrying won't help. */
  | "refused"
  /** Output hit maxTokens before finishing. Raise maxTokens or shorten the input. */
  | "truncated"
  /** Output didn't match the requested schema. */
  | "invalid_output"
  /** The request itself was rejected (bad parameters, input too large). A bug, not an outage. */
  | "bad_request";

export class AiError extends Error {
  constructor(
    readonly reason: AiErrorReason,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "AiError";
  }

  /** True when the same call may succeed later. */
  get retryable(): boolean {
    return this.reason === "unavailable";
  }
}
