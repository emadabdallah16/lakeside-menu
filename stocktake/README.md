# Stocktake for iPhone

Scan a product in the aisle, look it up in one Clover store and enter the physical total. Every phone uses the same HTTPS address. Each person signs in under their own name. No App Store submission or connection to the register scanner is needed.

**Before rollout** • This package includes a working practice mode and an integration for Clover REST v3. A live merchant account and physical iPhone still need verification. Start in read-only mode. For a full count, pause sales and receiving if possible and export a backup of your Clover inventory first.

[Scanner on iPhone-sized screen](screenshots/scanner.png) · [Item editor](screenshots/item.png) · [Desktop view](screenshots/desktop.png)

## Try the sample inventory

On a computer with [Node.js 24](https://nodejs.org/), open a terminal in this folder and run

```sh
npm ci
npm run demo
```

Open [the local demo](http://localhost:3000), tap **012345678905** or point the camera at [this practice UPC](practice-upc.png) on a second screen. Try changing all three fields, saving, then opening **Activity**. The demo is local, has no login and resets on restart. It never connects to Clover. The sample store, product names, counts and staff are illustrative.

## Connect your store

1. Sign in to the [Clover Dashboard](https://www.clover.com/dashboard) as the owner. Find the merchant ID for the correct location in your merchant settings or dashboard URL. Check the store currency and confirm a product has a barcode in its product code field.
2. Check for **API Tokens** in the dashboard settings. If your account allows merchant-generated tokens, create a dedicated token with **Inventory Read** and **Inventory Write** only. A read-only token also works for the lookup trial. For a developer test store, use the sandbox merchant ID and its sandbox token.
3. If the dashboard lacks this option, ask Clover whether your region and account support a merchant token or require an approved OAuth integration. This build accepts a valid merchant bearer token as a server secret. It does not perform OAuth authorization or automatic refresh. An OAuth-only account will need additional setup for unattended use. Replace expired tokens on the server.
4. Keep the token in the hosting provider’s secret settings. Never put it in a chat, a phone, a public repository, or any variable starting with VITE_. Each staff member only needs their own Stocktake login.

## Deploy once for all phones

One option is [Render](https://dashboard.render.com/). The included blueprint uses a paid web service and a small persistent disk. Review the provider’s price before creating it. Hosting is separate from Clover.

1. Use the GitHub branch containing this folder. Keep `stocktake/` at the repository root. Do not commit a local `.env`, `data` or `node_modules` directory.
2. In Render choose **New → Blueprint**, connect the repository and choose the branch that contains Stocktake. Set the blueprint path to `stocktake/render.yaml`. The blueprint sets the service root to `stocktake`. Supply the settings below in the provider's form. Enter the raw JSON without extra surrounding single quotes.
3. Deploy and copy the HTTPS web service address. Everyone at this store should use that same address. The service requires connectivity to Clover.
4. Sign in and check the **Read only** indicator. Compare a known item’s product code, cost, price and stock with Clover. Check a code with leading zeros as well. If you cannot see the item, try Inventory search and inspect how the code is stored in Clover.
5. To enable edits, set `CLOVER_WRITES` to `true` in the service environment and restart. Test with a sandbox item first whenever possible. On the store connection use one designated item before counting the entire shop. Check all fields in Clover and on another phone. Changes to a live item can affect checkout immediately.

| Setting | Value |
| --- | --- |
| STORE_NAME | Store label shown to staff |
| CURRENCY | Merchant currency, such as CAD or USD. Use a two-decimal currency. There is no conversion. |
| CLOVER_REGION | `na` for Canada or the US, `eu` for Europe, `la` for Latin America, `sandbox` for a test store |
| CLOVER_MERCHANT_ID | ID of the one store all phones should access |
| CLOVER_TOKEN | Server-side API token for that merchant and region |
| CLOVER_WRITES | `false` for setup. Only `true` enables saving. |
| COUNT_ID | A unique label for this count, for example `floor-count-001` |
| STAFF_JSON | A JSON object mapping names to different random passwords. Replace the empty values in `{"Alex":"","Sam":""}`. Use a password manager and at least 12 characters per user. |

All accounts can see costs, edit inventory when enabled and export history. Only grant access to authorized staff. The sign-in cookie lasts up to 12 hours. Changing staff settings and restarting signs everyone out. The server derives password hashes in memory. Protect the host settings because they contain the original passwords and the Clover credential.

### Install on each iPhone

Open the HTTPS address in **Safari**. Tap **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**. Launch Stocktake from the new icon, sign in, tap **Open camera** and allow camera access. If access was previously denied, check Safari's camera permissions for the site. A plain HTTP address on your store network cannot open the iPhone camera.

## Count the store

- Assign one person to each product, including any extra display or backstock. The saved number **replaces the total on hand**. For example, 8 cans on display plus 12 in storage means enter 20 once. Separate scans do not add together.
- Center one barcode in the green frame. The scanner supports UPC/EAN, Code 128, Code 39 and ITF. Images stay on the device. You can also type a barcode or SKU or use **Inventory** to find an item by name. Select the correct variant if multiple items share a code.
- Check the item name and previous count. Enter the physical quantity, including zero if the shelf and storage are empty. You can also edit unit cost and fixed sale price. Use Clover for variable and per-unit pricing. Uncheck **Record this count** for pricing-only changes.
- Tap **Save & scan next** to continue. An unchanged count still goes into Activity. Recent counts and Activity refresh every six seconds when visible. Open an item to request its current values from Clover.
- For conflicting edits, reload and reconcile the new values with your count. If a save is uncertain, check each field before trying again. Stock and price updates are separate Clover requests. A partial save may need manual correction and may be absent from the activity log.
- Use the **Counted** markers in Inventory to check for skipped items. Unscanned products remain untouched. **Activity → Export CSV** downloads this count’s recorded edits, newest first, including recounts. Import the barcode and SKU columns as text to preserve zeros. Avoid summing repeat counts.
- For a new count, export the previous report, change `COUNT_ID` and restart the service. Prior logs remain on disk under their previous labels. Changes to this label never reset Clover stock.

## Hosting and verification notes

Clover holds the inventory. A local SQLite file records successful edits by merchant, region and count. Keep **one Node process** with a persistent, backed-up data directory. The process coordinates edits and sessions. A restart ends sign-ins. Do not run multiple replicas or deploy the frontend alone. Stocktake checks for changed values before writing, coordinates simultaneous app saves and verifies the result. A sale or external edit can still occur between Clover requests. There is no offline queue or atomic lock across the POS.

For another host use Node 24, HTTPS with a trusted certificate and a persistent directory. Configure server environment variables as above or copy `.env.example` to a private `.env`. Set `DATA_DIR` to the persistent directory. Run `npm ci --include=dev`, `npm run build`, then `npm start`. Proxy HTTPS to the app on `PORT` (default 3000). Serve at the domain root. For a dedicated test use a sandbox token and sandbox merchant only.

Run `npm test` for server and mocked Clover checks. Run `npx playwright install chromium` followed by `npm run check` for browser checks. Set `CHROMIUM_PATH` to use an installed Chromium executable. The tests use generated camera frames and simulated inventory. Check actual iPhone focus, camera permissions and the live API before relying on this for stocktaking.

The connector in `server/inventory.js` uses merchant-scoped item and item stock endpoints. It filters by itemCode and then SKU, verifies exact matches locally, reads quantity separately and sends only edited fields. Amounts are in cents. Cross-check the [Clover developer reference](https://docs.clover.com/dev/reference) for your region and current token requirements.
