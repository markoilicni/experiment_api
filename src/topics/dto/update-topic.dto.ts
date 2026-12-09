import { ApiPropertyOptional } from '@nestjs/swagger';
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

export class UpdateTopicDto {
  @ApiPropertyOptional({ example: 'Closures' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    example: 'closures',
    description: 'Unique kebab-case slug for Testing API tags',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  slug?: string;

  @ApiPropertyOptional({
    example: 'Functions that capture their lexical scope',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ example: 3, minimum: 1, maximum: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  level?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isPdp?: boolean;

  @ApiPropertyOptional({
    example: 'clxyztopicgroup',
    description: 'Move this topic to another topic group',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  topicGroupId?: string;

  @ApiPropertyOptional({ type: TopicContentDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => TopicContentDto)
  content?: TopicContentDto | null;

  @ApiPropertyOptional({
    example: true,
    description: 'SUPER/MANAGER only. When false, contentUpdateNote is cleared.',
  })
  @IsOptional()
  @IsBoolean()
  needsContentUpdate?: boolean;

  @ApiPropertyOptional({
    example: 'Refresh code examples for ES2024',
    nullable: true,
    description: 'SUPER/MANAGER only. Ignored/cleared when needsContentUpdate is false.',
  })
  @IsOptional()
  @IsString()
  contentUpdateNote?: string | null;
}
