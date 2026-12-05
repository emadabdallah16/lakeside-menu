# Lakeside Dessert TV Menu

Two independent 1920 × 1080 landscape menu pages for Lakeside Convenience.

- TV 1: https://emadabdallah16.github.io/lakeside-menu/screen1.html
- TV 2: https://emadabdallah16.github.io/lakeside-menu/screen2.html

## Enable GitHub Pages
In this repository go to **Settings → Pages → Build and deployment**. Select **Deploy from a branch**, **main**, **/(root)**, then **Save**. URLs work after Pages deployment.

## Edit your menu
Edit `screen1-data.js` or `screen2-data.js` in GitHub and commit changes. Prices set to `null` are deliberately hidden until confirmed. The TVs automatically reload once an hour, or you can reload their browsers.

TV 1 has four sections: both strawberry cups and Sahlab stacked as three rows at top left, Ice Cream in approximately the bottom 30% of the left column, three waffle-stick options at top right, and build-your-own sauces and toppings below. Edit `screen1.cups`, `screen1.drink`, `screen1.scoops`, `screen1.waffles.options`, and `screen1.buildYourOwn` in the menu data. The Belgian strawberry cup is **$9**, the Dubai strawberry cup **$13**, and Sahlab **$4**. Belgian and Biscoff waffle sticks are **$6**, Dubai Chocolate **$7**, and Build Your Own **$7.50**. Scoops cost **$2.99 / $3.99 / $6.99 / $8.99** for kids / one / two / three scoops. Waffle cone and up to three toppings are each **+$1.50**.

TV 2 shows two bubble waffle photos on the upper left, three named waffles on the upper right, and three build-your-own steps across the bottom. Step 1 displays the flavor prompt on its own. Both the Ice Cream Bubble Waffle and Build-Your-Own Bubble Waffle headings show **$9** inline after the heading text. Edit `screen2.price` for the section price, `screen2.options` for recipes, and `screen2.buildYourOwn.price` for the build-your-own price. Edit `waffle-choices.js` once to update the sauce and topping choices on both TVs. Set `screen2.photos` to one or two local cutout paths to change the product photos.

## Display
For each 49-inch TV, set the display or HDMI output to **1920 × 1080, landscape**, set browser zoom to **100%**, and open the corresponding screen URL. Select **Enter fullscreen** with a mouse, keyboard, or TV remote. The setup button hides after four seconds and reappears when you move the pointer, tap the page, or focus it with Tab. It stays hidden during fullscreen; press Escape to leave fullscreen.

If the TV browser does not support the Fullscreen API, use its built-in fullscreen option, or F11 on a connected computer. Browser security requires a user action to enter fullscreen, so the page cannot automatically remove browser chrome on load. For unattended startup, configure the connected device's browser in kiosk mode with the appropriate screen URL. Test each TV's sleep settings and hourly reload in that mode.

Set the TV picture size to **Screen Fit**, **Just Scan**, or **1:1** (the name varies by TV) to avoid overscan cropping. The physical 49-inch size does not change the layout: at 1920 × 1080, the menu fills the viewport at its native scale. Smaller or larger 16:9 viewports scale proportionally; other aspect ratios center the complete menu with margins so nothing is stretched or cut off. Scaling recalculates on window resize and fullscreen changes.

## Retro Parlour design

See [AGENTS.md](AGENTS.md) for the shared design criteria and guidance for future changes.

Both TVs use the Retro Parlour direction with paper-yellow `#E8E0C0`, deep blue ink `#12364A`, dark brick prices `#782E24`, large italic serif headings, and slightly tilted printed panels. The scoop and bubble waffle photo panels use warm `#DED1AC`. The scoop caption pairs an ochre background `#E4AC55` with dark brown text `#38251B`. Seafoam `#397A73` is reserved for decorative photo backdrops. System fonts (Times New Roman, Helvetica/Arial, Courier New) keep the menus independent of font services. The lighthouse is a simplified store motif.

The TV palette targets at least 7:1 computed sRGB contrast for all menu text and prices. The ratios are approximately 9.6:1 for blue on paper, 8.4:1 for blue on the scoop panel, 7.16:1 for brick prices on paper, and 7.13:1 for dark brown on ochre. Display calibration, glare, and viewing distance affect legibility on the store TVs. Check both displays under store lighting. [W3C enhanced contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html)

TV 1 uses the four user-supplied photo cutouts in `assets/` for the Belgian chocolate strawberry cup, Dubai chocolate strawberry cup, Sahlab, and waffle stick. The cup and drink photos sit beside their menu details, and the waffle photo sits left of the three named options. TV 2 shows the chocolate-cookie and caramel waffles side-by-side, angled slightly outward with matching brown cups. Both TVs preserve the photos' natural colors and use ochre and seafoam ovals with offset halftone dots behind the cutouts. Photos sway by 1.2 degrees around their resting angles on a staggered ten-second loop and stay still when reduced motion is enabled. Refer to `assets/README.md` for provenance, AI edits, and prompts.

Both TVs share the **Lakeside Convenience** brand bar, italic serif section headings, bold sans-serif waffle names, and bold monospace descriptions and choices. TV 1 stacks three cup and drink rows above the scoop panel. The **Perfect for Winter!** sticker sits beside Sahlab. The caption **Best-Priced Scoops in Sylvan Lake!** sits above that panel as a stationary ochre label. TV 2 places the tilted photo panel beside three level waffle rows with dashed dividers. Both TVs lead into their build-your-own sections with a double rule. TV 1 lists **Sauces (Up to 2 + 1 Drizzle)** and **Toppings (Up to 3)** and marks recommended sauces with a brick-red star. TV 2 uses three numbered steps and specifies up to three toppings. Keep the existing font families and sizes when editing copy.

## Local preview and checks

From this directory, run `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/screen1.html` or `http://127.0.0.1:8000/screen2.html`. `index.html` opens the menu chooser; `index.html?screen=2` displays TV 2.

Run `node --test tests/menu.test.js` for checks covering screen selection, confirmed and hidden prices, safe text rendering, assets, viewport scaling, fullscreen changes and fallbacks, setup controls, and hourly refresh. No package installation is required.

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
