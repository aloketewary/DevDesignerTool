import { DEFAULT_SVG_OPTIONS, optimizeSvg, SAMPLE_SVG, shortenColor, SvgOptions } from './svg-optimize';

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const run = (svg: string, change: Partial<SvgOptions> = {}): string => {
  const result = optimizeSvg(svg, { ...DEFAULT_SVG_OPTIONS, ...change });
  if (result.ok === false) {
    throw new Error(result.error);
  }
  return result.svg;
};

describe('svg-optimize', () => {
  describe('the sample', () => {
    const result = optimizeSvg(SAMPLE_SVG);

    it('gets smaller', () => {
      expect(result.ok).toBeTrue();
      if (result.ok === true) {
        expect(result.after).toBeLessThan(result.before * 0.6);
      }
    });

    it('loses comments, metadata, editor attributes, prolog and empty groups', () => {
      const svg = run(SAMPLE_SVG);
      for (const text of ['<?xml', '<!--', 'metadata', 'inkscape', 'version', '<g/>', 'fill-opacity']) {
        expect(svg).withContext(text).not.toContain(text);
      }
    });

    it('adds a viewBox, shortens colors and rounds the path', () => {
      const svg = run(SAMPLE_SVG);
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('fill="#fc0"');
      expect(svg).toContain('stroke="#960"');
      expect(svg).toContain('stroke-width="1.5"');
      expect(svg).toContain('d="M12 2L15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26Z"');
    });

    it('keeps the group that has an id', () => {
      expect(run(SAMPLE_SVG)).toContain('id="layer1"');
    });
  });

  describe('errors', () => {
    it('asks for input when empty', () => {
      expect(optimizeSvg('   ')).toEqual({ ok: false, error: 'Paste an SVG or choose a file.' });
    });

    it('reports invalid XML', () => {
      const result = optimizeSvg('<svg><path></svg>');
      expect(result.ok).toBeFalse();
      expect(result.ok === false && result.error).toContain('not valid XML');
    });

    it('rejects a root that is not svg', () => {
      const result = optimizeSvg('<div></div>');
      expect(result.ok === false && result.error).toContain('<svg>');
    });

    it('rejects an svg without the namespace', () => {
      expect(optimizeSvg('<svg><path d="M0 0"/></svg>').ok).toBeFalse();
    });
  });

  describe('scripts', () => {
    const dirty = `<svg ${NS}><script>alert(1)</script><rect onclick="x()" width="1" height="1"/><a href="javascript:alert(1)"><circle r="1"/></a></svg>`;

    it('are removed by default', () => {
      const svg = run(dirty);
      expect(svg).not.toContain('script');
      expect(svg).not.toContain('onclick');
      expect(svg).not.toContain('javascript');
      expect(svg).toContain('<circle');
    });

    it('stay when the option is off', () => {
      expect(run(dirty, { removeScripts: false })).toContain('onclick');
    });
  });

  describe('numbers', () => {
    it('rounds path data and numeric attributes to the precision', () => {
      const svg = run(`<svg ${NS} viewBox="0 0 10 10"><path d="M1.23456 2.34567L3.45678 4.56789"/><circle cx="1.23456" cy="2px" r="0.5"/></svg>`, { precision: 2 });
      expect(svg).toContain('d="M1.23 2.35L3.46 4.57"');
      expect(svg).toContain('cx="1.23"');
      expect(svg).toContain('cy="2"');
      expect(svg).toContain('r=".5"');
    });

    it('keeps the original path data when it cannot be read', () => {
      expect(run(`<svg ${NS}><path d="M 1 2 hello"/></svg>`)).toContain('d="M 1 2 hello"');
    });

    it('rounds numbers inside transforms', () => {
      expect(run(`<svg ${NS}><g transform="translate(10.12345, 20) rotate(45.6789)"><rect width="1" height="1"/></g></svg>`, { precision: 1 }))
        .toContain('transform="translate(10.1, 20) rotate(45.7)"');
    });
  });

  describe('default attributes', () => {
    it('removes a default that no parent overrides', () => {
      const svg = run(`<svg ${NS}><path d="M0 0" opacity="1" fill-rule="nonzero" stroke-linecap="butt"/></svg>`);
      expect(svg).not.toContain('opacity');
      expect(svg).not.toContain('fill-rule');
      expect(svg).not.toContain('stroke-linecap');
    });

    it('keeps a default that overrides an inherited value', () => {
      const svg = run(`<svg ${NS}><g fill-opacity="0.5"><path d="M0 0" fill-opacity="1"/></g></svg>`);
      expect(svg).toContain('fill-opacity="1"');
      expect(svg).toContain('fill-opacity=".5"');
    });

    it('is skipped when the file has a style sheet', () => {
      expect(run(`<svg ${NS}><style>.a{fill-opacity:.5}</style><path class="a" d="M0 0" fill-opacity="1"/></svg>`)).toContain('fill-opacity="1"');
    });

    it('stays when the option is off', () => {
      expect(run(`<svg ${NS}><path d="M0 0" opacity="1"/></svg>`, { removeDefaults: false })).toContain('opacity="1"');
    });
  });

  describe('empty elements', () => {
    it('removes nested empty groups, empty paths and keeps elements with an id', () => {
      const svg = run(`<svg ${NS}><g><g></g></g><defs id="keep"></defs><path d=""/><rect width="1" height="1"/></svg>`);
      expect(svg).not.toContain('<g');
      expect(svg).not.toContain('<path');
      expect(svg).toContain('id="keep"');
      expect(svg).toContain('<rect');
    });
  });

  describe('ids', () => {
    const svg = `<svg ${NS}><defs><linearGradient id="a"/></defs><rect id="b" fill="url(#a)" width="1" height="1"/><use id="c" href="#b"/><text id="d" aria-labelledby="e">x</text><title id="e">t</title></svg>`;

    it('stay by default', () => {
      expect(run(svg)).toContain('id="d"');
    });

    it('are removed only when nothing refers to them', () => {
      const result = run(svg, { removeUnusedIds: true });
      expect(result).toContain('id="a"');
      expect(result).toContain('id="b"');
      expect(result).toContain('id="e"');
      expect(result).not.toContain('id="c"');
      expect(result).not.toContain('id="d"');
    });

    it('stay when a style sheet selects them', () => {
      expect(run(`<svg ${NS}><style>#x{fill:red}</style><rect id="x" width="1" height="1"/></svg>`, { removeUnusedIds: true })).toContain('id="x"');
    });
  });

  describe('title and description', () => {
    const svg = `<svg ${NS}><title>Logo</title><desc>A logo</desc><rect width="1" height="1"/></svg>`;

    it('stay by default because they name the image for screen readers', () => {
      expect(run(svg)).toContain('<title>Logo</title>');
    });

    it('can be removed', () => {
      const result = run(svg, { removeTitle: true });
      expect(result).not.toContain('title');
      expect(result).not.toContain('desc');
    });
  });

  describe('size', () => {
    it('adds a viewBox from width and height but not for percentages', () => {
      expect(run(`<svg ${NS} width="48" height="32"><rect width="1" height="1"/></svg>`)).toContain('viewBox="0 0 48 32"');
      expect(run(`<svg ${NS} width="100%" height="100%"><rect width="1" height="1"/></svg>`)).not.toContain('viewBox');
    });

    it('removes width and height when asked and there is a viewBox', () => {
      const svg = run(`<svg ${NS} width="24" height="24" viewBox="0 0 24 24"><rect width="1" height="1"/></svg>`, { removeSize: true });
      expect(svg).not.toContain('width="24"');
      expect(svg).toContain('viewBox="0 0 24 24"');
    });

    it('does not remove the size without a viewBox to scale from', () => {
      expect(run(`<svg ${NS} width="24" height="24"><rect width="1" height="1"/></svg>`, { removeSize: true, addViewBox: false })).toContain('width="24"');
    });
  });

  describe('text', () => {
    it('keeps the spaces inside text and drops the whitespace between elements', () => {
      const svg = run(`<svg ${NS}>\n  <text x="0" y="1">Hello   world</text>\n  <rect width="1" height="1"/>\n</svg>`);
      expect(svg).toContain('>Hello   world</text><rect');
    });
  });

  describe('shortenColor', () => {
    it('shortens hex and rgb() colors', () => {
      expect(shortenColor('#FFCC00')).toBe('#fc0');
      expect(shortenColor('#112233')).toBe('#123');
      expect(shortenColor('#123456')).toBe('#123456');
      expect(shortenColor('#ABC')).toBe('#abc');
      expect(shortenColor('rgb(255, 204, 0)')).toBe('#fc0');
      expect(shortenColor('rgb(1, 2, 3)')).toBe('#010203');
    });

    it('leaves anything else alone', () => {
      expect(shortenColor('red')).toBe('red');
      expect(shortenColor('url(#a)')).toBe('url(#a)');
      expect(shortenColor('rgb(300, 0, 0)')).toBe('rgb(300, 0, 0)');
      expect(shortenColor('currentColor')).toBe('currentColor');
    });
  });
});
