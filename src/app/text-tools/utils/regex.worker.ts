/// <reference lib="webworker" />
import { RegexRequest, runRegex } from './regex-run';

addEventListener('message', ({ data }: MessageEvent<{ id: number; request: RegexRequest }>) => {
  postMessage({ id: data.id, response: runRegex(data.request) });
});
