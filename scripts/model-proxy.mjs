import http from "node:http";
import { EnvHttpProxyAgent, fetch } from "undici";

const host = "127.0.0.1";
const port = Number(process.env.AI_PROXY_PORT || 43119);
const upstreamBaseUrl = (process.env.AI_UPSTREAM_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
const apiKey = process.env.AI_API_KEY || "";
const dispatcher = new EnvHttpProxyAgent();

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

const server = http.createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/v1/chat/completions") {
    sendJson(response, 404, { error: { message: "Not found" } });
    return;
  }
  if (!apiKey) {
    sendJson(response, 503, { error: { message: "AI_API_KEY is not configured" } });
    return;
  }

  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) {
      sendJson(response, 413, { error: { message: "Request too large" } });
      return;
    }
  }

  try {
    JSON.parse(body);
    const upstream = await fetch(`${upstreamBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body,
      dispatcher,
      signal: AbortSignal.timeout(30_000),
    });
    const responseBody = Buffer.from(await upstream.arrayBuffer());
    response.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
    });
    response.end(responseBody);
  } catch (error) {
    const message = error instanceof SyntaxError
      ? "Invalid JSON request"
      : error instanceof Error && error.name === "TimeoutError"
        ? "Upstream model request timed out"
        : "Local model gateway could not reach the provider";
    sendJson(response, error instanceof SyntaxError ? 400 : 502, { error: { message } });
  }
});

server.listen(port, host, () => {
  console.log(`NovaCare model gateway ready on http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
