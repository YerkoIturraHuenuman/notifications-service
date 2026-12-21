import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request } from 'express';
import { catchError, Observable, throwError } from 'rxjs';
import { LOG_CONTEXT, SKIPPED_PATHS } from '../constants/http-logging.constants';
import { loggableBody } from '../services/log-sanitizer';

@Injectable()
export class ErrorLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LOG_CONTEXT);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest<Request>();
    const path = req.originalUrl ?? req.url;
    if (SKIPPED_PATHS.some((skipped) => path.startsWith(skipped))) return next.handle();

    const requestId = (req.headers['x-request-id'] as string | undefined) ?? (req as Request & { id?: string }).id;

    return next.handle().pipe(
      catchError((exception: unknown) => {
        const err = exception as { kind?: string; code?: string; message?: string; stack?: string; name?: string };
        const expected = exception instanceof HttpException ? exception.getStatus() < 500 : Boolean(err?.kind);
        const entry = {
          msg: 'error',
          requestId,
          method: req.method,
          url: path,
          errorName: err?.name,
          kind: err?.kind,
          code: err?.code,
          message: err?.message,
          response: exception instanceof HttpException ? loggableBody(exception.getResponse()) : undefined,
        };
        if (expected) this.logger.warn(entry);
        else this.logger.error({ ...entry, stack: err?.stack });
        return throwError(() => exception);
      }),
    );
  }
}
