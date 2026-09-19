# Faith on Joy Mountain

Storefront for homegrown, handmade and locally produced goods.

## Running locally

```
npm install
npm start
```

Then open http://localhost:3000

A dev server is required. The pages load their JavaScript with
`<script type="module">`, and browsers refuse to load ES modules over
`file://` — opening the HTML files directly gives a CORS error and an
empty page.

## Structure

```
index.html        sign in
register.html     create account
inventory.html    product grid + detail modal
css/styles.css    all styling; CSS custom properties at the top
js/auth.js        the only file that knows HOW auth happens
js/inventory.js   builds the cards, drives the detail dialog
js/data/items.js  product data (hardcoded for now)
docs/             build specs
```

## Demo product editor

Sign in locally, open Inventory, then choose **Manage products**. Add, edit, or delete sample products; use **Restore original samples** to return to the six starter items. Deletes and restoration ask for confirmation. Cancel or Escape closes an editor without saving.

Changes are stored under `jm_demo_inventory_v1` in this browser's localStorage on the same site address. They survive reloads but are not shared across browsers/devices, and clearing site data removes them. All local accounts in this browser share this demo inventory. This is a demo management tool, not a production admin permission system.

The editor validates product fields, prices, categories, and sample stock levels. Image paths must point to a file in `images/` (for example `images/honey.jpg`); a blank path uses the placeholder. Missing images fall back to the placeholder. No upload service is connected. A storage failure or conflicting change from another tab is reported instead of claiming a save succeeded.

Run `node tests/product-store.test.mjs` for persistence/validation checks.

## Implementation status

Static HTML/CSS/JS. No backend yet.

- **Auth is a local stub.** `AUTH_MODE = 'local'` in `js/auth.js` keeps accounts
  in localStorage, SHA-256 hashed with no salt. Development only — never
  deploy this way. The Cognito path is written but commented out.
- **Starter inventory** is in `js/data/items.js`; the editor stores a browser-local copy through `js/product-store.js`.
- Six fictional demo products include sample prices, descriptions, categories, ingredients/materials, and stock states. Each uses the existing placeholder image, with no missing photo references. The inventory page, cards, and detail dialog label the products as demos. To replace one, edit its record in `js/data/items.js`, add a real photo path, and set `isDemo: false`. Remove the page-wide demo notice only once the inventory is real.
- **Nothing is deployed.** No database, no AWS.

Remaining work and build order: `docs/inventory-spec.md`
