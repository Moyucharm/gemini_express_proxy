FROM denoland/deno:alpine

WORKDIR /app

COPY gemini_proxy.ts .

EXPOSE 8787

CMD ["run", "--allow-net", "--allow-env", "gemini_proxy.ts"]
