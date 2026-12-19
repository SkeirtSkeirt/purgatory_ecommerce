# Virtual Try-On — Landing Page Before/After Demo

Static assets for the "See the fit before it ships." showcase in
`src/pages/LandingPage.jsx`. Everything in `public/` is served at the site
root, so reference these files as `/vto/<name>` (no `public` prefix).

## Expected files

Place two images in this folder with these exact names:

| File                          | Constant in LandingPage.jsx | What it shows                                      |
| ----------------------------- | --------------------------- | -------------------------------------------------- |
| `landing-before.jpg`          | `BEFORE_PERSON_URL`         | The customer's original front-facing photo         |
| `landing-after.jpg`           | `AFTER_VTO_URL`             | The same photo with the archival piece fitted      |

## Wiring it up

At the top of `src/pages/LandingPage.jsx`:

```js
const BEFORE_PERSON_URL = '/vto/landing-before.jpg';
const AFTER_VTO_URL = '/vto/landing-after.jpg';
```

## Guidelines

- Format: prefer `.jpg` or `.webp` for real-person photos (smaller than PNG).
- Dimensions: keep BOTH images the exact same size and roughly 3:4 portrait so
  the `object-cover object-top` crop lines up between the Original and
  With Garment tabs with no shift.
- Until both files exist, the frame renders as an empty `#EBE8E1` panel by
  design (no broken-image icon) so the toggle and layout stay testable.
