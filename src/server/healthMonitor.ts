/**
 * Lightweight in-memory server health & error counter (no secrets or PII stored).
 */
export interface ServerErrorRecord {
  route: string;
  status: number;
  message: string;
  at: string;
}

const startedAtMs = Date.now();
let totalRequests = 0;
let totalErrors = 0;
const recentErrors: ServerErrorRecord[] = [];
const MAX_RECENT_ERRORS = 20;

export function recordApiRequest(): void {
  totalRequests += 1;
}

export function recordServerError(route: string, status: number, message: string): void {
  totalErrors += 1;
  recentErrors.unshift({
    route: String(route || 'unknown').slice(0, 120),
    status: Number.isFinite(status) ? status : 500,
    message: String(message || 'Unexpected error').slice(0, 180),
    at: new Date().toISOString(),
  });
  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.length = MAX_RECENT_ERRORS;
  }
}

export function getHealthMetrics() {
  const uptimeSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
  return {
    uptimeSeconds,
    totalRequests,
    totalErrors,
    errorRatePct: totalRequests > 0 ? Number(((totalErrors / totalRequests) * 100).toFixed(2)) : 0,
    lastErrorAt: recentErrors[0]?.at || null,
  };
}
