import { rmSync } from 'node:fs'
import { join } from 'node:path'

const file = process.env.DATABASE_PATH ?? join(process.cwd(), 'data', 'echelonify.db')

for (const suffix of ['', '-shm', '-wal']) {
  rmSync(`${file}${suffix}`, { force: true })
}

console.log(`Local database removed (${file}). It will be recreated, migrated and seeded on next request.`)
