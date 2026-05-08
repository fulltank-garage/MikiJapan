FROM golang:1.25-alpine AS build

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/mikijapan-api ./cmd/api

FROM alpine:3.22

WORKDIR /app
RUN adduser -D -H appuser
COPY --from=build /out/mikijapan-api /app/mikijapan-api
COPY --from=build /src/assets /app/assets
COPY .env.example /app/.env.example
RUN mkdir -p /app/uploads/storefronts && chown -R appuser:appuser /app

USER appuser
EXPOSE 8080
CMD ["/app/mikijapan-api"]
