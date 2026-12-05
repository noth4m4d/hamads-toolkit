// Unit tests for the item-by-item sync merge. Run: node tests/sync-merge.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Minimal browser stubs so core.js can load in Node.
globalThis.chrome = { storage: { onChanged: { addListener() {} }, local: {}, sync: {} }, runtime: { id: 'x' } };
globalThis.document = { createElement: () => ({}) };
globalThis.location = { pathname: '/', hostname: 'gemini.google.com', origin: 'https://gemini.google.com' };
globalThis.matchMedia = () => ({ matches: false });
new Function(fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8'))();
const merge = (...a) => PT.sync.mergeList(...a);
const ids = (r) => r.items.map((x) => x.id + (x.v ? ':' + x.v : '')).join(',');

// 1. Each computer adds a different prompt: keep both.
assert.strictEqual(ids(merge([{ id: 'a', _t: 1 }, { id: 'b', _t: 5 }], {}, [{ id: 'a', _t: 1 }, { id: 'c', _t: 6 }], {})), 'a,c,b');

// 2. Same prompt edited on both: newer edit wins.
assert.strictEqual(ids(merge([{ id: 'a', v: 'here', _t: 9 }], {}, [{ id: 'a', v: 'there', _t: 7 }], {})), 'a:here');
assert.strictEqual(ids(merge([{ id: 'a', v: 'here', _t: 3 }], {}, [{ id: 'a', v: 'there', _t: 7 }], {})), 'a:there');

// 3. Deleted on the other computer after our last edit: stays deleted.
assert.strictEqual(ids(merge([{ id: 'a', _t: 2 }, { id: 'b', _t: 2 }], {}, [{ id: 'b', _t: 2 }], { a: 5 })), 'b');

// 4. Edited here after the other computer deleted it: the newer edit brings it back.
assert.strictEqual(ids(merge([{ id: 'a', _t: 8 }], {}, [], { a: 5 })), 'a');

// 5. Deleted here: not resurrected by the remote copy.
assert.strictEqual(ids(merge([], { a: 6 }, [{ id: 'a', _t: 4 }], {})), '');

// 6. Remote order is kept (folders reordered elsewhere), local-only items go last.
assert.strictEqual(ids(merge([{ id: 'x' }, { id: 'y' }, { id: 'n', _t: 1 }], {}, [{ id: 'y' }, { id: 'x' }], {})), 'y,x,n');

// 7. Tombstones from both sides are combined.
const r = merge([], { a: 1 }, [], { b: 2 });
assert.deepStrictEqual(r.tomb, { a: 1, b: 2 });

console.log('sync merge: 7 tests passed');
