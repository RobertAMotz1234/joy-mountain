import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/product-store.js', import.meta.url), 'utf8');
const seed = await readFile(new URL('../js/data/items.js', import.meta.url), 'utf8');
const seedUrl = 'data:text/javascript;base64,' + Buffer.from(seed).toString('base64');
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(source.replace("'./data/items.js'", JSON.stringify(seedUrl))).toString('base64');
const { loadProducts, saveProducts, STORAGE_KEY } = await import(moduleUrl);
const values = new Map();
const storage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
let state = loadProducts(storage);
assert.equal(state.items.length, 6);
const edited = structuredClone(state.items);
edited[0].price = 25.25;
state = saveProducts(edited, state.revision, storage);
assert.equal(loadProducts(storage).items[0].price, 25.25);
assert.throws(() => saveProducts(edited, null, storage), /another tab/);
const newItem = { ...edited[0], id: 'test-new', name: 'Test item' };
state = saveProducts([...state.items, newItem], state.revision, storage);
assert.equal(loadProducts(storage).items.length, 7);
state = saveProducts(state.items.filter(i => i.id !== 'test-new'), state.revision, storage);
assert.equal(loadProducts(storage).items.length, 6);
const before = storage.getItem(STORAGE_KEY);
for (const override of [{ price: -1 }, { price: NaN }, { price: 1.001 }, { name: ' ' }, { isDemo: false }, { category: 'bad' }, { image: 'javascript:alert(1)' }]) {
  assert.throws(() => saveProducts([{ ...newItem, ...override }], state.revision, storage));
  assert.equal(storage.getItem(STORAGE_KEY), before);
}
assert.throws(() => saveProducts([newItem, newItem], state.revision, storage), /Duplicate/);
const fullStorage = { getItem: storage.getItem, setItem() { throw new Error('Quota exceeded'); } };
assert.throws(() => saveProducts([newItem], state.revision, fullStorage), /Could not save/);
assert.equal(storage.getItem(STORAGE_KEY), before);
state = saveProducts([], state.revision, storage);
assert.deepEqual(loadProducts(storage).items, []);
storage.setItem(STORAGE_KEY, '{broken');
assert.throws(() => loadProducts(storage), /not been replaced/);
assert.equal(storage.getItem(STORAGE_KEY), '{broken');
console.log('PASS: add/edit/delete persistence, empty inventory, validation, duplicate IDs, stale writes, quota errors, and corrupt storage.');
