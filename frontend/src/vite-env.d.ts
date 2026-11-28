/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** "true" shows an email + password sign-in (the local Docker stack has no Google). */
  readonly VITE_LOCAL_AUTH?: string
  /** "true" pins "my location" to Place Riel instead of asking the browser. */
  readonly VITE_TESTING_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
