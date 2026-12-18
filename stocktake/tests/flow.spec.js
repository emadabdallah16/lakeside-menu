import { test, expect } from '@playwright/test'
import bwip from 'bwip-js'

test('camera capture decodes a real UPC, then saves all three fields', async ({ page }) => {
  const image = await bwip.toBuffer({
    bcid: 'upca',
    text: '012345678905',
    scale: 4,
    height: 20,
    padding: 12,
    backgroundcolor: 'FFFFFF',
  })
  await page.addInitScript(
    (src) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const img = new Image()
        img.src = src
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 960
        canvas.height = 720
        const ctx = canvas.getContext('2d')
        const draw = () => {
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, 960, 720)
          ctx.drawImage(img, 480 - img.width / 2, 360 - img.height / 2)
        }
        draw()
        window.mockStream = canvas.captureStream(12)
        setInterval(draw, 80)
        return window.mockStream
      }
    },
    'data:image/png;base64,' + image.toString('base64'),
  )
  await page.goto('/')
  await page.getByText('Open camera').click()
  const editor = page.getByRole('dialog')
  await expect(editor).toContainText('Lemon Sparkling Water', { timeout: 15000 })
  expect(await page.evaluate(() => window.mockStream.active)).toBe(false)
  await editor.getByLabel('Quantity on hand').fill('51')
  await editor.getByLabel('Unit cost').fill('1.23')
  await editor.getByLabel('Sale price').fill('2.49')
  await editor.getByText('Save changes').click()
  await expect(page.getByRole('status')).toContainText('saved')
  await page.getByText('Lemon Sparkling Water', { exact: true }).click()
  await expect(editor.getByLabel('Quantity on hand')).toHaveValue('51')
  await expect(editor.getByLabel('Unit cost')).toHaveValue('1.23')
  await expect(editor.getByLabel('Sale price')).toHaveValue('2.49')
  await editor.getByText('Save & scan next').click()
  await expect(editor).toContainText('Lemon Sparkling Water')
  await expect(page.getByText('6 items counted')).toBeVisible()
  await editor.getByText('Save & scan next').click()
  await expect(editor).toContainText('Lemon Sparkling Water')
})

test('camera denial, manual entry, two staff sessions and inventory search', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage({ baseURL: 'http://127.0.0.1:3078' })
  await page.addInitScript(
    () =>
      (navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('denied', 'NotAllowedError')
      }),
  )
  await page.goto('/')
  await page.getByText('Open camera').click()
  await expect(page.getByRole('alert')).toContainText('Allow camera')
  await page.getByLabel('Enter barcode or SKU').fill('0049000006346')
  await page.getByLabel('Look up item').click()
  const edit = page.getByRole('dialog')
  await expect(edit).toContainText('Classic Cola')
  await other.goto('/')
  await other.getByText('Classic Cola').click()
  await other.getByLabel('Increase quantity').click()
  await other.getByText('Save changes').click()
  await expect(other.getByRole('status')).toBeVisible()
  await edit.getByLabel('Quantity on hand').fill('7')
  await edit.getByText('Save changes').click()
  await expect(edit.getByRole('alert')).toContainText('changed')
  await edit.getByText('Reload item').click()
  await expect(edit.getByLabel('Quantity on hand')).toHaveValue('25')
  await edit.getByLabel('Close').click()
  await page.getByRole('button', { name: 'Inventory', exact: true }).click()
  await page.getByRole('searchbox').fill('oats')
  await page.getByText('Search', { exact: true }).click()
  await page.getByText('Rolled Oats').click()
  await expect(edit).toContainText('4006381333931')
  await edit.getByLabel('Close').click()
  await page.getByText('Activity', { exact: true }).click()
  await expect(page.getByText('Qty 24 → 25')).toBeVisible()
  await other.close()
})

test('small phones to desktop fit without horizontal scrolling', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Open camera')).toBeVisible()
  for (const width of [320, 375, 390, 430, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 812 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('item settings save separately, review fees, and restore store defaults', async ({ page }) => {
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  const open = async () => {
    await page.getByLabel('Enter barcode or SKU').fill('12345670')
    await page.getByLabel('Look up item').click()
    await dialog.getByRole('button', { name: 'Name, categories, taxes & fees' }).click()
    await expect(dialog.getByLabel('Item name')).toBeVisible()
  }
  await open()
  const total = await page.locator('.total').textContent()
  await expect(dialog.getByLabel('Item name')).toHaveValue('Orange Juice')
  await dialog.getByLabel('Item name').fill('Orange Juice 500 mL')
  await dialog.locator('summary').click()
  await dialog.getByLabel('Refrigerated').check()
  await dialog.getByLabel('Beverages').uncheck()
  await expect(dialog.getByLabel('GST')).toBeChecked()
  await expect(dialog.getByLabel('GST')).toBeDisabled()
  await dialog.getByLabel('Use store defaults').uncheck()
  await dialog.getByLabel('Bottle deposit').check()
  await dialog.getByRole('button', { name: 'Review changes' }).click()
  await expect(dialog).toContainText('Bottle deposit CAD 0.10')
  await expect(dialog).toContainText('GST 5%')
  await dialog.getByText('Keep editing').click()
  await expect(dialog.getByLabel('Bottle deposit')).toBeChecked()
  await dialog.getByRole('button', { name: 'Review changes' }).click()
  await dialog.getByText('Save settings').click()
  await expect(page.getByRole('status')).toContainText('Orange Juice 500 mL saved')
  await expect(page.locator('.total')).toHaveText(total)
  await open()
  await expect(dialog.getByLabel('Item name')).toHaveValue('Orange Juice 500 mL')
  await expect(dialog.locator('summary')).toContainText('Refrigerated')
  await expect(dialog.locator('summary')).not.toContainText('Beverages')
  await expect(dialog.getByLabel('Bottle deposit')).toBeChecked()
  await dialog.getByLabel('Use store defaults').check()
  await dialog.getByRole('button', { name: 'Review changes' }).click()
  await expect(dialog).toContainText('Store defaults • GST 5%')
  await dialog.getByText('Save settings').click()
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button', { name: 'Activity' }).click()
  await expect(page.getByText(/Renamed from Orange Juice/)).toContainText('Bottle deposit')
})

test('settings conflict reload, read-only staff and narrow phone layout', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  await page.getByLabel('Enter barcode or SKU').fill('SHOP-104')
  await page.getByLabel('Look up item').click()
  await dialog.getByText('Name, categories, taxes & fees').click()
  await dialog.getByLabel('Item name').fill('Unsaved name')
  const other = await page.request.get('/api/items/bar/settings')
  const { version } = await other.json()
  const saved = await page.request.post('/api/items/bar/settings', {
    headers: { 'X-Stocktake': '1' },
    data: { version, changes: { name: 'Updated bar' } },
  })
  expect(saved.status()).toBe(200)
  await dialog.getByText('Save settings').click()
  await expect(dialog.getByRole('alert')).toContainText('changed')
  await dialog.getByText('Reload settings').click()
  await expect(dialog.getByLabel('Item name')).toHaveValue('Updated bar')
  await dialog.locator('summary').click()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.route('**/api/session', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), readOnly: true } })
  })
  await page.reload()
  await page.getByLabel('Enter barcode or SKU').fill('SHOP-104')
  await page.getByLabel('Look up item').click()
  await dialog.getByText('Name, categories, taxes & fees').click()
  await expect(dialog.getByLabel('Item name')).toBeDisabled()
  await expect(dialog.getByLabel('Use store defaults')).toBeDisabled()
  await expect(dialog.getByText('Save settings')).toHaveCount(0)
})

test('missing barcode opens a blank form, cancels safely, then creates and edits one product', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 })
  const writes = []
  page.on('request', (req) => {
    if (req.method() === 'POST') writes.push(req.url())
  })
  await page.goto('/')
  const dialog = page.getByRole('dialog')
  const code = '0065000123456'
  const lookup = async () => {
    await page.getByLabel('Enter barcode or SKU').fill(code)
    await page.getByLabel('Look up item').click()
  }
  await lookup()
  await expect(dialog).toContainText('does not exist in inventory')
  await expect(dialog).toContainText(code)
  const name = dialog.getByLabel('Item name')
  await expect(name).toHaveValue('')
  await name.fill('  ')
  const submit = dialog.getByRole('button', { name: 'Submit' })
  await expect(submit).toBeDisabled()
  await name.fill('Do not save')
  await dialog.getByText('Cancel').click()
  await expect(dialog).not.toBeVisible()
  expect(writes).toHaveLength(0)
  const total = await page.locator('.total').textContent()
  await lookup()
  await expect(name).toHaveValue('')
  await name.fill('Lemon Tea 500 mL')
  await submit.click()
  await expect(dialog.getByRole('heading')).toHaveText('Lemon Tea 500 mL')
  await expect(dialog).toContainText(code)
  await expect(page.locator('.total')).toHaveText(total)
  await expect(dialog.getByLabel('Sale price')).toHaveValue('')
  await dialog.getByLabel('Quantity on hand').fill('12')
  await dialog.getByLabel('Unit cost').fill('0.88')
  await dialog.getByLabel('Sale price').fill('1.79')
  await dialog.getByText('Save changes').click()
  await expect(dialog).not.toBeVisible()
  expect(writes).toHaveLength(2)
  await lookup()
  await expect(dialog.getByLabel('Quantity on hand')).toHaveValue('12')
  await expect(dialog.getByLabel('Unit cost')).toHaveValue('0.88')
  await expect(dialog.getByLabel('Sale price')).toHaveValue('1.79')
  await dialog.getByLabel('Close').click()
  await page.getByRole('button', { name: 'Activity' }).click()
  await expect(page.getByText('Created item · ' + code)).toBeVisible()
})
