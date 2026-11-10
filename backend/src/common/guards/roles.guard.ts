// path: backend/src/common/guards/roles.guard.ts
import { ExecutionContext, Injectable, CanActivate } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Observable } from 'rxjs';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;    // Эндпоинт открыт для всех
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;    // Эндпоинт требует просто быть авторизованным
    }

    const { user } = context.switchToHttp().getRequest();
    // Если пользователя нет (не отработал JwtGuard) или его роль не в списке -> 403 Forbidden
    return user && requiredRoles.includes(user.role);
  }
}
/**
 * Данный гуард работает в связке с JwtAuthGuard и проверяет, есть ли у пользователя нужная роль
 * для доступа к маршруту
 * **/
