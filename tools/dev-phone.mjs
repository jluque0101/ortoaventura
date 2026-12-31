// Starts the development server so that a phone or tablet on the same Wi-Fi can open it.
//
//   npm run dev:phone
//
// Two things differ from `npm run dev`:
//
// - It listens on the network, over HTTPS. A phone opens the game by this computer's
//   address, and a browser only offers what try-out mode saves passwords with
//   (`crypto.subtle`) on a secure page. Over plain http, registering fails on the phone.
//   The certificate is made here with openssl, for this computer's addresses, so the
//   phone shows a warning the first time and has to be told to continue.
// - It always runs in try-out mode: the two Supabase values are blanked, so nothing a
//   phone does reaches a real project, whatever `.env.local` says.
//
// While it runs, anyone on the same network can open the game. Stop it with Ctrl+C.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const PORT = 5173;
const CERT_DAYS = 30;
const root = fileURLToPath(new URL('..', import.meta.url));
// Inside node_modules so that git ignores it and it is never published.
const certDir = join(root, 'node_modules', '.cache', 'dev-phone');
const keyFile = join(certDir, 'key.pem');
const certFile = join(certDir, 'cert.pem');
const addressesFile = join(certDir, 'addresses.txt');

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((address) => address && address.family === 'IPv4' && !address.internal)
  .map((address) => address.address)
  .sort();

if (addresses.length === 0) {
  console.error(
    'This computer has no network address. Connect it to the Wi-Fi the phone is on and try again.',
  );
  process.exit(1);
}

// The certificate is kept between runs, so the phone asks only once. A new one is made
// when this computer's addresses change or the old one is about to expire.
const wanted = addresses.join('\n');
const dayMs = 24 * 60 * 60 * 1000;
const reusable =
  existsSync(keyFile) &&
  existsSync(certFile) &&
  existsSync(addressesFile) &&
  readFileSync(addressesFile, 'utf8') === wanted &&
  Date.now() - statSync(certFile).mtimeMs < (CERT_DAYS - 5) * dayMs;

if (!reusable) {
  mkdirSync(certDir, { recursive: true });
  const names = ['DNS:localhost', 'IP:127.0.0.1', ...addresses.map((address) => `IP:${address}`)];
  try {
    execFileSync(
      'openssl',
      [
        ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', String(CERT_DAYS)],
        ...['-keyout', keyFile, '-out', certFile],
        ...['-subj', '/CN=OrtoAventura on this computer', '-addext', `subjectAltName=${names.join(',')}`],
      ],
      { stdio: 'pipe' },
    );
  } catch (error) {
    console.error(
      'Could not make the certificate. This needs the openssl command (it comes with macOS, Linux and Git for Windows).',
    );
    console.error(String(error.stderr || error.message));
    process.exit(1);
  }
  writeFileSync(addressesFile, wanted);
}

// Set before Vite reads the env files: a value that is already set wins over `.env.local`.
process.env.VITE_SUPABASE_URL = '';
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = '';

const server = await createServer({
  root,
  server: {
    host: true,
    port: PORT,
    strictPort: true,
    https: { key: readFileSync(keyFile), cert: readFileSync(certFile) },
  },
});
await server.listen();

console.log(
  '\nTry-out mode: nothing here reaches a real database. Each device starts empty, so register any player.\n',
);
console.log('On a phone or tablet on the same Wi-Fi, open:\n');
for (const address of addresses) console.log(`    https://${address}:${PORT}/`);
if (addresses.length > 1)
  console.log(
    '\nMore than one address is listed because this computer is on more than one network (a VPN, for example). The Wi-Fi one usually starts with 192.168. or 10.',
  );
console.log(`\nOn this computer: https://localhost:${PORT}/`);
console.log(
  '\nThe browser will warn that the connection is not private. Choose to continue; see "Test on a phone" in the README.',
);
console.log('Stop with Ctrl+C.\n');
