# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A lightweight Deno proxy server for Google AI Platform's Gemini API. It forwards requests to `aiplatform.googleapis.com` while adding CORS support and automatic 429 retry logic.

## Development Commands

```bash
# Run the server (default port: 8787)
deno run --allow-net gemini_proxy.ts

# Run with custom port
PORT=3000 deno run --allow-net gemini_proxy.ts
```

## Architecture

Single-file Deno HTTP server that:

1. **Model List Endpoint** (`GET /v1beta/models`) - Returns hardcoded list of supported Gemini models
2. **Proxy Endpoints** (`POST /v1beta/models/{model}:generateContent` and `:streamGenerateContent`) - Forwards requests to Google AI Platform with:
   - Header filtering (only passes `content-type`, `x-goog-api-key`, `authorization`, `x-goog-api-client`)
   - Automatic SSE mode for streaming requests
   - Linear backoff retry (3 attempts) on 429 rate limit errors
3. **CORS** - All responses include permissive CORS headers

## Key Constants

- `AIPLATFORM_BASE`: Google AI Platform endpoint
- `MODEL_LIST`: Supported model IDs (gemini-3-pro-preview, gemini-2.5-pro, etc.)
- `PORT`: Configurable via environment variable, defaults to 8787
