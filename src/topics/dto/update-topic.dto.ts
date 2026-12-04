import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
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
    example: 'Functions that capture their lexical scope',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;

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
}
