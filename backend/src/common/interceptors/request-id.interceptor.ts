// path: backend/src/common/interceptors/request-id.interceptor.ts
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { v4 as uuidv } from 'uuid';

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getRequest();

    const requestId = req.headers['x-request-id'] || uuidv();
    req.requestId = requestId;
    res.header('X-Request-Id', requestId);
    
    return next.handle();
  }
}
