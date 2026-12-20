import { MigrationInterface, QueryRunner } from 'typeorm';

/** Cola de recordatorios. Una fila por cita: regenerar no duplica. */
export class Recordatorios1760000000001 implements MigrationInterface {
  name = 'Recordatorios1760000000001';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE recordatorios (
        id                 bigserial PRIMARY KEY,
        cita_id            text NOT NULL UNIQUE,
        paciente_id        text NOT NULL,
        tipo_identificador smallint NOT NULL,
        centro_id          text NOT NULL,
        fecha_cita         date NOT NULL,
        inicio_cita        timestamp NOT NULL,
        profesional        text NOT NULL,
        especialidad       text NOT NULL,
        box                text NOT NULL,
        inasistencias_90d  smallint NOT NULL CHECK (inasistencias_90d >= 0),
        riesgo_inasistencia boolean NOT NULL,
        estado             text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','enviado')),
        canal              text,
        referencia_envio   text,
        creado_en          timestamp NOT NULL,
        enviado_en         timestamp,
        enviado_por        text,
        CHECK ((estado = 'enviado') = (enviado_en IS NOT NULL))
      )`);

    // Orden de contacto: más inasistencias primero y, a igual riesgo, la cita más próxima.
    await q.query(`
      CREATE INDEX recordatorios_cola_idx
        ON recordatorios (centro_id, fecha_cita, inasistencias_90d DESC, inicio_cita, cita_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS recordatorios`);
  }
}
