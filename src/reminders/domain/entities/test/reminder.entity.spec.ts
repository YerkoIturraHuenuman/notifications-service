import { explainPriority, prioritize } from '../reminder.entity';

const r = (appointmentId: string, noShows90d: number, startsAt: string) => ({
  appointmentId,
  noShows90d,
  appointmentStartsAt: new Date(`${startsAt}Z`),
});

describe('Reminder priority', () => {
  it('who to remind first: more recent no-shows first', () => {
    const order = prioritize([r('A', 0, '2026-12-17T09:00:00'), r('B', 3, '2026-12-17T15:00:00'), r('C', 2, '2026-12-17T10:00:00')]);
    expect(order.map((x) => x.appointmentId)).toEqual(['B', 'C', 'A']);
  });

  it('with equal risk, the nearest appointment first', () => {
    const order = prioritize([r('A', 2, '2026-12-17T15:00:00'), r('B', 2, '2026-12-17T09:00:00')]);
    expect(order.map((x) => x.appointmentId)).toEqual(['B', 'A']);
  });

  it('the final tie-break by appointment makes the order stable', () => {
    const order = prioritize([r('CIT-2', 1, '2026-12-17T09:00:00'), r('CIT-1', 1, '2026-12-17T09:00:00')]);
    expect(order.map((x) => x.appointmentId)).toEqual(['CIT-1', 'CIT-2']);
  });

  it('does not modify the original list', () => {
    const original = [r('A', 0, '2026-12-17T09:00:00'), r('B', 5, '2026-12-17T09:00:00')];
    prioritize(original);
    expect(original[0].appointmentId).toBe('A');
  });

  it('explains the reason in plain language', () => {
    expect(explainPriority({ noShows90d: 3, noShowRisk: true })).toContain('3 inasistencias');
    expect(explainPriority({ noShows90d: 1, noShowRisk: false })).toContain('1 inasistencia');
    expect(explainPriority({ noShows90d: 0, noShowRisk: false })).toContain('Sin inasistencias');
  });
});
