import { ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsBoolean, IsOptional } from 'class-validator';

export class UpdateUserDisciplineDto {
  @ApiPropertyOptional({
    example: true,
    description:
      'Must be true when provided. Marks this assigned discipline as the user main discipline.',
  })
  @IsOptional()
  @IsBoolean()
  @Equals(true)
  isMain?: true;

  @ApiPropertyOptional({
    example: false,
    description:
      'When true, the user cannot check or uncheck topic skills in this discipline. New assignments start locked.',
  })
  @IsOptional()
  @IsBoolean()
  locked?: boolean;
}
