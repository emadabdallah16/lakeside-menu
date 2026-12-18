import { DatabaseSync } from 'node:sqlite'
import { ledger } from './ledger.js'

export { csv } from './ledger.js'
export function history(file, scope, seed, store) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL;')
  return ledger(db, scope, seed, store)
}
