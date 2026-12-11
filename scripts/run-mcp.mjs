// Bundles the MCP server so it can import the TypeScript catalog, then starts it.
import { build } from "esbuild"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"

const outfile = path.join(os.tmpdir(), "bollard-ui-mcp.mjs")
await build({
  entryPoints: [path.join(process.cwd(), "mcp", "stdio.ts")],
  outfile,
  bundle: true,
  format: "esm",
  platform: "node",
  packages: "external",
  logLevel: "silent",
})
await import(`${pathToFileURL(outfile).href}?${fs.statSync(outfile).mtimeMs}`)
