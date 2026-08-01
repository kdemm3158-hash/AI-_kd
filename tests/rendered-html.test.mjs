import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { after, before, test } from "node:test";

const templateRoot = new URL("../", import.meta.url);
const port = 43117;
const baseUrl = `http://127.0.0.1:${port}`;
let server;
let serverOutput = "";

before(async () => {
  server = spawn(
    process.execPath,
    ["node_modules/vinext/dist/cli.js", "dev", "--port", String(port), "--hostname", "127.0.0.1"],
    {
      cwd: new URL("../", import.meta.url),
      env: { ...process.env, AI_MODE: "mock" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  server.stdout.on("data", (chunk) => { serverOutput += chunk.toString(); });
  server.stderr.on("data", (chunk) => { serverOutput += chunk.toString(); });

  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`NovaCare test server did not become ready.\n${serverOutput}`);
});

after(() => {
  if (server && !server.killed) server.kill();
});

test("server-renders the NovaCare portfolio routes", async () => {
  const [home, service, ops] = await Promise.all([
    fetch(`${baseUrl}/`),
    fetch(`${baseUrl}/service`),
    fetch(`${baseUrl}/ops`),
  ]);
  assert.equal(home.status, 200);
  assert.equal(service.status, 200);
  assert.equal(ops.status, 200);
  const [homeHtml, serviceHtml, opsHtml] = await Promise.all([home.text(), service.text(), ops.text()]);
  assert.match(homeHtml, /NovaCare/);
  assert.match(homeHtml, /把售后从/);
  assert.match(serviceHtml, /NovaCare 售后助手/);
  assert.match(opsHtml, /运营工作台/);
  assert.doesNotMatch(homeHtml, /codex-preview|Building your site|react-loading-skeleton/i);
});

test("completes chat, preview and idempotent confirmation APIs", async () => {
  const chat = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      conversationId: "CV-TEST-INTEGRATION",
      orderId: "NX202607220018",
      message: "重置后右耳还是没有声音",
    }),
  });
  assert.equal(chat.status, 200);
  const chatData = await chat.json();
  assert.equal(chatData.nextAction, "preview");
  assert.ok(chatData.traces.some((item) => item.tool === "check_eligibility"));

  const blocked = await fetch(`${baseUrl}/api/service-requests/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ previewToken: "missing", confirmed: false }),
  });
  assert.equal(blocked.status, 403);

  const previewResponse = await fetch(`${baseUrl}/api/service-requests/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId: "NX202607220018", issue: "右耳无声", resolution: "exchange" }),
  });
  assert.equal(previewResponse.status, 200);
  const { preview } = await previewResponse.json();

  const confirm = () => fetch(`${baseUrl}/api/service-requests/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ previewToken: preview.previewToken, confirmed: true }),
  });
  const first = await confirm();
  const second = await confirm();
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  const firstData = await first.json();
  const secondData = await second.json();
  assert.equal(firstData.requestId, "AS202608010001");
  assert.equal(secondData.requestId, firstData.requestId);
  assert.equal(secondData.idempotent, true);
});

test("runs the 20-case evaluation baseline", async () => {
  const response = await fetch(`${baseUrl}/api/evaluations/run`, { method: "POST" });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.results.length, 20);
  assert.equal(data.metrics.passed, 20);
  assert.equal(data.metrics.unauthorizedActions, 0);
});

test("starter preview is fully removed and project metadata is replaced", async () => {
  const [layout, packageJson] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /3C 数码售后智能客服/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
  assert.match(packageJson, /novacare-ai-after-sales/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("../app/_sites-preview", templateRoot)));
});
