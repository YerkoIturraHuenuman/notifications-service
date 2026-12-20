import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { priorizar } from '@/recordatorios/domain/entities/recordatorio.entity';
import { createTestApp } from './support/test-app';

const cita = (citaId: string, inasistencias90d: number, hora: string) => ({
  citaId, pacienteId: `PAC-${citaId}`, tipoIdentificador: 7, inicio: `2026-12-17T${hora}:00`, profesional: 'Dra. X',
  especialidad: 'Cardiología', box: 'B1', inasistencias90d, riesgoInasistencia: inasistencias90d >= 2,
});

describe('Recordatorios priorizados (Postgres real)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const lote = [cita('CIT-A', 0, '09:00'), cita('CIT-B', 3, '15:00'), cita('CIT-C', 2, '10:00'), cita('CIT-D', 2, '09:30')];

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => app.close());

  it('genera la cola y la entrega de mayor a menor riesgo; el orden de SQL coincide con el del dominio', async () => {
    const res = await http().post('/api/v1/recordatorios/generar').send({ centroId: 'CEN-01', citas: lote }).expect(200);
    expect(res.body).toMatchObject({ recibidos: 4, creados: 4, actualizados: 0, omitidosPorEnviados: 0 });

    const { body } = await http().get('/api/v1/recordatorios?centroId=CEN-01&fecha=2026-12-17').expect(200);
    expect(body.items.map((r: any) => r.citaId)).toEqual(['CIT-B', 'CIT-D', 'CIT-C', 'CIT-A']);
    expect(body.items.map((r: any) => r.posicion)).toEqual([1, 2, 3, 4]);
    expect(body.items[0].motivo).toContain('3 inasistencias');

    const esperado = priorizar(body.items.map((r: any) => ({ citaId: r.citaId, inasistencias90d: r.inasistencias90d, inicioCita: new Date(`${r.inicioCita}Z`) })));
    expect(body.items.map((r: any) => r.citaId)).toEqual(esperado.map((r) => r.citaId));
  });

  it('regenerar es idempotente: actualiza el riesgo y no duplica', async () => {
    const nuevo = lote.map((c) => (c.citaId === 'CIT-A' ? { ...c, inasistencias90d: 5, riesgoInasistencia: true } : c));
    const res = await http().post('/api/v1/recordatorios/generar').send({ centroId: 'CEN-01', citas: nuevo }).expect(200);
    expect(res.body).toMatchObject({ creados: 0, actualizados: 4 });
    const { body } = await http().get('/api/v1/recordatorios?centroId=CEN-01&fecha=2026-12-17').expect(200);
    expect(body.total).toBe(4);
    expect(body.items[0].citaId).toBe('CIT-A');
  });

  it('enviar marca el recordatorio, no se repite y lo enviado no se altera al regenerar', async () => {
    const { body } = await http().get('/api/v1/recordatorios?centroId=CEN-01&fecha=2026-12-17').expect(200);
    const primero = body.items[0];
    const env = await http().post(`/api/v1/recordatorios/${primero.id}/enviar`).send({ usuarioId: 'USR-01' }).expect(200);
    expect(env.body).toMatchObject({ estado: 'enviado', canal: 'simulado', enviadoPor: 'USR-01' });

    const otra = await http().post(`/api/v1/recordatorios/${primero.id}/enviar`).send({ usuarioId: 'USR-01' }).expect(409);
    expect(otra.body.code).toBe('RECORDATORIO_YA_ENVIADO');

    const rg = await http().post('/api/v1/recordatorios/generar').send({ centroId: 'CEN-01', citas: lote }).expect(200);
    expect(rg.body.omitidosPorEnviados).toBe(1);

    const pendientes = await http().get('/api/v1/recordatorios?centroId=CEN-01&fecha=2026-12-17&estado=pendiente').expect(200);
    expect(pendientes.body.total).toBe(3);
  });

  it('valida la entrada (400) y responde 404 al recordatorio inexistente', async () => {
    await http().post('/api/v1/recordatorios/generar').send({ centroId: 'CEN-01', citas: [] }).expect(400);
    await http().post('/api/v1/recordatorios/generar').send({ centroId: 'CEN-01', citas: [{ citaId: 'X' }] }).expect(400);
    await http().get('/api/v1/recordatorios?centroId=CEN-01&fecha=mañana').expect(400);
    await http().post('/api/v1/recordatorios/999999/enviar').send({ usuarioId: 'USR-01' }).expect(404);
  });
});
