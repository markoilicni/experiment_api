import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CommentEntityType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateCommentDto {
  @ApiProperty({ enum: CommentEntityType, example: CommentEntityType.TOPIC })
  @IsEnum(CommentEntityType)
  entityType: CommentEntityType;

  @ApiProperty({ example: 'clxyztopicid' })
  @IsString()
  @MinLength(1)
  entityId: string;

  @ApiProperty({ example: 'This section needs a clearer example.' })
  @IsString()
  @MinLength(1)
  body: string;

  @ApiPropertyOptional({
    example: 'clxyzparentcomment',
    description: 'Reply to another comment on the same entity',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  parentCommentId?: string;
}
