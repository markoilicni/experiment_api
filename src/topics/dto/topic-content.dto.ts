import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import {
  TOPIC_CONTENT_IMAGE_ALT_MAX,
  TOPIC_CONTENT_IMAGE_MAX,
  TOPIC_CONTENT_MARKDOWN_MAX,
  TOPIC_CONTENT_RESOURCE_MAX,
  TOPIC_CONTENT_RESOURCE_TITLE_MAX,
  TOPIC_CONTENT_RESOURCE_URL_MAX,
  TOPIC_CONTENT_RESOURCE_WHY_MAX,
  TOPIC_CONTENT_SUMMARY_MAX,
  containsRawHtml,
} from '../topic-content-security.js';
import { TOPIC_IMAGE_FILE_NAME } from '../topic-image-storage.js';

@ValidatorConstraint({ name: 'noRawHtml', async: false })
class NoRawHtmlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && !containsRawHtml(value);
  }

  defaultMessage(): string {
    return 'markdown must not contain raw HTML outside closed code';
  }
}

export class TopicResourceDto {
  @ApiProperty({
    example: 'MDN Closures',
    maxLength: TOPIC_CONTENT_RESOURCE_TITLE_MAX,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(TOPIC_CONTENT_RESOURCE_TITLE_MAX)
  title: string;

  @ApiProperty({
    example:
      'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures',
    maxLength: TOPIC_CONTENT_RESOURCE_URL_MAX,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(TOPIC_CONTENT_RESOURCE_URL_MAX)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url: string;

  @ApiPropertyOptional({
    example: 'Canonical browser-oriented explanation with examples',
    maxLength: TOPIC_CONTENT_RESOURCE_WHY_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TOPIC_CONTENT_RESOURCE_WHY_MAX)
  why?: string;
}

export class TopicImageDto {
  @ApiProperty({
    example: 'closures-1.svg',
    description:
      'Stored upload name: `{slug}-{n}.svg|png|jpg`. Must belong to this topic.',
  })
  @IsString()
  @Matches(TOPIC_IMAGE_FILE_NAME)
  name: string;

  @ApiPropertyOptional({
    example: 'Diagram of a closure capturing count',
    maxLength: TOPIC_CONTENT_IMAGE_ALT_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TOPIC_CONTENT_IMAGE_ALT_MAX)
  alt?: string;
}

export class TopicContentDto {
  @ApiProperty({
    example:
      'Closures let a function keep using variables from the scope where it was created.',
    description:
      'Short plain-text preview for lists and cards. One or two sentences, no Markdown.',
    maxLength: TOPIC_CONTENT_SUMMARY_MAX,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(TOPIC_CONTENT_SUMMARY_MAX)
  summary: string;

  @ApiProperty({
    example:
      '## Overview\nA closure is a function that remembers variables from the scope where it was created.',
    description:
      'GitHub-flavored Markdown lesson. Store image embeds as `{slug}-{n}` file names. GET responses rewrite those names to absolute API asset URLs. Raw HTML is rejected unless it is inside closed Markdown code. Max 100000 characters.',
    maxLength: TOPIC_CONTENT_MARKDOWN_MAX,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(TOPIC_CONTENT_MARKDOWN_MAX)
  @Validate(NoRawHtmlConstraint)
  markdown: string;

  @ApiProperty({
    type: [TopicResourceDto],
    description: 'Relevant primary resources for the topic. HTTPS URLs only.',
    maxItems: TOPIC_CONTENT_RESOURCE_MAX,
  })
  @IsArray()
  @ArrayMaxSize(TOPIC_CONTENT_RESOURCE_MAX)
  @ValidateNested({ each: true })
  @Type(() => TopicResourceDto)
  resources: TopicResourceDto[];

  @ApiPropertyOptional({
    type: [TopicImageDto],
    description:
      'Optional uploaded topic images. Markdown embeds the stored `{slug}-{n}` file name.',
    maxItems: TOPIC_CONTENT_IMAGE_MAX,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(TOPIC_CONTENT_IMAGE_MAX)
  @ValidateNested({ each: true })
  @Type(() => TopicImageDto)
  images?: TopicImageDto[];
}
