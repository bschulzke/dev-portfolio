/**
 * Placeholders for facts that only Ben can supply (TODO(Ben) items in CLAUDE.md).
 *
 * A field typed `Pending<T>` holds either the real value or a `Todo`. Pages must
 * render a pending field only after checking it with `isFilled` / `filled`, so a
 * placeholder never reaches a visitor. If one leaks, its rendered text contains
 * `__todo__`, which `npm run check:dist` rejects in the built HTML.
 */
export interface Todo {
  readonly __todo__: string
}

export type Pending<T> = T | Todo

export function todo(note: string): Todo {
  return { __todo__: note }
}

export function isTodo(value: unknown): value is Todo {
  return typeof value === 'object' && value !== null && '__todo__' in value
}

export function isFilled<T>(value: Pending<T> | undefined): value is T {
  return value !== undefined && !isTodo(value)
}

/** The value if it has been filled in, otherwise `undefined`. */
export function filled<T>(value: Pending<T> | undefined): T | undefined {
  return isFilled(value) ? value : undefined
}

/** Only the filled-in entries of a list that may contain placeholders. */
export function filledItems<T>(values: readonly Pending<T>[]): T[] {
  return values.filter((v): v is T => isFilled(v))
}

export interface TodoEntry {
  path: string
  note: string
}

/** Every placeholder inside a data structure, with its property path. */
export function collectTodos(value: unknown, path = ''): TodoEntry[] {
  if (isTodo(value)) return [{ path, note: value.__todo__ }]
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => collectTodos(item, `${path}[${i}]`))
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) =>
      collectTodos(item, path ? `${path}.${key}` : key),
    )
  }
  return []
}
