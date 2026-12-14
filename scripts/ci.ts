#!/usr/bin/env node

// Dispatch the CI workflow on GitHub and follow it to the end, exiting with
// the run's result. The workflow is workflow_dispatch only, and on main it
// deploys after verify passes: push first, since it runs the remote ref.
//
//   pnpm run ci              # ref main: verify, then deploy
//   pnpm run ci <branch>     # verify only

import { spawnSync } from "node:child_process";

const ref = process.argv[2] ?? "main";

const dispatch = spawnSync("gh", ["workflow", "run", "ci.yaml", "--ref", ref], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
});
if (dispatch.status !== 0) process.exit(dispatch.status ?? 1);
const out = dispatch.stdout;
const url = out.match(/https:\/\/\S+\/actions\/runs\/(\d+)/);
if (!url) {
  console.error(`could not find the run URL in gh's output:\n${out}`);
  process.exit(1);
}
console.log(url[0]);

const { status } = spawnSync("gh", ["run", "watch", url[1]!, "--exit-status"], {
  stdio: "inherit",
});
process.exit(status ?? 1);
