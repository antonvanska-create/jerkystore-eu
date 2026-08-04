# Jerky Store — Shopify Theme

A modern, custom-built Online Store 2.0 theme for [jerky.store](https://jerky.store) (Jerky Store Europe).
Built from scratch — no Dawn fork — with the current store's full feature set as the baseline.

## Connecting to Shopify

1. In Shopify admin: **Online Store → Themes → Add theme → Connect from GitHub**.
2. Pick this repository and the branch you want to preview.
3. The theme appears in the theme library — use **Preview** / **Customize**.

Legal policies (privacy, terms, shipping, refund, imprint) are pulled straight from
**Settings → Policies** in Shopify admin and rendered in the footer automatically.

## Structure

```
assets/       base.css (design system, settings-driven), theme.js (vanilla JS, no dependencies)
config/       settings_schema.json (colors, typography, layout, cards, cart, search, social)
layout/       theme.liquid, password.liquid
locales/      en.default.json, de.json (other languages via Shopify Markets / translation apps)
sections/     header/footer groups + homepage, collection, product, blog, B2B building blocks
snippets/     product-card, price, cart drawer parts, facets, icons, localization, …
templates/    JSON templates incl. index, product, collection, blog, article,
              page.b2b, page.contact, cart, search, customers/*, gift_card, password
```

## Feature parity with the current store

- **Cart drawer** with free-shipping progress bar (default threshold €75), order note / gift
  message, AJAX line updates.
- **Collection pages** with Shopify Search & Discovery filters (availability, brand, price, and
  any metafield filters configured in admin), 9 sort options, AJAX filtering.
- **Product page** with variant pills (multipack variants supported), unit price (Grundpreis),
  "Tax included" note, inventory status, dynamic checkout buttons, quantity stepper,
  Taste-o-meter bars, heat level, ingredient/nutrition/producer accordions (metafield-driven),
  app blocks (`@app`) for Judge.me & friends, product recommendations.
- **Predictive search** modal (products, suggestions, collections).
- **Localization** selectors (country/currency + language) in footer and mobile menu — works
  with Shopify Markets (11 languages / 31 countries on the live store).
- **Blog** index with tag filter + article template with share buttons and optional comments.
- **B2B lander** (`page.b2b` template) mirroring the current wholesale pitch: stats bar,
  office/retail audiences, 3-step onboarding, brand list, 6 benefit cards, 8-question FAQ,
  and a proper contact form. Assign the template to the B2B page in admin.
- **Newsletter** signup (posts to Shopify customer form, tagged `newsletter`).
- **Payment icons, social links, policy links** in the footer.

## Apps (complemented, not replaced)

The theme is app-agnostic and leaves room for the current stack: Judge.me (app blocks on the
product template + rating metafields on cards), Klarna OSM, Appstle Subscriptions, Essential
Preorder/Upsell, B2B Handsfree + Wholesale Pricing Discount, Sprout, Pandectes GDPR, PushOwl,
Shopify Forms. App embeds render via `content_for_header`; product-page app blocks can be added
in the theme editor.

## Metafields used (all optional — blocks hide when empty)

| Metafield | Used for |
|---|---|
| `custom.ingredients` | Ingredient list accordion |
| `custom.nutrition` | Nutrition facts accordion |
| `custom.producer` | Producer information accordion |
| `custom.heat_level` (1–5) | Heat level flames |
| `custom.saltiness` / `custom.sweetness` / `custom.softness` / `custom.spiciness` (0–100) | Taste-o-meter |
| `custom.badge` | Extra product-card badge |
| `reviews.rating` / `reviews.rating_count` | Star ratings (written by Judge.me) |

Keys are configurable per block in the theme editor.
