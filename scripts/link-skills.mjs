// Liga as skills do projeto (.agents/skills) ao path que o Claude Code lê (.claude/skills).
// Roda no postinstall → cada dev (Windows/Linux/macOS) recebe o link automaticamente.
// A fonte versionada é .agents/skills; o link é per-machine (.claude está no .gitignore).

import { existsSync, lstatSync, mkdirSync, readlinkSync, symlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const target = join(root, '.agents', 'skills') // fonte versionada
const linkParent = join(root, '.claude')
const link = join(linkParent, 'skills') // link per-machine
// junction no Windows não exige admin/Developer Mode; symlink de diretório no Unix.
const type = process.platform === 'win32' ? 'junction' : 'dir'

try {
  if (!existsSync(target)) {
    console.warn('[link-skills] .agents/skills não existe; nada a ligar.')
    process.exit(0)
  }

  if (existsSync(link)) {
    let isSymlink = false
    try {
      isSymlink = lstatSync(link).isSymbolicLink()
    } catch {}
    if (isSymlink) {
      const current = resolve(dirname(link), readlinkSync(link))
      // Windows é case-insensitive e a junction pode reportar o drive em caixa diferente.
      const norm = p => (process.platform === 'win32' ? p.toLowerCase() : p)
      if (norm(current) === norm(resolve(target))) process.exit(0) // já aponta certo
      console.warn(
        `[link-skills] .claude/skills aponta p/ ${current}; esperado ${resolve(target)}. Ajuste manual.`,
      )
    } else {
      // Junction do Windows nem sempre é reportada como symlink; não sobrescrever nada existente.
      console.warn('[link-skills] .claude/skills já existe; mantendo como está.')
    }
    process.exit(0)
  }

  mkdirSync(linkParent, { recursive: true })
  symlinkSync(resolve(target), link, type)
  console.log(`[link-skills] .claude/skills → .agents/skills (${type}) criado.`)
} catch (err) {
  // Nunca quebrar o install por causa do link.
  console.warn(`[link-skills] não foi possível criar o link: ${err.message}`)
  console.warn('[link-skills] crie manualmente:')
  console.warn('  Windows: mklink /J .claude\\skills .agents\\skills')
  console.warn('  Unix:    ln -s ../.agents/skills .claude/skills')
}
process.exit(0)
