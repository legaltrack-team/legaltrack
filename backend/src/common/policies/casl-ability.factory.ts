// path: backend/src/common/policies/casl-ability.factory.ts
import { Injectable } from "@nestjs/common";
import { AbilityBuilder, createMongoAbility, InferSubjects, MongoAbility } from '@casl/ability';
import { UserRole } from '@prisma/client';

export enum Action {
  Manage = 'manage', // CRUD
  Create = 'create',
  Read = 'read',
  Update = 'update',
  Delete = 'delete'
}

// Сущности, которые мы защищаем.
// Указываем явно строковые типы для Prisma-объектов.
export type Subjects = 'Case' | 'User' | 'Credential' | 'all';

export type AppAbility = MongoAbility<[Action, Subjects | Record<string, any>]>;

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: { id: string, role: UserRole, firmId?: string }) {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    switch (user.role) {
      case 'ADMIN':
        can(Action.Manage, 'all'); // Админу можно всё (управление справочниками, верификацией)
        break;

      case 'CLIENT':
        // Клиент видит только свои дела
        can(Action.Read, 'Case', { clientId: user.id });
        can(Action.Read, 'User', { id: user.id });
        break;

      case 'PRIVATE_LAWYER':
        // Частный юрист управляет своими делами
        can(Action.Manage, 'Case', { lawyerId: user.id });
        can(Action.Read, 'User', { id: user.id });
        can(Action.Manage, 'Credential', { ownerId: user.id });
        break;

      case 'FIRM':
        // Контора управляет делами конторы и своими работниками
        can(Action.Manage, 'Case', { firmId: user.id });
        can(Action.Manage, 'User', { firmId: user.id });
        can(Action.Read, 'User', { id: user.id });
        break;

      case 'FIRM_LAWYER':
        // Работник конторы читает и обновляет (RU) только назначенные ему дела
        can(Action.Read, 'Case', { lawyerId: user.id });
        can(Action.Update, 'Case', { lawyerId: user.id });
        can(Action.Read, 'User', { id: user.id });
        break;
    }

    return build({
      // Позволяет CASL понимать, какой строковый тип у переданного объекта (ожидаем поле __type)
      detectSubjectType: (item) =>
        item.__type ? item.__type : item.constructor.name,
    });
  }
}

// Описание бизнес правил из матрицы прав (ТЗ §2.2)
// Вместо привязки CASL к классам, в связке с Prisma
// используем строковые названия сущностей ('Case', 'User') и обычные объекты для удобства
