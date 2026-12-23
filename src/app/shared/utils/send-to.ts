import type { Detection } from './detect-input';
import { ToolBase, toolIds } from './tool-nav';

/** Where a tool's output can go next. `fits` ones were recognised in the output, `others` are every other tool. */
export interface SendTarget {
  /** The page of the tool, such as `/json/format`. */
  readonly path: string;
  /** Translation key of the tool's name. */
  readonly labelKey: string;
  /** The section the tool is in, for a quiet label next to its name. */
  readonly base: ToolBase;
  /** Hand over this text instead of the output (a token without its `Bearer ` prefix). */
  readonly text?: string;
  readonly direction?: 'decode';
  readonly queryParams?: Readonly<Record<string, string>>;
}

export interface SendTargets {
  readonly fits: SendTarget[];
  readonly others: SendTarget[];
}

/** Tools whose output is a result of a user's text, so it makes sense to feed on. UUID ignores its input. */
const SENDABLE_BASES: readonly ToolBase[] = ['text', 'json'];
const NO_INPUT = new Set(['/text/uuid']);

function baseOf(path: string): ToolBase {
  return path.split('/').filter(Boolean)[0] as ToolBase;
}

/**
 * The tools an output can be sent to. The ones the output looks made for come first, as `fits`. The rest of the
 * Text and JSON tools follow as `others`, in menu order, so any tool can be chained to any other. The tool the
 * output came from is left out of both.
 */
export function sendTargets(detections: readonly Detection[], currentPath: string): SendTargets {
  const fits = detections
    .filter(item => item.path !== currentPath)
    .map<SendTarget>(item => ({
      path: item.path,
      labelKey: item.labelKey,
      base: baseOf(item.path),
      text: item.text,
      direction: item.direction,
      queryParams: item.queryParams,
    }));
  const taken = new Set([currentPath, ...fits.map(item => item.path), ...NO_INPUT]);
  const others = SENDABLE_BASES
    .flatMap(base => toolIds(base).map(id => ({ base, path: `/${base}/${id}`, labelKey: `TEXT.TOOL.${id}` })))
    .filter(item => !taken.has(item.path));
  return { fits, others };
}
