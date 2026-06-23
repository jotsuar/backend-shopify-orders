# Shopify Orders — Backend (NestJS)

API REST para recepción y procesamiento de órdenes Shopify con gestión de inventario de materiales de empaque.

## Stack

- **NestJS** + TypeScript (strict, sin `any`)
- **TypeORM** + PostgreSQL (migraciones, Pessimistic Locking)
- **BullMQ** + Redis (cola asíncrona, reintentos exponenciales)
- **Swagger / OpenAPI** en `/api/docs`
- Arquitectura **DDD** — Domain / Application / Infrastructure

## Requisitos

- Node.js 20+
- Docker + Docker Compose

## Instalación rápida

```bash
npm install
cp .env.example .env          # editar con tus valores
docker compose -f docker-compose.dev.yml up -d   # Postgres + Redis
npm run migration:run
npm run seed
npm run start:dev
```

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `POSTGRES_HOST` | Host de PostgreSQL | `localhost` |
| `POSTGRES_PORT` | Puerto de PostgreSQL | `5432` |
| `POSTGRES_DB` | Nombre de la base de datos | `shopify_orders` |
| `POSTGRES_USER` | Usuario de PostgreSQL | `shopify_user` |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL | — |
| `REDIS_HOST` | Host de Redis | `localhost` |
| `REDIS_PORT` | Puerto de Redis | `6379` |
| `BACKEND_PORT` | Puerto del servidor NestJS | `3000` |
| `NODE_ENV` | Entorno | `development` |
| `SHOPIFY_WEBHOOK_SECRET` | Secret HMAC-SHA256 de Shopify | — |

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/webhooks/shopify` | Recibe webhook de nueva orden |
| `GET` | `/api/orders` | Órdenes paginadas (`?status=PENDING`) |
| `GET` | `/api/inventory` | Materiales de inventario |
| `GET` | `/api/docs` | Swagger UI |

## Scripts

```bash
npm run start:dev      # Desarrollo con hot-reload
npm run migration:run  # Migraciones pendientes
npm run seed           # Inventario inicial (6 materiales)
npm run test           # Tests unitarios
npm run test:e2e       # Tests de integración
npm run simulate       # 100 órdenes concurrentes de prueba
```

## Arquitectura DDD

```
src/
  domain/          # Lógica de negocio pura
  application/     # Casos de uso + workers BullMQ
  infrastructure/  # Controllers, Repositories, DB, DTOs
```

## Reglas de empaque

| Productos | Caja | Extra |
|---|---|---|
| 1 – 2 | BOX_SMALL | LABEL + TAPE |
| 3 – 5 | BOX_MEDIUM | LABEL + TAPE |
| ≥ 6 | BOX_LARGE | LABEL + TAPE |
| Frágil | + FILLER | — |

El procesamiento usa transacción con **Pessimistic Lock** para evitar race conditions.

## Ejemplo webhook

```bash
BODY='{"id":"order-001","line_items":[{"product_id":"p1","quantity":1}]}'
SIG=$(echo -n "$BODY" | openssl dgst -sha256 -hmac "tu_secret" -binary | base64)
curl -X POST http://localhost:3000/api/webhooks/shopify \
  -H "Content-Type: application/json" \
  -H "x-shopify-hmac-sha256: $SIG" \
  -d "$BODY"
```
