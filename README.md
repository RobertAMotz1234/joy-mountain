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

## Status

Static HTML/CSS/JS. No backend yet.

- **Auth is a local stub.** `AUTH_MODE = 'local'` in `js/auth.js` keeps accounts
  in localStorage, SHA-256 hashed with no salt. Development only — never
  deploy this way. The Cognito path is written but commented out.
- **Inventory data is hardcoded** in `js/data/items.js`.
- **Nothing is deployed.** No database, no AWS.

Remaining work and build order: `docs/inventory-spec.md`
