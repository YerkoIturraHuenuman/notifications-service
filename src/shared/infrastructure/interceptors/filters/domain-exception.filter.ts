import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';

/**
 * Los errores de dominio son clases propias de cada módulo con `kind` y `code`
 * (el dominio no depende de Nest). Aquí se traducen a HTTP.
 */
const STATUS_BY_KIND: Record<string, number> = {
  not_found: HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  unprocessable: HttpStatus.UNPROCESSABLE_ENTITY,
  invalid: HttpStatus.BAD_REQUEST,
};

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const err = exception as { kind?: string; code?: string; message?: string; details?: unknown };

    if (err?.kind && STATUS_BY_KIND[err.kind]) {
      res.status(STATUS_BY_KIND[err.kind]).json({
        statusCode: STATUS_BY_KIND[err.kind],
        code: err.code ?? 'ERROR_DE_DOMINIO',
        message: err.message,
        details: err.details,
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : (body as any).message;
      res.status(status).json({
        statusCode: status,
        code: status === 400 ? 'SOLICITUD_INVALIDA' : 'ERROR_HTTP',
        message,
      });
      return;
    }

    // Violaciones de restricciones de Postgres que el dominio no anticipó
    const pg = exception as { code?: string; constraint?: string };
    if (pg?.code === '23P01' || pg?.code === '23505') {
      res.status(HttpStatus.CONFLICT).json({
        statusCode: 409,
        code: 'CONFLICTO_DE_DATOS',
        message: 'La operación choca con datos existentes (box ocupado u oferta duplicada).',
        details: { constraint: pg.constraint },
      });
      return;
    }
    if (pg?.code === '23000') {
      res.status(HttpStatus.CONFLICT).json({
        statusCode: 409,
        code: 'REGISTRO_INMUTABLE',
        message: 'Ese registro es parte del historial y no se puede borrar ni modificar.',
      });
      return;
    }
    if (pg?.code === '23503') {
      res.status(HttpStatus.UNPROCESSABLE_ENTITY).json({
        statusCode: 422,
        code: 'REFERENCIA_INVALIDA',
        message: 'Una referencia no existe (usuario, centro, profesional u otro).',
        details: { constraint: pg.constraint },
      });
      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      code: 'ERROR_INTERNO',
      message: 'Error interno del servidor',
    });
  }
}
