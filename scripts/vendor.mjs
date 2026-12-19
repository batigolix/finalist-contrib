// AI generated
// Copies the browser files of the pinned npm packages into vendor/ and
// rewrites each vendor/<pkg>/VERSION. vendor/ is committed, so opening the
// viewers (file://, Jenkins, GitHub Pages) never needs Node or npm.
//
// Usage: npm ci && npm run vendor
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const packages = [
  {
    name: '@tabler/core',
    label: 'Tabler',
    target: 'vendor/tabler',
    files: ['dist/css/tabler.min.css'],
    note: 'Only the CSS is vendored; Tabler\'s JS (Bootstrap bundle) is not needed.',
  },
  {
    name: 'gridjs',
    label: 'Grid.js',
    target: 'vendor/gridjs',
    files: ['dist/gridjs.production.min.js'],
    note: 'JS only; styling lives in assets/css/app.css on top of Tabler.',
  },
];

// Output must be deterministic (no dates): the vendor-sync workflow commits
// only when vendor/ actually changes.
for (const pkg of packages) {
  const pkgDir = join(root, 'node_modules', pkg.name);
  const { version, license } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const targetDir = join(root, pkg.target);
  mkdirSync(targetDir, { recursive: true });

  for (const file of pkg.files) {
    copyFileSync(join(pkgDir, file), join(targetDir, file.split('/').pop()));
  }

  writeFileSync(join(targetDir, 'VERSION'), [
    `${pkg.label} ${version} (${license})`,
    `Source: npm package ${pkg.name}@${version} (${pkg.files.join(', ')})`,
    'Written by scripts/vendor.mjs: do not edit by hand.',
    '',
    pkg.note,
    '',
    'To update: Renovate bumps package.json and the vendor-sync workflow',
    'commits the new files to its PR. By hand: bump package.json, then run',
    '`npm ci && npm run vendor` and commit vendor/.',
    '',
  ].join('\n'));

  console.log(`${pkg.name}@${version} → ${pkg.target}/`);
}
