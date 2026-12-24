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
  isHttpsUrl,
  isSafeTopicImageName,
  type TopicContentImage,
  type TopicContentPayload,
  type TopicContentResource,
} from './topic-content-security.js';

export type TopicContentDraft = {
  summary: string;
  markdown: string;
  resources: TopicContentResource[];
  images?: Array<{ name: string; alt?: string }>;
};

/**
 * Parses lesson JSON before local image names are rewritten to stored names.
 * Image `name` values may be local filenames at this stage.
 * @param value - Parsed `{slug}.json` payload.
 */
export function parseTopicContentDraft(value: unknown): TopicContentDraft {
  const parsed = parseTopicContentShape(value, false);
  return parsed;
}

/**
 * Parses unknown JSON into the documented topic content shape.
 * Throws Error with a caller-facing message when a field is missing or oversized.
 * @param value - Parsed `{slug}.json` or other content payload.
 */
export function parseTopicContentPayload(value: unknown): TopicContentPayload {
  return parseTopicContentShape(value, true);
}

function parseTopicContentShape(
  value: unknown,
  storedImageNames: boolean,
): TopicContentPayload {
  if (!isRecord(value)) {
    throw new Error('Topic content must be a JSON object');
  }
  const extra = Object.keys(value).filter(
    (key) => !['summary', 'markdown', 'resources', 'images'].includes(key),
  );
  if (extra.length > 0) {
    throw new Error(`Topic content has unknown keys: ${extra.join(', ')}`);
  }

  const summary = requiredString(value.summary, 'summary', TOPIC_CONTENT_SUMMARY_MAX);
  const markdown = requiredString(
    value.markdown,
    'markdown',
    TOPIC_CONTENT_MARKDOWN_MAX,
  );
  if (containsRawHtml(markdown)) {
    throw new Error('markdown must not contain raw HTML outside closed code');
  }
  if (!Array.isArray(value.resources)) {
    throw new Error('resources must be an array');
  }
  if (value.resources.length > TOPIC_CONTENT_RESOURCE_MAX) {
    throw new Error(`resources must have at most ${TOPIC_CONTENT_RESOURCE_MAX} items`);
  }

  const payload: TopicContentPayload = {
    summary,
    markdown,
    resources: value.resources.map((row, index) => parseResource(row, index)),
  };

  if (value.images !== undefined) {
    if (!Array.isArray(value.images)) {
      throw new Error('images must be an array');
    }
    if (value.images.length > TOPIC_CONTENT_IMAGE_MAX) {
      throw new Error(`images must have at most ${TOPIC_CONTENT_IMAGE_MAX} items`);
    }
    payload.images = value.images.map((row, index) =>
      parseImage(row, index, storedImageNames),
    );
  }

  return payload;
}

function parseResource(value: unknown, index: number): TopicContentResource {
  if (!isRecord(value)) {
    throw new Error(`resources[${index}] must be an object`);
  }
  const extra = Object.keys(value).filter(
    (key) => !['title', 'url', 'why'].includes(key),
  );
  if (extra.length > 0) {
    throw new Error(`resources[${index}] has unknown keys: ${extra.join(', ')}`);
  }
  const title = requiredString(
    value.title,
    `resources[${index}].title`,
    TOPIC_CONTENT_RESOURCE_TITLE_MAX,
  );
  const url = requiredString(
    value.url,
    `resources[${index}].url`,
    TOPIC_CONTENT_RESOURCE_URL_MAX,
  );
  if (!isHttpsUrl(url)) {
    throw new Error(`resources[${index}].url must use https`);
  }
  const resource: TopicContentResource = { title, url };
  if (value.why !== undefined) {
    resource.why = requiredString(
      value.why,
      `resources[${index}].why`,
      TOPIC_CONTENT_RESOURCE_WHY_MAX,
    );
  }
  return resource;
}

function parseImage(
  value: unknown,
  index: number,
  storedImageNames: boolean,
): TopicContentImage {
  if (!isRecord(value)) {
    throw new Error(`images[${index}] must be an object`);
  }
  const extra = Object.keys(value).filter((key) => !['name', 'alt'].includes(key));
  if (extra.length > 0) {
    throw new Error(`images[${index}] has unknown keys: ${extra.join(', ')}`);
  }
  if (typeof value.name !== 'string' || value.name.trim().length === 0) {
    throw new Error(`images[${index}].name is required`);
  }
  if (storedImageNames && !isSafeTopicImageName(value.name)) {
    throw new Error(`images[${index}].name must be a stored topic image name`);
  }
  const image: TopicContentImage = { name: value.name };
  if (value.alt !== undefined) {
    image.alt = requiredString(
      value.alt,
      `images[${index}].alt`,
      TOPIC_CONTENT_IMAGE_ALT_MAX,
    );
  }
  return image;
}

function requiredString(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${field} is required`);
  }
  if (value.length > max) {
    throw new Error(`${field} must be at most ${max} characters`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
