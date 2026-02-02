// deno run --allow-net gemini-proxy.ts

const AIPLATFORM_BASE =
  "https://aiplatform.googleapis.com/v1/publishers/google/models";

// 写死的模型列表
const MODEL_LIST = [
  "gemini-3-pro-preview",
  "gemini-2.5-pro",
  "gemini-3-pro-image-preview",
  "gemini-2.5-flash-image-preview",
  "gemini-3-flash-preview",
  "gemini-2.5-flash"
];

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

const PORT = Number(Deno.env.get("PORT") ?? "8787");

Deno.serve({ port: PORT }, async (req) => {
  const url = new URL(req.url);
  const { method } = req;

  // CORS 预检
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // 固定模型列表：GET /v1beta/models
  if (method === "GET" && url.pathname === "/v1beta/models") {
    return jsonResponse({
      models: MODEL_LIST.map((id) => ({
        name: id,
        displayName: id,
      })),
    });
  }

  // 代理 generateContent / streamGenerateContent
  // /v1beta/models/{model}:streamGenerateContent
  // /v1beta/models/{model}:generateContent
  const match = url.pathname.match(
    /^\/v1beta\/models\/(.+):(streamGenerateContent|generateContent)$/,
  );

  if (method === "POST" && match) {
    const clientModel = decodeURIComponent(match[1]);
    const action = match[2]; // "streamGenerateContent" | "generateContent"

    // aiplatform 的路径是 publishers/google/models/{model}
    // 对于 "models/xxx" 这种，去掉前缀再拼
    let upstreamModel = clientModel;
    if (upstreamModel.startsWith("models/")) {
      upstreamModel = upstreamModel.slice("models/".length);
    }

    const upstreamUrl = new URL(
      `${AIPLATFORM_BASE}/${upstreamModel}:${action}`,
    );
    if (action === "streamGenerateContent") {
      upstreamUrl.searchParams.set("alt", "sse"); // SSE
    }

    // 只透传关键头部：密钥相关 & content-type & x-goog-api-client
    const allowedHeaderNames = new Set([
      "content-type",
      "x-goog-api-key",
      "authorization",
      "x-goog-api-client",
    ]);
    const upstreamHeaders = new Headers();
    for (const [k, v] of req.headers) {
      if (allowedHeaderNames.has(k.toLowerCase())) {
        upstreamHeaders.set(k, v);
      }
    }
    if (!upstreamHeaders.has("content-type")) {
      upstreamHeaders.set("content-type", "application/json");
    }

    const resp = await fetch(upstreamUrl, {
      method: "POST",
      headers: upstreamHeaders,
      body: req.body,
    });

    // 把上游响应（包括 SSE 流）原样转发，并加上 CORS 头
    const headers = new Headers(resp.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      headers.set(k, v);
    }

    return new Response(resp.body, {
      status: resp.status,
      headers,
    });
  }

  return jsonResponse({ error: "Not found" }, 404);
});

