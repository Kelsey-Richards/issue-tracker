# ---- build stage ----
FROM node:22-slim AS build
WORKDIR /app

# Install backend dependencies.
COPY package*.json ./
RUN npm ci

# Install frontend dependencies.
COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci

# Copy the application files.
COPY . .

# Build the backend and frontend.
RUN npm run build
RUN cd frontend && npm run build

# ---- production stage ----
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

# Install production dependencies.
COPY package*.json ./
RUN npm ci --omit=dev

# Copy the compiled backend and frontend.
COPY --from=build /app/dist ./dist
COPY --from=build /app/frontend/dist ./frontend/dist

EXPOSE 8080
CMD ["node", "dist/index.js"]