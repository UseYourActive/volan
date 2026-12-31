FROM alpine:3.23
RUN apk add --no-cache git-daemon
USER 10000
# The files belong to the user of this computer, which Git would not trust.
ENTRYPOINT ["git", "-c", "safe.directory=*", "daemon", "--reuseaddr", "--export-all", "--base-path=/git", "/git"]
