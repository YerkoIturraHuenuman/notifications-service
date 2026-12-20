export class RecordatorioNoEncontradoError extends Error {
  readonly kind = 'not_found' as const;
  readonly code = 'RECORDATORIO_NO_ENCONTRADO';
  constructor(id: number) {
    super(`No existe el recordatorio ${id}.`);
  }
}

export class RecordatorioYaEnviadoError extends Error {
  readonly kind = 'conflict' as const;
  readonly code = 'RECORDATORIO_YA_ENVIADO';
  constructor(id: number) {
    super(`El recordatorio ${id} ya fue enviado.`);
  }
}
