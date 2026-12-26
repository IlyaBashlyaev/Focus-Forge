import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DataPage } from './DataPage'

describe('DataPage', () => {
  it('explains the file: two columns, empty domain for an addiction without website, merge', () => {
    render(<DataPage message={null} />)

    expect(screen.getByText(/adds the content of such a file to what you have/)).toBeInTheDocument()
    // Each column name is shown in code style; `domain` appears twice.
    expect(screen.getAllByText('domain', { selector: 'code' })).toHaveLength(2)
    expect(screen.getByText('addiction', { selector: 'code' })).toBeInTheDocument()
    expect(screen.getByText(/An addiction without a website has an empty/)).toBeInTheDocument()
  })

  it('shows no status without a message', () => {
    render(<DataPage message={null} />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows a success message as a status', () => {
    render(<DataPage message={{ kind: 'success', text: 'Imported 1 addiction and 2 websites.' }} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Imported 1 addiction and 2 websites.')
    expect(status).toHaveClass('text-green-700')
  })

  it('shows an error message in red', () => {
    render(<DataPage message={{ kind: 'error', text: 'The file is empty.' }} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('The file is empty.')
    expect(status).toHaveClass('text-red-600')
    expect(status).not.toHaveClass('text-green-700')
  })
})
