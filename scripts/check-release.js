import { execFileSync } from "node:child_process";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("branch", "--show-current") !== "main" || git("status", "--porcelain")) {
  throw new Error("Run production deploy from a clean checkout of main.");
}
const remote = git("ls-remote", "--exit-code", "origin", "refs/heads/main").split(/\s/)[0];
if (git("rev-parse", "HEAD") !== remote) {
  throw new Error("Update main to match origin/main before deploying.");
}
