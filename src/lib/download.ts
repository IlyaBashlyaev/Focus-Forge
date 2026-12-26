/**
 * Offer `text` to the user as a file download. A byte order mark is put in front, so that
 * spreadsheet programs read the UTF-8 text (for example umlauts) correctly.
 */
export function downloadTextFile(filename: string, text: string, type = 'text/csv') {
  const blob = new Blob(['\uFEFF', text], { type: `${type};charset=utf-8` })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()

  // Not at once: the browser may still be reading the blob when `click()` returns.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
