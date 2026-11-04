// path: backend/src/common/filters/problem-details.filter.ts
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { Request, Response } from "express";

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : exception);
    }

    const exceptionResponse = exception instanceof HttpException
      ? exception.getResponse()
      : null;

    const detail = typeof exceptionResponse === 'string'
      ? exceptionResponse
      : (exceptionResponse as any)?.message || 'Internal Server Error';

    response.status(status).type('application/problem+json').json({
      type: `https://httpstatuses.com/${status}`,
      title: HttpStatus[status],
      status,
      detail: Array.isArray(detail) ? detail.join(', ') : detail,
      code: (exceptionResponse as any)?.error || 'UNKNOWN_ERROR',
      requestId: request.requestId || 'unknown',
    });
  }
}
