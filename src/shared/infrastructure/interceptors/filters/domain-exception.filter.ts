import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { STATUS_BY_KIND } from '../../constants/domain-exception.filter.constants';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const err = exception as { kind?: string; code?: string; message?: string; details?: unknown };

    if (err?.kind && STATUS_BY_KIND[err.kind]) {
      res.status(STATUS_BY_KIND[err.kind]).json({
        statusCode: STATUS_BY_KIND[err.kind],
        code: err.code ?? 'ERROR_DOMAIN',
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
        code: (typeof body === 'object' && (body as { code?: string }).code) || (status === 400 ? 'INVALID_REQUEST' : 'ERROR_HTTP'),
        message,
      });
      return;
    }

    const pg = exception as { code?: string; constraint?: string };
    if (pg?.code === '23P01' || pg?.code === '23505') {
      res.status(HttpStatus.CONFLICT).json({
        statusCode: 409,
        code: 'DATA_CONFLICT',
        message: 'La operación choca con datos existentes (box ocupado u oferta duplicada).',
        details: { constraint: pg.constraint },
      });
      return;
    }
    if (pg?.code === '23000') {
      res.status(HttpStatus.CONFLICT).json({
        statusCode: 409,
        code: 'IMMUTABLE_RECORD',
        message: 'Ese registro es parte del historial y no se puede borrar ni modificar.',
      });
      return;
    }
    if (pg?.code === '23503') {
      res.status(HttpStatus.UNPROCESSABLE_ENTITY).json({
        statusCode: 422,
        code: 'INVALID_REFERENCE',
        message: 'Una referencia no existe (usuario, centro, profesional u otro).',
        details: { constraint: pg.constraint },
      });
      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      code: 'ERROR_INTERNAL',
      message: 'Error interno del servidor',
    });
  }
}
