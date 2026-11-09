// path: backend/src/common/context/request.context.ts
import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { ActorType } from '@prisma/client';

export interface AuditMetadata {
  requestId: string,
  ip?: string,
  userAgent?: string,
  actorId?: string,
  actorType: ActorType
}

@Injectable()
export class RequestContext {
  private readonly als = new AsyncLocalStorage<AuditMetadata>();

  run<R>(data: AuditMetadata, fn: () => R): R {
    return this.als.run(data, fn);
  }

  get current(): AuditMetadata | undefined {
    return this.als.getStore();
  }
}
