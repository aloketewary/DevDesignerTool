import { DOCKER_SAMPLE, dockerRunToCompose } from './docker-run';

const yaml = (command: string) => dockerRunToCompose(command).yaml;
const notes = (command: string) => dockerRunToCompose(command).notes;

describe('dockerRunToCompose', () => {
  it('converts the sample with ports, volumes, a network and a restart policy', () => {
    const result = dockerRunToCompose(DOCKER_SAMPLE);
    expect(result.service).toBe('web');
    expect(result.yaml).toBe(`services:
  web:
    image: nginx:1.27-alpine
    container_name: web
    restart: unless-stopped
    ports:
      - "8080:80"
    volumes:
      - ./html:/usr/share/nginx/html:ro
      - web-cache:/var/cache/nginx
    environment:
      - NGINX_HOST=example.com
    networks:
      - backend
volumes:
  web-cache:
networks:
  backend:
    external: true
`);
    expect(result.notes).toEqual([
      'The -d option is not part of the file. Start the service with docker compose up -d.',
      'The network backend is assumed to exist already (external: true). Remove that line to let Compose create it.',
    ]);
  });

  it('names the service after the image when there is no --name, and reads -it', () => {
    const result = dockerRunToCompose('docker run -it --rm -p 5432:5432 -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16');
    expect(result.service).toBe('postgres');
    expect(result.yaml).toBe(`services:
  postgres:
    image: postgres:16
    stdin_open: true
    tty: true
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    environment:
      - POSTGRES_PASSWORD=secret
volumes:
  pgdata:
`);
    expect(result.notes).toEqual(['--rm has no Compose key. Use docker compose run --rm for a one-off container.']);
  });

  it('takes the service name from a registry path, and from --name when given', () => {
    expect(dockerRunToCompose('docker run ghcr.io/acme/api:v1').service).toBe('api');
    expect(dockerRunToCompose('docker run redis@sha256:abc').service).toBe('redis');
    expect(dockerRunToCompose('docker run --name "My App" nginx').service).toBe('my-app');
  });

  it('writes the command after the image as a list', () => {
    expect(yaml('docker run alpine sh -c "echo hi"')).toContain('    command: ["sh", "-c", "echo hi"]\n');
    expect(yaml('docker run alpine -x --flag')).toContain('    command: ["-x", "--flag"]\n');
  });

  it('writes the entrypoint, and an empty one as an empty list', () => {
    expect(yaml('docker run --entrypoint /entry.sh app')).toContain('    entrypoint: ["/entry.sh"]\n');
    expect(yaml('docker run --entrypoint "" app')).toContain('    entrypoint: []\n');
  });

  it('accepts every way of writing an option', () => {
    const expected = '    ports:\n      - "8080:80"\n';
    expect(yaml('docker run -p 8080:80 nginx')).toContain(expected);
    expect(yaml('docker run -p8080:80 nginx')).toContain(expected);
    expect(yaml('docker run --publish 8080:80 nginx')).toContain(expected);
    expect(yaml('docker run --publish=8080:80 nginx')).toContain(expected);
    expect(yaml('docker run -dp 8080:80 nginx')).toContain(expected);
    expect(yaml('docker run -eFOO=bar nginx')).toContain('      - FOO=bar\n');
  });

  it('ignores the docker prefix variants and a shell prompt', () => {
    for (const prefix of ['docker run', 'docker container run', 'sudo docker run', '$ docker run', '']) {
      expect(dockerRunToCompose(`${prefix} -p 80:80 nginx`).service).toBe('nginx');
    }
  });

  it('joins lines ended with a backslash, a backtick or a caret', () => {
    expect(yaml('docker run \\\n  -p 80:80 \\\n  nginx')).toContain('image: nginx');
    expect(yaml('docker run `\n  -p 80:80 `\n  nginx')).toContain('image: nginx');
    expect(yaml('docker run ^\n  -p 80:80 ^\n  nginx')).toContain('image: nginx');
  });

  it('keeps several values of a repeated option in order', () => {
    const result = yaml('docker run -e A=1 -e B -p 80:80 -p 443:443 -l team=web -l tier=front nginx');
    expect(result).toContain('    ports:\n      - "80:80"\n      - "443:443"\n');
    expect(result).toContain('    environment:\n      - A=1\n      - B\n');
    expect(result).toContain('    labels:\n      - team=web\n      - tier=front\n');
  });

  it('quotes what YAML would misread', () => {
    const result = yaml('docker run --restart no -e "GREETING=hello world" -p 127.0.0.1:80:80 -e "NOTE=a: b" -e "EMPTY=" nginx');
    expect(result).toContain('    restart: "no"\n');
    expect(result).toContain('      - "GREETING=hello world"\n');
    expect(result).toContain('      - "127.0.0.1:80:80"\n');
    expect(result).toContain('      - "NOTE=a: b"\n');
    expect(result).toContain('      - EMPTY=\n');
    expect(yaml('docker run --restart on-failure:3 nginx')).toContain('    restart: on-failure:3\n');
  });

  describe('volumes', () => {
    it('turns the current folder into a dot and says so', () => {
      const result = dockerRunToCompose('docker run -v $(pwd):/app -v "$PWD/data:/data" -v ${PWD}:/x -w /app node:20 npm test');
      expect(result.yaml).toBe(`services:
  node:
    image: node:20
    working_dir: /app
    command: ["npm", "test"]
    volumes:
      - .:/app
      - ./data:/data
      - .:/x
`);
      expect(result.notes).toEqual(['The current folder ($(pwd), $PWD) became ".", which Compose reads as the folder holding docker-compose.yml.']);
    });

    it('lists named volumes at the top, once, and not binds, anonymous volumes or drives', () => {
      const result = yaml('docker run -v data:/a -v data:/b -v /host:/c -v ./rel:/d -v /anon -v "C:\\Users\\me:/e" nginx');
      expect(result.match(/^volumes:\n {2}data:\n$/m)).not.toBeNull();
      expect(result.split('\nvolumes:\n')[1]).toBe('  data:\n');
      expect(result).toContain('      - /anon\n');
    });

    it('reads --mount for binds, named volumes and tmpfs', () => {
      const result = dockerRunToCompose('docker run --mount type=bind,source=/srv,target=/data,readonly --mount type=volume,source=db,target=/var/lib/db --mount type=tmpfs,target=/run --tmpfs /tmp nginx');
      expect(result.yaml).toContain('    volumes:\n      - /srv:/data:ro\n      - db:/var/lib/db\n    tmpfs:\n      - /run\n      - /tmp\n');
      expect(result.yaml).toContain('volumes:\n  db:\n');
    });

    it('says when --mount has options that were dropped or no target', () => {
      expect(notes('docker run --mount type=bind,source=/a,target=/b,bind-propagation=rshared nginx')[0]).toContain('Extra --mount options');
      expect(notes('docker run --mount type=bind,source=/a nginx')[0]).toContain('has no target');
    });
  });

  describe('networks', () => {
    it('uses network_mode for host, none and another container', () => {
      expect(yaml('docker run --network host nginx')).toContain('    network_mode: host\n');
      expect(yaml('docker run --net=none nginx')).toContain('    network_mode: none\n');
      expect(yaml('docker run --network container:db nginx')).toContain('    network_mode: container:db\n');
      expect(yaml('docker run --network host nginx')).not.toContain('networks:');
    });

    it('does nothing for the default bridge', () => {
      expect(yaml('docker run --network bridge nginx')).not.toContain('network');
    });
  });

  describe('other options', () => {
    it('writes resource limits and numbers as numbers', () => {
      const result = yaml('docker run --cpus 1.5 -m 512m --memory-swap 1g --shm-size 64m --pids-limit 100 --cpu-shares 512 nginx');
      expect(result).toContain('    shm_size: 64m\n    mem_limit: 512m\n    memswap_limit: 1g\n    cpus: 1.5\n    cpu_shares: 512\n    pids_limit: 100\n');
    });

    it('writes a health check', () => {
      const result = yaml('docker run --health-cmd "curl -f http://localhost/" --health-interval 30s --health-timeout 5s --health-retries 3 --health-start-period 10s nginx');
      expect(result).toContain('    healthcheck:\n      test: ["CMD-SHELL", "curl -f http://localhost/"]\n      interval: 30s\n      timeout: 5s\n      start_period: 10s\n      retries: 3\n');
      expect(yaml('docker run --no-healthcheck nginx')).toContain('    healthcheck:\n      disable: true\n');
    });

    it('writes ulimits as numbers or soft and hard limits', () => {
      expect(yaml('docker run --ulimit nofile=1024:2048 --ulimit nproc=65535 nginx')).toContain('    ulimits:\n      nofile:\n        soft: 1024\n        hard: 2048\n      nproc: 65535\n');
    });

    it('writes logging, stop settings and security options', () => {
      const result = yaml('docker run --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 --stop-signal SIGINT --stop-timeout 30 --cap-add NET_ADMIN --cap-drop ALL --security-opt no-new-privileges --privileged --read-only --init nginx');
      expect(result).toContain('    init: true\n    privileged: true\n    read_only: true\n');
      expect(result).toContain('    cap_add:\n      - NET_ADMIN\n    cap_drop:\n      - ALL\n    security_opt:\n      - no-new-privileges\n');
      expect(result).toContain('    logging:\n      driver: json-file\n      options:\n        max-size: 10m\n        max-file: "3"\n');
      expect(result).toContain('    stop_signal: SIGINT\n    stop_grace_period: 30s\n');
    });

    it('writes hosts, dns, devices and identity options', () => {
      const result = yaml('docker run -h box -u 1000:1000 --add-host a:1.2.3.4 --dns 1.1.1.1 --device /dev/ttyUSB0 --link db:database --pull always --platform linux/amd64 nginx');
      expect(result).toContain('    hostname: box\n    user: "1000:1000"\n    platform: linux/amd64\n    pull_policy: always\n');
      expect(result).toContain('    links:\n      - db:database\n    extra_hosts:\n      - a:1.2.3.4\n    dns:\n      - "1.1.1.1"\n    devices:\n      - /dev/ttyUSB0\n');
    });

    it('turns --gpus into a device reservation', () => {
      expect(yaml('docker run --gpus all nginx')).toContain(`    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: ["gpu"]
`);
      expect(yaml('docker run --gpus 2 nginx')).toContain('              count: 2\n');
      expect(notes('docker run --gpus device=0 nginx')).toEqual(['--gpus device=0 was not converted. Use deploy.resources.reservations.devices with device_ids.']);
    });

    it('treats a flag set to false as off', () => {
      expect(yaml('docker run --privileged=false --init=false nginx')).not.toContain('privileged');
    });
  });

  describe('notes', () => {
    it('explains options that have no Compose key', () => {
      expect(notes('docker run -P nginx')).toEqual(['-P (publish all exposed ports) has no Compose key. List the ports you need under ports.']);
      expect(notes('docker run --volumes-from data nginx')).toEqual(['--volumes-from is not in the current Compose spec. Share a named volume instead.']);
      expect(notes('docker run --network-alias web nginx')).toEqual(['--network-alias was not converted. Use the long form of networks, with aliases.']);
      expect(notes('docker run --ip 10.0.0.5 nginx')).toEqual(['--ip has no Compose key and was not converted.']);
    });

    it('does not mention options that have no effect in a file', () => {
      expect(notes('docker run -q --sig-proxy=false --attach stdout nginx')).toEqual([]);
    });

    it('says when an option is unknown, and that its value may have been read as the image', () => {
      expect(notes('docker run --whatever nginx')).toEqual(['The option --whatever is not known and was ignored. If it takes a value, that value may have been read as the image.']);
      expect(notes('docker run -Z nginx')[0]).toContain('The option -Z is not known');
    });

    it('warns about dollar signs and command substitution', () => {
      expect(notes("docker run -e 'TOKEN=$SECRET' nginx")).toEqual(['Compose replaces $NAME and ${NAME} from your environment or a .env file. Write $$ where you need a literal dollar sign.']);
      expect(notes('docker run -e "NOW=$(date)" nginx')).toEqual(['Command substitution such as $(...) does not work in Compose. Replace it with a fixed value or a ${VARIABLE}.']);
    });

    it('says when --pull has no matching policy', () => {
      expect(notes('docker run --pull weekly nginx')).toEqual(['--pull weekly has no matching pull_policy and was dropped.']);
    });
  });

  describe('errors', () => {
    it('asks for a command when empty', () => {
      expect(() => dockerRunToCompose('  ')).toThrowError('Paste a docker run command.');
    });

    it('rejects another docker command', () => {
      expect(() => dockerRunToCompose('docker ps -a')).toThrowError('This is not a docker run command. It should start with docker run.');
    });

    it('needs an image', () => {
      expect(() => dockerRunToCompose('docker run -p 80:80')).toThrowError(/No image found/);
      expect(() => dockerRunToCompose('docker run')).toThrowError(/No image found/);
    });

    it('needs a value after an option that takes one', () => {
      expect(() => dockerRunToCompose('docker run nginx --name')).not.toThrow();
      expect(() => dockerRunToCompose('docker run --name')).toThrowError('The option --name needs a value.');
      expect(() => dockerRunToCompose('docker run -p')).toThrowError('The option -p needs a value.');
    });
  });

  it('stops reading options at --', () => {
    expect(yaml('docker run -- --weird-image arg')).toContain('image: "--weird-image"\n');
  });

  it('keeps options after the image as part of the command', () => {
    const result = yaml('docker run nginx -p 80:80');
    expect(result).toContain('command: ["-p", "80:80"]');
    expect(result).not.toContain('ports');
  });
});
