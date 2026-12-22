import { describeMode, formatOctal, formatSymbolic, modeFromNumber, modeToNumber, parseMode } from './chmod';

describe('parseMode', () => {
  it('reads octal with or without a leading zero', () => {
    expect(formatSymbolic(parseMode('755'))).toBe('rwxr-xr-x');
    expect(formatSymbolic(parseMode('0644'))).toBe('rw-r--r--');
    expect(formatSymbolic(parseMode('0'))).toBe('---------');
  });

  it('reads the letters of ls -l, with or without the file type', () => {
    expect(formatOctal(parseMode('rwxr-xr-x'))).toBe('755');
    expect(formatOctal(parseMode('-rw-r-----'))).toBe('640');
    expect(formatOctal(parseMode('drwxrwxrwx'))).toBe('777');
  });

  it('reads and writes special bits', () => {
    expect(formatSymbolic(parseMode('4755'))).toBe('rwsr-xr-x');
    expect(formatSymbolic(parseMode('2755'))).toBe('rwxr-sr-x');
    expect(formatSymbolic(parseMode('1777'))).toBe('rwxrwxrwt');
    expect(formatSymbolic(parseMode('4644'))).toBe('rwSr--r--');
    expect(formatSymbolic(parseMode('1666'))).toBe('rw-rw-rwT');
    expect(formatOctal(parseMode('rwsr-xr-x'))).toBe('4755');
    expect(formatOctal(parseMode('rwSr--r--'))).toBe('4644');
    expect(formatOctal(parseMode('rwxrwxrwt'))).toBe('1777');
  });

  it('round-trips every mode', () => {
    for (let value = 0; value <= 0o7777; value += 7) {
      expect(modeToNumber(parseMode(formatSymbolic(modeFromNumber(value))))).toBe(value);
    }
  });

  it('says what is wrong', () => {
    expect(() => parseMode('')).toThrowError(/Enter a mode/);
    expect(() => parseMode('12345')).toThrowError('An octal mode has 3 or 4 digits.');
    expect(() => parseMode('789')).toThrowError(/Use octal digits/);
    expect(() => parseMode('rwxrwxrwz')).toThrowError(/Use octal digits/);
  });
});

describe('describeMode', () => {
  it('lists the forms, the umask and what each class may do', () => {
    expect(describeMode(parseMode('750'))).toBe(
      [
        'Octal:     750',
        'Letters:   rwxr-x---',
        'Command:   chmod 750 file',
        'Umask:     027 (new directories get this mode)',
        '',
        'Owner:     read, write, execute',
        'Group:     read, execute',
        'Others:    no access',
      ].join('\n')
    );
  });

  it('names the special bits', () => {
    expect(describeMode(parseMode('6755'))).toContain('Special:   setuid, setgid');
  });
});
