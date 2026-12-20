import { Injectable } from '@nestjs/common';
import { toSqlTimestamp } from '@/shared/application/dto/local-time';
import { DbService } from '@/shared/infrastructure/database/typeorm/db.service';
import { EstadoRecordatorio, NuevoRecordatorio, Recordatorio } from '../../domain/entities/recordatorio.entity';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';

const mapear = (r: Record<string, any>): Recordatorio => ({
  id: r.id,
  citaId: r.cita_id,
  pacienteId: r.paciente_id,
  tipoIdentificador: r.tipo_identificador,
  centroId: r.centro_id,
  fechaCita: r.fecha_cita,
  inicioCita: r.inicio_cita,
  profesional: r.profesional,
  especialidad: r.especialidad,
  box: r.box,
  inasistencias90d: r.inasistencias_90d,
  riesgoInasistencia: r.riesgo_inasistencia,
  estado: r.estado,
  canal: r.canal,
  referenciaEnvio: r.referencia_envio,
  creadoEn: r.creado_en,
  enviadoEn: r.enviado_en,
  enviadoPor: r.enviado_por,
});

@Injectable()
export class RecordatoriosRepository extends RecordatoriosRepositoryPort {
  constructor(private readonly db: DbService) {
    super();
  }

  async upsertLote(lote: NuevoRecordatorio[], creadoEn: Date) {
    // Un solo INSERT ... ON CONFLICT para todo el lote. xmax = 0 distingue las filas nuevas de las actualizadas.
    const rows = await this.db.query(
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
    const params: unknown[] = [filtro.centroId, filtro.fecha];
    let porEstado = '';
    if (filtro.estado) {
      params.push(filtro.estado);
      porEstado = `AND estado = $3`;
    }
    const donde = `centro_id = $1 AND fecha_cita = $2 ${porEstado}`;
    const rows = await this.db.query(
      `SELECT *, row_number() OVER (ORDER BY inasistencias_90d DESC, inicio_cita, cita_id) AS posicion
         FROM recordatorios WHERE ${donde}
        ORDER BY inasistencias_90d DESC, inicio_cita, cita_id
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limite, desplazamiento],
    );
    const total = await this.db.queryOne(`SELECT count(*) AS n FROM recordatorios WHERE ${donde}`, params);
    return {
      total: Number(total!.n),
      items: rows.map((r) => ({ ...mapear(r), posicion: Number(r.posicion) })),
    };
  }

  async obtenerParaActualizar(id: number): Promise<Recordatorio | null> {
    const r = await this.db.queryOne(`SELECT * FROM recordatorios WHERE id = $1 FOR UPDATE`, [id]);
    return r ? mapear(r) : null;
  }

  async marcarEnviado(id: number, canal: string, referencia: string, en: Date, por: string): Promise<Recordatorio> {
    const r = await this.db.queryOne(
      `WITH u AS (
         UPDATE recordatorios SET estado = 'enviado', canal = $2, referencia_envio = $3, enviado_en = $4, enviado_por = $5
          WHERE id = $1 AND estado = 'pendiente' RETURNING *)
       SELECT * FROM u`,
      [id, canal, referencia, toSqlTimestamp(en), por],
    );
    return mapear(r!);
  }
}
