import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class CreateTopicExclusionDto {
  @ApiProperty({ example: 'clxyztopic' })
  @IsString()
  @MinLength(1)
  topicId: string;
}
