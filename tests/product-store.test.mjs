import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/product-store.js', import.meta.url), 'utf8');
const seed = await readFile(new URL('../js/data/items.js', import.meta.url), 'utf8');
const seedUrl = 'data:text/javascript;base64,' + Buffer.from(seed).toString('base64');
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(source.replace("'./data/items.js'", JSON.stringify(seedUrl))).toString('base64');
const { loadProducts, saveProducts, STORAGE_KEY, originalProducts: originalSamples } = await import(moduleUrl);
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
// Image paths: both the local placeholder and S3/CloudFront keys are allowed...
const { validateProduct } = await import(moduleUrl);
for (const image of ['images/placeholder.svg', 'products/mountain-honey/main-v1.webp', 'products/wool-dryer-balls/extra-2-v12.webp']) {
  assert.doesNotThrow(() => validateProduct({ ...newItem, image }), `should accept ${image}`);
}
// ...but nothing that could point the page somewhere else or escape the folder.
for (const image of [
  'https://evil.example/x.webp', '//evil.example/products/a/main-v1.webp', 'javascript:alert(1)',
  'data:image/webp;base64,AAAA', 'products/../secret/main-v1.webp', 'products/honey/../../main-v1.webp',
  '/products/honey/main-v1.webp', 'products/honey/main.webp', 'products/honey/main-v1.png',
  'products/Honey/main-v1.webp', 'products/honey/main-v1.webp?x=1', 'products/honey/main-v1.webp ',
  'products/honey/sub/main-v1.webp', '', undefined, 42
]) {
  assert.throws(() => validateProduct({ ...newItem, image }), /image path/, `should reject ${String(image)}`);
}
// The shipped sample products must all pass validation as they are.
originalSamples().forEach(item => assert.doesNotThrow(() => validateProduct(item), item.id));
assert.throws(() => saveProducts([newItem, newItem], state.revision, storage), /Duplicate/);
const fullStorage = { getItem: storage.getItem, setItem() { throw new Error('Quota exceeded'); } };
assert.throws(() => saveProducts([newItem], state.revision, fullStorage), /Could not save/);
assert.equal(storage.getItem(STORAGE_KEY), before);
state = saveProducts([], state.revision, storage);
assert.deepEqual(loadProducts(storage).items, []);
storage.setItem(STORAGE_KEY, '{broken');
assert.throws(() => loadProducts(storage), /not been replaced/);
assert.equal(storage.getItem(STORAGE_KEY), '{broken');
console.log('PASS: add/edit/delete persistence, empty inventory, validation, image paths, duplicate IDs, stale writes, quota errors, and corrupt storage.');
