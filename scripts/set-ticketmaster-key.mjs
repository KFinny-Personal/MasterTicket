import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  readFileSync,
  renameSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const path = fileURLToPath(new URL("../.env.local", import.meta.url));
const temp = path + "." + randomUUID();
const name = "TICKETMASTER_API_KEY";
process.umask(0o077);
function enterKey() {
  if (existsSync(path) && !lstatSync(path).isFile()) throw Error();
  const previous = existsSync(path) ? readFileSync(path, "utf8") : "";
  const result = spawnSync("/usr/bin/osascript", ["-"], {
    input: `activate
set answer to display dialog "Paste the Ticketmaster Discovery API consumer key for Finny. It will be saved in the local website project’s .env.local file. Do not enter your password or consumer secret." with title "Finny · Private API key" default answer "" with hidden answer buttons {"Cancel", "Save locally"} default button "Save locally" cancel button "Cancel"
return text returned of answer`,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  if (result.status !== 0) {
    console.log(
      result.stderr?.includes("-128")
        ? "Entry cancelled. No changes."
        : "macOS input dialog unavailable.",
    );
    process.exitCode = 1;
    return;
  }
  const key = result.stdout.trim();
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(key)) {
    console.log("No valid consumer key entered. No changes.");
    process.exitCode = 1;
    return;
  }
  const data = previous
    .split(/\r?\n/)
    .filter((line) => !/^\s*(?:export\s+)?TICKETMASTER_API_KEY\s*=/.test(line))
    .join("\n")
    .replace(/\n+$/, "");
  writeFileSync(temp, (data ? data + "\n" : "") + name + "=" + key + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  renameSync(temp, path);
  console.log("Local key saved. File access is owner-only.");
}
try {
  enterKey();
} catch {
  console.error("Could not update the local environment file.");
  process.exitCode = 1;
} finally {
  rmSync(temp, { force: true });
}
