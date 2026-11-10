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
confirm.html      enter the 6-digit code Cognito emails after sign-up
inventory.html    product grid + detail modal
manage.html       demo product editor
css/styles.css    all styling; CSS custom properties at the top
js/auth.js        the only file that knows HOW auth happens
js/inventory.js   builds the cards, drives the detail dialog
js/data/items.js  product data (hardcoded for now)
docs/             build specs
```

## Demo product editor

Sign in, open Inventory, then choose **Manage products**. Add, edit, or delete sample products; use **Restore original samples** to return to the six starter items. Deletes and restoration ask for confirmation. Cancel or Escape closes an editor without saving.

Changes are stored under `jm_demo_inventory_v1` in this browser's localStorage on the same site address. They survive reloads but are not shared across browsers/devices, and clearing site data removes them. Everyone who signs in on this browser shares this demo inventory. This is a demo management tool, not a production admin permission system.

The editor validates product fields, prices, categories, and sample stock levels. Image paths must point to a file in `images/` (for example `images/honey.jpg`); a blank path uses the placeholder. Missing images fall back to the placeholder. No upload service is connected. A storage failure or conflicting change from another tab is reported instead of claiming a save succeeded.

Run `node tests/product-store.test.mjs` for persistence/validation checks.

## Implementation status

Static HTML/CSS/JS, no build step. No backend of its own yet.

- **Accounts are real: Amazon Cognito.** `AUTH_MODE = 'cognito'` in `js/auth.js`.
  User pool `us-east-2_RoosFg8TI` in **us-east-2 (Ohio)** — the AWS project is
  limited to that Region. App client `joy-mountain-web` is a single-page-app
  client with **no client secret**, signing in with SRP. Sign-in is by email;
  sign-up requires email + name and a 6-digit emailed code (`confirm.html`).
  The pool and client IDs in `auth.js` are not secrets.
- **AWS Amplify** comes from esm.sh via the import map in each page's `<head>`,
  pinned to **6.22.2**. To upgrade, change the version in all five pages
  together. Sessions persist across tabs (Amplify keeps tokens in localStorage).
- `auth.js` turns Cognito errors into plain messages (wrong password, email
  already used, wrong or expired code, too many attempts). Signing in to an
  account that was never confirmed goes to `confirm.html`.
- **Offline fallback:** `AUTH_MODE = 'local'` still works with no network. It keeps
  accounts in localStorage, SHA-256 hashed with no salt. Development only —
  never deploy this way. The local confirmation code is `123456`.
- **Starter inventory** is in `js/data/items.js`; the editor stores a browser-local copy through `js/product-store.js`.
- Six fictional demo products include sample prices, descriptions, categories, ingredients/materials, and stock states. Each uses the existing placeholder image, with no missing photo references. The inventory page, cards, and detail dialog label the products as demos. To replace one, edit its record in `js/data/items.js`, add a real photo path, and set `isDemo: false`. Remove the page-wide demo notice only once the inventory is real.
- **Nothing is deployed yet.** Product data is not in a database; the Manage
  page is not limited to admins. Both are Stage 3 (API Gateway + Lambda +
  DynamoDB, with an `admin` Cognito group checked server-side).

Remaining work and build order: `docs/inventory-spec.md`
