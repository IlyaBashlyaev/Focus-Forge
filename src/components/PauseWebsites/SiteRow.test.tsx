import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Sortable } from '../../hooks/useSortable'
import { localDateKey } from '../../lib/host'
import { createSortable } from '../../test/sortable'
import type { Addiction, PauseSite, SiteStats } from '../../types'
import { SiteRow } from './SiteRow'

const ADDICTIONS: Addiction[] = [
  { id: 'social-media', name: 'Social Media' },
  { id: 'video-games', name: 'Video Games' },
]
const SITE: PauseSite = { id: 's1', hostname: 'youtube.com', addictionId: 'social-media' }

function setup(
  props: { site?: PauseSite; stats?: SiteStats; addictions?: Addiction[]; sortable?: Sortable } = {},
) {
  const onChangeAddiction = vi.fn()
  const onRemove = vi.fn()
  const sortable = props.sortable ?? createSortable()
  render(
    <ul>
      <SiteRow
        site={props.site ?? SITE}
        addictions={props.addictions ?? ADDICTIONS}
        stats={props.stats}
        sortable={sortable}
        index={1}
        count={3}
        onChangeAddiction={onChangeAddiction}
        onRemove={onRemove}
      />
    </ul>,
  )
  return { onChangeAddiction, onRemove, sortable }
}

const select = () => screen.getByRole('combobox', { name: 'Addiction for youtube.com' })

describe('SiteRow statistics', () => {
  it('shows zeros when there are no statistics', () => {
    setup()

    expect(screen.getByText('0 today, 0 all-time')).toBeInTheDocument()
  })

  it('shows today and all-time counts of the current day', () => {
    setup({ stats: { today: 3, allTime: 10, lastDate: localDateKey() } })

    expect(screen.getByText('3 today, 10 all-time')).toBeInTheDocument()
  })

  it('shows 0 today when the statistics are from an earlier day', () => {
    setup({ stats: { today: 3, allTime: 10, lastDate: '2000-01-01' } })

    expect(screen.getByText('0 today, 10 all-time')).toBeInTheDocument()
  })
})

describe('SiteRow addiction', () => {
  it('shows the hostname and the linked addiction', () => {
    setup()

    expect(screen.getByText('youtube.com')).toBeInTheDocument()
    expect(select()).toHaveValue('social-media')
  })

  it('shows "No addiction" when none is linked', () => {
    setup({ site: { ...SITE, addictionId: null } })

    expect(select()).toHaveValue('')
    expect(screen.getByRole('option', { name: 'No addiction' })).toBeInTheDocument()
  })

  it('treats a deleted addiction as "No addiction"', () => {
    setup({ site: { ...SITE, addictionId: 'deleted' } })

    expect(select()).toHaveValue('')
  })

  it('reports a new addiction with the id of the row', async () => {
    const { onChangeAddiction } = setup()

    await userEvent.selectOptions(select(), 'video-games')

    expect(onChangeAddiction).toHaveBeenCalledWith('s1', 'video-games')
  })

  it('reports `null` when "No addiction" is chosen', async () => {
    const { onChangeAddiction } = setup()

    await userEvent.selectOptions(select(), '')

    expect(onChangeAddiction).toHaveBeenCalledWith('s1', null)
  })
})

describe('SiteRow ordering', () => {
  it('has a handle named after the website', () => {
    setup()

    expect(screen.getByRole('button', { name: 'Reorder youtube.com' })).toBeInTheDocument()
  })

  it('moves one place up and down from the position `index` of `count` rows', async () => {
    const { sortable } = setup()

    screen.getByRole('button', { name: 'Reorder youtube.com' }).focus()
    await userEvent.keyboard('{ArrowUp}')
    await userEvent.keyboard('{ArrowDown}')

    expect(sortable.move).toHaveBeenNthCalledWith(1, 1, 0)
    expect(sortable.move).toHaveBeenNthCalledWith(2, 1, 2)
  })
})

describe('SiteRow removal', () => {
  it('reports the id of the row', async () => {
    const { onRemove } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Remove youtube.com' }))

    expect(onRemove).toHaveBeenCalledWith('s1')
  })
})
