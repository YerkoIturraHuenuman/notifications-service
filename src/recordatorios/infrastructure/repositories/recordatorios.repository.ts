import { Injectable } from '@nestjs/common';
import { toSqlTimestamp } from '@/shared/application/dto/local-time';
import { DbService } from '@/shared/infrastructure/database/prisma/db.service';
import type { Recordatorio as FilaRecordatorio } from '@/shared/infrastructure/database/prisma/generated/client';
import { EstadoRecordatorio, NuevoRecordatorio, Recordatorio } from '../../domain/entities/recordatorio.entity';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';

const aFechaISO = (d: Date): string => d.toISOString().slice(0, 10);
/** `fecha_cita` es un date: se compara contra la medianoche UTC de esa fecha. */
const aFechaDB = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

const mapear = (r: FilaRecordatorio): Recordatorio => ({
  id: Number(r.id),
  citaId: r.citaId,
  pacienteId: r.pacienteId,
  tipoIdentificador: r.tipoIdentificador,
  centroId: r.centroId,
  fechaCita: aFechaISO(r.fechaCita),
  inicioCita: r.inicioCita,
  profesional: r.profesional,
  especialidad: r.especialidad,
  box: r.box,
  inasistencias90d: r.inasistencias90d,
  riesgoInasistencia: r.riesgoInasistencia,
  estado: r.estado as EstadoRecordatorio,
  canal: r.canal,
  referenciaEnvio: r.referenciaEnvio,
  creadoEn: r.creadoEn,
  enviadoEn: r.enviadoEn,
  enviadoPor: r.enviadoPor,
});

@Injectable()
export class RecordatoriosRepository extends RecordatoriosRepositoryPort {
  constructor(private readonly db: DbService) {
    super();
  }

  async upsertLote(lote: NuevoRecordatorio[], creadoEn: Date) {
    // Un solo INSERT ... ON CONFLICT para todo el lote. xmax = 0 distingue las filas nuevas de las actualizadas.
    // Prisma no expresa este upsert por lote ni xmax, así que va como SQL enlazado.
    const rows = await this.db.query<{ creado: boolean }>(
      `INSERT INTO recordatorios (cita_id, paciente_id, tipo_identificador, centro_id, fecha_cita, inicio_cita,
                                  profesional, especialidad, box, inasistencias_90d, riesgo_inasistencia, creado_en)
       SELECT * FROM unnest($1::text[], $2::text[], $3::int[], $4::text[], $5::date[], $6::timestamp[],
                            $7::text[], $8::text[], $9::text[], $10::int[], $11::boolean[], $12::timestamp[])
       ON CONFLICT (cita_id) DO UPDATE
         SET inasistencias_90d = EXCLUDED.inasistencias_90d,
             riesgo_inasistencia = EXCLUDED.riesgo_inasistencia,
             inicio_cita = EXCLUDED.inicio_cita, fecha_cita = EXCLUDED.fecha_cita,
             profesional = EXCLUDED.profesional, especialidad = EXCLUDED.especialidad, box = EXCLUDED.box
         WHERE recordatorios.estado = 'pendiente'
       RETURNING (xmax = 0) AS creado`,
      [
        lote.map((r) => r.citaId),
        lote.map((r) => r.pacienteId),
        lote.map((r) => r.tipoIdentificador),
        lote.map((r) => r.centroId),
        lote.map((r) => r.fechaCita),
        lote.map((r) => toSqlTimestamp(r.inicioCita)),
        lote.map((r) => r.profesional),
        lote.map((r) => r.especialidad),
        lote.map((r) => r.box),
        lote.map((r) => r.inasistencias90d),
        lote.map((r) => r.riesgoInasistencia),
        lote.map(() => toSqlTimestamp(creadoEn)),
      ],
    );
    const creados = rows.filter((r) => r.creado).length;
    const actualizados = rows.length - creados;
    return { creados, actualizados, omitidosPorEnviados: lote.length - rows.length };
  }

  async listar(
    filtro: { centroId: string; fecha: string; estado?: EstadoRecordatorio },
    limite: number,
    desplazamiento: number,
  ) {
    const where = { centroId: filtro.centroId, fechaCita: aFechaDB(filtro.fecha), ...(filtro.estado && { estado: filtro.estado }) };
    const client = this.db.client;
    // Mismo orden que `compararPorRiesgo` y que el índice recordatorios_cola_idx
    const filas = await client.recordatorio.findMany({
      where,
      orderBy: [{ inasistencias90d: 'desc' }, { inicioCita: 'asc' }, { citaId: 'asc' }],
      take: limite,
      skip: desplazamiento,
    });
    const total = await client.recordatorio.count({ where });
    return { total, items: filas.map((f, i) => ({ ...mapear(f), posicion: desplazamiento + i + 1 })) };
  }

  async obtenerParaActualizar(id: number): Promise<Recordatorio | null> {
    // Bloquea la fila hasta el fin de la transacción: dos envíos simultáneos no pasan a la vez.
    const bloqueada = await this.db.queryOne(`SELECT id FROM recordatorios WHERE id = $1 FOR UPDATE`, [id]);
    if (!bloqueada) return null;
    const fila = await this.db.client.recordatorio.findUnique({ where: { id } });
    return fila ? mapear(fila) : null;
  }

  async marcarEnviado(id: number, canal: string, referencia: string, en: Date, por: string): Promise<Recordatorio> {
    const fila = await this.db.client.recordatorio.update({
      where: { id },
      data: { estado: 'enviado', canal, referenciaEnvio: referencia, enviadoEn: en, enviadoPor: por },
    });
    return mapear(fila);
  }
}
