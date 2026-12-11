# ---- Build: Markdown posts -> static HTML ---------------------------------
# The Forgejo pipeline puts the private posts into content/published/ before
# building. draft/ is never copied in, and .dockerignore excludes it too.
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Last line of defence: refuse to build if any draft made it into the context.
RUN if [ -e content/draft ] || [ -e draft ]; then \
      echo "ERROR: draft folder found in build context — drafts must never be built." >&2; exit 1; \
    fi
ENV NODE_ENV=production
RUN npm run build

# ---- Serve: unprivileged nginx (uid 101, port 8080) -----------------------
FROM nginxinc/nginx-unprivileged:alpine
# Install the latest Alpine security fixes on top of the base image
# (the pipeline builds with --no-cache, so this runs on every build).
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
