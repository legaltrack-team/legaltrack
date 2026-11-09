// path: backend/src/common/interceptors/audit.interceptor.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { RequestContext } from '../context/request.context';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly requestContext: RequestContext) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() === 'http') {
      const req = context.switchToHttp().getRequest();
      const auditMeta = this.requestContext.current;

      // Если AuthGuard успешно пропустил запрос, у нас есть req.user
      if (auditMeta && req.user) {
        auditMeta.actorId = req.user.id;
        auditMeta.actorType = 'USER';
      }
    }
    return next.handle();
  }
}
