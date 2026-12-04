# Joy Mountain

A demo storefront for homegrown, handmade and locally produced goods, built on a serverless AWS backend. Visitors sign up and sign in with Amazon Cognito, browse products loaded from DynamoDB through API Gateway and Lambda, and see photos served from a private S3 bucket through CloudFront. Admins manage the product list, and the server enforces who may change it.

**Live site:** https://main.d1uqn4wd2h771z.amplifyapp.com (create an account to browse; the products are fictional demos)

![The Joy Mountain storefront: a grid of product photos with names, prices and stock levels](docs/images/storefront.png)

<details>
<summary>More screenshots</summary>

![Product detail dialog with photo, price, origin and ingredients](docs/images/product-detail.png)

![Sign-in page](docs/images/sign-in.png)

</details>

## Architecture

```mermaid
flowchart LR
    U[Visitor's browser]
    subgraph AWS["AWS, us-east-2"]
        AMP[Amplify Hosting<br/>static site]
        COG[Cognito user pool<br/>sign-up, sign-in, admin group]
        API[API Gateway HTTP API<br/>JWT authorizer, throttling]
        L1[Lambda<br/>list products]
        L2[Lambda<br/>save product, admin only]
        DB[(DynamoDB<br/>products)]
        CF[CloudFront<br/>hotlink function]
        S3[(S3 bucket<br/>private photos)]
    end
    GH[GitHub repo] -- push to main --> AMP
    U -- HTML, CSS, JS --> AMP
    U -- SRP sign-in --> COG
    U -- ID token --> API
    API --> L1 --> DB
    API --> L2 --> DB
    U -- photos --> CF -- OAC --> S3
```

## What this project demonstrates

| Area | How |
|---|---|
| Authentication | Cognito user pool with email sign-up, emailed verification code and an `admin` group; SPA client with no client secret, SRP sign-in |
| Authorization | API Gateway JWT authorizer rejects unsigned requests with `401`; the save function checks the `admin` group itself and returns `403` (defence in depth) |
| Least-privilege IAM | One role per Lambda: the list role may only `Scan`, the save role may only `PutItem`/`DeleteItem`, each on one table |
| Infrastructure as code | The whole backend is one CloudFormation template (`infra/stage3-api.yaml`), changed only through reviewed change sets |
| Private storage | S3 with Block Public Access, reachable only through CloudFront Origin Access Control |
| Edge logic | A CloudFront Function blocks other sites from hotlinking the photos |
| CI/CD | Every push to `main` redeploys through Amplify Hosting; `amplify.yml` publishes only the files the site needs |
| Cost control | On-demand DynamoDB, API throttling, 14-day log retention and an AWS Budgets alert; about $0/month at portfolio traffic |
| Front end | Plain HTML, CSS and ES modules with no build step; accessible dialogs, keyboard focus states and reduced-motion support |

Each piece is explained in detail below.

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
css/tokens.css    design tokens: colours, fonts, spacing, motion (the Garden theme)
css/base.css      shared base rules: overflow, focus rings, reduced motion
css/styles.css    page styling, built on the tokens
js/auth.js        the only file that knows HOW auth happens
js/config.js      non-secret settings: the CloudFront image address, the API address
js/product-source.js  gets/saves products: the API (real sign-in) or browser storage (offline mode)
js/product-store.js   product validation + the offline browser-storage fallback
js/inventory.js   builds the cards, drives the detail dialog
js/data/items.js  the six original sample products (also loaded into DynamoDB)
infra/            CloudFormation template for the backend + DynamoDB seed data
docs/             build specs and README screenshots
amplify.yml       AWS Amplify Hosting build settings (what gets published)
```

## Demo product editor

Sign in with an account in the Cognito **`admin`** group, open Inventory, then choose **Manage products** (other accounts don't see the link, and opening `manage.html` sends them back to the inventory). Add, edit, or delete sample products; use **Restore original samples** to return to the six starter items. Deletes and restoration ask for confirmation. Cancel or Escape closes an editor without saving.

Changes are saved to the shared product list in DynamoDB through the product API (see **Backend** below), so every visitor sees them on every device. **Restore original samples** resets that shared list for everyone. Products are shown sorted by name.

The editor validates product fields, prices, categories, and sample stock levels, and the save function checks them again on the server. An image path is either a photo in the image bucket (for example `products/mountain-honey/main-v1.webp`) or a file in this site's `images/` folder; a blank path uses the placeholder. Full URLs, `..`, and anything else are rejected. Missing images fall back to the placeholder. No upload service is connected. Failures are reported in plain words instead of claiming a save succeeded: an expired session, "only admins can change products" (403), too many requests (429), or the service being unreachable.

Run `npm test` for validation and offline-storage checks.

## Implementation status

Static HTML/CSS/JS, no build step, with a serverless backend for products.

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
- **Products live in DynamoDB**, reached through the product API (see **Backend**). `js/data/items.js` holds the six original samples, used to seed the table and by **Restore original samples**. In offline `local` mode the pages use a browser-storage copy instead.
- Six fictional demo products include sample prices, descriptions, categories, ingredients/materials, and stock states, each with a stock photo served from CloudFront (see **Product images** below). The inventory page, cards, and detail dialog label the products as demos. To replace one, edit its record in `js/data/items.js` and set `isDemo: false`. Remove the page-wide demo notice only once the inventory is real.
- **Hosted on AWS Amplify** (see **Hosting** below).
- **Admins only, enforced by the server.** Only members of the Cognito group
  **`admin`** can change products: the save function reads the
  `cognito:groups` claim from the verified token and refuses everyone else
  with `403`. The page also hides **Manage products** from non-admins and
  sends them from `manage.html` back to the inventory, but that is only
  tidiness — the server makes the decision. **After adding someone to
  `admin`, they must sign out and back in** to get a token that lists it. To
  add or remove an admin: Cognito → the user pool → Groups → `admin`.

Remaining work and build order: `docs/inventory-spec.md`

## Backend: products API (serverless, CloudFormation)

```
Browser ──HTTPS + Cognito ID token──▶ API Gateway (HTTP API) ──▶ Lambda ──▶ DynamoDB
                                       1. token valid?  no → 401      2. admin?  no → 403
                                       CORS: live site + localhost     (save function only)
                                       throttle: 5 req/s, burst 10 → 429
```

Everything is defined in **`infra/stage3-api.yaml`** and deployed as the
CloudFormation stack **`joy-mountain-api`** in us-east-2. Nothing was built by
hand in the console.

| Piece | What it does |
|---|---|
| DynamoDB table `joy-mountain-products` | The shared product list. Partition key `id`. On-demand billing ($0 when idle), encrypted at rest. `DeletionPolicy: Retain`, so deleting the stack keeps the data |
| Lambda `joy-mountain-list-products` | `GET /products` — returns every product (paginated Scan) |
| Lambda `joy-mountain-save-product` | `PUT` / `DELETE /products/{id}` — **checks the `admin` group itself**, then validates the product (id, name, price, category, stock level, image path, size) before writing |
| Two IAM roles, one per function | Least privilege: the list role may only `Scan` this table; the save role may only `PutItem`/`DeleteItem` on it. Each may write only to its own log group |
| Log groups | 14-day retention instead of keeping logs forever |
| HTTP API + JWT authorizer | Every route needs a valid ID token from this user pool for this app client; otherwise `401` before any function runs |
| CORS | Browsers may call it only from the live site and `http://localhost:3000` |
| `$default` stage | Auto-deploys; throttled to 5 requests/second (burst 10) so a runaway script can't run up a bill |
| Lambda permissions | Only this API, on its own routes, may invoke the functions |

**Defence in depth:** API Gateway checks *who you are* (signed in to Joy
Mountain), the save function checks *what you may do* (admin). Hiding the
Manage link in the page is only tidiness on top.

### Changing the backend

Edit `infra/stage3-api.yaml`, then CloudFormation → `joy-mountain-api` →
**Update stack → Create a change set** → upload the file → tick the IAM
acknowledgement. **Review the change set before executing:** check nothing
you didn't intend is *Modify* / *Remove*, and that no resource shows
**Replacement: True** (for the table that would mean losing data). Don't edit
these resources in the console — that creates drift from the template.

### Seed data

`infra/seed-products.json` is the six samples in DynamoDB's JSON format. To
load them (e.g. into a new table), in AWS CloudShell in us-east-2:

```
aws dynamodb batch-write-item --request-items file://seed-products.json
aws dynamodb scan --table-name joy-mountain-products --select COUNT
```

Or simply use **Manage products → Restore original samples** as an admin.

### Testing the backend

| Check | Expected |
|---|---|
| `GET /products` with no token, a fake token or junk | `401` |
| `PUT` / `DELETE /products/{id}` with no token | `401` |
| Save as a signed-in non-admin | `403 Only admins can change products.` |
| Save / delete as an admin | `200`, and the change shows in another browser |
| Unknown route or `POST` | `404` |
| CORS preflight from the live site or localhost:3000 | allowed; from any other site, no `access-control-allow-origin` |

The functions can also be run on their own from the Lambda console with test
events that imitate API Gateway's request (method, path id, and a
`cognito:groups` claim of `[admin]` or `[]`).

### Cost

About $0 at portfolio traffic: Lambda and DynamoDB stay inside their
always-free allowances, HTTP APIs cost about $1 per million requests, and
logs are kept 14 days. Check current pricing before relying on it.

### Cleanup

1. CloudFormation → `joy-mountain-api` → **Delete**. This removes the API,
   functions, roles and log groups.
2. The table is **retained** on purpose: delete `joy-mountain-products` in
   DynamoDB yourself if you really want the data gone.

## Hosting: AWS Amplify

Live site: **https://main.d1uqn4wd2h771z.amplifyapp.com**

```
git push ──▶ GitHub ──▶ Amplify Hosting builds ──▶ live site
                                        (amplify.yml)               (HTTPS)
```

Every push to `main` publishes the site automatically, usually within a few
minutes. Amplify's GitHub App is allowed to see **only this repository**.

The site has no real build step, but publishing the repository root would also
expose `README.md`, `docs/`, `tests/` and `package.json`. `amplify.yml`
instead copies only the files the website needs — the HTML pages, `css/`,
`js/` and `images/` — into `dist/` and publishes that folder (`dist/` is in
`.gitignore`). If you add a new top-level folder the site needs, add it to the
`cp` line in `amplify.yml` too.

| Setting | Choice | Why |
|---|---|---|
| Region | us-east-2 (Ohio) | Same Region as Cognito and the image bucket |
| Framework / build | None; `amplify.yml` copy step | Plain HTML/CSS/JS, nothing to compile |
| Environment variables | None | The site has no secrets; Cognito IDs and the CloudFront address are public by design |
| HTTPS | Automatic (Amplify certificate) | `http://` redirects to `https://` |
| Firewall (WAF) | Off | Billed monthly on this account's plan; not needed for a static demo |

**To check a deploy:** Amplify console → `joy-mountain` → branch `main` shows
*Deployed* with the latest commit. Then open the live site in a private window
and sign in.

**Cost:** Amplify Hosting bills per build minute, GB stored and GB served.
This site is a few hundred KB and builds in about a minute, so expect $0 to a
few cents a month at portfolio traffic. Check current pricing before relying
on it.

**Cleanup:** Amplify console → `joy-mountain` → App settings → General →
**Delete app**. Then remove the AWS Amplify app from GitHub → Settings →
Applications if nothing else uses it.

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
| **Hotlink protection** (CloudFront Function) | Other websites can't embed the photos and run up traffic on this distribution — see below |

### Hotlink protection

A **CloudFront Function**, `joy-mountain-hotlink`, runs on the distribution's
default behavior as a **viewer request** function: at the edge, on every
request, *before* the cache is checked — so it also covers photos that are
already cached. It reads the `Referer` header (the page that asked for the
image):

| Referer | Result |
|---|---|
| `https://main.d1uqn4wd2h771z.amplifyapp.com/...` (the live site) | allowed |
| `http://localhost:3000/...` (local development) | allowed |
| none (photo opened directly, or stripped by a privacy setting) | allowed, so real visitors never see broken images |
| anything else, including look-alikes such as `https://main.d1uqn4wd2h771z.amplifyapp.com.evil.example` | `403 Forbidden` |

**Why a CloudFront Function, not Lambda@Edge or WAF:** a header check is the
job CloudFront Functions are built for — sub-millisecond, and a free monthly
allowance far above this site's traffic. Lambda@Edge is for heavier work
(network calls, request bodies) and costs more; WAF can do this too but is
billed monthly on this account's plan.

**Limits:** this stops other sites *embedding* the photos. It does not stop
someone saving a photo they can see, and a script can fake the header. That is
acceptable: the goal is protecting the bill and bandwidth from casual reuse.

**If the site address changes** (for example a custom domain), add the new
origin to `ALLOWED`, test, and publish — otherwise the photos are blocked on
the new address.

<details>
<summary>Function code (cloudfront-js-2.0) — the live copy is in CloudFront → Functions</summary>

```js
// Hotlink protection for Joy Mountain product photos.
// Runs at the CloudFront edge on every viewer request, before the cache.
var ALLOWED = [
  'https://main.d1uqn4wd2h771z.amplifyapp.com',
  'http://localhost:3000'
];

function handler(event) {
  var request = event.request;
  var referer = request.headers.referer;

  // No Referer: a direct visit, or a browser/extension that strips it.
  // Allow, so real visitors are never shown broken images.
  if (!referer) return request;

  var value = referer.value;
  for (var i = 0; i < ALLOWED.length; i++) {
    var origin = ALLOWED[i];
    // Exact origin, followed by "/" or nothing, so a look-alike such as
    // "https://main.d1uqn4wd2h771z.amplifyapp.com.evil.example" is rejected.
    if (value === origin || value.indexOf(origin + '/') === 0) return request;
  }

  return { statusCode: 403, statusDescription: 'Forbidden' };
}
```

</details>

**Changing it:** CloudFront → Functions → `joy-mountain-hotlink` → **Build**
(edit, then **Save changes**) → **Test** (a viewer request with a `referer`
header, once with an allowed and once with another site) → **Publish**. The
published version goes live on the distribution within a few minutes. Always
test after saving: an unsaved edit tests the old code.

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
| Photo with `Referer` of the live site, of `localhost:3000`, or none | `200` |
| Photo with `Referer` of any other site | `403` |

For example:

```
curl -s -o /dev/null -w "%{http_code}\n" -H "Referer: https://evil.example/" <photo URL>
```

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
- **Photos broken on the live site but fine when opened directly:** the hotlink
  function is blocking the site's own address — check it is in `ALLOWED`
  exactly (`https://`, no trailing slash) and that the function was published.

### Cleanup

1. CloudFront → Functions → `joy-mountain-hotlink` → **Publish** tab → remove
   the distribution association, then delete the function.
2. CloudFront: **Disable** the distribution, wait for it to finish deploying,
   then **Delete** it.
3. S3: empty the image bucket, then delete it.
4. Check **WAF & Shield → Protection packs (web ACLs)** is empty.
5. Point `js/config.js` elsewhere or revert the product image paths.
