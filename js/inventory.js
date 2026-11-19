/**
 * inventory.js — builds the card grid and drives the detail modal.
 */

import { requireAuth, signOut } from './auth.js';
import { getProducts } from './product-source.js';
import { IMAGE_BASE_URL } from './config.js';

/* ---------- page setup ---------- */

const user = await requireAuth();   // bounces to index.html if signed out

let items = [];

if (user) {
  document.getElementById('user-greeting').textContent =
    `Signed in as ${user.name || user.email}`;
  // Only admins get the link. This only tidies the page: the product API
  // itself refuses changes from anyone outside the "admin" group.
  document.getElementById('manage-link').hidden = !user.isAdmin;

  // The shared product list, from the API (needs the sign-in above).
  try { items = await getProducts(); }
  catch (error) { document.getElementById('inventory-error').textContent = error.message; }
}

document.getElementById('signout-btn').addEventListener('click', async () => {
  await signOut();
  window.location.replace('index.html');
});

/* ---------- shared helpers ---------- */

const PLACEHOLDER = 'images/placeholder.svg';

/**
 * Turn a stored image path into something an <img> can load.
 *
 * Product photos live in S3 behind CloudFront and are stored as their object
 * key ("products/<id>/main-v1.webp"), so they get the CloudFront base in
 * front. Anything else ("images/placeholder.svg") is a file in this site and
 * is used as-is, so older saved product lists keep working.
 */
function imageUrl(path) {
  return path?.startsWith('products/') ? `${IMAGE_BASE_URL}/${path}` : path;
}

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
});

const STOCK = {
  in_stock:     { label: 'In stock',    className: 'stock-in'  },
  low:          { label: 'Only a few',  className: 'stock-low' },
  out_of_stock: { label: 'Sold out',    className: 'stock-out' }
};

const CATEGORY = {
  homegrown: 'Homegrown',
  handmade:  'Handmade',
  local:     'Locally produced'
};

/** Swap in the placeholder if a photo fails to load. */
function fallbackOnError(img) {
  img.addEventListener('error', () => { img.src = PLACEHOLDER; }, { once: true });
}

/** Show an element and fill it, or hide it entirely when there's no value. */
function fillOrHide(wrapper, target, value) {
  if (value) {
    target.textContent = value;
    wrapper.hidden = false;
  } else {
    wrapper.hidden = true;
  }
}

/* ---------- building one card ---------- */

const template = document.getElementById('card-template');

function buildCard(item) {
  const card = template.content.cloneNode(true);
  const article = card.querySelector('.card');

  // Stamp the id onto the element. When the card is clicked later we read
  // this back to find the matching item — no need to remember which card
  // is which, the DOM carries it.
  article.dataset.id = item.id;

  const image = card.querySelector('.card-image');
  image.src = imageUrl(item.image);
  image.alt = item.name;
  fallbackOnError(image);

  // textContent, never innerHTML — see note in the walkthrough.
  card.querySelector('.card-title').textContent = item.name;
  card.querySelector('.card-description').textContent =
    `${item.isDemo ? 'Demo product · ' : ''}${item.shortDescription}`;
  card.querySelector('.card-price').textContent = money.format(item.price);

  const stock = STOCK[item.availability] ?? STOCK.in_stock;
  const stockEl = card.querySelector('.card-stock');
  stockEl.textContent = stock.label;
  stockEl.classList.add(stock.className);

  const badge = card.querySelector('.card-badge');
  if (CATEGORY[item.category]) {
    badge.textContent = CATEGORY[item.category];
  } else {
    badge.remove();
  }

  // "View details" alone is useless to a screen reader reading buttons out
  // of context. This makes it "View details for Mountain Honey" while
  // staying invisible on screen.
  card.querySelector('.card-link .sr-only').textContent = ` for ${item.name}`;

  if (item.availability === 'out_of_stock') {
    article.classList.add('is-unavailable');
  }

  return card;
}

/* ---------- building all of them ---------- */

const grid = document.getElementById('card-grid');
const tray = document.createDocumentFragment();

for (const item of items) {
  tray.append(buildCard(item));
}

grid.append(tray);

document.getElementById('item-count').textContent =
  items.length ? `${items.length} ${items.length === 1 ? 'item' : 'items'}` : 'No demo products to display. Use Manage products to add some.';

/* ---------- the detail modal ---------- */

const dialog = document.getElementById('detail-dialog');
const el = {
  image:       document.getElementById('detail-image'),
  thumbs:      document.getElementById('detail-thumbs'),
  category:    document.getElementById('detail-category'),
  title:       document.getElementById('detail-title'),
  price:       document.getElementById('detail-price'),
  stock:       document.getElementById('detail-stock'),
  size:        document.getElementById('detail-size'),
  description: document.getElementById('detail-description'),
  origin:      document.getElementById('detail-origin'),
  originWrap:  document.getElementById('detail-origin-wrap'),
  ingredients: document.getElementById('detail-ingredients'),
  ingredientsWrap: document.getElementById('detail-ingredients-wrap'),
  ingredientsHeading: document.getElementById('detail-ingredients-heading'),
  notes:       document.getElementById('detail-notes'),
  notesWrap:   document.getElementById('detail-notes-wrap')
};

function openDetail(item) {
  // --- gallery ---
  el.image.src = imageUrl(item.image);
  el.image.alt = item.name;
  fallbackOnError(el.image);

  // All photos for this item: the main one plus any extras.
  const photos = [item.image, ...(item.images ?? [])].map(imageUrl);
  el.thumbs.replaceChildren();          // clear whatever the last item left

  if (photos.length > 1) {
    photos.forEach((src, index) => {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'detail-thumb';
      thumb.setAttribute('aria-label', `Photo ${index + 1} of ${photos.length}`);
      if (index === 0) thumb.classList.add('is-active');

      const img = document.createElement('img');
      img.src = src;
      img.alt = '';
      fallbackOnError(img);
      thumb.append(img);

      thumb.addEventListener('click', () => {
        el.image.src = src;
        fallbackOnError(el.image);
        el.thumbs.querySelectorAll('.detail-thumb')
          .forEach(b => b.classList.toggle('is-active', b === thumb));
      });

      el.thumbs.append(thumb);
    });
  }

  // --- text ---
  const category = CATEGORY[item.category];
  el.category.textContent = category ?? '';
  el.category.hidden = !category;

  el.title.textContent = item.name;
  document.getElementById('detail-demo').hidden = !item.isDemo;
  el.price.textContent = money.format(item.price);

  const stock = STOCK[item.availability] ?? STOCK.in_stock;
  el.stock.textContent = stock.label;
  el.stock.className = `detail-stock ${stock.className}`;

  fillOrHide(el.size, el.size, item.size);
  el.description.textContent = item.fullDescription || item.shortDescription;

  fillOrHide(el.originWrap, el.origin, item.origin);
  fillOrHide(el.notesWrap, el.notes, item.notes);

  // Ingredients vs. materials — say whichever fits the product.
  if (item.ingredients?.length) {
    el.ingredientsHeading.textContent =
      item.category === 'handmade' ? 'Materials' : 'Ingredients';
    el.ingredients.replaceChildren();
    for (const line of item.ingredients) {
      const li = document.createElement('li');
      li.textContent = line;
      el.ingredients.append(li);
    }
    el.ingredientsWrap.hidden = false;
  } else {
    el.ingredientsWrap.hidden = true;
  }

  dialog.showModal();   // browser adds the backdrop and traps focus
}

/* ---------- opening and closing ---------- */

/*
  One listener on the grid instead of one per card. The click bubbles up
  from whatever was clicked to the grid, and we work out which card it
  came from. This keeps working when cards are added or removed later —
  there's nothing to re-wire.
*/
grid.addEventListener('click', event => {
  const article = event.target.closest('.card');
  if (!article) return;                       // clicked the gap between cards

  const item = items.find(i => i.id === article.dataset.id);
  if (item) openDetail(item);
});

document.getElementById('detail-close')
  .addEventListener('click', () => dialog.close());

// Clicking the dark area outside the panel closes it. The dialog element
// itself IS the full-screen area, so a click landing on the dialog rather
// than on something inside it means they clicked the backdrop.
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
