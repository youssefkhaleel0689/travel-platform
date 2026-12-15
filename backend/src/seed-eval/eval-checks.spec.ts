import {
  assertEvalDatabase,
  databaseNameOf,
  messageOf,
  readEvaluationDate,
  requirePassword,
} from './eval-checks';

describe('seed:eval checks', () => {
  it.each([
    ['mongodb://localhost:27017/safarny_eval', 'safarny_eval'],
    ['mongodb+srv://u:p@c.example.net/safarny_eval?w=majority', 'safarny_eval'],
    ['mongodb://a:1,b:2/travel?replicaSet=rs', 'travel'],
    ['mongodb+srv://u:p@c.example.net/?appName=safarny_eval', null],
    ['mongodb+srv://u:p@c.example.net', null],
  ])('reads the database name of %s', (uri, name) => {
    expect(databaseNameOf(uri)).toBe(name);
  });

  it('accepts only the evaluation database', () => {
    expect(() => assertEvalDatabase('safarny_eval')).not.toThrow();
    for (const name of ['safarny', 'safarny_eval2', 'SAFARNY_EVAL', '', null]) {
      expect(() => assertEvalDatabase(name)).toThrow('Refused');
    }
  });

  it('refuses a missing, unreal or past evaluation date', () => {
    expect(() => readEvaluationDate([])).toThrow('Give the evaluation date');
    expect(() => readEvaluationDate(['2099-02-30'])).toThrow('not a real date');
    expect(() => readEvaluationDate(['2020-01-01'])).toThrow('in the past');
    expect(readEvaluationDate(['--x', '2099-01-01'])).toBe('2099-01-01');
  });

  it('refuses a missing or weak password without repeating it', () => {
    expect(() => requirePassword(undefined)).toThrow('is not set');
    expect(() => requirePassword('zq')).toThrow(/^(?!.*zq).*$/s);
  });

  it('blanks out keys and database URIs in error messages', () => {
    expect(
      messageOf(new Error('Bad key sk_test_abc*12 at mongodb://u:p@h/db')),
    ).toBe('Bad key [key] at [database URI]');
  });
});
