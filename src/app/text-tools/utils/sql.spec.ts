import { DEFAULT_SQL, formatSql } from './sql';

const fmt = (sql: string, options: Partial<typeof DEFAULT_SQL> = {}): string => formatSql(sql, { ...DEFAULT_SQL, ...options });

describe('formatSql', () => {
  it('puts each clause on its own line and each selected column on its own line', () => {
    expect(fmt('select id, name from users where active = 1 order by name')).toBe(
      ['SELECT', '  id,', '  name', 'FROM users', 'WHERE active = 1', 'ORDER BY', '  name'].join('\n')
    );
  });

  it('puts AND and OR on their own indented lines', () => {
    expect(fmt('select * from t where a = 1 and b = 2 or c = 3')).toBe(
      ['SELECT', '  *', 'FROM t', 'WHERE a = 1', '  AND b = 2', '  OR c = 3'].join('\n')
    );
  });

  it('keeps BETWEEN ... AND on one line', () => {
    expect(fmt('select 1 from t where a between 1 and 5 and b = 2')).toBe(
      ['SELECT', '  1', 'FROM t', 'WHERE a BETWEEN 1 AND 5', '  AND b = 2'].join('\n')
    );
  });

  it('writes joins as clauses, with ON on the same line', () => {
    expect(fmt('select a.id from a left join b on a.id = b.a_id and b.x = 1 inner join c on c.id = b.c_id')).toBe(
      ['SELECT', '  a.id', 'FROM a', 'LEFT JOIN b ON a.id = b.a_id', '  AND b.x = 1', 'INNER JOIN c ON c.id = b.c_id'].join('\n')
    );
  });

  it('keeps function calls and IN lists inline', () => {
    expect(fmt('select count(*), max(price) from t where id in (1, 2, 3)')).toBe(
      ['SELECT', '  count(*),', '  max(price)', 'FROM t', 'WHERE id IN (1, 2, 3)'].join('\n')
    );
  });

  it('indents a subquery inside brackets', () => {
    expect(fmt('select * from (select id from t where x = 1) as s where s.id > 5')).toBe(
      ['SELECT', '  *', 'FROM (', '  SELECT', '    id', '  FROM t', '  WHERE x = 1', ') AS s', 'WHERE s.id > 5'].join('\n')
    );
  });

  it('indents a subquery in a WHERE condition', () => {
    expect(fmt('select a from t where b in (select b from u)')).toBe(
      ['SELECT', '  a', 'FROM t', 'WHERE b IN (', '  SELECT', '    b', '  FROM u', ')'].join('\n')
    );
  });

  it('lays out CASE expressions', () => {
    expect(fmt("select case when a = 1 then 'x' else 'y' end as v from t")).toBe(
      ['SELECT', "  CASE", "    WHEN a = 1 THEN 'x'", "    ELSE 'y'", '  END AS v', 'FROM t'].join('\n')
    );
  });

  it('formats INSERT and UPDATE', () => {
    expect(fmt("insert into t (a, b) values (1, 'x')")).toBe(['INSERT INTO t (a, b)', "VALUES (1, 'x')"].join('\n'));
    expect(fmt('update t set a = 1, b = 2 where id = 3')).toBe(['UPDATE t', 'SET', '  a = 1,', '  b = 2', 'WHERE id = 3'].join('\n'));
  });

  it('keeps DISTINCT on the SELECT line', () => {
    expect(fmt('select distinct a, b from t')).toBe(['SELECT DISTINCT', '  a,', '  b', 'FROM t'].join('\n'));
  });

  it('leaves strings, quoted names and comments as written', () => {
    expect(fmt(`select "Select", 'from  where', \`x y\` from t -- trailing note`)).toBe(
      ['SELECT', `  "Select",`, `  'from  where',`, '  `x y`', 'FROM t -- trailing note'].join('\n')
    );
    expect(fmt("select 'it''s' from t")).toContain("'it''s'");
  });

  it('writes a sign next to its number, and splits an operator from a sign', () => {
    expect(fmt('select a from t where x > -1 and y=-2')).toBe(['SELECT', '  a', 'FROM t', 'WHERE x > -1', '  AND y = -2'].join('\n'));
  });

  it('separates statements with a blank line', () => {
    expect(fmt('select 1; select 2')).toBe(['SELECT', '  1;', '', 'SELECT', '  2'].join('\n'));
  });

  it('keeps the case of keywords when asked, and uses four-space indents', () => {
    expect(fmt('select a from t', { uppercase: false, indent: 4 })).toBe(['select', '    a', 'from t'].join('\n'));
  });

  it('keeps casts and dotted names tight', () => {
    expect(fmt('select a::int, s.t.c from s.t')).toBe(['SELECT', '  a::int,', '  s.t.c', 'FROM s.t'].join('\n'));
  });

  it('compacts to one line without comments', () => {
    expect(fmt('select  a,\n b -- note\nfrom t /* x */ where a = 1', { mode: 'compact' })).toBe('SELECT a, b FROM t WHERE a = 1');
  });

  it('returns an empty string for empty input', () => {
    expect(fmt('   ')).toBe('');
  });
});
