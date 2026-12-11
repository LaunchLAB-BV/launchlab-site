/** Print a fresh env file; wrappers redirect directly to a private local file. */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const args = new Set(process.argv.slice(2));
if ([...args].some((arg) => !["--production", "--demo"].includes(arg)) || (args.has("--production") && args.has("--demo"))) {
  console.error("Gebruik: docker-env.mjs [--production | --demo]");
  process.exit(1);
}
const template = args.has("--production") ? ".env.production.example" : ".env.docker.example";
let content = readFileSync(new URL(`../${template}`, import.meta.url), "utf8");
for (const name of ["POSTGRES_ADMIN_PASSWORD", "POSTGRES_OWNER_PASSWORD", "POSTGRES_APP_PASSWORD"]) {
  content = content.replace(new RegExp(`^${name}=.*$`, "m"), `${name}=${randomBytes(32).toString("hex")}`);
}
if (args.has("--demo")) content = content.replace(/^DEMO_MODE=false$/m, "DEMO_MODE=true");
process.stdout.write(content);
