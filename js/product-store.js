import { items as samples } from './data/items.js';

export const STORAGE_KEY = 'jm_demo_inventory_v1';
export const originalProducts = () => structuredClone(samples);

// Two kinds of image path are allowed, and nothing else:
//   images/<name>.<ext>               a file shipped with this site (the placeholder)
//   products/<id>/<name>-v<N>.webp    a photo in S3, served through CloudFront
// Both are plain relative paths, so no URL scheme ("https:", "javascript:"),
// no "..", and no host can sneak in through the editor's image field.
const LOCAL_IMAGE = /^images\/[a-zA-Z0-9_-]+\.(svg|png|jpe?g|webp)$/i;
const CDN_IMAGE = /^products\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*-v\d+\.webp$/;

export function validateProduct(item) {
  if (!item || typeof item.id !== 'string' || !item.id.trim()) throw new Error('Product ID is missing.');
  for (const [key, max, required] of [['name', 100, true], ['shortDescription', 180, true], ['fullDescription', 3000], ['size', 100], ['origin', 300], ['notes', 1000]]) {
    if (typeof item[key] !== 'string' || item[key].length > max || (required && !item[key].trim())) {
      throw new Error(`Check the ${key.replace(/([A-Z])/g, ' $1').toLowerCase()} field.`);
    }
  }
  if (!Number.isFinite(item.price) || item.price < 0 || item.price > 99999.99 || Math.abs(item.price * 100 - Math.round(item.price * 100)) > 0.00001) {
    throw new Error('Enter a price from $0 to $99,999.99 with at most two decimal places.');
  }
  if (!['homegrown', 'handmade', 'local'].includes(item.category)) throw new Error('Choose a valid category.');
  if (!['in_stock', 'low', 'out_of_stock'].includes(item.availability)) throw new Error('Choose a valid stock level.');
  if (typeof item.image !== 'string' || !(LOCAL_IMAGE.test(item.image) || CDN_IMAGE.test(item.image))) {
    throw new Error('Use an image path such as products/mountain-honey/main-v1.webp, or images/placeholder.svg.');
  }
  if (!Array.isArray(item.ingredients) || item.ingredients.length > 30 || item.ingredients.some(x => typeof x !== 'string' || x.length > 200)) throw new Error('Use up to 30 ingredients or materials, each under 200 characters.');
  if (item.isDemo !== true) throw new Error('This editor is for demo products only.');
  return item;
}

function validateList(items) {
  if (!Array.isArray(items) || items.length > 200) throw new Error('The demo inventory must contain at most 200 products.');
  items.forEach(validateProduct);
  if (new Set(items.map(i => i.id)).size !== items.length) throw new Error('Duplicate product IDs found.');
}

export function loadProducts(storage = localStorage) {
  let revision;
  try { revision = storage.getItem(STORAGE_KEY); }
  catch { throw new Error('Browser storage is unavailable. Allow site storage to edit products.'); }
  if (revision === null) return { items: originalProducts(), revision };
  try {
    const parsed = JSON.parse(revision);
    if (parsed.version !== 1) throw new Error();
    validateList(parsed.items);
    return { items: parsed.items, revision };
  } catch { throw new Error('Saved inventory could not be read. Your saved data has not been replaced.'); }
}

export function saveProducts(items, expectedRevision, storage = localStorage) {
  validateList(items);
  let current;
  try { current = storage.getItem(STORAGE_KEY); }
  catch { throw new Error('Browser storage is unavailable. Nothing was saved.'); }
  if (current !== expectedRevision) throw new Error('Inventory changed in another tab. Reload this page before saving.');
  const revision = JSON.stringify({ version: 1, items });
  try { storage.setItem(STORAGE_KEY, revision); }
  catch { throw new Error('Could not save products in this browser. Your previous inventory is unchanged.'); }
  return { items: structuredClone(items), revision };
}
