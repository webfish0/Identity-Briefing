FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json .
RUN npm ci --omit=dev
COPY demo.mjs .
USER node
ENTRYPOINT ["node", "/app/demo.mjs"]
