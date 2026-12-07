import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class TopicCodeExampleDto {
  @ApiProperty({ example: 'typescript' })
  @IsString()
  @MinLength(1)
  language: string;

  @ApiProperty({ example: 'const x = 1;' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: 'Minimal example' })
  @IsOptional()
  @IsString()
  caption?: string;
}

export class TopicResourceDto {
  @ApiProperty({ example: 'MDN Array' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty({ example: 'https://developer.mozilla.org/' })
  @IsString()
  @MinLength(1)
  url: string;
}

export class TopicContentDto {
  @ApiProperty({ example: 'What this topic covers.' })
  @IsString()
  intro: string;

  @ApiProperty({ type: [String], example: ['Key idea one'] })
  @IsArray()
  @IsString({ each: true })
  mustKnow: string[];

  @ApiPropertyOptional({ type: [TopicCodeExampleDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TopicCodeExampleDto)
  codeExamples?: TopicCodeExampleDto[];

  @ApiProperty({ type: [TopicResourceDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TopicResourceDto)
  resources: TopicResourceDto[];

  @ApiProperty({ type: [String], example: ['Common interview trap'] })
  @IsArray()
  @IsString({ each: true })
  interviewTraps: string[];

  @ApiProperty({ type: [String], example: ['Practice problem solving'] })
  @IsArray()
  @IsString({ each: true })
  recommendations: string[];
}
