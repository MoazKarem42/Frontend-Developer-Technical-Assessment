export const SESSION_COOKIE_NAME = 'ops_session';

const DEV_SESSION_SECRET_FALLBACK = 'serviceops-local-dev-session-secret-change-in-prod';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return fallback;
}

export const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || DEV_SESSION_SECRET_FALLBACK;
export const SESSION_TTL_SECONDS = parsePositiveInt(process.env.SESSION_TTL_SECONDS, 1800);
export const SESSION_COOKIE_SECURE = parseBoolean(process.env.SESSION_COOKIE_SECURE, false);
export const STALE_LOCATION_THRESHOLD_MS = parsePositiveInt(
  process.env.STALE_LOCATION_THRESHOLD_MS,
  20_000,
);
