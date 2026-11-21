// path: backend/src/modules/catalog/presentation/catalog.controller.ts
import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { CatalogService } from '../application/catalog.service';
import { GetCatalogQueryDto } from '../dto/catalog-query.dto';
import { Public } from '../../../common/decorators/public.decorator';

@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  search(@Query() query: GetCatalogQueryDto) {
    return this.catalogService.search(query);
  }

  @Get('lawyers/:id')
  getLawyer(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogService.getLawyerProfile(id);
  }

  @Get('firms/:id')
  getFirm(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogService.getFirmProfile(id);
  }
}
