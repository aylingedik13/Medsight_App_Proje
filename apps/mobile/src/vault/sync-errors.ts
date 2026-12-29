export class NotesSyncError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(status === 401 ? 'Oturum doğrulanamadı' : `Senkron başarısız (${status})`);
    this.name = status === 401 ? 'SessionAuthError' : 'NotesSyncError';
    this.status = status;
  }
}

export function isSessionAuthError(error: unknown): boolean {
  return error instanceof NotesSyncError && error.status === 401;
}

export function isNotesSyncError(error: unknown): boolean {
  return error instanceof NotesSyncError;
}
