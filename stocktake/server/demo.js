import { createApp } from './app.js'
import { history } from './history.js'
import { demo } from './inventory.js'

const port = Number(process.env.PORT || 3000)
createApp({
  inventory: demo(),
  log: history(':memory:', 'demo', true),
  mode: 'demo',
  store: 'Lakeside Convenience',
  currency: 'CAD',
  countId: 'Practice count',
}).listen(port, '127.0.0.1', () => console.log('Demo at http://localhost:' + port))
