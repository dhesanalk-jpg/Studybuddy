# Small official Node.js image
FROM node:20-slim
WORKDIR /app
# Copy the app in (no npm install needed: the app has no extra packages)
COPY package.json server.js ./
COPY public ./public
# Run as the safer non-root "node" user
USER node
# Cloud Run sends traffic to the port in $PORT (8080 by default)
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
