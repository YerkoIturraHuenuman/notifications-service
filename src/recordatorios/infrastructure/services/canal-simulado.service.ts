import { Injectable, Logger } from '@nestjs/common';
import { Recordatorio } from '../../domain/entities/recordatorio.entity';
import { CanalRecordatorioPort } from '../../domain/ports/canal-recordatorio.port';

/** Canal simulado: deja constancia en el log. Un canal real (SMS, WhatsApp, correo) implementa el mismo puerto. */
@Injectable()
export class CanalSimuladoService extends CanalRecordatorioPort {
  private readonly logger = new Logger(CanalSimuladoService.name);

  async enviar(r: Recordatorio): Promise<{ canal: string; referencia: string }> {
    const referencia = `SIM-${r.citaId}`;
    this.logger.log(`Recordatorio simulado ${referencia} para la cita ${r.citaId}`); // sin datos personales
    return { canal: 'simulado', referencia };
  }
}
