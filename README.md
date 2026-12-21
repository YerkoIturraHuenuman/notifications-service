# notifications-service

| | Dev | Contenedor |
|---|---|---|
| Puerto | 3002 | 4202 |
| Base | PostgreSQL en `localhost:5433` | |

## Cómo ejecutarlo

Requisitos: Node 24, pnpm y Docker.

**Primera vez.** Crea `.env`, levanta Postgres y aplica las migraciones:

```bash
pnpm install
pnpm bootstrap
```

**Desde la segunda vez.** Levanta Postgres y arranca en modo watch:

```bash
pnpm dev
```

## Scripts disponibles

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Postgres + `nest start --watch` |
| `pnpm build` / `pnpm start` | Compila a `dist/` y lo ejecuta |
| `pnpm lint` | Revisa tipos (`tsc --noEmit`) |
| `pnpm test` | Pruebas unitarias con cobertura (mínimo 80 %) |
| `pnpm test:e2e` | Pruebas e2e contra Postgres real |
| `pnpm migration:run` / `migration:status` | Aplica / consulta migraciones |
| `pnpm migration:create` | Crea una migración vacía para editarla |
| `pnpm db:up` | Solo levanta Postgres |
| `pnpm db:reset` | Borra la base y vuelve a aplicar las migraciones |

## Ejecutar con Docker

Alternativa a `pnpm dev`: la API y Postgres corren en contenedores, sin usar Node local. La API queda en el puerto 4202.

```bash
docker compose --profile app up --build
```

## Variables de entorno

Se validan al arrancar (`.env.example` trae todas).

| Variable | Para qué |
|---|---|
| `PORT`, `NODE_ENV`, `LOG_LEVEL` | servidor y nivel de logs |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_POOL_MAX`, `DB_SSL` | conexión a Postgres |
| `CORS_ORIGINS` | orígenes permitidos, separados por coma |
| `JWT_PUBLIC_KEY`, `JWT_PUBLIC_KEY_PREVIOUS` | verificación del token del BFF |
| `REFERENCE_NOW` | reloj simulado |
| `SWAGGER_ENABLED` | publica `/docs` |

`JWT_PUBLIC_KEY` la escribe `pnpm keys` desde `scheduling-bff`.

## API

Prefijo `/api/v1`. Todas las rutas, salvo `/health/*`, piden `Authorization: Bearer` con el token que firma el BFF.

| Ruta | Qué hace |
|---|---|
| `POST /reminders/generate` | Arma la cola del día, de mayor a menor riesgo. Es idempotente: regenerar actualiza el riesgo y no toca los ya enviados |
| `GET /reminders` | Lista la cola con paginación y filtro por estado |
| `POST /reminders/:id/send` | Lo envía una sola vez por el canal simulado; un segundo envío responde 409 |

Riesgo: 2 o más inasistencias en los últimos 90 días (R7).

## Estructura

```
src/
  reminders/          el módulo de recordatorios
    domain/           entities (modelos), rules (reglas de negocio), errors y ports; no depende de nada
    application/      casos de uso, DTOs y mappers (DTO → modelo); solo depende de domain
    infrastructure/   controladores, repositorios y canal de envío
  shared/             config, base de datos, guards e interceptores
prisma/               esquema y migraciones
test/                 pruebas e2e
```

Reglas:

- El dominio no depende de Nest ni de la base de datos.
- El controlador recibe un DTO, el caso de uso lo convierte a un modelo con un mapper y de ahí para adentro trabaja con modelos.
- Las constantes van en carpetas `constants/`, nunca al inicio de un archivo.
- Todo el acceso a datos es Prisma Client; el esquema cambia solo por migraciones.
- Los logs (pino) registran cada request, response y error, con los datos sensibles ocultos.

## Nombres en la base

Clave primaria `id_reminder`. Las referencias a otros servicios llevan el nombre de la clave original (`id_appointment`, `id_center`, `id_identifier_type`, `id_user_sent_by`) y no son claves foráneas reales, porque viven en otra base. El código y la API usan `id`; Prisma traduce con `@map`.
