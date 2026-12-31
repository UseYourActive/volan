# One image for every environment: what differs between them arrives as files in /etc/web.
# Always on the platform of the machine that builds: the files are the same for every platform, and emulation is slow.
FROM --platform=$BUILDPLATFORM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /web
COPY package.json package-lock.json ./
# Scripts of libraries do not run: that is how a hijacked one would start
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run -s build

FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
# nginx from the packages of Alpine: a repair arrives there within days, and only the parts we use are in it.
RUN apk upgrade --no-cache && apk add --no-cache nginx
USER 101
COPY server/ /etc/nginx/
COPY --from=build /web/dist/web/browser/ /srv/app/
EXPOSE 8080
ENTRYPOINT ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
