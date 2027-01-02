# Kesar Bakes — Menu, Cart & Accessibility/Performance Audit

Live Site: https://github.io

## Audit

| Category | Before | After |
|---|---|---|
| Performance | 76 | 99 |
| Accessibility | 91 | 100 |
| Best practices | 96 | 100 |
| SEO | 91 | 100 |

### Fixes
1. **Missing meta description (`index.html`)** -> Added `<meta name="description">` summarizing Kesar Bakes' menu and custom cake enquiry service -> Search engines and link previews now display an accurate page summary.
2. **Missing favicon causing console 404 error (`index.html`)** -> Added an inline SVG `<link rel="icon">` in `<head>` -> Eliminated browser console errors on page load.
3. **Invalid list markup around menu cards (`index.html`)** -> Replaced `<ul id="menu">` with `<div id="menu">` since menu items render as `<article>` elements -> Screen readers now announce the menu grid cleanly without invalid list semantics.
4. **Non-sequential heading order (`index.html`)** -> Added an `<h2>Bakes & treats</h2>` section heading between `<h1>Our menu</h1>` and `<h3>` item titles -> Keyboard and screen-reader users can now navigate sections in logical heading order.
5. **Lazy-loading applied to LCP hero image (`app.js`)** -> Set `fetchPriority = "high"` on the first visible menu image (`index === 0`) and `loading = "lazy"` only on subsequent images, with explicit `width` and `height` attributes -> The top image loads immediately without layout shift, boosting mobile Performance from 76 to 99.
6. **Small touch targets and missing focus outlines (`styles.css`)** -> Styled buttons and inputs with `min-height: 44px`, spacing gaps, high-contrast cocoa-on-cream colors (`#4A2C21` on `#FFF6E9`), and a `3px solid #4A2C21` `:focus-visible` ring -> Mobile users can tap buttons accurately without mis-taps, and keyboard users can clearly see where focus is.
7. **Missing form autocomplete and input guidance (`index.html`)** -> Added `autocomplete="name"`, `autocomplete="tel"`, and `aria-describedby="phone-help"` helper text to the enquiry form -> Browsers autofill contact details smoothly and assistive technologies read clear input instructions.

Reports: `lighthouse-before.html`, `lighthouse-after.html`, `audit_log.xlsx`.
