/** Ejecuta varios pasos como una sola transacción. */
export abstract class UnitOfWorkPort {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
