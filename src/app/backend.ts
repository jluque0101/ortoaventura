import { createClient } from '@supabase/supabase-js';

import { LocalBackend } from '../data/local/LocalBackend';
import type { Backend } from '../data/ports';
import { SupabaseBackend } from '../data/supabase/SupabaseBackend';

// The one place that decides where accounts and saved data live. With a Supabase project
// configured, that is the database; without one, this browser's storage, which is enough
// for development, tests and trying the game out.
function createBackend(): Backend {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    return new SupabaseBackend(createClient(url, key), {
      usernameDomain: import.meta.env.VITE_USERNAME_DOMAIN || undefined,
    });
  }
  return new LocalBackend({ teacherPin: import.meta.env.VITE_TEACHER_PIN });
}

export const backend: Backend = createBackend();
