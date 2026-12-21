import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { LOG_CONTEXT, REQUEST_SENSITIVE_KEYS, SKIPPED_PATHS, STREAM_PATHS } from '../constants/http-logging.constants';
import { loggableBody, redact } from '../services/log-sanitizer';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LOG_CONTEXT);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const path = req.originalUrl ?? req.url;
    if (SKIPPED_PATHS.some((skipped) => path.startsWith(skipped))) return next.handle();

    const startedAt = Date.now();
    const requestId = (req.headers['x-request-id'] as string | undefined) ?? (req as Request & { id?: string }).id;
    const isStream = STREAM_PATHS.some((stream) => path.includes(stream));

    this.logger.log({
      msg: 'request',
      requestId,
      method: req.method,
      url: path,
      query: redact(req.query, REQUEST_SENSITIVE_KEYS),
      body: loggableBody(req.body, REQUEST_SENSITIVE_KEYS),
    });

    if (isStream) return next.handle();

    return next.handle().pipe(
      tap((data) =>
        this.logger.log({
          msg: 'response',
          requestId,
          method: req.method,
          url: path,
          status: res.statusCode,
          durationMs: Date.now() - startedAt,
          body: loggableBody(data),
        }),
      ),
    );
  }
}
