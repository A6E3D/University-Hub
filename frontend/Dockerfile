# Frontend image (Abeed, 2026-11-27). Decisions are in docs/docker.md.
# Stage 1: build the static site. Stage 2: serve it with nginx. The final image
# has no Node and no source code, only the built files.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite writes VITE_* values INTO the built JavaScript at build time, so they
# must be build arguments (changing them later needs a rebuild). The Supabase
# value is the public anon key only; never pass the secret/service-role key.
ARG VITE_API_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_LOCAL_AUTH=false
ARG VITE_TESTING_MODE=false
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_LOCAL_AUTH=$VITE_LOCAL_AUTH \
    VITE_TESTING_MODE=$VITE_TESTING_MODE

# Runs `tsc -b && vite build`, so a type error fails the image build.
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
