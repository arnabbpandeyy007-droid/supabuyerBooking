import { cpSync, existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"

const root = process.cwd()
const standaloneDir = join(root, ".next", "standalone")

if (!existsSync(standaloneDir)) {
  console.log("Standalone output not found; skipping asset copy.")
  process.exit(0)
}

mkdirSync(join(standaloneDir, ".next"), { recursive: true })

const copies = [
  [join(root, ".next", "static"), join(standaloneDir, ".next", "static")],
  [join(root, "public"), join(standaloneDir, "public")],
]

for (const [from, to] of copies) {
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true, force: true })
  }
}

console.log("Standalone assets copied.")
