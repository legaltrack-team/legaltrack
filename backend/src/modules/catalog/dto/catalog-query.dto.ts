// path: backend/src/modules/catalog/dto/catalog-query.dto.ts
import { Type, Transform } from 'class-transformer';
import { IsOptional, IsString, IsIn, IsInt, Min, Max, IsArray, IsUUID } from 'class-validator';

const toStringArray = ({ value }: { value: unknown }): string[] | undefined => {
  if (!value) return undefined;
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

export class GetCatalogQueryDto {
  // Поиск по ФИО / наименованию с поддержкой опечаток (FR-23)
  @IsOptional()
  @IsString()
  q?: string;

  // Тип карточки: 'lawyer' | 'firm' | 'all' (FR-24)
  @IsOptional()
  @IsIn(['lawyer', 'firm', 'all'])
  type: 'lawyer' | 'firm' | 'all' = 'all';

  // Фильтр по сферам права — множественный выбор (?practiceAreas=id1,id2 или ?practiceAreas=id1&practiceAreas=id2) (FR-24)
  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreas?: string[];

  // Сортировка: по рейтингу, завершённым делам, новизне (FR-24)
  @IsOptional()
  @IsIn(['rating', 'completedCases', 'newest'])
  sort: 'rating' | 'completedCases' | 'newest' = 'rating';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
