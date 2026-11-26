import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_GUARD } from '@nestjs/core';
import { ContextModule } from './common/context/context.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import Redis from 'ioredis';
import { StorageModule } from './common/storage/storage.module';
import { MeModule } from './modules/me/me.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { VerificationModule } from './modules/verification/verification.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { FirmsModule } from './modules/firms/firms.module';
import { DictionariesModule } from './modules/dictionaries/dictionaries.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { CasesModule } from './modules/cases/cases.module';
import { StagesModule } from './modules/stages/stages.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { ChatModule } from './modules/chat/chat.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AuditModule } from './modules/audit/audit.module';
import { AdminModule } from './modules/admin/admin.module';
import { validate } from './config/env.validation';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ScheduleModule } from '@nestjs/schedule';
import { JobsModule } from './jobs/jobs.module';
import { HealthModule } from './modules/health/health.module';
import { DatabaseModule } from './database/database.module';
import { RequestContext } from './common/context/request.context';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { RequestContextMiddleware } from './common/middlewares/request-context.middleware';
import { CaslModule } from './common/policies/casl.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ClientsModule } from './modules/clients/clients.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // делает ConfigService доступным во всех модулях без явного импорта
      validate,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
      customProps: (req, res) => ({
        context: 'HTTP',
      }),
      genReqId: (req: any) => req.requestId,
      transport: process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { singleLine: true } }
        : undefined,
      }
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: 60000,  // 60 секунд
          limit: 100,  // Глобальный лимит: 100 запросов в минуту для всего API
        },
      ],
      // Создаем экземпляр Redis и передаем его в хранилище
      storage: new ThrottlerStorageRedisService(new Redis('redis://localhost:6379')),
    }),
    DatabaseModule,
    ContextModule,
    StorageModule,
    AuthModule,
    MeModule,
    ClientsModule,
    UsersModule,
    VerificationModule,
    CatalogModule,
    FirmsModule,
    DictionariesModule,
    TemplatesModule,
    CasesModule,
    StagesModule,
    DocumentsModule,
    ChatModule,
    ReviewsModule,
    NotificationsModule,
    AuditModule,
    AdminModule,
    HealthModule,
    ScheduleModule.forRoot(), // Для работы с Cron для JobsModule
    JobsModule,
    CaslModule,
  ],
  controllers: [],
  providers: [
    RequestContext,
      {
        provide: APP_GUARD,
        useClass: JwtAuthGuard, // 1. Извлекает токен и кладет данные в req.user
      },
      {
        provide: APP_GUARD,
        useClass: RolesGuard,   // 2. Сверяет req.user.role с @Roles()
      },
      {
        provide: APP_INTERCEPTOR,
        useClass: AuditInterceptor,
      },
  ],
})
export class AppModule implements NestModule {
  // Подключаем Middleware ко всем маршрутам
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
