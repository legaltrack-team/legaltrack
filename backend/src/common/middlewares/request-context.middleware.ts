// path: backend/src/common/middlewares/request-context.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { RequestContext } from '../context/request.context';
import { randomUUID } from 'crypto';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly requestContext: RequestContext) {}

  use(req: any, _res: any, next: () => void) {
    this.requestContext.run({
      requestId: req.headers['x-request-id'] || randomUUID(),
      ip: req.ip || req.headers['x-forwarded-for'],
      userAgent: req.headers['user-agent'],
      actorType: "ANONYMOUS",   // Будет обновляться после проверки токена
    }, next);
  }
}
