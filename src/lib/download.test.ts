import { beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile } from './download'

let click: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:fake-url'),
    revokeObjectURL: vi.fn(),
  })
  click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

describe('downloadTextFile', () => {
  it('clicks a link with the file name that points to the blob', () => {
    let seen: { download: string; href: string | null } | undefined
    click.mockImplementation(function (this: HTMLAnchorElement) {
      seen = { download: this.download, href: this.getAttribute('href') }
    })

    downloadTextFile('data.csv', 'a,b')

    expect(click).toHaveBeenCalledTimes(1)
    expect(seen).toEqual({ download: 'data.csv', href: 'blob:fake-url' })
  })

  it('removes the link again', () => {
    downloadTextFile('data.csv', 'a,b')

    expect(document.querySelector('a[download]')).toBeNull()
  })

  it('writes a byte order mark and the text as UTF-8 CSV', async () => {
    downloadTextFile('data.csv', 'domain,addiction\r\n,Süß')

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob
    expect(blob.type).toBe('text/csv;charset=utf-8')

    // `blob.text()` would hide the byte order mark, so look at the bytes.
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(
      '\uFEFFdomain,addiction\r\n,Süß',
    )
  })

  it('accepts another file type', () => {
    downloadTextFile('a.txt', 'x', 'text/plain')

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob
    expect(blob.type).toBe('text/plain;charset=utf-8')
  })

  it('releases the blob after the download has started, not before', () => {
    vi.useFakeTimers()

    downloadTextFile('data.csv', 'a,b')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()

    vi.runAllTimers()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake-url')
  })
})
