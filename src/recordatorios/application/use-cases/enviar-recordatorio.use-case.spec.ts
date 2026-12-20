import { ClockPort } from '@/shared/application/ports/clock.port';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { Recordatorio } from '../../domain/entities/recordatorio.entity';
import { RecordatorioNoEncontradoError, RecordatorioYaEnviadoError } from '../../domain/errors/recordatorio-errors';
import { CanalRecordatorioPort } from '../../domain/ports/canal-recordatorio.port';
import { RecordatoriosRepositoryPort } from '../../domain/ports/recordatorios-repository.port';
import { EnviarRecordatorioUseCase } from './enviar-recordatorio.use-case';

const base: Recordatorio = {
  id: 1, citaId: 'CIT-1', pacienteId: 'PAC-1', tipoIdentificador: 7, centroId: 'CEN-01', fechaCita: '2026-12-17',
  inicioCita: new Date('2026-12-17T09:00:00Z'), profesional: 'Dra. X', especialidad: 'Cardiología', box: 'B1',
  inasistencias90d: 2, riesgoInasistencia: true, estado: 'pendiente', canal: null, referenciaEnvio: null,
  creadoEn: new Date('2026-12-16T12:00:00Z'), enviadoEn: null, enviadoPor: null,
};

class RepoFake extends RecordatoriosRepositoryPort {
  constructor(public actual: Recordatorio | null) { super(); }
  async upsertLote() { return { creados: 0, actualizados: 0, omitidosPorEnviados: 0 }; }
  async listar() { return { items: [], total: 0 }; }
  async obtenerParaActualizar() { return this.actual; }
  async marcarEnviado(_id: number, canal: string, referencia: string, en: Date, por: string) {
    this.actual = { ...this.actual!, estado: 'enviado', canal, referenciaEnvio: referencia, enviadoEn: en, enviadoPor: por };
    return this.actual;
  }
}
const canal: CanalRecordatorioPort = { enviar: async () => ({ canal: 'simulado', referencia: 'SIM-CIT-1' }) };
const uow: UnitOfWorkPort = { run: (w) => w() };
const clock: ClockPort = { now: () => new Date('2026-12-16T12:00:00Z') };

describe('EnviarRecordatorioUseCase', () => {
  it('marca el recordatorio como enviado con canal, referencia y quién lo envió', async () => {
    const uc = new EnviarRecordatorioUseCase(new RepoFake({ ...base }), canal, uow, clock);
    expect(await uc.execute(1, { usuarioId: 'USR-01' })).toMatchObject({
      estado: 'enviado', canal: 'simulado', referencia: 'SIM-CIT-1', enviadoPor: 'USR-01', enviadoEn: '2026-12-16T12:00:00',
    });
  });

  it('no envía dos veces el mismo recordatorio', async () => {
    const enviar = jest.fn(canal.enviar);
    const uc = new EnviarRecordatorioUseCase(new RepoFake({ ...base, estado: 'enviado' }), { enviar }, uow, clock);
    await expect(uc.execute(1, { usuarioId: 'USR-01' })).rejects.toBeInstanceOf(RecordatorioYaEnviadoError);
    expect(enviar).not.toHaveBeenCalled();
  });

  it('recordatorio inexistente', async () => {
    const uc = new EnviarRecordatorioUseCase(new RepoFake(null), canal, uow, clock);
    await expect(uc.execute(9, { usuarioId: 'USR-01' })).rejects.toBeInstanceOf(RecordatorioNoEncontradoError);
  });
});
