// Konfigurasi ESLint tanpa plugin tambahan.
import { readdirSync, readFileSync } from 'node:fs';
const browser = Object.fromEntries(
  [
    'window',
    'document',
    'localStorage',
    'navigator',
    'location',
    'matchMedia',
    'setInterval',
    'setTimeout',
    'clearInterval',
    'Option',
    'console',
    'Date',
    'Math',
    'JSON',
    'Set',
    'Map',
    'Object',
    'Array',
    'crypto',
    'TextDecoder',
    'Uint8Array',
    'String',
    'Number',
    'Intl',
    'Promise',
    'MutationObserver',
    'fetch',
    'caches',
    'Error',
    'Array',
    'isNaN',
    'URL',
  ].map((k) => [k, 'readonly']),
);
const node = Object.fromEntries(
  ['process', 'console', 'URL', 'Buffer', 'TextEncoder', 'TextDecoder', 'structuredClone'].map(
    (k) => [k, 'readonly'],
  ),
);

// Modul inti (ESM, tanpa DOM) wajib bersih. Lapisan UI masih satu lingkup skrip bersama.
const core = [
  'N',
  'ORDER',
  'CCTV',
  'UPD',
  'canBoard',
  'ALFA',
  'PRE',
  'C',
  'SN',
  'SQ',
  'VM',
  'VP',
  'FR',
  'NT',
  'EX',
  'EK',
  'LC',
  'LT',
  'ROWS',
  'LNM',
  'TRN',
  'MP',
  'LOW',
  'mn',
  'fm',
  'dm',
  'nowMin',
  'nowF',
  'T',
  'TC',
  'dst',
  'partner',
  'dist',
  'fare',
  'transfers',
  'installErrorBanner',
  'sha256',
  'validateJadwal',
  'esc',
  'loadJadwal',
  'showBootError',
  'bootDone',
  'PTY',
  'brdData',
  'boardRows',
  'rowStatus',
  'isFullRacket',
];
// Nama tingkat atas di lapisan UI dipakai bersama antarberkas (satu lingkup skrip saat dibundel).
const uiNames = new Set();
for (const f of readdirSync('src/js/ui')) {
  const src = readFileSync('src/js/ui/' + f, 'utf8');
  for (const m of src.matchAll(/^(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/gm))
    uiNames.add(m[1]);
  for (const m of src.matchAll(/^(?:const|let)\s+[^;]*?;/gms)) {
    for (const n of m[0].matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*=/g)) uiNames.add(n[1]);
  }
}
const coreGlobals = Object.fromEntries([...core, ...uiNames].map((k) => [k, 'writable']));

export default [
  {
    files: ['src/js/boot.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...browser } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none' }],
      'no-redeclare': 'error',
    },
  },
  {
    files: ['src/js/core/**/*.js', 'tests/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...node } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none' }],
      'no-redeclare': 'error',
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
    },
  },
  {
    files: ['scripts/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...node } },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'error' },
  },
  {
    files: ['src/js/ui/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: { ...browser, ...coreGlobals },
    },
    rules: {
      'no-undef': 'error',
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
    },
  },
];
