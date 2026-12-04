/// <reference types="vite/client" />

import type { Invoke } from './api';

declare global {
  interface Window {
    api: { invoke: Invoke };
  }
}

export {};
