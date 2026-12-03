# Dockerfile for the Notes API.
# It describes, step by step, how to build the container image of the application.

# 1. Base image: a small Linux (Alpine) with Node.js 22 already installed.
FROM node:22-alpine

# 2. Run in production mode (Express and npm use this to skip dev-only work).
ENV NODE_ENV=production

# 3. All next commands run inside this folder in the image.
WORKDIR /app

# 4. Copy only the dependency files first and install the dependencies.
#    Docker caches this step: if package*.json did not change,
#    the next build reuses it and does not download the packages again.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 5. Copy the application code (changes often, so it comes after the install).
COPY --chown=node:node src ./src

# 6. Do not run as root: the node image already has a user called "node".
USER node

# 7. Document the port the application listens on.
EXPOSE 3000

# 8. Docker checks /health every 15 seconds and marks the container healthy or unhealthy.
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

# 9. The command that starts the application when the container starts.
CMD ["node", "src/server.js"]
