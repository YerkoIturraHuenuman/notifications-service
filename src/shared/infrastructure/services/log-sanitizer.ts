import { BODY_LIMIT, REDACTED, SENSITIVE_KEYS, TRUNCATED_SUFFIX } from '../constants/http-logging.constants';

export function redact(value: unknown, extraKeys: string[] = []): unknown {
  if (Array.isArray(value)) return value.map((item) => redact(item, extraKeys));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, inner]) => [
        key,
        SENSITIVE_KEYS.includes(key.toLowerCase()) || extraKeys.includes(key.toLowerCase()) ? REDACTED : redact(inner, extraKeys),
      ]),
    );
  }
  return value;
}

export function parseBody(raw: unknown): unknown {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (Buffer.isBuffer(raw)) return undefined;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function loggableBody(raw: unknown, extraKeys: string[] = []): unknown {
  const body = redact(parseBody(raw), extraKeys);
  if (body === undefined) return undefined;
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return text.length > BODY_LIMIT ? `${text.slice(0, BODY_LIMIT)}${TRUNCATED_SUFFIX}` : body;
}
