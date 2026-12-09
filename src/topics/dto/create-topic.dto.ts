import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { TopicContentDto } from './topic-content.dto.js';

export class CreateTopicDto {
  @ApiProperty({ example: 'Closures' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiPropertyOptional({
    example: 'closures',
    description:
      'Unique kebab-case slug for Testing API tags. Derived from name when omitted.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  slug?: string;

  @ApiPropertyOptional({ example: 'Functions that capture their lexical scope' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 3, minimum: 1, maximum: 7 })
  @IsInt()
  @Min(1)
  @Max(7)
  level: number;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isPdp?: boolean;

  @ApiPropertyOptional({ type: TopicContentDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TopicContentDto)
  content?: TopicContentDto;
}
