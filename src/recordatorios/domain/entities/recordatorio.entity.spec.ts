import { explicarPrioridad, priorizar } from './recordatorio.entity';

const r = (citaId: string, inasistencias90d: number, inicio: string) => ({
  citaId,
  inasistencias90d,
  inicioCita: new Date(`${inicio}Z`),
});

describe('Prioridad de recordatorios', () => {
  it('a quién recordar primero: más inasistencias recientes antes', () => {
    const orden = priorizar([r('A', 0, '2026-12-17T09:00:00'), r('B', 3, '2026-12-17T15:00:00'), r('C', 2, '2026-12-17T10:00:00')]);
    expect(orden.map((x) => x.citaId)).toEqual(['B', 'C', 'A']);
  });

  it('a igual riesgo, primero la cita más próxima', () => {
    const orden = priorizar([r('A', 2, '2026-12-17T15:00:00'), r('B', 2, '2026-12-17T09:00:00')]);
    expect(orden.map((x) => x.citaId)).toEqual(['B', 'A']);
  });

  it('el desempate final por cita hace el orden estable', () => {
    const orden = priorizar([r('CIT-2', 1, '2026-12-17T09:00:00'), r('CIT-1', 1, '2026-12-17T09:00:00')]);
    expect(orden.map((x) => x.citaId)).toEqual(['CIT-1', 'CIT-2']);
  });

  it('no modifica la lista original', () => {
    const original = [r('A', 0, '2026-12-17T09:00:00'), r('B', 5, '2026-12-17T09:00:00')];
    priorizar(original);
    expect(original[0].citaId).toBe('A');
  });

  it('explica el motivo en lenguaje claro', () => {
    expect(explicarPrioridad({ inasistencias90d: 3, riesgoInasistencia: true })).toContain('3 inasistencias');
    expect(explicarPrioridad({ inasistencias90d: 1, riesgoInasistencia: false })).toContain('1 inasistencia');
    expect(explicarPrioridad({ inasistencias90d: 0, riesgoInasistencia: false })).toContain('Sin inasistencias');
  });
});
