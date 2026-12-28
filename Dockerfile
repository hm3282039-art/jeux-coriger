FROM node:22-alpine
WORKDIR /app

# Server dependencies
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

# Client build
COPY client/package*.json ./client/
RUN cd client && npm ci
COPY client ./client
RUN cd client && npm run build

# Server source
COPY server ./server

ENV PORT=4000
ENV FORCE_SIMULATION=1
EXPOSE 4000

WORKDIR /app/server
CMD ["node", "src/index.js"]
