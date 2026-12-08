import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateTopicGroupDto {
  @ApiPropertyOptional({ example: 'JavaScript' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    example: 'Shared language fundamentals',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;
}
