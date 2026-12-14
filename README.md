# Lakeside Dessert TV Menu

Two independent 1920 × 1080 landscape menu pages for Lakeside Convenience.

Open https://emadabdallah16.github.io/lakeside-menu/ on each TV. Choose a menu with the arrows and press OK, then press OK on **Enter fullscreen**. To switch menus, exit fullscreen and use browser Back. Each TV navigates independently.

To add a screen, place its standalone page and assets in a new folder (for example, `menus/summer/index.html`). Add a link inside the navigation in `index.html` using that relative path and the menu name. The home screen automatically includes the link in remote navigation.

- TV 1: https://emadabdallah16.github.io/lakeside-menu/screen1.html
- TV 2: https://emadabdallah16.github.io/lakeside-menu/screen2.html

## Printed menu

[Download the dessert menu (v2, PDF)](print/lakeside-dessert-menu-v2.pdf).
Print single-sided on US Letter paper in portrait at 100%.
See the [print build and revision instructions](AGENTS.md#printed-dessert-menu).

## Enable GitHub Pages
In this repository go to **Settings → Pages → Build and deployment**. Select **Deploy from a branch**, **main**, **/(root)**, then **Save**. URLs work after Pages deployment.

## Edit your menu
Edit `screen1-data.js` or `screen2-data.js` in GitHub and commit changes. Prices set to `null` are deliberately hidden until confirmed. Once changes are published, manually reload the menu URL on each TV to pick them up.

TV 1 shows the Belgian and Dubai strawberry cups above the Bubble Waffle Fruit Bowl in the left column. The Ice Cream section sits above Hot Drinks on the right. Hot Chocolate, French Vanilla Cappuccino, and Mocha Latte Cappuccino cost **$2.99 Regular** or **$3.99 Large**. Sahlab displays **Coming Soon!!!**. Remove its `status` field to show the Large price of **$4.99**. Edit `screen1.cups`, `screen1.scoops`, or `screen1.drinks.items` in the menu data. Add `prices.regular` and `prices.large` for the sizes each drink offers. The cups are **$11** and **$15**, the bowl is **$15**, and scoops cost **$2.99 / $3.99 / $6.99 / $8.99** for kids / one / two / three scoops. Waffle cone and up to three toppings are each **+$1.50**.

TV 2 has Waffle Sticks on the left and Ice Cream Bubble Waffle on the right. Each category lists three recipes followed by its Build-Your-Own item. Edit each category's `options` and `image` under `screen2.waffles`. Belgian and Biscoff waffle sticks are **$6**, Dubai Chocolate is **$7**, and Build-Your-Own Waffle Stick is **$7.50**. The three named bubble waffles are **$9** each and Build-Your-Own Bubble Waffle is **$10**. Edit `screen2.customization` to update the shared sauce and topping lists below both columns.

## Display
Each screen retries missing scripts and styles once without reloading the page.
Photos load as smaller WebP files with the original PNGs as fallbacks.
Keep both copies together when [replacing a product photo](assets/README.md#edited-photo-cutouts).
If a refresh prompt appears, check the connection and manually reload the screen.

For each 49-inch TV, set the display or HDMI output to **1920 × 1080, landscape**, set browser zoom to **100%**, and open the corresponding screen URL. Select **Enter fullscreen** with a mouse, keyboard, or TV remote. The setup button hides after four seconds and reappears when you move the pointer, tap the page, or focus it with Tab. It stays hidden during fullscreen; press Escape to leave fullscreen.

If the TV browser does not support the Fullscreen API, use its built-in fullscreen option, or F11 on a connected computer. A manual reload ends fullscreen entered through the page's button. For fullscreen across reloads and unattended startup, use the device's browser in kiosk mode with the appropriate screen URL. Test each TV's sleep settings in that mode.

Set the TV picture size to **Screen Fit**, **Just Scan**, or **1:1** (the name varies by TV) to avoid overscan cropping. The physical 49-inch size does not change the layout: at 1920 × 1080, the menu fills the viewport at its native scale. Smaller or larger 16:9 viewports scale proportionally; other aspect ratios center the complete menu with margins so nothing is stretched or cut off. Scaling recalculates on window resize and fullscreen changes.

## Retro Parlour design

See [AGENTS.md](AGENTS.md) for the shared design criteria and guidance for future changes.

Both TVs use the Retro Parlour palette with paper-yellow `#E8E0C0`, deep blue ink `#12364A`, and dark brick prices `#782E24`. The tilted scoop panel uses warm `#DED1AC`. The scoop caption and Sahlab sticker pair dark brown `#38251B` text with an ochre `#E4AC55` background. Ochre and seafoam `#397A73` ovals with offset halftone dots sit behind the photos. System fonts (Times New Roman, Helvetica/Arial, Courier New) keep the menus independent of font services. The lighthouse is a simplified store motif.

The TV palette targets at least 7:1 computed sRGB contrast for all menu text and prices. The ratios are approximately 9.6:1 for blue on paper, 8.4:1 for blue on the scoop panel, 7.16:1 for brick prices on paper, and 7.13:1 for dark brown on ochre. The Hot Drinks heading uses a one-pixel colored offset for a subtle printed edge. Check readability on the store TVs under store lighting, where calibration, glare, and viewing distance affect legibility. [W3C enhanced contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html)

TV 1 uses the strawberry cup, fruit bowl, and Sahlab photo cutouts. TV 2 uses the tree-shaped waffle stick and caramel bubble waffle cutouts. The caramel bubble waffle sits beside the top recipes. Both TVs preserve the photos' natural colors with normal blending. The photos sway gently by 1.2 degrees on a staggered ten-second loop and stay still when reduced motion is enabled. Replace image paths in the screen data files to use different artwork. [Image provenance, edits, and prompts](assets/README.md)

Both TVs share the raised **Lakeside Convenience** brand bar, italic serif product names, and dashed row dividers. TV 1 uses three equal rows on the left, with larger photos beside the item names and prices. The **Best-Priced Scoops in Sylvan Lake!** caption floats above the tilted scoop panel at the upper right. The compact Hot Drinks section sits below it, with **Perfect for Winter!** beside Sahlab. TV 2 sets **Waffle Sticks** and **Ice Cream Bubble Waffle** in 66px bold italic Times New Roman, with a light ink stroke, underlines, and level baselines. A 22px gap separates each heading from its menu. Waffle Sticks aligns with the recipe names, and the bubble waffle heading sits closer to the center of its column. The Build-Your-Own text is inset, and prices share a right edge within each column. A double rule spans the shared footer.

The Hot Drinks table keeps item names and notes on the left, with shared Regular and Large headings over right-aligned 32px prices. The Hot Chocolate topping note sits below its name, and the Sahlab banner spans both price columns in its row.

All small descriptions, drink size labels, sauce and topping choices, and scoop add-on names
use **bold (700)** text on both TVs for distance readability. The shared footer
headings read **Sauces** and **Toppings**. Each Build-Your-Own description gives
the selection limits for that waffle. The
`recommendedSauces` list marks sauce names with a brick-red star explained by the
legend below the sauce list.

Both TVs use fixed line breaks. Names, scoop sizes, add-ons, sauces and toppings
stay on one line by default. Set `nameBreakAfter` to the number of words on the
first line for a two-line product name. Use `\n` to separate description lines
in the data files. Keep each ingredient together. The menu checks the rendered
width at startup, after fonts load, on resize and when fullscreen changes.
Only text that needs more room shrinks. Inline prices can use up to 30% of the
heading width, leaving room for the name.

Both cup descriptions use the shared 26px type. The Belgian Chocolate Strawberry
Cup has a rectangular Union Jack toothpick flag at its right edge beside an
ochre **London Style!** banner.
The banner has reserved space above the Belgian title. Keep `nameBreakAfter: 2`
in both strawberry cup entries to put **Belgian Chocolate** or **Dubai Chocolate**
on the first line and **Strawberry Cup** on the second. The fruit bowl uses
the same setting to break after **Bubble Waffle**.

## Local preview and checks

From this directory, run `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/screen1.html` or `http://127.0.0.1:8000/screen2.html`. `index.html` opens the menu chooser; `index.html?screen=2` displays TV 2.

Run `node --test tests/menu.test.js` for checks covering screen selection, confirmed and hidden prices, safe text rendering, assets, viewport scaling, fullscreen changes and fallbacks, setup controls, and manual-only refresh behavior. No package installation is required.

For an additional browser check, run `node --test tests/menu-layout.browser.js` with
the Node `playwright` package and its Chromium browser installed. Set
`CHROME_CHANNEL=chrome` to use installed Chrome. The check measures item line
counts, overflow, and spacing beside prices and stickers on both TVs at 720p,
1080p, and 4K with standard and wider text.

## Export a high-resolution PNG

The optional exporter uses [Playwright](https://playwright.dev/python/docs/screenshots)
to render the actual local menu directly to a lossless PNG. It starts and stops its
own loopback server, waits for fonts and every image to decode, hides setup controls,
and freezes artwork animation. Text is rendered at the requested resolution;
there is no JPEG conversion or enlargement of a smaller screenshot. The static
website does not need these tools.

One-time setup on Windows (Python 3.9+):

```powershell
python -m venv .venv-export
.\.venv-export\Scripts\python.exe -m pip install -r requirements-export.txt
.\.venv-export\Scripts\python.exe -m playwright install chromium
```

Export TV 1 at **3840 × 2160**:

```powershell
.\.venv-export\Scripts\python.exe export_menu.py
```

Export both TVs at **7680 × 4320**:

```powershell
.\.venv-export\Scripts\python.exe export_menu.py --screen all --resolution 8k
```

Files are saved in `output/`, for example `output/lakeside-menu-screen1-4k.png`.
Use `--screen 2` for TV 2, `--resolution 1080p` for 1920 × 1080,
or `--output-dir "C:\Menus"` to choose a destination. Re-running replaces matching
exports only after successful rendering. The script works from another directory
when invoked with its full path. For an installed Chrome or Edge browser, use
`--browser chrome` or `--browser msedge` instead of installing bundled Chromium.
On macOS/Linux, use `.venv-export/bin/python` in the commands above.
System font availability can affect appearance across operating systems; use the
same Windows computer for consistent output. Export dimensions do not add detail
to the source photos.

No API keys, external data, or paid subscriptions required.
