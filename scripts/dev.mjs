import { spawn } from "node:child_process";

const cwd = new URL("../", import.meta.url);
const node = process.execPath;
const shared = { cwd, stdio: "inherit" };
const gateway = spawn(
  node,
  ["--env-file-if-exists=.env.local", "scripts/model-proxy.mjs"],
  shared,
);
const app = spawn(
  node,
  ["node_modules/vinext/dist/cli.js", "dev", ...process.argv.slice(2)],
  shared,
);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (!gateway.killed) gateway.kill();
  if (!app.killed) app.kill();
  setTimeout(() => process.exit(code), 50);
}

gateway.on("exit", (code) => {
  if (!stopping && code && code !== 0) stop(code);
});
app.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
