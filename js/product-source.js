/**
 * product-source.js — the one place pages get and change products.
 *
 * With real sign-in (AUTH_MODE 'cognito') products live in DynamoDB and are
 * reached through the product API, so every visitor sees the same list.
 * Saving and deleting send the user's Cognito token; the API refuses anyone
 * who isn't signed in (401) and the save function refuses anyone outside
 * the "admin" group (403). Those checks happen on the server, so they hold
 * even if someone tampers with this page.
 *
 * In offline development mode (AUTH_MODE 'local') there is no API, so the
 * same functions fall back to this browser's storage via product-store.js.
 */

import { AUTH_MODE, getIdToken } from './auth.js';
import { API_BASE_URL } from './config.js';
import { loadProducts, saveProducts, originalProducts, validateProduct } from './product-store.js';

const USE_API = AUTH_MODE === 'cognito';

const MESSAGES = {
  401: 'Your session has expired. Please sign out and sign in again.',
  403: 'Only admins can change products.',
  429: 'Too many requests. Wait a moment and try again.',
};

/** Send one request to the product API and return its JSON reply. */
async function callApi(method, path, body) {
  const token = await getIdToken();
  if (!token) throw new Error(MESSAGES[401]);

  const headers = { authorization: `Bearer ${token}` };
  if (body !== undefined) headers['content-type'] = 'application/json';

  let response;
  try {
    response = await fetch(API_BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn't reach the product service. Check your connection and try again.");
  }

  let data = null;
  try { data = await response.json(); } catch { /* empty or non-JSON reply */ }

  if (!response.ok) {
    throw new Error(MESSAGES[response.status]
      ?? (typeof data?.message === 'string' ? data.message : `The product service returned an error (${response.status}).`));
  }
  return data;
}

/** Every product the API returns, unchecked (used to work out what to delete). */
async function fetchAll() {
  const data = await callApi('GET', '/products');
  return Array.isArray(data?.items) ? data.items : [];
}

const productPath = id => `/products/${encodeURIComponent(id)}`;

/**
 * @returns {Promise<object[]>} the products, sorted by name. Records that
 * fail the editor's checks are skipped, so one bad record can't break the page.
 */
export async function getProducts() {
  if (!USE_API) return loadProducts().items;

  const valid = [];
  for (const item of await fetchAll()) {
    try { valid.push(validateProduct(item)); }
    catch (e) { console.warn(`Skipping product ${item?.id ?? '(no id)'}: ${e.message}`); }
  }
  return valid.sort((a, b) => a.name.localeCompare(b.name));
}

/** Add a product, or replace the one with the same id. Admins only. */
export async function putProduct(item) {
  validateProduct(item);
  if (!USE_API) {
    const { items, revision } = loadProducts();
    const next = items.some(i => i.id === item.id)
      ? items.map(i => (i.id === item.id ? item : i))
      : [...items, item];
    saveProducts(next, revision);
    return;
  }
  await callApi('PUT', productPath(item.id), item);
}

/** Delete one product. Admins only. */
export async function removeProduct(id) {
  if (!USE_API) {
    const { items, revision } = loadProducts();
    saveProducts(items.filter(i => i.id !== id), revision);
    return;
  }
  await callApi('DELETE', productPath(id));
}

/**
 * Put the shared list back to the original six samples: save each original,
 * then delete anything else. Requests go one at a time to stay well inside
 * the API's rate limit. Admins only.
 */
export async function restoreOriginals() {
  const originals = originalProducts();
  if (!USE_API) {
    const { revision } = loadProducts();
    saveProducts(originals, revision);
    return;
  }
  const keep = new Set(originals.map(i => i.id));
  for (const item of originals) await callApi('PUT', productPath(item.id), item);
  for (const item of await fetchAll()) {
    if (typeof item?.id === 'string' && !keep.has(item.id)) await callApi('DELETE', productPath(item.id));
  }
}
