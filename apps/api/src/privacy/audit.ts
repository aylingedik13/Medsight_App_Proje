export type AuditEvent = {
  id: string;
  at: number;
  actorPseudonym: string;
  action: string;
  detail: string;
};

export type AuditLog = {
  append: (event: Omit<AuditEvent, 'id' | 'at'> & { at?: number }) => AuditEvent;
  list: () => readonly AuditEvent[];
  update: (id: string, patch: Partial<AuditEvent>) => never;
  remove: (id: string) => never;
};

export class AuditMutationError extends Error {
  constructor(message = 'Denetim kaydı güncellenemez veya silinemez') {
    super(message);
    this.name = 'AuditMutationError';
  }
}

export function createMemoryAuditLog(now: () => number = Date.now): AuditLog {
  const rows: AuditEvent[] = [];
  let seq = 0;
  return {
    append(event) {
      seq += 1;
      const row: AuditEvent = Object.freeze({
        id: `aud-${seq}`,
        at: event.at ?? now(),
        actorPseudonym: event.actorPseudonym,
        action: event.action,
        detail: event.detail,
      });
      rows.push(row);
      return row;
    },
    list() {
      return rows.map((row) => ({ ...row }));
    },
    update() {
      throw new AuditMutationError();
    },
    remove() {
      throw new AuditMutationError();
    },
  };
}

export const AUDIT_APPEND_ONLY_SQL = `
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL,
  actor_pseudonym TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE OR REPLACE FUNCTION forbid_audit_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS audit_events_no_update ON audit_events;
CREATE TRIGGER audit_events_no_update
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION forbid_audit_mutation();
`;
