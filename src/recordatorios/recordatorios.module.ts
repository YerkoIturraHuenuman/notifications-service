import { Module } from '@nestjs/common';
import { EnviarRecordatorioUseCase } from './application/use-cases/enviar-recordatorio.use-case';
import { GenerarRecordatoriosUseCase } from './application/use-cases/generar-recordatorios.use-case';
import { ListarRecordatoriosUseCase } from './application/use-cases/listar-recordatorios.use-case';
import { CanalRecordatorioPort } from './domain/ports/canal-recordatorio.port';
import { RecordatoriosRepositoryPort } from './domain/ports/recordatorios-repository.port';
import { RecordatoriosController } from './infrastructure/controllers/recordatorios.controller';
import { RecordatoriosRepository } from './infrastructure/repositories/recordatorios.repository';
import { CanalSimuladoService } from './infrastructure/services/canal-simulado.service';

@Module({
  controllers: [RecordatoriosController],
  providers: [
    GenerarRecordatoriosUseCase,
    ListarRecordatoriosUseCase,
    EnviarRecordatorioUseCase,
    { provide: RecordatoriosRepositoryPort, useClass: RecordatoriosRepository },
    { provide: CanalRecordatorioPort, useClass: CanalSimuladoService },
  ],
})
export class RecordatoriosModule {}
