import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      // Logs GoTrue's internal state (session detection, code exchange, etc.)
      // to the console - very noisy, dev-only.
      debug: import.meta.env.DEV,
    },
  },
)
