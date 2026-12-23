import { shellSplit } from '../../text-tools/utils/curl';

export interface ComposeResult {
  /** The docker-compose.yml text. */
  readonly yaml: string;
  /** The service name used in it. */
  readonly service: string;
  /** Things that changed meaning, were dropped, or need a decision from the reader. */
  readonly notes: string[];
}

/** Written on one line as `["a", "b"]`. */
class Flow {
  constructor(readonly items: readonly (string | number)[]) {}
}

/** A map written out as YAML. Its values are strings, numbers, booleans, null, `Flow`, arrays or more maps. */
type YamlMap = Record<string, unknown>;

export const DOCKER_SAMPLE = `docker run -d \\
  --name web \\
  -p 8080:80 \\
  -v ./html:/usr/share/nginx/html:ro \\
  -v web-cache:/var/cache/nginx \\
  -e NGINX_HOST=example.com \\
  --restart unless-stopped \\
  --network backend \\
  nginx:1.27-alpine`;

const SHORT: Readonly<Record<string, { readonly long: string; readonly value: boolean }>> = {
  d: { long: 'detach', value: false },
  i: { long: 'interactive', value: false },
  t: { long: 'tty', value: false },
  P: { long: 'publish-all', value: false },
  q: { long: 'quiet', value: false },
  p: { long: 'publish', value: true },
  v: { long: 'volume', value: true },
  e: { long: 'env', value: true },
  l: { long: 'label', value: true },
  w: { long: 'workdir', value: true },
  u: { long: 'user', value: true },
  h: { long: 'hostname', value: true },
  m: { long: 'memory', value: true },
  c: { long: 'cpu-shares', value: true },
  a: { long: 'attach', value: true },
};

/** Options that take a value. The ones with no Compose key are still listed so the image is found correctly. */
const WITH_VALUE = new Set([
  'name', 'publish', 'expose', 'volume', 'mount', 'tmpfs', 'env', 'env-file', 'label', 'restart', 'network', 'net', 'link', 'workdir', 'user', 'entrypoint',
  'hostname', 'domainname', 'cap-add', 'cap-drop', 'security-opt', 'device', 'dns', 'dns-search', 'add-host', 'memory', 'memory-swap', 'memory-reservation',
  'cpus', 'cpu-shares', 'cpuset-cpus', 'shm-size', 'pids-limit', 'ulimit', 'log-driver', 'log-opt', 'health-cmd', 'health-interval', 'health-timeout',
  'health-retries', 'health-start-period', 'platform', 'pull', 'stop-signal', 'stop-timeout', 'ipc', 'pid', 'uts', 'userns', 'runtime', 'gpus', 'sysctl',
  'group-add', 'mac-address', 'oom-score-adj',
  'attach', 'annotation', 'blkio-weight', 'blkio-weight-device', 'cgroup-parent', 'cgroupns', 'cidfile', 'cpu-period', 'cpu-quota', 'cpu-rt-period',
  'cpu-rt-runtime', 'detach-keys', 'device-cgroup-rule', 'device-read-bps', 'device-read-iops', 'device-write-bps', 'device-write-iops', 'dns-option',
  'dns-opt', 'health-start-interval', 'ip', 'ip6', 'isolation', 'kernel-memory', 'label-file', 'link-local-ip', 'memory-swappiness', 'network-alias',
  'storage-opt', 'volume-driver', 'volumes-from', 'use-api-socket',
]);

const FLAGS = new Set([
  'detach', 'interactive', 'tty', 'publish-all', 'quiet', 'rm', 'init', 'privileged', 'read-only', 'no-healthcheck', 'oom-kill-disable', 'sig-proxy',
  'disable-content-trust',
]);

/** Options that have no Compose key. They are dropped with a note. */
const NOT_CONVERTED = new Set([
  'attach', 'annotation', 'blkio-weight', 'blkio-weight-device', 'cgroup-parent', 'cgroupns', 'cidfile', 'cpu-period', 'cpu-quota', 'cpu-rt-period',
  'cpu-rt-runtime', 'detach-keys', 'device-cgroup-rule', 'device-read-bps', 'device-read-iops', 'device-write-bps', 'device-write-iops', 'dns-option',
  'dns-opt', 'health-start-interval', 'ip', 'ip6', 'isolation', 'kernel-memory', 'label-file', 'link-local-ip', 'memory-swappiness', 'network-alias',
  'storage-opt', 'volume-driver', 'volumes-from', 'use-api-socket', 'publish-all',
]);

/** Options that do nothing in a Compose file, so they are dropped without a note. */
const SILENT = new Set(['attach', 'quiet', 'sig-proxy', 'disable-content-trust']);

/** The order keys are written in, so the file reads like a docker run line. Anything else follows. */
const KEY_ORDER = [
  'image', 'container_name', 'hostname', 'domainname', 'user', 'working_dir', 'platform', 'pull_policy', 'entrypoint', 'command', 'restart', 'init',
  'privileged', 'read_only', 'stdin_open', 'tty', 'ports', 'expose', 'volumes', 'tmpfs', 'environment', 'env_file', 'labels', 'networks', 'network_mode',
  'links', 'extra_hosts', 'dns', 'dns_search', 'cap_add', 'cap_drop', 'security_opt', 'devices', 'group_add', 'sysctls', 'ulimits', 'shm_size', 'mem_limit',
  'memswap_limit', 'mem_reservation', 'cpus', 'cpu_shares', 'cpuset', 'pids_limit', 'oom_score_adj', 'oom_kill_disable', 'healthcheck', 'logging',
  'stop_signal', 'stop_grace_period', 'ipc', 'pid', 'uts', 'userns_mode', 'runtime', 'mac_address', 'deploy',
];

const RESERVED = /^(true|false|yes|no|on|off|y|n|null|~)$/i;

function quoteIfNeeded(text: string): string {
  const plain = /^[A-Za-z_./~][A-Za-z0-9_./:@=,+%-]*$/.test(text) || /^\d+(\.\d+)?[A-Za-z]{1,2}$/.test(text);
  return plain && !RESERVED.test(text) && !text.endsWith(':') ? text : JSON.stringify(text);
}

function scalar(value: string | number | boolean | null): string {
  if (value === null) {
    return '';
  }
  return typeof value === 'string' ? quoteIfNeeded(value) : String(value);
}

function flow(value: Flow): string {
  return `[${value.items.map(item => (typeof item === 'number' ? String(item) : JSON.stringify(item))).join(', ')}]`;
}

function key(name: string): string {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(name) ? name : JSON.stringify(name);
}

function emit(value: YamlMap, indent: number): string[] {
  const pad = ' '.repeat(indent);
  const lines: string[] = [];
  for (const [name, item] of Object.entries(value)) {
    if (item instanceof Flow) {
      lines.push(`${pad}${key(name)}: ${flow(item)}`);
    } else if (Array.isArray(item)) {
      lines.push(`${pad}${key(name)}:`);
      for (const entry of item) {
        if (entry !== null && typeof entry === 'object' && !(entry instanceof Flow) && !Array.isArray(entry)) {
          const inner = emit(entry as YamlMap, indent + 4);
          lines.push(`${pad}  - ${inner[0].trimStart()}`, ...inner.slice(1));
        } else {
          lines.push(`${pad}  - ${entry instanceof Flow ? flow(entry) : scalar(entry as string | number | boolean | null)}`);
        }
      }
    } else if (item !== null && typeof item === 'object') {
      if (Object.keys(item).length === 0) {
        lines.push(`${pad}${key(name)}: {}`);
      } else {
        lines.push(`${pad}${key(name)}:`, ...emit(item as YamlMap, indent + 2));
      }
    } else {
      lines.push(`${pad}${key(name)}:${item === null ? '' : ` ${scalar(item as string | number | boolean)}`}`);
    }
  }
  return lines;
}

const PWD = /^(\$\(pwd\)|`pwd`|\$\{PWD\}|\$PWD)(?=[/:]|$)/;
const WINDOWS_DRIVE = /^[A-Za-z]:[\\/]/;

function toNumber(text: string): string | number {
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : text;
}

function serviceNameOf(image: string): string {
  const withoutDigest = image.split('@')[0];
  const last = withoutDigest.split('/').pop() ?? withoutDigest;
  const name = last.split(':')[0].toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return name || 'app';
}

function mountToVolume(spec: string, notes: string[]): { entry: string | null; tmpfs: string | null } {
  const fields = new Map<string, string>();
  for (const part of spec.split(',')) {
    const [name, ...rest] = part.split('=');
    fields.set(name.trim(), rest.join('=').trim());
  }
  const type = fields.get('type') || 'volume';
  const source = fields.get('source') ?? fields.get('src') ?? '';
  const target = fields.get('target') ?? fields.get('destination') ?? fields.get('dst') ?? '';
  const readonly = fields.has('readonly') || fields.has('ro');
  const known = new Set(['type', 'source', 'src', 'target', 'destination', 'dst', 'readonly', 'ro']);
  if ([...fields.keys()].some(name => !known.has(name))) {
    notes.push(`Extra --mount options in "${spec}" were dropped. Use the long volume syntax in Compose if you need them.`);
  }
  if (!target) {
    notes.push(`The --mount "${spec}" has no target and was skipped.`);
    return { entry: null, tmpfs: null };
  }
  if (type === 'tmpfs') {
    return { entry: null, tmpfs: target };
  }
  if (!source) {
    return { entry: target, tmpfs: null };
  }
  return { entry: `${source}:${target}${readonly ? ':ro' : ''}`, tmpfs: null };
}

/**
 * Turns a `docker run` command into a docker-compose.yml with one service. Throws an Error when there is no image.
 * Options with no Compose key are listed in `notes` instead of being dropped without a word.
 */
export function dockerRunToCompose(command: string): ComposeResult {
  const text = command.trim();
  if (!text) {
    throw new Error('Paste a docker run command.');
  }
  const words = shellSplit(text.replace(/^\$\s+/, '').replace(/[`^][ \t]*\r?\n/g, ' '));
  const head = (): string | undefined => words[0];
  if (head() === 'sudo') {
    words.shift();
  }
  if (head() === 'docker') {
    words.shift();
    if (head() === 'container') {
      words.shift();
    }
    if (head() !== 'run') {
      throw new Error('This is not a docker run command. It should start with docker run.');
    }
    words.shift();
  }

  const notes: string[] = [];
  const note = (message: string): void => {
    if (!notes.includes(message)) {
      notes.push(message);
    }
  };
  const options = new Map<string, string[]>();
  const add = (name: string, value: string): void => {
    options.set(name, [...(options.get(name) ?? []), value]);
  };
  let image = '';
  let args: string[] = [];

  for (let index = 0; index < words.length; index++) {
    const word = words[index];
    if (word === '--') {
      image = words[index + 1] ?? '';
      args = words.slice(index + 2);
      break;
    }
    if (word.startsWith('--')) {
      const eq = word.indexOf('=');
      const name = eq < 0 ? word.slice(2) : word.slice(2, eq);
      let value = eq < 0 ? undefined : word.slice(eq + 1);
      if (WITH_VALUE.has(name)) {
        if (value === undefined) {
          value = words[++index];
        }
        if (value === undefined) {
          throw new Error(`The option --${name} needs a value.`);
        }
        add(name, value);
      } else {
        if (!FLAGS.has(name)) {
          note(`The option --${name} is not known and was ignored. If it takes a value, that value may have been read as the image.`);
        }
        add(name, value ?? 'true');
      }
    } else if (word.startsWith('-') && word.length > 1) {
      for (let at = 1; at < word.length; at++) {
        const short = SHORT[word[at]];
        if (!short) {
          note(`The option -${word[at]} is not known and was ignored.`);
        } else if (short.value) {
          let value = word.slice(at + 1).replace(/^=/, '');
          if (!value) {
            value = words[++index];
          }
          if (value === undefined) {
            throw new Error(`The option -${word[at]} needs a value.`);
          }
          add(short.long, value);
          break;
        } else {
          add(short.long, 'true');
        }
      }
    } else {
      image = word;
      args = words.slice(index + 1);
      break;
    }
  }
  if (!image) {
    throw new Error('No image found. Put the image name after the options, as in: docker run -p 80:80 nginx');
  }

  const all = (name: string): string[] => options.get(name) ?? [];
  const last = (name: string): string | undefined => options.get(name)?.at(-1);
  const on = (name: string): boolean => last(name) !== undefined && last(name) !== 'false';
  const service: YamlMap = { image };
  const volumes: string[] = [];
  const tmpfs: string[] = [];
  const namedVolumes: string[] = [];
  const networks: string[] = [];
  let sawPwd = false;
  let sawSubstitution = false;
  let sawDollar = false;

  const EXPLAIN: Readonly<Record<string, string>> = {
    'publish-all': '-P (publish all exposed ports) has no Compose key. List the ports you need under ports.',
    'volumes-from': '--volumes-from is not in the current Compose spec. Share a named volume instead.',
    'network-alias': '--network-alias was not converted. Use the long form of networks, with aliases.',
  };
  for (const option of options.keys()) {
    if (NOT_CONVERTED.has(option) && !SILENT.has(option)) {
      note(EXPLAIN[option] ?? `--${option} has no Compose key and was not converted.`);
    }
  }

  const name = last('name');
  if (name) {
    service['container_name'] = name;
  }
  if (last('hostname')) {
    service['hostname'] = last('hostname')!;
  }
  if (last('domainname')) {
    service['domainname'] = last('domainname')!;
  }
  if (last('user')) {
    service['user'] = last('user')!;
  }
  if (last('workdir')) {
    service['working_dir'] = last('workdir')!;
  }
  if (last('platform')) {
    service['platform'] = last('platform')!;
  }
  const pull = last('pull');
  if (pull === 'missing' || pull === 'always' || pull === 'never') {
    service['pull_policy'] = pull;
  } else if (pull) {
    note(`--pull ${pull} has no matching pull_policy and was dropped.`);
  }
  if (last('entrypoint') !== undefined) {
    service['entrypoint'] = new Flow(last('entrypoint') === '' ? [] : [last('entrypoint')!]);
  }
  if (args.length) {
    service['command'] = new Flow(args);
  }
  if (last('restart')) {
    service['restart'] = last('restart')!;
  }
  if (on('init')) {
    service['init'] = true;
  }
  if (on('privileged')) {
    service['privileged'] = true;
  }
  if (on('read-only')) {
    service['read_only'] = true;
  }
  if (on('interactive')) {
    service['stdin_open'] = true;
  }
  if (on('tty')) {
    service['tty'] = true;
  }
  if (all('publish').length) {
    service['ports'] = all('publish');
  }
  if (all('expose').length) {
    service['expose'] = all('expose');
  }

  for (const spec of all('volume')) {
    const fixed = spec.replace(PWD, () => {
      sawPwd = true;
      return '.';
    });
    volumes.push(fixed);
    const source = fixed.includes(':') && !WINDOWS_DRIVE.test(fixed) ? fixed.split(':')[0] : '';
    if (/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(source) && !namedVolumes.includes(source)) {
      namedVolumes.push(source);
    }
  }
  for (const spec of all('mount')) {
    const { entry, tmpfs: path } = mountToVolume(spec, notes);
    if (entry) {
      volumes.push(entry);
      const source = entry.includes(':') ? entry.split(':')[0] : '';
      if (/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(source) && !namedVolumes.includes(source)) {
        namedVolumes.push(source);
      }
    }
    if (path) {
      tmpfs.push(path);
    }
  }
  tmpfs.push(...all('tmpfs'));
  if (volumes.length) {
    service['volumes'] = volumes;
  }
  if (tmpfs.length) {
    service['tmpfs'] = tmpfs;
  }
  if (all('env').length) {
    service['environment'] = all('env');
  }
  if (all('env-file').length) {
    service['env_file'] = all('env-file');
  }
  if (all('label').length) {
    service['labels'] = all('label');
  }

  const network = last('network') ?? last('net');
  if (network) {
    if (network === 'host' || network === 'none' || network.startsWith('container:')) {
      service['network_mode'] = network;
    } else if (network !== 'bridge' && network !== 'default') {
      networks.push(network);
      service['networks'] = [network];
    }
  }
  if (all('link').length) {
    service['links'] = all('link');
  }
  if (all('add-host').length) {
    service['extra_hosts'] = all('add-host');
  }
  if (all('dns').length) {
    service['dns'] = all('dns');
  }
  if (all('dns-search').length) {
    service['dns_search'] = all('dns-search');
  }
  if (all('cap-add').length) {
    service['cap_add'] = all('cap-add');
  }
  if (all('cap-drop').length) {
    service['cap_drop'] = all('cap-drop');
  }
  if (all('security-opt').length) {
    service['security_opt'] = all('security-opt');
  }
  if (all('device').length) {
    service['devices'] = all('device');
  }
  if (all('group-add').length) {
    service['group_add'] = all('group-add');
  }
  if (all('sysctl').length) {
    service['sysctls'] = all('sysctl');
  }
  if (all('ulimit').length) {
    const ulimits: YamlMap = {};
    for (const item of all('ulimit')) {
      const [limit, values = ''] = item.split('=');
      const [soft, hard] = values.split(':');
      ulimits[limit] = hard === undefined ? toNumber(soft) : { soft: toNumber(soft), hard: toNumber(hard) };
    }
    service['ulimits'] = ulimits;
  }
  if (last('shm-size')) {
    service['shm_size'] = last('shm-size')!;
  }
  if (last('memory')) {
    service['mem_limit'] = last('memory')!;
  }
  if (last('memory-swap')) {
    service['memswap_limit'] = last('memory-swap')!;
  }
  if (last('memory-reservation')) {
    service['mem_reservation'] = last('memory-reservation')!;
  }
  if (last('cpus')) {
    service['cpus'] = toNumber(last('cpus')!);
  }
  if (last('cpu-shares')) {
    service['cpu_shares'] = toNumber(last('cpu-shares')!);
  }
  if (last('cpuset-cpus')) {
    service['cpuset'] = last('cpuset-cpus')!;
  }
  if (last('pids-limit')) {
    service['pids_limit'] = toNumber(last('pids-limit')!);
  }
  if (last('oom-score-adj')) {
    service['oom_score_adj'] = toNumber(last('oom-score-adj')!);
  }
  if (on('oom-kill-disable')) {
    service['oom_kill_disable'] = true;
  }

  const health: YamlMap = {};
  if (last('health-cmd')) {
    health['test'] = new Flow(['CMD-SHELL', last('health-cmd')!]);
  }
  for (const [option, composeKey] of [['health-interval', 'interval'], ['health-timeout', 'timeout'], ['health-start-period', 'start_period']] as const) {
    if (last(option)) {
      health[composeKey] = last(option)!;
    }
  }
  if (last('health-retries')) {
    health['retries'] = toNumber(last('health-retries')!);
  }
  if (on('no-healthcheck')) {
    health['disable'] = true;
  }
  if (Object.keys(health).length) {
    service['healthcheck'] = health;
  }

  if (last('log-driver') || all('log-opt').length) {
    const logging: YamlMap = {};
    if (last('log-driver')) {
      logging['driver'] = last('log-driver')!;
    }
    if (all('log-opt').length) {
      const logOptions: YamlMap = {};
      for (const item of all('log-opt')) {
        const eq = item.indexOf('=');
        logOptions[eq < 0 ? item : item.slice(0, eq)] = eq < 0 ? '' : item.slice(eq + 1);
      }
      logging['options'] = logOptions;
    }
    service['logging'] = logging;
  }
  if (last('stop-signal')) {
    service['stop_signal'] = last('stop-signal')!;
  }
  if (last('stop-timeout')) {
    service['stop_grace_period'] = `${last('stop-timeout')}s`;
  }
  if (last('ipc')) {
    service['ipc'] = last('ipc')!;
  }
  if (last('pid')) {
    service['pid'] = last('pid')!;
  }
  if (last('uts')) {
    service['uts'] = last('uts')!;
  }
  if (last('userns')) {
    service['userns_mode'] = last('userns')!;
  }
  if (last('runtime')) {
    service['runtime'] = last('runtime')!;
  }
  if (last('mac-address')) {
    service['mac_address'] = last('mac-address')!;
  }
  const gpus = last('gpus');
  if (gpus) {
    if (gpus === 'all' || /^\d+$/.test(gpus)) {
      service['deploy'] = {
        resources: { reservations: { devices: [{ driver: 'nvidia', count: toNumber(gpus), capabilities: new Flow(['gpu']) }] } },
      };
    } else {
      note(`--gpus ${gpus} was not converted. Use deploy.resources.reservations.devices with device_ids.`);
    }
  }

  if (on('detach')) {
    note('The -d option is not part of the file. Start the service with docker compose up -d.');
  }
  if (on('rm')) {
    note('--rm has no Compose key. Use docker compose run --rm for a one-off container.');
  }
  for (const value of words) {
    if (PWD.test(value)) {
      continue;
    }
    if (/\$\(|`/.test(value)) {
      sawSubstitution = true;
    } else if (value.includes('$')) {
      sawDollar = true;
    }
  }
  if (sawPwd) {
    note('The current folder ($(pwd), $PWD) became ".", which Compose reads as the folder holding docker-compose.yml.');
  }
  if (sawSubstitution) {
    note('Command substitution such as $(...) does not work in Compose. Replace it with a fixed value or a ${VARIABLE}.');
  }
  if (sawDollar && !sawSubstitution) {
    note('Compose replaces $NAME and ${NAME} from your environment or a .env file. Write $$ where you need a literal dollar sign.');
  }
  if (networks.length) {
    note(`The network ${networks[0]} is assumed to exist already (external: true). Remove that line to let Compose create it.`);
  }

  const ordered: YamlMap = {};
  for (const name of KEY_ORDER) {
    if (name in service) {
      ordered[name] = service[name];
    }
  }
  for (const name of Object.keys(service)) {
    if (!(name in ordered)) {
      ordered[name] = service[name];
    }
  }

  const serviceName = serviceNameOf(name || image);
  const file: YamlMap = { services: { [serviceName]: ordered } };
  if (namedVolumes.length) {
    file['volumes'] = Object.fromEntries(namedVolumes.map(volume => [volume, null]));
  }
  if (networks.length) {
    file['networks'] = Object.fromEntries(networks.map(item => [item, { external: true }]));
  }
  return { yaml: `${emit(file, 0).join('\n')}\n`, service: serviceName, notes };
}
