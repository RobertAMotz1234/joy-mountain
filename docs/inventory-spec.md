# Inventory Section — Build Spec

**Project:** Faith on Joy Mountain
**Captured:** 2026-09-14
**Status:** Not started. Recorded for a later build.

---

## Inventory card

Each product on the Inventory page gets its own **clickable card**.

The card displays:

- Product image
- Product title / name
- Short description
- Price / amount
- Availability or stock status, if applicable

## Product details

The **entire card** is clickable / tappable.

Selecting a card opens a detailed view for that specific product — either a dedicated product-details page or a well-designed modal, whichever fits the application architecture best. (See *Open decisions* below.)

The detailed view includes:

- Larger product image
- Additional product images, if available
- Product title
- Full detailed description
- Price
- Quantity, weight, or size
- Current availability / stock
- Category: homegrown, handmade, locally produced, or other applicable
- Details explaining exactly what the product is
- Where / how it was grown, produced, or made, when applicable
- Ingredients or materials, when applicable
- Any additional product-specific information

## Example

**Card:**

```
Mountain Honey
Raw local honey
$12.00
[Product Image]
```

**On click** — a detailed view with jar size, full description, ingredients, where it came from, harvest/production information, additional photos, price, and current availability.

## Design requirements

- Consistent with the existing Faith on Joy Mountain design
- Cards clean, responsive, and easy to use on **both desktop and mobile**
- **Do not remove or break** existing registration, login, authentication, or inventory functionality
- Before making changes, inspect the existing project structure and reuse current components, styling system, database structure, authentication, and AWS configuration wherever appropriate
- Implement into the existing application rather than rebuilding from scratch

---

## Implied data model

This spec answers the open question of what one inventory item needs. Draft shape:

```js
{
  id:               'mountain-honey',
  name:             'Mountain Honey',
  shortDescription: 'Raw local honey',        // card
  fullDescription:  '...',                     // detail view
  price:            12.00,
  image:            'url',                     // primary
  images:           ['url', 'url'],            // additional, optional
  availability:     'in_stock',                // in_stock | low | out_of_stock
  size:             '16 oz jar',               // quantity / weight / size
  category:         'homegrown',               // homegrown | handmade | local | other
  origin:           'Harvested from our hives on the north ridge, Aug 2026',
  ingredients:      ['Raw wildflower honey'],  // or materials, optional
  notes:            '...'                      // product-specific extras, optional
}
```

Fields likely optional per item: `images`, `ingredients`, `origin`, `notes`. The card only needs `name`, `shortDescription`, `price`, `image`, `availability` — so the card can be built and working before the detail fields are filled in.

---

## Open decisions

**1. Modal vs. dedicated page.** The spec leaves this to architecture fit. Worth weighing: a dedicated page (or a URL-addressable modal) gives each product a shareable link and works with the Back button. A plain modal is simpler but a product can't be linked to directly. For a storefront, linkable products usually matter.

**2. Where product data lives.** Planned as DynamoDB with images in S3, but see the note below.

---

## Reality check at time of capture

The spec says to reuse the existing "database structure, authentication, and AWS configuration." As of 2026-09-14 those do not exist yet:

- **No database.** Item data will need to be hardcoded in a JS array first.
- **No AWS.** Nothing is deployed; the site runs locally via `npx serve`.
- **Authentication is a local stub** — `AUTH_MODE = 'local'` in `js/auth.js`, accounts in localStorage. Real Cognito auth is commented out and ready but not switched on.
- **Styling system does exist** — `css/styles.css` with CSS custom properties at the top (`--accent`, `--radius`, `--shadow`, etc.). Card styles should use those variables so the inventory page matches the auth pages.

Recorded so a future build doesn't go hunting for infrastructure that was never created.

## Suggested build order

1. Card grid with hardcoded fake items — no AWS, fast visual feedback
2. Detail view (decide modal vs. page first)
3. Git + dev environment
4. Amplify: flip `AUTH_MODE` to `cognito`
5. Real data from DynamoDB
6. Images in S3
7. Admin group + gated add/edit/delete, **with the permission check enforced server-side, not just hidden in the UI**
