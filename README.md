# notificaciones-service

Servicio de **recordatorios priorizados**: decide a quién recordar primero según su riesgo de inasistencia. Es uno de los 4 repositorios del problema No-show (ver `agenda-service` para el panorama completo).

Es dueño de su propia base de datos (Postgres, puerto 5433) y **no conoce** a `agenda-service`: recibe las citas ya enriquecidas con el riesgo (las compone el `agenda-bff`).

## Ejecutar

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm migration:run   # prisma migrate deploy
pnpm start:dev        # http://localhost:3002  ·  docs: /docs
pnpm test             # unitarias
pnpm test:e2e         # contra Postgres real (base notificaciones_test)
```

## API

| Endpoint | Qué hace |
|---|---|
| `POST /api/v1/recordatorios/generar` | Carga las citas a recordar. Idempotente por cita: regenerar actualiza el riesgo de lo pendiente y no toca lo ya enviado |
| `GET /api/v1/recordatorios?centroId&fecha[&estado]` | La cola del día, de mayor a menor riesgo, con posición y motivo |
| `POST /api/v1/recordatorios/:id/enviar` | Marca el recordatorio como enviado por el canal (simulado) |

## Regla de prioridad

1. Más inasistencias en los últimos 90 días, primero.
2. A igual riesgo, la cita más próxima.
3. Desempate por cita, para que el orden sea estable.

`compararPorRiesgo` (dominio) es la especificación; en la base el mismo criterio lo resuelve el índice `recordatorios_cola_idx`, con paginación. Una prueba e2e comprueba que ambos coinciden.

## Decisiones

- **Canal simulado**: el envío real está fuera de alcance. `CanalRecordatorioPort` es el puerto; `CanalSimuladoService` lo implementa dejando constancia en el log (sin datos personales). Un canal real implementa el mismo puerto sin tocar casos de uso.
- **Solo citas por confirmar**: `agenda-service` entrega las citas en estado `agendada` que aún no empiezan; las confirmadas no necesitan recordatorio.
- **Base propia**: ningún servicio lee la base del otro; solo se hablan por HTTP.
- **Mismos cimientos que `agenda-service`**: configuración validada, Prisma como ORM (migraciones versionadas en `prisma/migrations`, nunca `db push` en producción), logs estructurados, helmet, límite de peticiones, health `live`/`ready`, Dockerfile multi-etapa sin root, CI.

## Fuera de alcance

Envío real de llamadas o mensajes, reintentos y colas de entrega, autenticación entre servicios.

## Base de datos (Prisma)

- Esquema en `prisma/schema.prisma`; migraciones SQL en `prisma/migrations` (los `CHECK` viven ahí porque Prisma no los modela).
- El cliente se genera con `pnpm prisma:generate` (ya lo hacen `build`, `test` y `start:dev`) y no se versiona.
- Todo el acceso a datos es Prisma Client, sin SQL escrito a mano. La única excepción son las migraciones, que son SQL porque llevan los `CHECK` que Prisma no modela.
- Transacciones: `UnitOfWork.run` abre una transacción de Prisma en aislamiento `SERIALIZABLE` y `DbService` la usa sola dentro del bloque. Prisma no tiene `FOR UPDATE`: si dos envíos pisan el mismo recordatorio, Postgres aborta uno y se repite entero (hasta 3 veces), así no se envía dos veces.
- Pruebas e2e: cada ejecución crea una base nueva (`notificaciones_test_<sufijo>`) con `prisma migrate deploy`. Son desechables: `docker compose down -v` las borra todas.
