# Start from a small official Node.js image
FROM node:20-slim
# Work inside /app in the container
WORKDIR /app
# Copy our files in
COPY . .
# Cloud Run sends traffic to port 8080 by default
ENV PORT=8080
# Start the server
CMD ["node", "server.js"]
