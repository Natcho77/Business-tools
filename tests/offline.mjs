// Run the same assertions without downloading Vitest: node --experimental-strip-types --test tests/offline.mjs
import { test } from 'node:test';
import { cases } from './cases.mjs';
for (const [name, run] of cases) test(name, run);
