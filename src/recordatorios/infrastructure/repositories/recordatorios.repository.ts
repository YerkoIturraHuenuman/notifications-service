import { Injectable } from '@nestjs/common';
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

const aFila = (r: NuevoRecordatorio, creadoEn: Date) => ({
  citaId: r.citaId,
  pacienteId: r.pacienteId,
  tipoIdentificador: r.tipoIdentificador,
  centroId: r.centroId,
  fechaCita: aFechaDB(r.fechaCita),
  inicioCita: r.inicioCita,
  profesional: r.profesional,
  especialidad: r.especialidad,
  box: r.box,
  inasistencias90d: r.inasistencias90d,
  riesgoInasistencia: r.riesgoInasistencia,
  creadoEn,
});

@Injectable()
export class RecordatoriosRepository extends RecordatoriosRepositoryPort {
  constructor(private readonly db: DbService) {
    super();
  }

  async upsertLote(lote: NuevoRecordatorio[], creadoEn: Date) {
    return this.db.enTransaccion(async (tx) => {
      const existentes = new Map(
        (
          await tx.recordatorio.findMany({
            where: { citaId: { in: lote.map((r) => r.citaId) } },
            select: { citaId: true, estado: true },
          })
        ).map((e) => [e.citaId, e.estado]),
      );

      // Nuevos: un solo INSERT. skipDuplicates cubre la carrera con otra generación simultánea.
      const nuevos = lote.filter((r) => !existentes.has(r.citaId));
      const { count: creados } = await tx.recordatorio.createMany({
        data: nuevos.map((r) => aFila(r, creadoEn)),
        skipDuplicates: true,
      });

      // Pendientes que ya existían: se refresca el riesgo. Los ya enviados no se tocan.
      const pendientes = lote.filter((r) => existentes.get(r.citaId) === 'pendiente');
      for (const r of pendientes) {
        await tx.recordatorio.updateMany({
          where: { citaId: r.citaId, estado: 'pendiente' },
          data: {
            inasistencias90d: r.inasistencias90d,
            riesgoInasistencia: r.riesgoInasistencia,
            inicioCita: r.inicioCita,
            fechaCita: aFechaDB(r.fechaCita),
            profesional: r.profesional,
            especialidad: r.especialidad,
            box: r.box,
          },
        });
      }
      const omitidosPorEnviados = lote.length - nuevos.length - pendientes.length;
      return { creados, actualizados: pendientes.length, omitidosPorEnviados };
    });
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
    // La unidad de trabajo es SERIALIZABLE: si otro envío toca la misma fila, la base aborta uno y se repite.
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
