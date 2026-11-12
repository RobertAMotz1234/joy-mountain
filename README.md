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
js/config.js      non-secret settings: the CloudFront image address
js/inventory.js   builds the cards, drives the detail dialog
js/data/items.js  product data (hardcoded for now)
docs/             build specs
```

## Demo product editor

Sign in, open Inventory, then choose **Manage products**. Add, edit, or delete sample products; use **Restore original samples** to return to the six starter items. Deletes and restoration ask for confirmation. Cancel or Escape closes an editor without saving.

Changes are stored under `jm_demo_inventory_v1` in this browser's localStorage on the same site address. They survive reloads but are not shared across browsers/devices, and clearing site data removes them. Everyone who signs in on this browser shares this demo inventory. This is a demo management tool, not a production admin permission system.

The editor validates product fields, prices, categories, and sample stock levels. An image path is either a photo in the image bucket (for example `products/mountain-honey/main-v1.webp`) or a file in this site's `images/` folder; a blank path uses the placeholder. Full URLs, `..`, and anything else are rejected. Missing images fall back to the placeholder. No upload service is connected. A storage failure or conflicting change from another tab is reported instead of claiming a save succeeded.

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
- Six fictional demo products include sample prices, descriptions, categories, ingredients/materials, and stock states, each with a stock photo served from CloudFront (see **Product images** below). The inventory page, cards, and detail dialog label the products as demos. To replace one, edit its record in `js/data/items.js` and set `isDemo: false`. Remove the page-wide demo notice only once the inventory is real.
- If you used the editor before the photos were added, your browser still holds the old copy with placeholder paths. Choose **Manage products → Restore original samples** once to see the photos.
- **Nothing is deployed yet.** Product data is not in a database; the Manage
  page is not limited to admins. Both are Stage 3 (API Gateway + Lambda +
  DynamoDB, with an `admin` Cognito group checked server-side).

Remaining work and build order: `docs/inventory-spec.md`

## Product images: private S3 + CloudFront

```
Browser ──HTTPS──▶ CloudFront edge location ──(only on a cache miss,
                   (cached copy, near the       signed with OAC)──▶ S3 bucket, us-east-2
                    visitor)                                        (private, encrypted)
```

Product data stores only each photo's **S3 object key**, for example
`products/mountain-honey/main-v1.webp`. `js/inventory.js` puts the CloudFront
address from `js/config.js` in front of it. Paths under `images/` are files in
this site and are used as-is, so the placeholder and older saved lists still
work. If the CloudFront address ever changes, only `js/config.js` changes.

The prepared photos are kept **outside this repository**, in a sibling folder
`joy-mountain-images/` whose layout mirrors the S3 keys and which holds a
`CREDITS.md` (all Unsplash License photos, photographers credited). Keeping them
out of the website folder means the only way to reach a photo is through
CloudFront.

### Security decisions

| Decision | Why |
|---|---|
| **Block Public Access on** (all four settings) | Nothing can make the bucket public, even by mistake |
| ACLs disabled (bucket owner enforced) | Access is controlled only by policy, in one place |
| **Regional REST endpoint** as the origin, not the S3 website endpoint | The website endpoint only works with a public bucket and doesn't support OAC |
| **Origin Access Control (OAC)**, not the legacy OAI | CloudFront signs its requests to S3; current AWS recommendation |
| Bucket policy allows only `s3:GetObject`, only for this one distribution | Least privilege. No list permission, so a missing file returns 403 and doesn't reveal what exists |
| Viewer protocol: redirect HTTP → HTTPS | Everything encrypted in transit |
| Allowed methods GET and HEAD only | Read-only |
| Encryption **SSE-S3** | Encrypted at rest at no extra cost |
| S3 **Standard** storage class | The photos are under the 128 KB minimum billable size of the Infrequent Access classes, so Standard is cheapest |
| `Cache-Control: public, max-age=31536000, immutable` on each photo + **versioned names** (`main-v1`, `main-v2`) | Long caching at the edge and in browsers; replacing a photo means a new name, so no stale images and no invalidations |
| WAF off | The distribution only serves static photos; AWS Shield Standard (free, automatic) still covers network-level DDoS |

### Replacing or adding a photo

1. Prepare it as 1200 × 900 WebP, metadata stripped.
2. Upload it under a **new** name, e.g. `products/<id>/main-v2.webp`, with the
   `Cache-Control` metadata above. Never overwrite an existing key.
3. Point the product's `image` at the new key.

### Testing

```
npm test
```

covers persistence and validation, including which image paths are accepted
and that URLs, `..` and other tricks are rejected. To check the AWS side:

| Check | Expected |
|---|---|
| Photo through CloudFront over HTTPS | `200`, `content-type: image/webp` |
| Same photo straight from S3 | `403 AccessDenied` |
| Second request for the same photo | `x-cache: Hit from cloudfront` |
| `http://` address | `301` redirect to `https://` |
| `PUT` / `DELETE` / `POST` | `403` |

### Cost

About **$0/month** for a portfolio: S3 storage for ~0.5 MB is a fraction of a
cent, transfer from S3 to CloudFront is free, and this traffic is far inside
CloudFront's always-free allowance. The distribution is on pay-as-you-go; the
flat-rate Free plan could not be attached because the account's role lacks the
`PricingPlanManagerFullAccess` permissions. WAF was removed because on
pay-as-you-go it is billed monthly. A zero-spend AWS Budget alerts on the first
cent. Check current AWS pricing before changing anything.

### Troubleshooting

- **Photos show the grey placeholder:** the browser's saved product list
  predates the photos — use **Restore original samples**. Otherwise open the
  photo address directly; a `403` there usually means the key is misspelled
  (missing files return 403, not 404).
- **A replaced photo still shows the old image:** it was uploaded under the same
  name. Use a new versioned name instead.
- **Direct S3 link works for someone:** it shouldn't — check Block Public Access
  is still on and the bucket policy hasn't been widened.

### Cleanup

1. CloudFront: **Disable** the distribution, wait for it to finish deploying,
   then **Delete** it.
2. S3: empty the image bucket, then delete it.
3. Check **WAF & Shield → Protection packs (web ACLs)** is empty.
4. Point `js/config.js` elsewhere or revert the product image paths.
