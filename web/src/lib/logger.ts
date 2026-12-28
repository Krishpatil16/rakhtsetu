export interface RecordedError {
  at: string;
  context: string;
  message: string;
}

const MAX_ERRORS = 50;
const buffer: RecordedError[] = [];

/**
 * Lightweight zero-dependency client error ring buffer.
 * Keeps the last 50 non-fatal errors accessible via `window.__rakhtsetuErrors`
 * without leaking sensitive PII or crashing user flows.
 */
export function reportError(context: string, err: unknown): void {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  // Redact phone-like 10+ digit sequences defensively
  const safeMsg = raw.replace(/\b\d{10,13}\b/g, "[redacted]").slice(0, 240);
  const entry: RecordedError = {
    at: new Date().toISOString(),
    context: context.slice(0, 80),
    message: safeMsg,
  };
  buffer.push(entry);
  if (buffer.length > MAX_ERRORS) buffer.shift();
  if (typeof window !== "undefined") {
    (window as unknown as { __rakhtsetuErrors?: RecordedError[] }).__rakhtsetuErrors = [...buffer];
  }
  if (import.meta.env?.DEV) {
    console.warn(`[Rakhtsetu:${entry.context}]`, entry.message);
  }
}

export function getRecordedErrors(): RecordedError[] {
  return [...buffer];
}
