# Menu design guidance

These instructions apply to the entire repository and to all future menu changes.
Preserve the established **Retro Parlour** design unless the user explicitly requests
a different direction. Apply requested design-system changes consistently across
both TVs and update this file and the design notes in `README.md` in the same change.
Routine content edits should use the existing design without restyling components.

## Project structure

- `style.css` owns the shared palette, typography, components, and layout.
- `app.js` renders both menus and handles viewport scaling and fullscreen controls.
- `screen1-data.js` and `screen2-data.js` own menu names, descriptions, prices, and artwork paths.
  Screen 1 uses `cups`, `drink`, `scoops` (sizes, add-ons, and caption),
  `waffles.options`, and `buildYourOwn`; screen 2 uses `photos`, `options`,
  `price`, and `buildYourOwn`. Both build-your-own sections share `waffle-choices.js` for sauces and toppings.
- `screen1.html` and `screen2.html` are the TV entry points. `index.html` opens the chooser and supports `?screen=2`.
- `assets/README.md` records illustration provenance and prompts.
- `export_menu.py` produces still PNGs with optional Python/Playwright tooling;
  keep export dependencies in `requirements-export.txt`, outside the static site's runtime.

Keep the site static and self-contained. Retain local assets and system fonts;
do not add remote font services or runtime dependencies for routine design changes.

## Visual direction

Use a warm, printed ice-cream-parlour aesthetic: paper-yellow backgrounds, blue ink,
bold typography, restrained tilted panels, illustrated desserts, and subtle halftone
texture. Both TVs must look like parts of the same menu system. Reuse shared classes
and tokens instead of introducing screen-specific variations without a content need.
Avoid unrelated gradients, glossy effects, rounded dashboard cards, extra badges,
and decorative elements that compete with menu names or prices.

## Color palette

Use the existing CSS custom properties for new styles. Do not introduce near-duplicate
colors or a new accent palette as part of an ordinary menu edit.

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#E8E0C0` | Page and canvas background |
| `--ink` | `#12364A` | Deep blue primary text, rules, and line art |
| `--panel` | `#DED1AC` | Light warm scoop and photo panel background |
| `--brick` | `#782E24` | Dark brick item prices and restrained accents |
| `--seafoam` | `#397A73` | Secondary decorative accent; not menu text |
| `--ochre` | `#E4AC55` | Scoop caption and photo backdrop |
| `--price-ink` | `#38251B` | Dark brown text on ochre |
| `--rule` | `#12364A70` | Translucent blue dashed item dividers |

Use `--price-ink` on `--ochre` for the scoop caption and `--rule` for dashed item
dividers. Keep these supporting treatments consistent, including SVG accents.
Keep menu copy on solid backgrounds; texture belongs on artwork. Preserve readable
contrast, and do not use an accent color as the sole way to convey information.
Target at least **7:1** computed sRGB contrast for all menu text and prices on
their actual backgrounds, even large text. Current pairs are approximately 9.6:1
for ink on paper, 8.4:1 for ink on the scoop panel, 7.16:1 for brick on paper,
and 7.13:1 for price ink on ochre. These are design targets, not a guarantee of
readability on a particular TV; check the physical display under store lighting.
Keep the paper background aligned with existing artwork. Prefer darker text to
brightening the whole canvas, and reserve seafoam for decoration.
If an intentional palette change affects the page background, also update the
`theme-color` metadata in all three HTML entry points.

## Typography

Preserve these font stacks and roles. Sizes below are CSS pixels on the native
1920 × 1080 canvas, before viewport scaling.

| Role | Font stack | Existing treatment |
| --- | --- | --- |
| Brand name | `'Times New Roman', Times, serif` | Bold italic, 84px, line-height .95, tracking -4px |
| Section and screen 2 menu headings | `'Times New Roman', Times, serif` | Bold italic, 56px, line-height 1.1, tracking -1.5px |
| Screen 1 cup, drink, and waffle option names | `'Times New Roman', Times, serif` | Bold italic, 48px, line-height 1.04, tracking -1px |
| Screen 2 waffle option | `Helvetica, Arial, sans-serif` | Bold, 44px, line-height 1.1, tracking -1px |
| Customization headings | `Helvetica, Arial, sans-serif` | Bold, line-height 1.15; 30px on screen 1, 44px for screen 2's flavor prompt, and 36px for its sauce and topping prompts |
| Descriptions and choices | `'Courier New', Courier, monospace` | Bold, 26px; TV 1 uses 24px for Sahlab and 22px for the Dubai Chocolate Strawberry Cup description |
| Item prices | `'Times New Roman', Times, serif` | Bold, 48px, brick on paper |
| Scoop panel heading | `'Times New Roman', Times, serif` | Bold italic, 52px |
| Scoop sizes and add-ons | `Helvetica, Arial, sans-serif` | Bold 26px sizes; bold 24px add-on names |
| Scoop prices | `'Times New Roman', Times, serif` | Bold 44px sizes; 32px add-ons; blue on panel |
| Scoop caption | `Helvetica, Arial, sans-serif` | Bold 24px, dark brown on ochre |

All small menu descriptions, choices, and add-on names use weight 700
for TV-distance readability. Screen 1 uses **Sauces (Up to 2 + 1 Drizzle)** and **Toppings (Up to 3)** for waffle
customization. Mark recommended sauces with a brick-red star and explain it below the sauce list. Screen 2 uses three numbered steps. Step 1 displays only the flavor
prompt, and Step 3 specifies **(up to 3)**.
The default body font is `Helvetica, Arial, sans-serif`. Setup controls use the same
sans-serif stack at bold 18px.
Do not substitute a new font or reduce type sizes to squeeze in more
content. First refine spacing or line breaks while preserving the item's meaning;
make necessary typography adjustments at the shared component level and check both TVs.

## Layout and component patterns

- Compose at **1920 × 1080 landscape**. Scale the complete canvas proportionally
  using `app.js`; center it with margins at other aspect ratios. Keep every item
  visible without scrolling, stretching, or cropping.
- Screen 1 uses a brand bar and **four sections**: both strawberry cups and Sahlab
  stacked as three photo rows at top left, Ice Cream at bottom left, the
  waffle photo beside three named options at top right, and Build-Your-Own Waffle
  Stick at bottom right. Each cup/drink row has its photo on the left, name and
  price on a shared heading line, and description below. Keep every sauce and topping visible.
  Baseline: 28px vertical / 44px horizontal canvas padding, an 80px brand bar,
  20px header gap, an 824px left column, and a 48px column gap. Columns have
  independent rows: left 7:3 (about 70% refreshments / 30% scoops), right 490px
  for waffle options and the remaining space for Build Your Own. Both use a 28px
  row gap. Sauces use two text columns; toppings use one.
- Both TVs display **Lakeside Convenience** as the brand, with the brand bar
  shifted upward 12px. Do not reintroduce the former top-right subtitle.
- Screen 2 uses the same brand bar and column widths as screen 1. Its 520px top
  row shows the two bubble waffle photos side-by-side in the left panel and lists the
  three named options under the menu heading on the right. A single photo centers in the panel.
  Below a 28px gap, the full-width Build-Your-Own Bubble Waffle section uses three
  groups for flavor, sauce, and toppings. A double rule leads into this section.
- Keep item names and prices aligned on a shared heading row, descriptions below,
  and illustrations beside the copy. Prices must remain fully visible and unbroken.
  Allow long names to wrap without colliding with adjacent rows or artwork.
  Screen 2 places each section price inline immediately after its heading text.
- Both screens keep the brand bar and waffle heading at -2 degrees. The scoop
  and bubble waffle photo panels tilt -1 degree. Keep dense product copy and
  choice lists level and check transformed edges for clipping.
- The user-requested **Best-Priced Scoops in Sylvan Lake!** caption floats visually
  above the scoop panel's upper-right edge, at a 4-degree tilt. Keep it stationary,
  readable, and clear of product copy, prices, and the adjacent sections.
- The **Perfect for Winter!** sticker sits beside Sahlab. Keep it stationary and clear of the drink name and price.
- Retain dashed item dividers and the double rule above each build-your-own section.
  Extend these patterns for new elements.
- Keep fullscreen setup controls outside the scaled canvas, keyboard accessible,
  and hidden when idle or in fullscreen, as currently implemented.

## Artwork and motion

Use local dessert illustrations with navy outlines, warm natural dessert colors,
ochre details, and subtle printed shading. Match the paper background or use
compatible transparency. Keep the entire dessert visible with `object-fit: contain`.
Screen 1 uses the four user-supplied, AI-edited transparent product photos in
`assets/`: the two strawberry cups, `sahlab.png`, and `waffle-stick.png`. Preserve
their natural colors with normal blending and no halftone overlays. Place static
ochre or seafoam oval backdrops and subtle offset ink dots behind the four photos.
The stacked cup and Sahlab rows use 180px photo areas with 180px-wide, 196px-high
backdrops. Preserve full photo coverage through the wobble without overlapping
copy or prices. The waffle retains its taller 140px-wide backdrop.
Screen 2 follows the same photo treatment with 292px-wide ochre and seafoam
backdrops. The two cutouts tilt outward by four degrees relative to the photo
panel. Keep all texture away from text.
Record new or replacement artwork provenance in `assets/README.md`.
The photos on both screens have AI edits and reconstructed details. Preserve that provenance.
The lighthouse is a simplified motif, not the official store logo.

Photos sway by 1.2 degrees to either side of their resting angles over ten seconds,
with staggered timing.
Preserve their display scale during animation, keep menu text and prices stationary,
and preserve the `prefers-reduced-motion` override.
Keep decorative image alt text empty when adjacent text supplies the information;
retain semantic headings and accessible labels.

## Menu content and behavior

Edit menu content in `screen1-data.js`, `screen2-data.js`, or `waffle-choices.js`; do not duplicate it in HTML or CSS. Preserve
confirmed item names, descriptions, prices, and upgrade notation unless asked to
change them. A `null` or empty price stays hidden. Never invent prices, promotions,
serving claims, or badges to fill space. Preserve safe text escaping, screen
selection, hourly refresh, viewport fitting, and fullscreen behavior.

## Verification before delivery

For menu content, code, style, or artwork changes:

1. Run `node --test tests/menu.test.js` and address relevant failures. These checks
   cover behavior and assets; they do not establish visual correctness.
2. Serve locally with `python -m http.server 8000 --bind 127.0.0.1`. Inspect both
   `/screen1.html` and `/screen2.html` at 1920 × 1080 and a smaller 16:9 viewport
   such as 1280 × 720. Check a different aspect ratio when modifying canvas fitting.
3. Check long names, description wrapping, every visible price, customization spacing,
   artwork overlap, and tilted edges. Confirm both screens use the same design system.
4. For motion or control changes, check reduced motion, keyboard focus, and
   fullscreen entry/exit as applicable.

For documentation-only changes, review the diff and check guidance against the
current source; no runtime tests are required. Report any verification you could
not perform rather than claiming it passed.
