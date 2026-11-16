import { requireAdmin, signOut } from './auth.js';
import { loadProducts, saveProducts, originalProducts } from './product-store.js';

// Signed-out visitors go to sign-in; signed-in non-admins go to the inventory.
const user = await requireAdmin();
if (user) init();

function init() {
  const list = document.getElementById('product-list');
  const error = document.getElementById('manager-error');
  const status = document.getElementById('manager-status');
  const dialog = document.getElementById('product-editor');
  const form = document.getElementById('product-form');
  const editorError = document.getElementById('editor-error');
  let snapshot;
  let editingId = null;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  document.getElementById('signout-btn').addEventListener('click', async () => {
    await signOut(); window.location.replace('index.html');
  });

  function render() {
    list.replaceChildren();
    document.getElementById('manager-count').textContent = `${snapshot.items.length} demo products`;
    if (!snapshot.items.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No products yet. Add a demo product to get started.';
      list.append(empty);
    }
    for (const item of snapshot.items) {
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
        if (window.confirm(`Delete the demo product “${item.name}”?`)) {
          commit(snapshot.items.filter(i => i.id !== item.id), `Deleted ${item.name}.`);
        }
      });
      actions.append(edit, remove); row.append(info, actions); list.append(row);
    }
  }

  function commit(items, message) {
    error.textContent = ''; status.textContent = '';
    try { snapshot = saveProducts(items, snapshot.revision); render(); status.textContent = message; return true; }
    catch (e) { error.textContent = e.message; return false; }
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

  document.getElementById('add-product').addEventListener('click', () => openEditor());
  document.getElementById('cancel-edit').addEventListener('click', () => dialog.close());
  document.getElementById('restore-products').addEventListener('click', () => {
    if (window.confirm('Replace this browser’s demo inventory with the original six samples? Your product edits will be removed.')) commit(originalProducts(), 'Restored the original six demo products.');
  });
  form.addEventListener('submit', event => {
    event.preventDefault(); editorError.textContent = '';
    const fields = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(fields)) fields[key] = fields[key].trim();
    const item = { ...fields, id: editingId || crypto.randomUUID(), price: Number(fields.price), image: fields.image || 'images/placeholder.svg', ingredients: fields.ingredients.split('\n').map(s => s.trim()).filter(Boolean), images: [], isDemo: true };
    const next = editingId ? snapshot.items.map(i => i.id === editingId ? item : i) : [...snapshot.items, item];
    if (commit(next, `Saved ${item.name}.`)) dialog.close();
    else { editorError.textContent = error.textContent; error.textContent = ''; }
  });
  try { snapshot = loadProducts(); render(); }
  catch (e) {
    error.textContent = e.message;
    document.getElementById('add-product').disabled = true;
    document.getElementById('restore-products').disabled = true;
  }
}
