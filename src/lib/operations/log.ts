type OperationalFields = {
  code?: string;
  digest?: string;
  durationMs?: number;
  scope?:
    | 'auth'
    | 'invitation'
    | 'upload'
    | 'processing'
    | 'vote'
    | 'health'
    | 'render';
};

// Do not accept Error objects, request URLs, headers, email addresses, or keys.
export function operationalRecord(
  event: string,
  fields: OperationalFields = {},
) {
  const record: Record<string, string | number> = {
    timestamp: new Date().toISOString(),
    event: /^[a-z_]{1,64}$/.test(event) ? event : 'invalid_event',
  };
  for (const key of ['code', 'digest', 'scope'] as const) {
    const value = fields[key];
    if (value && /^[a-zA-Z0-9_-]{1,80}$/.test(value)) record[key] = value;
  }
  if (Number.isFinite(fields.durationMs)) {
    record.durationMs = Math.max(0, Math.round(fields.durationMs!));
  }
  return record;
}

export function logOperationalEvent(event: string, fields?: OperationalFields) {
  console.error(JSON.stringify(operationalRecord(event, fields)));
}
