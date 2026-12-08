import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateTopicGroupDto {
  @ApiProperty({ example: 'JavaScript' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiPropertyOptional({ example: 'Shared language fundamentals' })
  @IsOptional()
  @IsString()
  description?: string;
}
