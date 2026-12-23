# MenuGo frontend: build the React app, then serve it with nginx.
# nginx also forwards /api to Django and /media to MinIO, so the whole site lives on one domain.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Google sign-in client id is baked into the bundle at build time (optional).
ARG VITE_GOOGLE_CLIENT_ID=""
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV MINIO_BUCKET=menugo-media
EXPOSE 80
