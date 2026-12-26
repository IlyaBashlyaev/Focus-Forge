import type { DataMessage } from '../../hooks/useDataTransfer'

interface DataPageProps {
  message: DataMessage | null
}

export function DataPage({ message }: DataPageProps) {
  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <p>
          <strong className="text-slate-800 dark:text-slate-100">Export</strong> saves your paused
          websites and your addictions as one CSV file. <strong className="text-slate-800 dark:text-slate-100">Import</strong>{' '}
          adds the content of such a file to what you have; nothing is removed or changed.
        </p>
        <p>
          The file has exactly two columns, <code>domain</code> and <code>addiction</code>. An
          addiction without a website has an empty <code>domain</code>. Websites are cleaned up as
          in "Pause Websites", so <code>https://www.youtube.com/watch</code> becomes{' '}
          <code>youtube.com</code>.
        </p>
      </section>

      {message && (
        <p
          role="status"
          className={`text-sm ${
            message.kind === 'success'
              ? 'text-green-700 dark:text-green-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
