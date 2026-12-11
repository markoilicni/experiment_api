import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateTopicGroupDto {
  @ApiPropertyOptional({ example: 'JavaScript' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    example: 'javascript',
    description: 'Unique kebab-case slug for canonical URLs',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  slug?: string;

  @ApiPropertyOptional({
    example: 'Shared language fundamentals',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;
}
