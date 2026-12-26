import { describe, expect, it } from 'vitest'
import { CsvError, parseCsv, toCsv } from './csv'

describe('parseCsv', () => {
  it('splits records and fields', () => {
    expect(parseCsv('a,b\nc,d\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('accepts `\\r\\n`, `\\n` and `\\r` as line ends, also mixed', () => {
    expect(parseCsv('a,b\r\nc,d\ne,f\rg,h')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e', 'f'],
      ['g', 'h'],
    ])
  })

  it('needs no line end after the last record', () => {
    expect(parseCsv('a,b')).toEqual([['a', 'b']])
  })

  it('keeps empty fields', () => {
    expect(parseCsv('a,\n,b\n,\n')).toEqual([
      ['a', ''],
      ['', 'b'],
      ['', ''],
    ])
  })

  it('reads quoted fields with commas, line breaks and doubled quotes', () => {
    expect(parseCsv('"a, b","line 1\nline 2","say ""hi"""\n')).toEqual([
      ['a, b', 'line 1\nline 2', 'say "hi"'],
    ])
  })

  it('keeps an empty quoted field as a record', () => {
    expect(parseCsv('""\n')).toEqual([['']])
  })

  it('ignores a leading byte order mark', () => {
    expect(parseCsv('\uFEFFdomain,addiction\n')).toEqual([['domain', 'addiction']])
  })

  it('ignores lines without content', () => {
    expect(parseCsv('\n\na,b\n\r\n\nc,d\n\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('returns no records for empty text', () => {
    expect(parseCsv('')).toEqual([])
    expect(parseCsv('\n\n')).toEqual([])
  })

  it('treats a quote inside an unquoted field as a normal character', () => {
    expect(parseCsv('5" pipe,x')).toEqual([['5" pipe', 'x']])
  })

  it('throws a `CsvError` for a quote that is never closed', () => {
    expect(() => parseCsv('a,"open\nb,c')).toThrow(CsvError)
    expect(() => parseCsv('"')).toThrow('A quoted value is not closed.')
  })
})

describe('toCsv', () => {
  it('joins fields with commas and records with `\\r\\n`, ending with a line end', () => {
    expect(
      toCsv([
        ['domain', 'addiction'],
        ['youtube.com', 'Social Media'],
      ]),
    ).toBe('domain,addiction\r\nyoutube.com,Social Media\r\n')
  })

  it('quotes fields with commas, quotes, line breaks and edge spaces', () => {
    expect(toCsv([['a,b', 'say "hi"', 'x\ny', ' pad', 'pad ']])).toBe(
      '"a,b","say ""hi""","x\ny"," pad","pad "\r\n',
    )
  })

  it('writes empty fields as nothing', () => {
    expect(toCsv([['', 'x']])).toBe(',x\r\n')
  })

  it('can be read back by `parseCsv`', () => {
    const records = [
      ['domain', 'addiction'],
      ['a.com', 'Say "no", then go'],
      ['', 'Multi\nline'],
      ['b.com', ''],
    ]

    expect(parseCsv(toCsv(records))).toEqual(records)
  })
})
