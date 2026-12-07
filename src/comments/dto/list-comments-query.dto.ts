import { ApiProperty } from '@nestjs/swagger';
import { CommentEntityType } from '@prisma/client';
import { IsEnum, IsString, MinLength } from 'class-validator';

export class ListCommentsQueryDto {
  @ApiProperty({ enum: CommentEntityType, example: CommentEntityType.TOPIC })
  @IsEnum(CommentEntityType)
  entityType: CommentEntityType;

  @ApiProperty({ example: 'clxyztopicid' })
  @IsString()
  @MinLength(1)
  entityId: string;
}
