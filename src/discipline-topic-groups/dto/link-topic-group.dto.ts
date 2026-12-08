import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class LinkTopicGroupDto {
  @ApiProperty({ example: 'clxyztopicgroup' })
  @IsString()
  @MinLength(1)
  topicGroupId: string;

  @ApiPropertyOptional({
    example: 4,
    description: 'Include topics with level <= maxLevel. Null/omit = all levels.',
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  maxLevel?: number | null;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isPdp?: boolean;
}
