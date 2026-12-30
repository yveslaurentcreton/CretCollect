# syntax=docker/dockerfile:1

# The image is built for linux/amd64 and linux/arm64:
#
#   docker build --tag cretcollect .

# Keep the Node.js version equal to src/CretCollect.Web/.nvmrc.
FROM --platform=$BUILDPLATFORM node:24.22.0-trixie-slim@sha256:a6155384446670e9719bdc4fd0ebe4d4b29fb32a8d6aa523da3547a6cfbcf22c AS web
WORKDIR /src/CretCollect.Web
COPY src/CretCollect.Web/package.json src/CretCollect.Web/package-lock.json ./
RUN npm ci --no-audit --no-fund
# The app reads the fields from the same file as the service.
COPY src/CretCollect.Api/Collection/fields.json /src/CretCollect.Api/Collection/fields.json
COPY src/CretCollect.Web/ ./
RUN npm run build

# The version of the SDK follows global.json.
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0.405-noble@sha256:20ea3ff66cb468380b277c332b64cf816a385e44179a11f43fbd9385de4b0f60 AS build
ARG TARGETARCH
# The release passes its version; any other build carries the development version of Directory.Build.props.
ARG VERSION=
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props .editorconfig ./
COPY src/CretCollect.Api/ src/CretCollect.Api/
COPY --from=web /src/CretCollect.Api/wwwroot/ src/CretCollect.Api/wwwroot/
# Two platforms that unpack into the package cache at the same time lose each other's files.
RUN --mount=type=cache,id=cretcollect-nuget,target=/root/.nuget/packages,sharing=locked \
    dotnet publish src/CretCollect.Api --configuration Release --arch "$TARGETARCH" --no-self-contained \
        -p:UseAppHost=false ${VERSION:+-p:Version="$VERSION"} --output /app \
    && chmod -R u=rwX,go=rX /app \
    && mkdir /data

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16-noble-chiseled@sha256:b0d2fb5222beaf8dd6501192a8cafbef42a04fcfcc72602ecd4c4e756aacc2fb
ARG VERSION=
LABEL org.opencontainers.image.title="CretCollect" \
      org.opencontainers.image.description="Your games, films, music and books in one collection, on your own server." \
      org.opencontainers.image.source="https://github.com/yveslaurentcreton/CretCollect" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="$VERSION"
WORKDIR /app
COPY --from=build /app/ ./
# A new volume mounted here belongs to the non-root user as well.
COPY --from=build --chown=$APP_UID:$APP_UID /data/ /data/
ENV Data__Directory=/data
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 CMD ["dotnet", "CretCollect.Api.dll", "healthcheck"]
ENTRYPOINT ["dotnet", "CretCollect.Api.dll"]
