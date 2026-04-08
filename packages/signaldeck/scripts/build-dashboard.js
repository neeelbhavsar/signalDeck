#!/usr/bin/env node

/**
 * Build the Next.js dashboard as a static export and copy it
 * into packages/signaldeck/dashboard/ so the npm package ships
 * a self-contained UI.
 *
 * Run from the repo root:
 *   node packages/signaldeck/scripts/build-dashboard.js
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const MOUNT_PATH = process.env.SIGNALDECK_BASE_PATH || "/signaldeck";
const ROOT = path.resolve(__dirname, "..", "..", "..");
const FRONTEND = path.join(ROOT, "frontend");
const OUTPUT = path.join(FRONTEND, "out");
const TARGET = path.join(__dirname, "..", "dashboard");

console.log(`[SignalDeck] Building dashboard (basePath: ${MOUNT_PATH})...\n`);

// 1. Build Next.js with static export + basePath
execSync("npm run build", {
  cwd: FRONTEND,
  stdio: "inherit",
  env: {
    ...process.env,
    SIGNALDECK_STATIC_EXPORT: "true",
    SIGNALDECK_BASE_PATH: MOUNT_PATH,
    NEXT_PUBLIC_API_BASE_URL: ""
  }
});

// 2. Clean the target directory
if (fs.existsSync(TARGET)) {
  fs.rmSync(TARGET, { recursive: true });
}

// 3. With basePath, Next.js exports to out/<basePath>/
//    We need the CONTENTS of that subfolder (not the subfolder itself)
const subDir = path.join(OUTPUT, MOUNT_PATH.replace(/^\//, ""));
const sourceDir = fs.existsSync(subDir) ? subDir : OUTPUT;

fs.cpSync(sourceDir, TARGET, { recursive: true });

// 4. Also copy _next from the root out/ directory if it exists there
//    (Next.js puts shared chunks at the root level)
const rootNext = path.join(OUTPUT, "_next");
const targetNext = path.join(TARGET, "_next");
if (fs.existsSync(rootNext) && !fs.existsSync(targetNext)) {
  fs.cpSync(rootNext, targetNext, { recursive: true });
}

// 5. Inject a fallback config.js (overridden at runtime by middleware)
const configFallback = path.join(TARGET, "config.js");
fs.writeFileSync(
  configFallback,
  `// Replaced at runtime by SignalDeck middleware\nwindow.__SIGNALDECK_BASE__="${MOUNT_PATH}";\n`
);

const fileCount = countFiles(TARGET);
console.log(`\n[SignalDeck] Dashboard built: ${fileCount} files → packages/signaldeck/dashboard/`);

function countFiles(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      count += countFiles(path.join(dir, entry.name));
    } else {
      count += 1;
    }
  }
  return count;
}
