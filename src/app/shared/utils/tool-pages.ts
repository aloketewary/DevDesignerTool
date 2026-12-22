import { ResolveFn } from '@angular/router';
import { ToolBase } from './tool-nav';

export interface ToolPage {
  readonly title: string;
  readonly description: string;
}

const RUNS_LOCALLY = 'Runs in your browser.';

/** Document title and meta description of each tool page. Plain English, like every other route title. */
const TOOL_PAGES: Readonly<Record<string, ToolPage>> = {
  separator: { title: 'List separator and joiner', description: `Turn a pasted list into one delimited line, with optional quotes, tags and intervals. Split on newlines, spaces, commas or semicolons. ${RUNS_LOCALLY}` },
  lines: { title: 'Line sorter and cleaner', description: `Trim, filter, de-duplicate and sort lines of text. ${RUNS_LOCALLY}` },
  base64: { title: 'Base64 encoder and decoder', description: `Encode or decode text as Base64 (UTF-8). ${RUNS_LOCALLY}` },
  url: { title: 'URL encoder and decoder', description: `Encode or decode URL components. ${RUNS_LOCALLY}` },
  sql: { title: 'SQL formatter', description: `Lay out an SQL query with one clause per line and indented subqueries, or compact it to one line. ${RUNS_LOCALLY}` },
  uuid: { title: 'UUID generator', description: `Generate random UUIDs: v4 is fully random, v7 sorts by creation time. ${RUNS_LOCALLY}` },
  hash: { title: 'Hash and HMAC generator', description: `SHA-1, SHA-256, SHA-384 or SHA-512 of any text as hex or Base64, with an optional HMAC key. ${RUNS_LOCALLY}` },
  jwt: { title: 'JWT decoder', description: `Decode a JWT header and payload and convert its dates. The signature is not verified. ${RUNS_LOCALLY}` },
  time: { title: 'Unix timestamp converter', description: `Convert Unix seconds or milliseconds, or a date string, to ISO, UTC and local time. ${RUNS_LOCALLY}` },
  cron: { title: 'Cron expression explainer', description: `Explain a cron expression in plain English, build one from dropdowns and list its next runs. Supports Unix and AWS formats. ${RUNS_LOCALLY}` },
  regex: { title: 'Regex tester', description: `Test a regular expression against text with live highlighting, capture groups and an optional replacement. ${RUNS_LOCALLY}` },
  urlparts: { title: 'URL parser', description: `Split a URL into scheme, host, port, path, query and fragment, with each query parameter decoded. ${RUNS_LOCALLY}` },
  curl: { title: 'cURL to code converter', description: `Turn a cURL command into code for fetch, axios, Python requests or Go. ${RUNS_LOCALLY}` },
  numbers: { title: 'Number base converter', description: `Convert a whole number between binary, octal, decimal and hex, with its size in bits and bytes. Big numbers work. ${RUNS_LOCALLY}` },
  chmod: { title: 'chmod calculator', description: `Turn a Unix file mode into octal, letters and plain words, or tick the boxes to build one. ${RUNS_LOCALLY}` },
  prompt: { title: 'Prompt builder', description: 'Turn a short request into a structured prompt for any AI assistant. Nothing leaves your browser.' },
  structured: { title: 'Structured output schema helper', description: `Turn a JSON Schema into an OpenAI response format, an OpenAI or Anthropic tool, or a Gemini schema, and check a model reply against it. ${RUNS_LOCALLY}` },
  mcp: { title: 'MCP and function calling schema builder', description: `Define a tool's name, description and parameters in a form and copy it as an MCP tool, an OpenAI function, an Anthropic tool or a Gemini function declaration. ${RUNS_LOCALLY}` },
  context: { title: 'Context window fit checker', description: `See how much of each GPT, Claude and Gemini context window a prompt uses, and how much room is left for the reply. ${RUNS_LOCALLY}` },
  window: { title: 'Context window visualizer', description: `Stack your system prompt, tool definitions, RAG chunks and chat history against the context window of GPT, Claude and Gemini models, with warnings before the window fills or the price per token rises. ${RUNS_LOCALLY}` },
  chunks: { title: 'RAG chunking visualizer', description: `Paste a document, set chunk size and overlap by characters, words or tokens, and see where each chunk starts and ends and which text is repeated. ${RUNS_LOCALLY}` },
  shadow: { title: 'CSS box-shadow generator', description: `Build layered CSS box shadows with sliders and a live preview, then copy the CSS or a Tailwind class. Paste an existing shadow to edit it. ${RUNS_LOCALLY}` },
  radius: { title: 'CSS border-radius generator', description: `Round each corner on its own with horizontal and vertical radii, in px or percent, and copy the CSS or a Tailwind class. ${RUNS_LOCALLY}` },
  gradient: { title: 'CSS gradient generator', description: `Build linear, radial and conic gradients from up to eight color stops, optionally blended in OKLCH, and copy the CSS or a Tailwind class. ${RUNS_LOCALLY}` },
  grid: { title: 'CSS Grid generator', description: `Build a CSS Grid layout from column and row tracks, gaps and item placement, or a responsive auto-fit grid, and copy the CSS or Tailwind classes. ${RUNS_LOCALLY}` },
  flex: { title: 'Flexbox playground and generator', description: `Set direction, wrap, justify, align and gap on a flex container, tune each item's grow, shrink and basis, and copy the CSS or Tailwind classes. ${RUNS_LOCALLY}` },
  units: { title: 'px to rem and em converter', description: `Convert px, rem, em, pt and percent with your own root and parent font size, and rewrite every px value in a piece of CSS as rem or em. ${RUNS_LOCALLY}` },
  viewport: { title: 'Viewport units and DPI calculator', description: `Convert px to vw, vh, vmin and vmax, find a screen's PPI, CSS size and Android or iOS density, and get the pixels a print size needs. ${RUNS_LOCALLY}` },
  aspect: { title: 'Aspect ratio calculator', description: `Reduce a width and height to a ratio, find the nearest common one, scale a size along it and copy the CSS aspect-ratio or Tailwind class. ${RUNS_LOCALLY}` },
  svg: { title: 'SVG optimizer and encoder', description: `Clean up an SVG, compare it with the original, and copy it as a data URI, CSS background or React component. The file never leaves your browser. ${RUNS_LOCALLY}` },
  image: { title: 'Image to Base64 converter', description: `Turn a PNG, JPEG, GIF, WebP or SVG file into a data URI, Base64, a CSS background or an img tag, or decode Base64 back to an image. ${RUNS_LOCALLY}` },
  cidr: { title: 'CIDR and subnet calculator', description: `Work out the network, broadcast, usable range and host count of an IPv4 or IPv6 CIDR block, split it into subnets and check whether an address is inside it. ${RUNS_LOCALLY}` },
  http: { title: 'HTTP status codes and headers', description: `Search every HTTP status code and common header: what it means, when to use it, an example and the RFC that defines it. ${RUNS_LOCALLY}` },
  env: { title: '.env formatter and compare', description: `Tidy and sort a .env file, or compare it with .env.example to find missing and empty names. Values never leave the page. ${RUNS_LOCALLY}` },
  docker: { title: 'docker run to Compose converter', description: `Turn a docker run command into a docker-compose.yml: ports, volumes, environment, networks, health checks and limits. Options with no Compose key are listed. ${RUNS_LOCALLY}` },
  fluid: { title: 'Fluid typography clamp() calculator', description: `Calculate a clamp() font size that scales between two viewport widths, plus a full fluid type scale as CSS variables in rem. ${RUNS_LOCALLY}` },
  tokens: { title: 'Token counter and API cost', description: `Count the tokens in a prompt or JSON payload and see what it costs to send to GPT, Claude and Gemini. ${RUNS_LOCALLY}` },
  format: { title: 'JSON formatter and minifier', description: `Format or minify JSON with a choice of indent. Errors show the parser message. ${RUNS_LOCALLY}` },
  compare: { title: 'JSON compare', description: `Compare two JSON documents side by side, with changed, added and removed values highlighted. ${RUNS_LOCALLY}` },
  schema: { title: 'JSON Schema validator', description: `Check JSON data against a JSON Schema (draft 2020-12 or draft-07) and list every problem with its path. ${RUNS_LOCALLY}` },
  openapi: { title: 'OpenAPI body checker', description: `Check one endpoint's request or response body against an OpenAPI 3.0, 3.1 or Swagger 2.0 spec written as JSON or YAML. ${RUNS_LOCALLY}` },
  yaml: { title: 'JSON and YAML converter', description: `Convert JSON to YAML or YAML to JSON. Anchors are expanded and multi-document files become an array. ${RUNS_LOCALLY}` },
  code: { title: 'JSON to code', description: `Turn a JSON sample into types for TypeScript, Zod, Java, Kotlin, C#, Go, Rust, Swift, Dart, Python, PHP or JSON Schema. ${RUNS_LOCALLY}` },
  mock: { title: 'Mock JSON data generator', description: `Make fake JSON records from a JSON Schema. Field names such as email or city get matching values, and a seed repeats the output. ${RUNS_LOCALLY}` },
};

const SECTION_FALLBACK: Readonly<Record<ToolBase, ToolPage>> = {
  frontend: { title: 'Frontend tools', description: 'Free browser tools for frontend work: CSS generators, SVG and image encoders, unit converters and more. Everything runs in your browser.' },
  devops: { title: 'DevOps tools', description: 'Free browser tools for DevOps work: CIDR and subnet calculator, docker run to Compose, .env formatter, HTTP status code and header reference and more. Everything runs in your browser.' },
  ai: { title: 'AI tools', description: 'Free browser tools for AI work: build prompts, count tokens and cost, check context fit, see a context window filled, preview RAG chunks, build tool schemas and shape structured output.' },
  text: { title: 'Text tools', description: 'Free browser tools for text: Base64, URL encoding, hashes, JWTs, timestamps, cron, regex, SQL, cURL and more.' },
  json: { title: 'JSON tools', description: 'Free browser tools for JSON: format, compare, validate, convert to YAML or code, and make mock data.' },
};

/** Title and description of one tool, for routes that are not a `:tool` route. */
export function toolPage(id: string): ToolPage {
  return TOOL_PAGES[id];
}

function pageOf(base: ToolBase, id: string | null): ToolPage {
  return (id ? TOOL_PAGES[id] : undefined) ?? SECTION_FALLBACK[base];
}

/** Route `title` for a `:tool` route. */
export const toolPageTitle = (base: ToolBase): ResolveFn<string> =>
  route => pageOf(base, route.paramMap.get('tool')).title;

/** Route `resolve.description` for a `:tool` route. The SEO service reads it from the route data. */
export const toolPageDescription = (base: ToolBase): ResolveFn<string> =>
  route => pageOf(base, route.paramMap.get('tool')).description;
