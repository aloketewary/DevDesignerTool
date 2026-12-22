export interface Triad {
  r: boolean;
  w: boolean;
  x: boolean;
}

export interface Mode {
  owner: Triad;
  group: Triad;
  other: Triad;
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
}

export type ModeClass = 'owner' | 'group' | 'other';

const triad = (value: number): Triad => ({ r: (value & 4) !== 0, w: (value & 2) !== 0, x: (value & 1) !== 0 });
const digit = (t: Triad): number => (t.r ? 4 : 0) + (t.w ? 2 : 0) + (t.x ? 1 : 0);

export function modeFromNumber(value: number): Mode {
  return {
    owner: triad((value >> 6) & 7),
    group: triad((value >> 3) & 7),
    other: triad(value & 7),
    setuid: (value & 0o4000) !== 0,
    setgid: (value & 0o2000) !== 0,
    sticky: (value & 0o1000) !== 0,
  };
}

export function modeToNumber(mode: Mode): number {
  return (
    (mode.setuid ? 0o4000 : 0) +
    (mode.setgid ? 0o2000 : 0) +
    (mode.sticky ? 0o1000 : 0) +
    digit(mode.owner) * 64 +
    digit(mode.group) * 8 +
    digit(mode.other)
  );
}

/** `755`, or `4755` when a special bit is set. */
export function formatOctal(mode: Mode): string {
  const value = modeToNumber(mode);
  return value > 0o777 ? value.toString(8).padStart(4, '0') : value.toString(8).padStart(3, '0');
}

/** The nine-letter form shown by `ls -l`, such as `rwxr-xr-x`. Special bits turn the x slot into s, S, t or T. */
export function formatSymbolic(mode: Mode): string {
  const part = (t: Triad, special: boolean, on: string, off: string): string =>
    `${t.r ? 'r' : '-'}${t.w ? 'w' : '-'}${special ? (t.x ? on : off) : t.x ? 'x' : '-'}`;
  return part(mode.owner, mode.setuid, 's', 'S') + part(mode.group, mode.setgid, 's', 'S') + part(mode.other, mode.sticky, 't', 'T');
}

function fromLetters(text: string): Mode {
  const letters = text.length === 10 ? text.slice(1) : text;
  const read = (slice: string, specialOn: string, specialOff: string): [Triad, boolean] => {
    const [r, w, x] = slice.split('');
    if (!['r', '-'].includes(r) || !['w', '-'].includes(w) || !['x', '-', specialOn, specialOff].includes(x)) {
      throw new Error(`"${slice}" is not a valid permission set.`);
    }
    return [{ r: r === 'r', w: w === 'w', x: x === 'x' || x === specialOn }, x === specialOn || x === specialOff];
  };
  const [owner, setuid] = read(letters.slice(0, 3), 's', 'S');
  const [group, setgid] = read(letters.slice(3, 6), 's', 'S');
  const [other, sticky] = read(letters.slice(6, 9), 't', 'T');
  return { owner, group, other, setuid, setgid, sticky };
}

/**
 * Reads a file mode written as octal (`755`, `0644`, `4755`) or as the letters `ls -l` shows (`rwxr-xr-x`, or
 * `-rwxr-xr-x` with the file type). Throws an Error that says what is wrong.
 */
export function parseMode(text: string): Mode {
  const value = text.trim();
  if (!value) {
    throw new Error('Enter a mode such as 755 or rwxr-xr-x.');
  }
  if (/^[0-7]+$/.test(value)) {
    if (value.length > 4) {
      throw new Error('An octal mode has 3 or 4 digits.');
    }
    return modeFromNumber(parseInt(value, 8));
  }
  if (/^[-dlcbps]?[-rwxsStT]{9}$/.test(value) && (value.length === 9 || value.length === 10)) {
    return fromLetters(value);
  }
  throw new Error('Use octal digits such as 755, or nine letters such as rwxr-xr-x.');
}

const words = (t: Triad): string => {
  const list = [t.r ? 'read' : '', t.w ? 'write' : '', t.x ? 'execute' : ''].filter(Boolean);
  return list.length ? list.join(', ') : 'no access';
};

/** Octal, letters, the command, the umask that gives this mode, and what each class may do. */
export function describeMode(mode: Mode): string {
  const octal = formatOctal(mode);
  const umask = (~modeToNumber(mode) & 0o777).toString(8).padStart(3, '0');
  const special = [mode.setuid ? 'setuid' : '', mode.setgid ? 'setgid' : '', mode.sticky ? 'sticky' : ''].filter(Boolean);
  return [
    `Octal:     ${octal}`,
    `Letters:   ${formatSymbolic(mode)}`,
    `Command:   chmod ${octal} file`,
    `Umask:     ${umask} (new directories get this mode)`,
    '',
    `Owner:     ${words(mode.owner)}`,
    `Group:     ${words(mode.group)}`,
    `Others:    ${words(mode.other)}`,
    ...(special.length ? [`Special:   ${special.join(', ')}`] : []),
  ].join('\n');
}
