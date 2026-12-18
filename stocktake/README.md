# Stocktake for iPhone

Scan a product in the aisle, look it up in one Clover store and enter the physical total. Every phone uses the same HTTPS address. Each person signs in under their own name. No App Store submission or connection to the register scanner is needed.

**Before rollout** • This package includes a working practice mode and an integration for Clover REST v3. A live merchant account and physical iPhone still need verification. Start in read-only mode. For a full count, pause sales and receiving if possible and export a backup of your Clover inventory first.

[Scanner on iPhone-sized screen](screenshots/scanner.png) · [Item editor](screenshots/item.png) · [Desktop view](screenshots/desktop.png)

**[Deploy on the free plan](#free-hosting-in-canada)** · [Install on iPhone](#install-on-each-iphone)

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

## Free hosting in Canada

Stocktake uses Clover’s **North America** endpoint (`na`) and **CAD**. All phones connect to one Cloudflare Worker. One SQLite-backed Durable Object per store keeps the count history and coordinates saves. No separate database subscription, custom domain or always-on computer is needed. The Canadian currency and endpoint do not guarantee Canadian data residency.

Choose **Workers Free**. The app is designed to fit its [Workers](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) allowances. Check the current limits on your account before deployment. Stay on the free plan and stop if prompted for a paid upgrade. If a free quota is reached, requests can fail until it resets. Export your counts regularly. The optional Render blueprint uses paid storage, so skip it for this setup.

### 1. Publish the app

Use the [Cloudflare dashboard](https://dash.cloudflare.com/) and open **Workers & Pages**. Create a Worker from an existing GitHub repository. Grant access to `emadabdallah16/lakeside-menu` and select the following settings. This app needs the Worker backend, so a static Pages upload alone will not work.

| Setting | Value |
| --- | --- |
| Worker name | `lakeside-stocktake` |
| Production branch | `main` |
| Root directory | `stocktake` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Node version, if requested | `24` |

Select **Deploy**. The Worker creates its own SQLite storage through the migration in `wrangler.jsonc`. Disable preview branch builds. Keep the root directory set to `stocktake` so Cloudflare builds only the inventory app. If your GitHub account lacks permission to connect the repository, use the computer option below.

**Computer option** • Download and extract the Stocktake package. With [Node.js 24](https://nodejs.org/) installed, open a terminal in the directory containing `wrangler.jsonc` and run

```sh
npm ci
npx wrangler login
npm run deploy
```

Authorize Cloudflare in your own browser. If prompted, register a free `workers.dev` subdomain. Use the HTTPS address printed by the command. The computer can be turned off after deployment.

### 2. Enter three secrets privately

Go to **Workers & Pages → lakeside-stocktake → Settings → Variables and Secrets**. Add each of the following as a **Secret** in the deployed Worker’s runtime settings. Keep them out of the build settings, repository and chat. Until all three are configured the app displays a setup message.

| Name | What to enter |
| --- | --- |
| `CLOVER_MERCHANT_ID` | The Clover Merchant ID for the store. Verify it against your dashboard. The processor’s merchant account number can be different. |
| `CLOVER_TOKEN` | The API token for this merchant, with no quotes or Bearer prefix. Read permission is needed for lookup and write permission for edits. |
| `STAFF_JSON` | A single JSON object containing the staff logins, such as `{"Alex":"","Sam":""}`. Replace the names and fill each empty value with a different random password of at least 12 characters. Use a password manager. Remove unused accounts. |

Save and deploy the changes. Open the Worker’s HTTPS address and sign in. Every authorized staff member can view costs, export history and edit when writes are enabled. Sessions last up to 12 hours. Changing the staff secret invalidates existing sessions. Do not delete or recreate the Worker to update credentials.

### 3. Check the connection before enabling edits

1. Confirm the **Read only** badge. Scan one known item and check the product code, cost, sale price and stock against Clover. Try a barcode with a leading zero. If the API rejects the token, check the location, region and inventory permissions.
2. When ready, add the runtime variable `CLOVER_WRITES` with the exact text `true` and deploy. Leaving this setting out keeps the server read-only. To disable edits later, set it to `false` and deploy.
3. Reopen the app. Test with a single designated item and verify the saved values on another phone and in Clover. A production edit can affect checkout immediately. For a rehearsal, use the demo or a separate sandbox merchant.
4. For each new inventory count, change the optional runtime variable `COUNT_ID` from the default `first-count` to a new label and deploy. Export the old report first. Reusing a label reopens its history.

### Install on each iPhone

Open the HTTPS address in **Safari**. Tap **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**. Launch Stocktake from the new icon, sign in, tap **Open camera** and allow camera access. If access was previously denied, check Safari's camera permissions for the site. A plain HTTP address on your store network cannot open the iPhone camera.

## Add a missing item

If Clover finds no matching barcode or SKU, Stocktake shows **Item not found** with the scanned code and a blank name field. Check the code first, especially after manual entry. **Cancel** closes the popup without making any changes. Stocktake never sends barcodes to a product suggestion service.

1. Type the item name and tap **Submit**. Stocktake checks for a duplicate again and creates the item in Clover with the scanned code as its product code and the store’s default taxes. Only staff with edits enabled can create items.
2. The normal item editor opens. Enter the quantity, cost and sale price, then save. Clover requires pricing when the item is created, so it starts with variable pricing. The register prompts for the price until you save a positive fixed price. Check taxes, deposits and any required age restrictions in Clover before selling.
3. Creating the item appears in **Activity** without recording a count. Closing the editor after submission leaves the item in inventory. Scan it again to finish. If a submission is interrupted, check Clover before trying again.

[Missing item popup](screenshots/create-item.png)

## Edit the name, categories, taxes and fees

Scan or open a product and tap **Name, categories, taxes & fees**. All staff with editing enabled can change these settings. Save any unfinished count or price edit before opening settings. A settings save goes to **Activity** and the CSV history without marking the product as counted.

- Change **Item name** to rename this product in Clover.
- Open **Categories** and check or uncheck any of the store’s categories. For longer lists, search by name. Clearing the selection removes the product from its categories.
- **Use store defaults** follows the default Clover rates. Turn it off to select individual percentage taxes and fixed item fees, such as bottle deposits. With defaults off, clearing all boxes applies no taxes or fees. Turn defaults back on to replace the custom selection.
- For tax or fee edits, tap **Review changes** and compare the old and new selections before tapping **Save to Clover**. Verify the first edit at the register, including the checkout total.

[Item settings](screenshots/settings.png) · [Review a tax change](screenshots/tax-review.png)

Only assignments on the selected product change. Create and change store-wide categories and rates in Clover. Fees must be available as Clover item tax rates. Payment surcharges and order-level service charges are outside this editor. If a list cannot be verified, Stocktake disables changes for that list. Check the token’s access to the relevant Clover inventory and tax settings if a permission error appears.

Clover processes names, categories and tax assignments in separate requests. A connection error can leave a partial edit. If the app cannot confirm a save, reload and verify each setting in Clover before retrying. The demo uses illustrative options.

## Count the store

- Assign one person to each product, including any extra display or backstock. The saved number **replaces the total on hand**. For example, 8 cans on display plus 12 in storage means enter 20 once. Separate scans do not add together.
- Center one barcode in the green frame. The scanner supports UPC/EAN, Code 128, Code 39 and ITF. Images stay on the device. You can also type a barcode or SKU or use **Inventory** to find an item by name. Select the correct variant if multiple items share a code.
- Check the item name and previous count. Enter the physical quantity, including zero if the shelf and storage are empty. You can also edit unit cost and fixed sale price. Use Clover for variable and per-unit pricing. Uncheck **Record this count** for pricing-only changes.
- Tap **Save & scan next** to continue. An unchanged count still goes into Activity. Recent counts and Activity refresh every six seconds when visible. Open an item to request its current values from Clover.
- For conflicting edits, reload and reconcile the new values with your count. If a save is uncertain, check each field before trying again. Stock and price updates are separate Clover requests. A partial save may need manual correction and may be absent from the activity log.
- Use the **Counted** markers in Inventory to check for skipped items. Unscanned products remain untouched. **Activity → Export CSV** downloads this count’s recorded edits, newest first, including recounts. Import the barcode and SKU columns as text to preserve zeros. Avoid summing repeat counts.
- For a new count, export the previous report, change `COUNT_ID` and redeploy. Prior logs remain in storage under their previous labels. Changes to this label never reset Clover stock.

## Hosting and verification notes

Clover holds the inventory. Stocktake records successful edits by merchant, region and count. Use a single deployment for all staff. Stocktake checks for changed values before writing, coordinates simultaneous app saves and verifies the result. A sale or external edit can still occur between Clover requests. There is no offline queue or atomic lock across the POS.

For another host use one Node 24 process, HTTPS with a trusted certificate and a persistent directory. Restarting the Node server ends sign-ins. Set STORE_NAME and COUNT_ID alongside the three secrets above or copy `.env.example` to a private `.env`. Set `DATA_DIR` to the persistent directory. Run `npm ci --include=dev`, `npm run build`, then `npm start`. Proxy HTTPS to the app on `PORT` (default 3000). Serve at the domain root. For a dedicated test use a sandbox token and sandbox merchant only.

Run `npm test` for server, Cloudflare simulator and mocked Clover checks. Run `npm run verify:cloud` for a local build and deployment dry run. Run `npx playwright install chromium` followed by `npm run check` for browser checks. Set `CHROMIUM_PATH` to use an installed Chromium executable. The tests use generated camera frames and simulated inventory. Check actual iPhone focus, camera permissions and the live API before relying on this for stocktaking.

The connector in `server/inventory.js` uses merchant-scoped item and item stock endpoints. It filters by itemCode and then SKU, verifies exact matches locally, reads quantity separately and sends only edited fields. Amounts are in cents. Cross-check the [Clover developer reference](https://docs.clover.com/dev/reference) for your region and current token requirements.
