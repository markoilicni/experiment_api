import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateDisciplineTopicGroupDto {
  @ApiPropertyOptional({
    example: 4,
    description: 'Include topics with level <= maxLevel. Null = all levels.',
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  maxLevel?: number | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPdp?: boolean;
}
