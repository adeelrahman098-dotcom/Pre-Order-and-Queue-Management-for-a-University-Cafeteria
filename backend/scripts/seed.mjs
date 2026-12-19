import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const serverPath = fileURLToPath(new URL('../server.js', import.meta.url))
const seed = spawn(process.execPath, ['--env-file=.env', serverPath, '--seed'], { stdio: 'inherit' })
seed.on('error', error => {
  console.error(`Could not start the demo seeder: ${error.message}`)
  process.exitCode = 1
})
seed.on('exit', code => {
  process.exitCode = code ?? 1
})
