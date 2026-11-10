import { Global, Module } from '@nestjs/common';
import { CaslAbilityFactory } from './casl-ability.factory';

@Global() // Делает модуль доступным во всем приложении без явного импорта
@Module({
  providers: [CaslAbilityFactory],
  exports: [CaslAbilityFactory],
})
export class CaslModule {}
