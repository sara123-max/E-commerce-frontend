/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the TuniShop API, e.g. http://localhost:5000/api/v1 */
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
