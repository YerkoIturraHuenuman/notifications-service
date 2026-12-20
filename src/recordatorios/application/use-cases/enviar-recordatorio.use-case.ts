import { Injectable } from '@nestjs/common';
import { toLocalIso } from '@/shared/application/dto/local-time';
import { ClockPort } from '@/shared/application/ports/clock.port';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { RecordatorioNoEncontradoError, RecordatorioYaEnviadoError } from '../../domain/errors/recordatorio-errors';
import { CanalRecordatorioPort } from '../../domain/ports/canal-recordatorio.port';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';
import { EnviarRecordatorioBody } from '../dto/recordatorios.dto';

@Injectable()
export class EnviarRecordatorioUseCase {
  constructor(
    private readonly recordatorios: RecordatoriosRepositoryPort,
    private readonly canal: CanalRecordatorioPort,
    private readonly unitOfWork: UnitOfWorkPort,
    private readonly clock: ClockPort,
  ) {}

  async execute(id: number, body: EnviarRecordatorioBody) {
    return this.unitOfWork.run(async () => {
      const r = await this.recordatorios.obtenerParaActualizar(id);
      if (!r) throw new RecordatorioNoEncontradoError(id);
      if (r.estado === 'enviado') throw new RecordatorioYaEnviadoError(id);

      const { canal, referencia } = await this.canal.enviar(r);
      const enviado = await this.recordatorios.marcarEnviado(id, canal, referencia, this.clock.now(), body.usuarioId);
      return {
        id: enviado.id,
        citaId: enviado.citaId,
        estado: enviado.estado,
        canal: enviado.canal,
        referencia: enviado.referenciaEnvio,
        enviadoEn: enviado.enviadoEn && toLocalIso(enviado.enviadoEn),
        enviadoPor: enviado.enviadoPor,
      };
    });
  }
}
