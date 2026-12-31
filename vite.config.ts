import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Tells the browser what the published page may load and where it may send data: its own
// files and the Supabase project, nothing else. If a bad script ever reached the page, it
// could not load more code from elsewhere or send a player's session to another server.
// Only the built site carries it; the development server needs inline scripts to reload.
// The host cannot send headers, so it travels as a meta tag, which cannot forbid framing.
function contentSecurityPolicy(): Plugin {
  let supabaseOrigin = '';
  return {
    name: 'content-security-policy',
    apply: 'build',
    configResolved(config) {
      const url = loadEnv(config.mode, config.envDir || process.cwd(), 'VITE_').VITE_SUPABASE_URL;
      supabaseOrigin = url ? new URL(url).origin : '';
    },
    transformIndexHtml() {
      const policy = [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        // React sets positions and colours through style attributes.
        "style-src-attr 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        `connect-src 'self' ${supabaseOrigin}`.trim(),
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; ');
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  // Relative asset paths, so the build works from any host or sub-path.
  base: './',
  plugins: [react(), contentSecurityPolicy()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Unit tests always use the browser-only backend, even when .env.local points the
    // app at a real Supabase project. They must never sign players up there.
    // The PIN lets them switch teacher mode on.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_TEACHER_PIN: '2468' },
  },
});
