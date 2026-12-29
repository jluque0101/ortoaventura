/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. With this and the key set, the game uses the database. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase publishable key. Public by design: access is decided in the database. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Domain of the placeholder address behind each username. Defaults to players.ortoaventura.invalid. */
  readonly VITE_USERNAME_DOMAIN?: string;
  /** Browser-only mode: PIN that unlocks teacher mode. Leave unset to disable teacher mode. */
  readonly VITE_TEACHER_PIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
