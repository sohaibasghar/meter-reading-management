export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error?: string; fieldErrors?: Record<string, string[]> };

export const ok = <T = void>(data?: T): ActionResult<T> => ({ ok: true, data });
export const fail = <T = void>(
  error?: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<T> => ({ ok: false, error, fieldErrors });
