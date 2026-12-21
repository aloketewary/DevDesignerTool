import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://aloketewary.github.io/DevDesignerTool/';
const SITEMAP_URL = `${SITE_URL}sitemap.xml`;
const DESCRIPTION_MIN = 150;
const DESCRIPTION_MAX = 160;

const outputDir = path.resolve(process.argv[2] ?? 'dist/DevDesignerTool/browser');
const failures = [];

function readBuildFile(name) {
  const filePath = path.join(outputDir, name);
  if (!fs.existsSync(filePath)) {
    failures.push(`${name} not found in ${outputDir}`);
    return null;
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  if (!content.trim()) {
    failures.push(`${name} is empty`);
    return null;
  }
  return content;
}

function parseAttributes(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name.toLowerCase(), value])
  );
}

function findTag(html, tagName, key, value) {
  for (const [tag] of html.matchAll(new RegExp(`<${tagName}\\s[^>]*>`, 'gi'))) {
    const attributes = parseAttributes(tag);
    if (attributes[key] === value) {
      return attributes;
    }
  }
  return null;
}

function checkRobots(robots) {
  const lines = robots.split(/\r?\n/).map(line => line.trim());
  if (!lines.includes(`Sitemap: ${SITEMAP_URL}`)) {
    failures.push(`robots.txt has no "Sitemap: ${SITEMAP_URL}" line`);
  }
}

function checkSitemap(sitemap) {
  if (!sitemap.includes(SITE_URL)) {
    failures.push(`sitemap.xml does not contain ${SITE_URL}`);
  }
}

function checkIndexHtml(html) {
  const title = html.match(/<title>([^<]*)<\/title>/i)?.[1].trim();
  if (!title) {
    failures.push('index.html has an empty or missing <title>');
  }

  const description = findTag(html, 'meta', 'name', 'description')?.content ?? '';
  if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
    failures.push(
      `meta description is ${description.length} characters; expected ${DESCRIPTION_MIN}-${DESCRIPTION_MAX}`
    );
  }

  const canonical = findTag(html, 'link', 'rel', 'canonical')?.href;
  if (canonical !== SITE_URL) {
    failures.push(`canonical link is "${canonical ?? ''}"; expected ${SITE_URL}`);
  }

  for (const property of ['og:title', 'og:description', 'og:url', 'og:type']) {
    if (!findTag(html, 'meta', 'property', property)?.content) {
      failures.push(`index.html is missing ${property}`);
    }
  }

  if (!findTag(html, 'meta', 'name', 'twitter:card')?.content) {
    failures.push('index.html is missing twitter:card');
  }

  const jsonLdBlocks = [...html.matchAll(/<script\s+type="application\/ld\+json"\s*>([\s\S]*?)<\/script>/gi)];
  if (jsonLdBlocks.length === 0) {
    failures.push('index.html has no JSON-LD block');
  }
  for (const [, body] of jsonLdBlocks) {
    try {
      JSON.parse(body);
    } catch (error) {
      failures.push(`JSON-LD block does not parse: ${error.message}`);
    }
  }
}

const robots = readBuildFile('robots.txt');
const sitemap = readBuildFile('sitemap.xml');
const indexHtml = readBuildFile('index.html');

if (robots) checkRobots(robots);
if (sitemap) checkSitemap(sitemap);
if (indexHtml) checkIndexHtml(indexHtml);

if (failures.length > 0) {
  console.error(`SEO check failed for ${outputDir}:`);
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(`SEO check passed for ${outputDir}`);
