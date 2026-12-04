// Writes lib/search-index.json from the server catalog so the client shell can
// import it directly. Keeping that list out of server component props stops the
// full registry index from being embedded in every page's HTML.
import * as esbuild from "esbuild"
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const root = path.resolve(import.meta.dirname, "..")
const outfile = path.join(root, "scripts/.tmp-emit-search-index.mjs")
const target = path.join(root, "lib/search-index.json")

await esbuild.build({
  stdin: {
    contents: `
      import { writeFileSync } from "node:fs"
      import { catalogItems, categories } from "./lib/catalog.ts"
      writeFileSync(process.env.SEARCH_INDEX_OUT, JSON.stringify({ items: catalogItems, categories }))
    `,
    resolveDir: root,
    sourcefile: "emit-search-index.ts",
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  outfile,
  alias: { "@": root },
  packages: "external",
  logLevel: "warning",
})

process.env.SEARCH_INDEX_OUT = target
await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`)
fs.rmSync(outfile, { force: true })

const written = JSON.parse(fs.readFileSync(target, "utf8"))
console.log(`search-index.json: ${written.items.length} items, ${written.categories.length} categories, ${fs.statSync(target).size} bytes`)
