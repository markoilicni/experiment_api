import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class ListUserTopicsQueryDto {
  @ApiPropertyOptional({
    example: 'clxyzdiscipline',
    description: 'When set, return only skills whose topic belongs to this discipline.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  disciplineId?: string;
}
