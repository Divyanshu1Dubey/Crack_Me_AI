/**
 * "My tools" on /tools (src/lib/toolPrefs.ts): saved and recently used tools kept in this browser only.
 *
 * Run (from frontend/):
 *   node --import ./tests/unit/register-ts-alias.mjs --test tests/unit/tool-prefs.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_RECENT, parseToolList, pushRecent, recordRecent, toggleFavourite, toggleTool } from '../../src/lib/toolPrefs.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('stored lists are read defensively: valid slugs only, once each, capped', () => {
    assert.deepEqual(parseToolList(null), []);
    assert.deepEqual(parseToolList(''), []);
    assert.deepEqual(parseToolList('not json'), []);
    assert.deepEqual(parseToolList('{"bmi-calculator": true}'), []);
    assert.deepEqual(parseToolList(JSON.stringify(['bmi-calculator', 'bmi-calculator', 'Bad Slug', 5, '../x', 'qtc-calculator'])),
        ['bmi-calculator', 'qtc-calculator']);
    assert.deepEqual(parseToolList(JSON.stringify(['a-tool', 'b-tool', 'c-tool']), 2), ['a-tool', 'b-tool']);
});

test('saving toggles a tool; the recent list moves the opened tool to the front', () => {
    assert.deepEqual(toggleTool(['a-tool'], 'b-tool'), ['b-tool', 'a-tool']);
    assert.deepEqual(toggleTool(['b-tool', 'a-tool'], 'b-tool'), ['a-tool']);
    assert.deepEqual(toggleTool(['a-tool', 'b-tool'], 'c-tool', 2), ['c-tool', 'a-tool']);
    assert.deepEqual(pushRecent(['a-tool', 'b-tool', 'c-tool'], 'b-tool'), ['b-tool', 'a-tool', 'c-tool']);
    const full = ['t1', 't2', 't3', 't4', 't5', 't6'];
    const next = pushRecent(full, 'new-tool');
    assert.equal(next.length, MAX_RECENT);
    assert.equal(next[0], 'new-tool');
});

test('without browser storage (server, blocked storage) nothing throws', () => {
    assert.doesNotThrow(() => recordRecent('bmi-calculator'));
    assert.equal(toggleFavourite('bmi-calculator'), true); // the would-be state; nothing is stored
    assert.equal(toggleFavourite('Not A Slug'), false);
});

test('the lists stay in the browser and the hub shows them after hydration', () => {
    const source = readFileSync(path.join(FRONTEND, 'src', 'lib', 'toolPrefs.ts'), 'utf8');
    assert.doesNotMatch(source, /from '\.\/api'|fetch\(|axios/, 'no network calls');
    assert.match(source, /useSyncExternalStore\(subscribe, \(\) => rawItem\(key\), \(\) => ''\)/, 'empty on the server');
    const hub = readFileSync(path.join(FRONTEND, 'src', 'components', 'tools', 'ToolsExplorer.tsx'), 'utf8');
    assert.match(hub, /useFavouriteTools\(\)/);
    assert.match(hub, /useRecentTools\(\)/);
    assert.match(hub, /Kept in this browser only/);
    const button = readFileSync(path.join(FRONTEND, 'src', 'components', 'tools', 'ToolFavouriteButton.tsx'), 'utf8');
    assert.match(button, /aria-pressed=\{saved\}/);
});
