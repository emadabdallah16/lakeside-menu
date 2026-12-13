# Menu design guidance

These instructions apply to the entire repository and to all future menu changes.
Preserve the established **Retro Parlour** design unless the user explicitly requests
a different direction. Apply requested design-system changes consistently across
both TVs and update this file and the design notes in `README.md` in the same change.
Routine content edits should use the existing design without restyling components.

## Project structure

- `style.css` owns the shared palette, typography, components, and layout.
- `app.js` renders both menus and handles viewport scaling and fullscreen controls.
- `screen1-data.js` or `screen2-data.js` owns menu names, descriptions, prices, and artwork paths.
  Screen 1 uses `cups`, `scoops`, and `drinks` with shared size labels and prices
  per drink. Screen 2 uses `waffles` for both waffle categories and
  `customization` for their shared sauces and toppings.
- `screen1.html` and `screen2.html` are the TV entry points. `index.html` opens the chooser
  and supports `?screen=2`.
- `assets/README.md` records illustration provenance and prompts.
- `export_menu.py` produces still PNGs with optional Python/Playwright tooling;
  keep export dependencies in `requirements-export.txt`, outside the static site's runtime.

Keep the site static and self-contained. Retain local assets and system fonts;
do not add remote font services or runtime dependencies for routine design changes.

## Visual direction

Use a warm, printed ice-cream-parlour aesthetic: paper-yellow backgrounds, blue ink,
bold typography, restrained tilted panels, dessert artwork, and subtle halftone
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
| `--panel` | `#DED1AC` | Light warm scoop panel background |
| `--brick` | `#782E24` | Dark brick item prices and restrained accents |
| `--seafoam` | `#397A73` | Secondary decorative accent; not menu text |
| `--ochre` | `#E4AC55` | Sticker background and decorative photo backdrop |
| `--price-ink` | `#38251B` | Dark brown sticker text |
| `--rule` | `#12364A70` | Translucent blue dashed item dividers |

Use `--price-ink` on `--ochre` for stickers and `--rule` for dashed item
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
| Section heading | `'Times New Roman', Times, serif` | Bold italic, 56px, line-height 1.1, tracking -1.5px |
| Waffle category headings | `'Times New Roman', Times, serif` | Bold italic, 66px, with a 1px ink stroke and 3px underline |
| Cup, drink, and waffle option names | `'Times New Roman', Times, serif` | Bold italic, 48px, line-height 1.04, tracking -1px |
| Descriptions and waffle choices | `'Courier New', Courier, monospace` | Bold, 26px, with the Sahlab description and Hot Chocolate topping note at 24px |
| Waffle choice headings | `Helvetica, Arial, sans-serif` | Bold, 30px |
| Drink size labels | `Helvetica, Arial, sans-serif` | Bold, 26px |
| Item prices | `'Times New Roman', Times, serif` | Bold, 48px, brick on paper, with drink prices at 32px |
| Scoop panel heading | `'Times New Roman', Times, serif` | Bold italic, 52px |
| Scoop sizes and add-ons | `Helvetica, Arial, sans-serif` | Bold 26px sizes; bold 24px add-on names |
| Scoop prices | `'Times New Roman', Times, serif` | Bold 44px sizes; 32px add-ons; blue on panel |
| Scoop caption, Sahlab sticker, and cup style banner | `Helvetica, Arial, sans-serif` | Bold 24px, dark brown on ochre |

All small menu descriptions, choices, footer copy, and add-on names use weight 700
for TV-distance readability. Label the shared waffle choices **Sauces** and
**Toppings** and put the selection limits in the Build-Your-Own descriptions.
Mark recommended sauces with a
brick-red star to the right of the name and explain the star in the legend below the sauce list.
The default body font is `Helvetica, Arial, sans-serif`. Setup controls use the same
sans-serif stack at bold 18px. Preserve the Hot Drinks heading's subtle brick/seafoam offset
text shadow at only +/-1px on the native canvas to limit colored fringes.
Preserve font families and type sizes for routine copy edits. First refine spacing or
line breaks while preserving the item's meaning. Apply requested type-size changes to
the specified item. Make design-system typography changes at the shared component
level and check both TVs after any type-size change.

## Layout and component patterns

- Compose at **1920 × 1080 landscape**. Scale the complete canvas proportionally
  using `app.js`; center it with margins at other aspect ratios. Keep every item
  visible without scrolling, stretching, or cropping.
- Both TVs use 28px vertical and 44px horizontal canvas padding, an 80px brand bar,
  a 20px header gap, and a 48px column gap.
- Screen 1 divides the 824px left column between the two strawberry cups and
  the Bubble Waffle Fruit Bowl. Keep `nameBreakAfter: 2` on both cups so the
  first line ends with **Chocolate** and the second reads **Strawberry Cup**.
  Use the same break after **Bubble Waffle** in the fruit bowl name.
  Reserve space above the Belgian title for the banner.
  The right column places the 266px scoop panel above the compact Hot Drinks
  section with a 28px gap. Keep drink names, descriptions and the Sahlab photo
  on the left of the Hot Drinks table. Put shared Regular and Large headings above
  right-aligned prices. Leave unavailable sizes blank.
  A drink's status banner spans both price columns in its row.
  Put the Hot Chocolate topping note below its name in smaller type.
- Both TVs display **Lakeside Convenience** as the brand, with the brand bar
  shifted upward 12px. Do not reintroduce the former top-right subtitle.
- Screen 2 places Waffle Sticks on the left and Ice Cream Bubble Waffle on the right
  in equal-width columns. Each column has three named recipes next to one photo,
  followed by an inset Build-Your-Own row. Keep those titles on one line and
  reduce their type size only when the rendered font needs more room.
  Reserve 180px for that row so the bubble waffle description clears the footer,
  and keep its line break before **Sauce to Drizzle**.
  Show prices alongside each item name and align their right edges within
  each column. Place the
  shared sauce and topping lists beneath both columns in a double-rule footer.
  Sauces read top to bottom in three columns with balanced visible gaps between
  the labels and stars. Toppings use two compact, equal-width columns.
- Keep item names and prices aligned on a shared heading row, descriptions below,
  and illustrations beside the copy. Prices must remain fully visible and unbroken.
  Both TVs use fixed line breaks. Keep product names, sizes, add-ons, sauces
  and toppings on one line unless the data explicitly sets a break.
  Use `nameBreakAfter` for the number of words on the first line of a product
  name and `\n` between lines of a description. Break between whole ingredients.
  Preserve the full name for print. Use `fitMenuText` to shrink only text that
  exceeds its available width. Never allow automatic wrapping or clipping.
  Keep wide inline prices within 30% of the heading row. Review long edits for
  legibility at TV distance even when they fit.
- The brand bar and Hot Drinks heading tilt -2 degrees. The scoop panel tilts -1
  degree. Keep the waffle category headings level in blue ink on paper and
  leave 22px between each heading and its menu. Align Waffle Sticks with the
  start of the recipe names and inset the bubble waffle heading 72px.
  Keep product copy and choice lists level and check transformed edges for clipping.
- The **Best-Priced Scoops in Sylvan Lake!** caption floats visually
  above the scoop panel's upper-right edge, at a 4-degree tilt. Keep it stationary,
  readable, and clear of product copy, prices, and the adjacent sections.
- The **Perfect for Winter!** sticker sits beside the Sahlab name, using the
  same ochre treatment as the scoop caption.
- The Belgian Chocolate Strawberry Cup carries a small rectangular Union Jack
  toothpick flag at its right edge beside the **London Style!** banner. Keep
  the banner level with the flag and clear of the cup name and price.
- Retain dashed item dividers and the double-rule footer. Add new elements by
  extending these patterns rather than inventing a separate card or label system.
- Keep fullscreen setup controls outside the scaled canvas, keyboard accessible,
  and hidden when idle or in fullscreen, as currently implemented.

## Artwork and motion

Use local dessert illustrations with navy outlines, warm natural dessert colors,
ochre details, and subtle printed shading. Match the paper background or use
compatible transparency. Keep the entire dessert visible with `object-fit: contain`.
Both TVs use user-supplied, AI-edited transparent product photos in `assets/`.
Screen 1 shows the two strawberry cups and Sahlab. Screen 2 shows the tree-shaped
waffle stick and the caramel bubble waffle, with the bubble waffle placed beside
the top recipes. Preserve their natural colors with normal
blending. Place static ochre or seafoam ovals and subtle offset ink dots behind
the photos and keep texture clear of text. The cup photo areas are 224px high.
Preserve full photo coverage through the wobble and keep copy and prices clear.
Record new or replacement artwork provenance in `assets/README.md`, including
any edits and reconstructed details. The lighthouse is a simplified store motif.

Photos sway between -1.2 and +1.2 degrees over ten seconds with staggered timing.
Preserve their display scale when animating and disable motion for
`prefers-reduced-motion`. Keep menu text and prices stationary.
Keep decorative image alt text empty when adjacent text supplies the information;
retain semantic headings and accessible labels.

## Menu content and behavior

Edit menu content in `screen1-data.js` or `screen2-data.js`; do not duplicate it in HTML or CSS. Preserve
confirmed item names, descriptions, prices, and upgrade notation unless asked to
change them. A `null` or empty price stays hidden. Never invent prices, promotions,
serving claims, or badges to fill space. Preserve safe text escaping, screen
selection, viewport fitting, and fullscreen behavior. Menu updates require a manual
browser reload. Keep the TV pages free of automatic reloads and update checks.

### Compare the TVs and brochure before syncing

For every menu task, compare both TV screens with the current released brochure
linked in the README. Check the actual PDF and the visible TV content, including
item lists, displayed prices by size, availability, add-ons, and offer wording.
A price in the data may be hidden on screen by a status banner. A print edition
may also have an intentionally different selection or caption.

Report discrepancies to the user as findings. For each one, name the item,
state what each format shows, and identify the proposed change and its target.
Include any difference a requested edit would introduce. A request to change
one format authorizes that edit only. Wait for explicit user approval before
propagating it to the other format or resolving any other finding.

After approval, apply only the agreed changes. Use `screen1-data.js` and
`screen2-data.js` for shared item lists and prices. When rebuilding print,
compare the proof with the released PDF too, so unrelated changes from the
shared data are flagged before publication. Verify the approved changes on
both screens and in the resulting PDF, and report any remaining discrepancies.

## Verification before delivery

For menu content, code, style, or artwork changes:

1. Run `node --test tests/menu.test.js` and address relevant failures. These checks
   cover behavior and assets; they do not establish visual correctness.
2. Serve locally with `python -m http.server 8000 --bind 127.0.0.1`. Inspect both
   `/screen1.html` and `/screen2.html` at 1920 × 1080 and a smaller 16:9 viewport
   such as 1280 × 720. Check a different aspect ratio when modifying canvas fitting.
3. Check long names, description wrapping, every visible price, footer spacing,
   artwork overlap, and tilted edges. Confirm both screens use the same design system.
   For item text, layout, banner, or price changes, run the browser check described in
   the README with both standard and wider text.
4. For motion or control changes, check reduced motion, keyboard focus, and
   fullscreen entry/exit as applicable.

For documentation-only changes, review the diff and check guidance against the
current source; no runtime tests are required. Report any verification you could
not perform rather than claiming it passed.

## Printed dessert menu

The approved v1 handout is [print/lakeside-dessert-menu-v1.pdf](print/lakeside-dessert-menu-v1.pdf).
Print one-sided on US Letter, portrait, at actual size (100%). Each released
edition has its own filename so existing download links keep referring to the
same menu.

### Build a proof

From the repository root, use Python 3.12, Node.js and the Liberation Serif,
Sans and Mono TrueType fonts. On Debian or Ubuntu these fonts are available
in the Liberation fonts package. The builder also accepts the directory
containing the TTF files via `--font-dir PATH`.

```sh
python3.12 -m venv .venv-export
. .venv-export/bin/activate
python -m pip install -r print/requirements.txt
python print/build_menu.py
```

The default proof is `output/lakeside-dessert-menu.pdf`. The print builder
loads both screen data files with Node, embeds local product photos using
Pillow, typesets the page with ReportLab, and compresses the photos with
PyMuPDF. Layout coordinates are in points on a 612 × 792 page. The
`draw_*` functions in `print/build_menu.py` are organized by printed section.

### Prepare another edition

1. Start from the commit containing the edition you want to reproduce. The
   script reads the menu data and artwork from that checkout. Follow the
   comparison and approval workflow above for shared product or price changes.
   For print-specific changes,
   edit the relevant drawing function. The v1 cup selection includes the two
   strawberry cups. The Dubai cup uses `assets/dubai-chocolate-strawberry-cup.png`.
   The printed Sahlab panel shows $4.99 and “Perfect for Winter and Ice Fishing!”.
   Edit the contact details and social handles in `draw_footer`.
2. Build the proof and check it at actual size. Compare names, prices, sauce
   and topping limits, and contact details against the intended edition.
   Check the three photos on the oval, scoop ribbon, space below the Hot
   Drinks rule, and footer. The layout has fixed print space, so adding an
   item or category may require adjusting the rows. Confirm the PDF is one
   portrait Letter page.
3. To publish v2, run
   `python print/build_menu.py --output print/lakeside-dessert-menu-v2.pdf`.
   Update the README download link, then include the new PDF and its source
   changes together in the pull request. Keep the v1 PDF at its original path.
