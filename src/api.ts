export type Invoke = <T = unknown>(action: string, payload?: unknown) => Promise<T>;

export const invoke: Invoke = (action, payload) =>
  window.api.invoke(action, payload);
