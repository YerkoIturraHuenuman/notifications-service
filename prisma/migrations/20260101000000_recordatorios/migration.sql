-- Cola de recordatorios. Una fila por cita: regenerar no duplica.
CREATE TABLE "recordatorios" (
    "id"                  BIGSERIAL PRIMARY KEY,
    "cita_id"             TEXT NOT NULL,
    "paciente_id"         TEXT NOT NULL,
    "tipo_identificador"  SMALLINT NOT NULL,
    "centro_id"           TEXT NOT NULL,
    "fecha_cita"          DATE NOT NULL,
    "inicio_cita"         TIMESTAMP(6) NOT NULL,
    "profesional"         TEXT NOT NULL,
    "especialidad"        TEXT NOT NULL,
    "box"                 TEXT NOT NULL,
    "inasistencias_90d"   SMALLINT NOT NULL,
    "riesgo_inasistencia" BOOLEAN NOT NULL,
    "estado"              TEXT NOT NULL DEFAULT 'pendiente',
    "canal"               TEXT,
    "referencia_envio"    TEXT,
    "creado_en"           TIMESTAMP(6) NOT NULL,
    "enviado_en"          TIMESTAMP(6),
    "enviado_por"         TEXT,

    -- Reglas que Prisma no modela, pero que la base sí hace cumplir
    CONSTRAINT "recordatorios_inasistencias_90d_check" CHECK ("inasistencias_90d" >= 0),
    CONSTRAINT "recordatorios_estado_check" CHECK ("estado" IN ('pendiente', 'enviado')),
    CONSTRAINT "recordatorios_check" CHECK (("estado" = 'enviado') = ("enviado_en" IS NOT NULL))
);

CREATE UNIQUE INDEX "recordatorios_cita_id_key" ON "recordatorios"("cita_id");

-- Orden de contacto: más inasistencias primero y, a igual riesgo, la cita más próxima.
CREATE INDEX "recordatorios_cola_idx"
    ON "recordatorios"("centro_id", "fecha_cita", "inasistencias_90d" DESC, "inicio_cita", "cita_id");
