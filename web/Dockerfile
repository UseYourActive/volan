# One image for every environment: what differs between them arrives as files in /etc/web.
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /web
COPY package.json package-lock.json ./
# Scripts of libraries do not run: that is how a hijacked one would start
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run -s build

FROM alpine:3.24@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf
# nginx from the packages of Alpine: a repair arrives there within days, and only the parts we use are in it.
RUN apk upgrade --no-cache && apk add --no-cache nginx
USER 101
COPY server/ /etc/nginx/
COPY --from=build /web/dist/web/browser/ /srv/app/
EXPOSE 8080
ENTRYPOINT ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
