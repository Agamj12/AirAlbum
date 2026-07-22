/// <reference types="vite/client" />

import 'react';

declare global {
  interface ImportMetaEnv {
    readonly VITE_MEDIAPIPE_WASM_URL?: string;
    readonly VITE_MEDIAPIPE_HAND_MODEL_URL?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }

  interface HTMLInputElement {
    webkitdirectory: boolean;
    directory: boolean;
  }
}

declare module 'react' {
  interface InputHTMLAttributes<T> {
    webkitdirectory?: string;
    directory?: string;
  }
}

export {};
