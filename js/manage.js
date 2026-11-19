import { requireAdmin, signOut } from './auth.js';
import { getProducts, putProduct, removeProduct, restoreOriginals } from './product-source.js';

// Signed-out visitors go to sign-in; signed-in non-admins go to the inventory.
// That redirect only tidies the page — the product API makes the real
// decision and refuses changes from anyone outside the "admin" group.
const user = await requireAdmin();
if (user) init();

function init() {
  const list = document.getElementById('product-list');
  const error = document.getElementById('manager-error');
  const status = document.getElementById('manager-status');
  const dialog = document.getElementById('product-editor');
  const form = document.getElementById('product-form');
  const editorError = document.getElementById('editor-error');
  const addButton = document.getElementById('add-product');
  const restoreButton = document.getElementById('restore-products');
  const saveButton = form.querySelector('button[type="submit"]');
  let items = [];
  let editingId = null;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  document.getElementById('signout-btn').addEventListener('click', async () => {
    await signOut(); window.location.replace('index.html');
  });

  // While a request is running, block the buttons so nothing is sent twice.
  function setBusy(busy) {
    for (const button of [addButton, restoreButton, saveButton, ...list.querySelectorAll('button')]) button.disabled = busy;
  }

  function render() {
    list.replaceChildren();
    document.getElementById('manager-count').textContent = `${items.length} demo products`;
    if (!items.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No products yet. Add a demo product to get started.';
      list.append(empty);
    }
    for (const item of items) {
      const row = document.createElement('article'); row.className = 'product-row';
      const info = document.createElement('div');
      const title = document.createElement('h2'); title.textContent = item.name;
      const summary = document.createElement('p'); summary.className = 'muted';
      summary.textContent = `${money.format(item.price)} · ${item.category} · ${{ in_stock: 'In stock', low: 'Only a few', out_of_stock: 'Sold out' }[item.availability]} · Demo`;
      info.append(title, summary);
      const actions = document.createElement('div'); actions.className = 'editor-actions';
      const edit = document.createElement('button'); edit.className = 'btn-ghost'; edit.textContent = 'Edit'; edit.type = 'button'; edit.setAttribute('aria-label', `Edit ${item.name}`);
      edit.addEventListener('click', () => openEditor(item));
      const remove = document.createElement('button'); remove.className = 'btn-ghost'; remove.textContent = 'Delete'; remove.type = 'button'; remove.setAttribute('aria-label', `Delete ${item.name}`);
      remove.addEventListener('click', () => {
        if (window.confirm(`Delete the demo product “${item.name}” for everyone?`)) {
          run(() => removeProduct(item.id), `Deleted ${item.name}.`);
        }
      });
      actions.append(edit, remove); row.append(info, actions); list.append(row);
    }
  }

  async function reload() {
    items = await getProducts();
    render();
  }

  /** Send a change, then reload the shared list so the page shows what's really stored. */
  async function run(change, message) {
    error.textContent = ''; status.textContent = 'Saving…';
    setBusy(true);
    try {
      await change();
      await reload();
      status.textContent = message;
      return true;
    } catch (e) {
      status.textContent = '';
      error.textContent = e.message;
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openEditor(item) {
    editingId = item?.id || null;
    form.reset(); editorError.textContent = '';
    document.getElementById('editor-title').textContent = item ? 'Edit demo product' : 'Add demo product';
    if (item) for (const field of form.elements) {
      if (!field.name) continue;
      field.value = field.name === 'ingredients' ? item.ingredients.join('\n') : item[field.name] ?? '';
    }
    dialog.showModal(); form.elements.name.focus();
  }

  addButton.addEventListener('click', () => openEditor());
  document.getElementById('cancel-edit').addEventListener('click', () => dialog.close());
  restoreButton.addEventListener('click', () => {
    if (window.confirm('Replace the shared product list with the original six samples? This changes the store for everyone and removes any other products.')) {
      run(() => restoreOriginals(), 'Restored the original six demo products.');
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); editorError.textContent = '';
    const fields = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim();
    const item = { ...fields, id: editingId || crypto.randomUUID(), price: Number(fields.price), image: fields.image || 'images/placeholder.svg', ingredients: fields.ingredients.split('\n').map(s => s.trim()).filter(Boolean), images: [], isDemo: true };
    if (await run(() => putProduct(item), `Saved ${item.name}.`)) dialog.close();
    else { editorError.textContent = error.textContent; error.textContent = ''; }
  });

  status.textContent = 'Loading products…';
  reload()
    .then(() => { status.textContent = ''; })
    .catch(e => {
      status.textContent = '';
      error.textContent = e.message;
      addButton.disabled = true;
      restoreButton.disabled = true;
    });
}
