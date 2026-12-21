# notifications-service

Recordatorios priorizados por riesgo de inasistencia. Tiene su propia base PostgreSQL y nunca lee la del núcleo: recibe las citas por recordar (las orquesta el BFF) y guarda la cola.

## Cómo ejecutarlo

```bash
pnpm install
pnpm bootstrap   # primera vez: .env y base
pnpm dev         # cada vez que se inicia
```

Queda en http://localhost:3002 (docs en `/docs`). Toda ruta salvo `/health/*` exige `Authorization: Bearer` con el JWT firmado por el BFF; se verifica con la clave pública `JWT_PUBLIC_KEY` (y `JWT_PUBLIC_KEY_PREVIOUS` mientras se rota). Quien actúa sale del token y el panel de jefatura exige rol `manager`. `/docs` solo existe con `SWAGGER_ENABLED=true`. El contenedor escucha en el puerto 4202.

```bash
pnpm test
pnpm test:e2e
```

`pnpm test` corre las pruebas unitarias con cobertura y falla si dominio, casos de uso, guardias, filtros y servicios bajan de 80 % (líneas, ramas, funciones y sentencias). Controladores y repositorios no cuentan en ese número: los cubre `pnpm test:e2e` contra Postgres real.

## Comportamiento

- `POST /api/v1/reminders/generate` recibe las citas por confirmar y arma la cola del día ordenada por riesgo. Es idempotente: regenerar actualiza el riesgo y nunca duplica ni toca recordatorios ya enviados.
- `GET /api/v1/reminders` lista la cola, de mayor a menor riesgo, con paginación y filtro por estado.
- `POST /api/v1/reminders/:id/send` lo envía por el canal (simulado) una sola vez; un segundo envío responde 409.
- Riesgo significa 2 o más inasistencias en los últimos 90 días (R7).

Capas hexagonales (`domain` → `application` → `infrastructure`), Prisma Client para todo el acceso a datos y constantes en carpetas `constants/`.

## Convención de nombres en la base

Igual que en el núcleo: la clave primaria es `id_reminder` y las referencias a otros servicios llevan el nombre de la clave original (`id_appointment`, `id_center`, `id_identifier_type`, `id_user_sent_by`). No son claves foráneas reales porque viven en otra base. El código y la API siguen usando `id` y los nombres actuales; Prisma traduce con `@map`.
