# Shopify Orders — Backend (NestJS)

API REST para recepción y procesamiento de órdenes Shopify con gestión de inventario de materiales de empaque.

## Stack

- **NestJS** + TypeScript (strict, sin `any`)
- **TypeORM** + PostgreSQL (migraciones, Pessimistic Locking)
- **BullMQ** + Redis (cola asíncrona, reintentos exponenciales)
- **Swagger / OpenAPI** en `/api/docs`
- Arquitectura **DDD** — Domain / Application / Infrastructure

---

## 🐳 Levante con Docker (recomendado)

Este es el método más sencillo. Solo necesitas **Docker Desktop** instalado.

### 1. Configurar variables de entorno

```bash
cp .env.example .env
```

> El archivo `.env.example` ya incluye valores por defecto listos para desarrollo. Solo necesitas cambiar `SHOPIFY_WEBHOOK_SECRET` si vas a conectar con Shopify real.

### 2. Levantar Postgres + Redis

```bash
docker compose -f docker-compose.dev.yml up -d
```

Esto levanta:
- **PostgreSQL 15** en `localhost:5432`
- **Redis 7** en `localhost:6379`

Verifica que estén sanos:

```bash
docker compose -f docker-compose.dev.yml ps
```

### 3. Instalar dependencias

```bash
npm install
```

### 4. Ejecutar migraciones y seed

```bash
npm run migration:run   # Crea las tablas en PostgreSQL
npm run seed            # Inserta los 6 materiales de inventario iniciales
```

### 5. Iniciar el servidor

```bash
npm run start:dev       # Modo desarrollo con hot-reload
```

El servidor queda disponible en **http://localhost:3000**  
La documentación Swagger en **http://localhost:3000/api/docs**

### Detener los contenedores

```bash
docker compose -f docker-compose.dev.yml down          # Detener (conserva datos)
docker compose -f docker-compose.dev.yml down -v       # Detener y borrar volúmenes
```

---

## 💻 Levante sin Docker (manual)

Requisitos previos: Node.js 20+, PostgreSQL 15+ y Redis 7+ instalados localmente.

```bash
npm install
cp .env.example .env          # Ajustar host/puerto según tu instalación local
npm run migration:run
npm run seed
npm run start:dev
```

---

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `POSTGRES_HOST` | Host de PostgreSQL | `localhost` |
| `POSTGRES_PORT` | Puerto de PostgreSQL | `5432` |
| `POSTGRES_DB` | Nombre de la base de datos | `shopify_orders` |
| `POSTGRES_USER` | Usuario de PostgreSQL | `shopify_user` |
| `POSTGRES_PASSWORD` | Contraseña de PostgreSQL | `shopify_pass` |
| `REDIS_HOST` | Host de Redis | `localhost` |
| `REDIS_PORT` | Puerto de Redis | `6379` |
| `BACKEND_PORT` | Puerto del servidor NestJS | `3000` |
| `NODE_ENV` | Entorno | `development` |
| `SHOPIFY_WEBHOOK_SECRET` | Secret HMAC-SHA256 de Shopify | — |

---

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/webhooks/shopify` | Recibe webhook de nueva orden |
| `GET` | `/api/orders` | Órdenes paginadas (`?status=PENDING\|PROCESSED\|FAILED`) |
| `GET` | `/api/inventory` | Materiales de inventario |
| `GET` | `/api/docs` | Swagger UI |

---

## Scripts

```bash
npm run start:dev      # Desarrollo con hot-reload
npm run build          # Compilar TypeScript
npm run start:prod     # Producción (requiere build previo)
npm run migration:run  # Ejecutar migraciones pendientes
npm run seed           # Poblar inventario inicial (6 materiales)
npm run test           # Tests unitarios del dominio
npm run test:e2e       # Tests de integración (requiere Postgres + Redis activos)
npm run simulate       # Simular 100 órdenes concurrentes
```

---

## Arquitectura DDD

```
src/
  domain/          # Lógica de negocio pura (sin frameworks)
    order/         # Order entity, OrderItem VO, MaterialRequirement
    inventory/     # InventoryMaterial entity, InsufficientStockError
  application/     # Casos de uso y workers
    use-cases/     # ReceiveShopifyOrderUseCase, ProcessOrderUseCase
    workers/       # OrderProcessorWorker (BullMQ)
  infrastructure/  # Adaptadores externos
    controllers/   # WebhookController, OrdersController, InventoryController
    repositories/  # TypeOrmOrderRepository, TypeOrmInventoryRepository
    database/      # Entities ORM, migrations, seed, data-source
    dtos/          # DTOs de entrada/salida con validación
```

---

## Reglas de empaque

| Productos en la orden | Caja asignada | Siempre incluye |
|---|---|---|
| 1 – 2 | BOX_SMALL | LABEL + TAPE |
| 3 – 5 | BOX_MEDIUM | LABEL + TAPE |
| ≥ 6 | BOX_LARGE | LABEL + TAPE |
| Con artículo frágil | + FILLER | — |

El procesamiento usa transacción con **Pessimistic Lock** (`SELECT FOR UPDATE`) para evitar race conditions en el inventario bajo carga concurrente.

---

## Ejemplo de webhook

```bash
# Generar firma HMAC válida
BODY='{"id":"order-001","line_items":[{"product_id":"p1","quantity":1}]}'
SIG=$(echo -n "$BODY" | openssl dgst -sha256 -hmac "tu_secret" -binary | base64)

curl -X POST http://localhost:3000/api/webhooks/shopify \
  -H "Content-Type: application/json" \
  -H "x-shopify-hmac-sha256: $SIG" \
  -d "$BODY"

# Respuesta esperada:
# { "ok": true, "queued": true }
```
