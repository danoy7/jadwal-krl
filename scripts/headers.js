// Sumber tunggal header HTTP: dipakai build (vercel.json, _headers, meta CSP) dan server uji lokal.
export const CSP = {
  'default-src': ["'self'"],
  'script-src': ["'self'"], // tanpa inline script dan tanpa eval
  'style-src': ["'self'", "'unsafe-inline'"], // atribut style dipakai kartu dan peta SVG
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'manifest-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};
const FRAME = { 'frame-ancestors': ["'none'"] }; // tidak berlaku di <meta>, hanya di header

const csp = (o) =>
  Object.entries(o)
    .map(([k, v]) => `${k} ${v.join(' ')}`)
    .join('; ');
export const cspHeader = () => csp({ ...CSP, ...FRAME });
export const cspMeta = () => csp(CSP);

export const SECURITY = {
  'Content-Security-Policy': cspHeader(),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

const IMMUTABLE = 'public, max-age=31536000, immutable';
export function cacheControl(path) {
  if (path === '/data/version.json') return 'no-store';
  if (path === '/sw.js') return 'no-cache';
  if (path.startsWith('/assets/') || /^\/data\/jadwal\..+\.json$/.test(path)) return IMMUTABLE;
  return 'no-cache';
}

export const vercelJson = (project = false) =>
  JSON.stringify(
    {
      ...(project ? { buildCommand: 'npm run build', outputDirectory: 'dist' } : {}),
      headers: [
        {
          source: '/(.*)',
          headers: Object.entries(SECURITY).map(([key, value]) => ({ key, value })),
        },
        { source: '/(index.html)?', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
        { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: IMMUTABLE }] },
        { source: '/data/version.json', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
        {
          source: '/data/(jadwal\\..*\\.json)',
          headers: [{ key: 'Cache-Control', value: IMMUTABLE }],
        },
        { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      ],
    },
    null,
    2,
  ) + '\n';

export const headersFile = () => {
  const sec = Object.entries(SECURITY)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n');
  return (
    `/*\n${sec}\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n` +
    `/assets/*\n  Cache-Control: ${IMMUTABLE}\n/data/version.json\n  Cache-Control: no-store\n` +
    `/data/jadwal.*\n  Cache-Control: ${IMMUTABLE}\n/sw.js\n  Cache-Control: no-cache\n`
  );
};
