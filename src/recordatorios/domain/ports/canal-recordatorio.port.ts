import { Recordatorio } from '../entities/recordatorio.entity';

export abstract class CanalRecordatorioPort {
  /** Entrega el recordatorio por algún canal. Hoy es simulado: el envío real está fuera de alcance. */
  abstract enviar(recordatorio: Recordatorio): Promise<{ canal: string; referencia: string }>;
}
