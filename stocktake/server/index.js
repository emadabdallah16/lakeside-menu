import { mkdirSync } from 'node:fs'
import { createApp } from './app.js'
import { history } from './history.js'
import { clover } from './inventory.js'

const {
  CLOVER_REGION: region = 'na',
  CLOVER_MERCHANT_ID: merchant,
  CLOVER_TOKEN: token,
  STORE_NAME: store,
  STAFF_JSON,
  COUNT_ID: countId,
  CURRENCY: currency = 'CAD',
  PORT = 3000,
  DATA_DIR = 'data',
} = process.env
if (!countId || !store || !/^[A-Z]{3}$/.test(currency))
  throw Error('Set STORE_NAME, COUNT_ID and a currency code. See .env.example or use npm run demo.')
const inventory = clover({ region, merchant, token })
mkdirSync(DATA_DIR, { recursive: true })
const log = history(
  DATA_DIR + '/stocktake.sqlite',
  JSON.stringify([region, merchant, countId]),
  false,
  JSON.stringify([region, merchant]),
)
const staff = JSON.parse(STAFF_JSON || '{}')
createApp({
  inventory,
  log,
  mode: region === 'sandbox' ? 'sandbox' : 'live',
  store,
  currency,
  countId,
  staff,
  readOnly: process.env.CLOVER_WRITES !== 'true',
}).listen(Number(PORT), '0.0.0.0', () => console.log('Stocktake on port ' + PORT))
