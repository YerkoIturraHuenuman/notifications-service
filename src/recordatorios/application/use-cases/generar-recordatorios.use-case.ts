import { Injectable } from '@nestjs/common';
import { parseLocalDateTime, toLocalDate } from '@/shared/application/dto/local-time';
import { ClockPort } from '@/shared/application/ports/clock.port';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';
import { GenerarRecordatoriosBody } from '../dto/recordatorios.dto';

@Injectable()
export class GenerarRecordatoriosUseCase {
  constructor(
    private readonly recordatorios: RecordatoriosRepositoryPort,
    private readonly clock: ClockPort,
  ) {}

  /** Idempotente: volver a generar actualiza el riesgo de lo pendiente y no toca lo ya enviado. */
  async execute(body: GenerarRecordatoriosBody) {
    const lote = body.citas.map((c) => {
      const inicioCita = parseLocalDateTime(c.inicio);
      return {
        citaId: c.citaId,
        pacienteId: c.pacienteId,
        tipoIdentificador: c.tipoIdentificador,
        centroId: body.centroId,
        fechaCita: toLocalDate(inicioCita),
        inicioCita,
        profesional: c.profesional,
        especialidad: c.especialidad,
        box: c.box,
        inasistencias90d: c.inasistencias90d,
        riesgoInasistencia: c.riesgoInasistencia,
      };
    });
    const resultado = await this.recordatorios.upsertLote(lote, this.clock.now());
    return { recibidos: lote.length, ...resultado };
  }
}
