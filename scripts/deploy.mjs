/*
 * Publie dist/ sur la branche gh-pages, que sert GitHub Pages.
 * Cette branche ne contient que le site généré : son historique est remplacé à chaque fois.
 */
import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const read = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const run = (...args) => execFileSync('git', args, { cwd: dist, stdio: 'inherit' })

const remote = read('remote', 'get-url', 'origin')
const name = read('config', 'user.name')
const mail = read('config', 'user.email')

run('init', '-q', '-b', 'gh-pages')
run('add', '-A')
run('-c', `user.name=${name}`, '-c', `user.email=${mail}`, 'commit', '-q', '-m', 'Publication du site')
run('push', '--force', remote, 'gh-pages')
rmSync(new URL('../dist/.git', import.meta.url), { recursive: true, force: true })
