import { Injectable } from '@nestjs/common';
import { PageDto } from '@/shared/application/dto/page.dto';
import { toLocalIso } from '@/shared/application/dto/local-time';
import { explicarPrioridad } from '../../domain/entities/recordatorio.entity';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';
import { ListarRecordatoriosQuery, RecordatorioDto } from '../dto/recordatorios.dto';

@Injectable()
export class ListarRecordatoriosUseCase {
  constructor(private readonly recordatorios: RecordatoriosRepositoryPort) {}

  async execute(q: ListarRecordatoriosQuery): Promise<PageDto<RecordatorioDto>> {
    const pageSize = q.pageSize ?? 50;
    const page = q.page ?? 1;
    const { items, total } = await this.recordatorios.listar(
      { centroId: q.centroId, fecha: q.fecha, estado: q.estado },
      pageSize,
      (page - 1) * pageSize,
    );
    return {
      total,
      page,
      pageSize,
      items: items.map((r) => ({
        id: r.id,
        posicion: r.posicion,
        citaId: r.citaId,
        pacienteId: r.pacienteId,
        inicioCita: toLocalIso(r.inicioCita),
        profesional: r.profesional,
        especialidad: r.especialidad,
        box: r.box,
        inasistencias90d: r.inasistencias90d,
        riesgoInasistencia: r.riesgoInasistencia,
        motivo: explicarPrioridad(r),
        estado: r.estado,
        canal: r.canal,
        enviadoEn: r.enviadoEn && toLocalIso(r.enviadoEn),
        enviadoPor: r.enviadoPor,
      })),
    };
  }
}
