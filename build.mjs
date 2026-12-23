import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["frontend/app.js", "frontend/style.css"],
  bundle: true,
  minify: true,
  loader: { ".woff": "file", ".woff2": "file" },
  assetNames: "fonts/[name]-[hash]",
  outdir: "dist",
});
copyFileSync("frontend/index.html", "dist/index.html");
