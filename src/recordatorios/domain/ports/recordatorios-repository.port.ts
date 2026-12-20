import { EstadoRecordatorio, NuevoRecordatorio, Recordatorio } from '../entities/recordatorio.entity';

export abstract class RecordatoriosRepositoryPort {
  /** Inserta o actualiza por cita. Lo ya enviado no se toca. Devuelve cuántos se crearon, actualizaron y omitieron. */
  abstract upsertLote(
    lote: NuevoRecordatorio[],
    creadoEn: Date,
  ): Promise<{ creados: number; actualizados: number; omitidosPorEnviados: number }>;

  /** En el orden de contacto. La cola la ordena la base con el índice. */
  abstract listar(
    filtro: { centroId: string; fecha: string; estado?: EstadoRecordatorio },
    limite: number,
    desplazamiento: number,
  ): Promise<{ items: Array<Recordatorio & { posicion: number }>; total: number }>;

  abstract obtenerParaActualizar(id: number): Promise<Recordatorio | null>;
  abstract marcarEnviado(id: number, canal: string, referencia: string, en: Date, por: string): Promise<Recordatorio>;
}
