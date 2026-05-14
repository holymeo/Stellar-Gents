import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const stylesSource = readFileSync(join(here, '../css/styles.css'), 'utf8');

function cssRules(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...stylesSource.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map((match) => match[1]);
}

const scrollableModalRule = cssRules('.modal-panel').find((rule) => /overflow:\s*auto/.test(rule)) || '';
const webkitScrollbarRule = cssRules('.modal-panel::-webkit-scrollbar')[0] || '';

assert.match(
  scrollableModalRule,
  /overflow:\s*auto[\s\S]*scrollbar-width:\s*none[\s\S]*-ms-overflow-style:\s*none/,
  'modal-panel should remain scrollable while hiding Firefox and legacy Edge scrollbars'
);
assert.match(
  webkitScrollbarRule,
  /width:\s*0[\s\S]*height:\s*0[\s\S]*display:\s*none/,
  'modal-panel should hide WebKit scrollbars'
);

console.log('modal scrollbar contracts passed');
