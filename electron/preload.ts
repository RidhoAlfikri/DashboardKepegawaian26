import { contextBridge, ipcRenderer } from 'electron';

const api = {
  invoke: <T = unknown>(action: string, payload?: unknown): Promise<T> =>
    ipcRenderer.invoke('app:invoke', action, payload) as Promise<T>,
};

contextBridge.exposeInMainWorld('api', api);

export type TukinApi = typeof api;
