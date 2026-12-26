/** Thrown by `parseCsv` for text that is not valid CSV. */
export class CsvError extends Error {}

/**
 * Parse CSV text into records of fields. Fields may be quoted (`"a, b"`), a quote inside
 * a quoted field is doubled (`""`), and records end with `\r\n`, `\n` or `\r`. A leading
 * byte order mark and lines without any content are ignored.
 */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '')
  const records: string[][] = []
  let record: string[] = []
  let field = ''
  let quoted = false // the current field was opened with a quote
  let inQuotes = false

  const endRecord = () => {
    record.push(field)
    const isBlankLine = record.length === 1 && record[0] === '' && !quoted
    if (!isBlankLine) records.push(record)
    record = []
    field = ''
    quoted = false
  }

  for (let i = 0; i < input.length; i++) {
    const char = input[i]

    if (inQuotes) {
      if (char !== '"') {
        field += char
      } else if (input[i + 1] === '"') {
        field += '"'
        i++
      } else {
        inQuotes = false
      }
    } else if (char === '"' && field === '' && !quoted) {
      inQuotes = true
      quoted = true
    } else if (char === ',') {
      record.push(field)
      field = ''
      quoted = false
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      endRecord()
    } else {
      field += char
    }
  }

  if (inQuotes) throw new CsvError('A quoted value is not closed.')
  if (field !== '' || record.length > 0 || quoted) endRecord()
  return records
}

function escapeField(value: string): string {
  return /[",\r\n]|^\s|\s$/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

/** The opposite of `parseCsv`: records end with `\r\n`, as RFC 4180 asks. */
export function toCsv(records: string[][]): string {
  return records.map((record) => record.map(escapeField).join(',')).join('\r\n') + '\r\n'
}
