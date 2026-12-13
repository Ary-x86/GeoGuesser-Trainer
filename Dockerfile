# Single-container build: compiles the web app and serves it from the API.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
COPY --from=build /app /app
RUN npm prune --omit=dev --workspaces --include-workspace-root || true
VOLUME ["/app/data"]
EXPOSE 8787
CMD ["npm", "start"]
