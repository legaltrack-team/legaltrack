import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, LoggerErrorInterceptor } from 'nestjs-pino';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { ProblemDetailsFilter } from './common/filters/problem-details.filter';
import { ConfigService } from '@nestjs/config';
import { EnvConfig } from './config/env.validation';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  app.useGlobalInterceptors(new LoggerErrorInterceptor());
  app.useGlobalInterceptors(new RequestIdInterceptor());
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true, // обрезает поля, которых нет в DTO
    transform: true, // автоматически типизирует входящие данные
  }));

  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'ready'],
  });

  // Конфигурация Swagger
  const config = new DocumentBuilder()
    .setTitle('LegalTrack API')
    .setDescription('Платформа юристов и трекинга юридических процессов')
    .setVersion('2.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const configService = app.get(ConfigService<EnvConfig, true>);
  const port = configService.get('PORT', { infer: true });

  await app.listen(port);
  console.log(`🚀 Server is running on port ${port}`);
}
void bootstrap();
