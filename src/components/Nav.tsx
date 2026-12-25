import { useState } from 'react'
import { isExtension } from '../lib/env'
import type { Section } from '../types'

interface NavSection {
  id: Section
  label: string
  extensionOnly?: boolean
}

interface NavGroup {
  id: string
  label: string
  sections: NavSection[]
}

const GROUPS: NavGroup[] = [
  {
    id: 'focus',
    label: 'Focus',
    sections: [
      { id: 'timer', label: 'Focus Timer' },
      { id: 'addictions', label: 'Addictions' },
    ],
  },
  {
    id: 'tools',
    label: 'Tools',
    sections: [
      { id: 'pause', label: 'Pause Websites', extensionOnly: true },
      { id: 'videos', label: 'Useful Videos' },
    ],
  },
]

const IN_EXTENSION = isExtension()

// Pages that need the extension are not listed in a plain browser tab.
const VISIBLE_GROUPS = GROUPS.map((group) => ({
  ...group,
  sections: group.sections.filter((section) => !section.extensionOnly || IN_EXTENSION),
})).filter((group) => group.sections.length > 0)

interface NavProps {
  active: Section
  onChange: (section: Section) => void
}

export function Nav({ active, onChange }: NavProps) {
  const [lastInGroup, setLastInGroup] = useState<Record<string, Section>>({})

  const activeGroup =
    VISIBLE_GROUPS.find((group) => group.sections.some((section) => section.id === active)) ??
    VISIBLE_GROUPS[0]

  const select = (groupId: string, section: Section) => {
    setLastInGroup((current) => ({ ...current, [groupId]: section }))
    onChange(section)
  }

  return (
    <nav className="flex w-full flex-col items-center gap-3" aria-label="Sections">
      <div
        role="tablist"
        aria-label="Groups"
        className="flex w-full justify-center gap-6 border-b border-slate-200 dark:border-slate-700"
      >
        {VISIBLE_GROUPS.map((group) => {
          const isActive = group.id === activeGroup.id
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => select(group.id, lastInGroup[group.id] ?? group.sections[0].id)}
              className={`-mb-px border-b-2 px-1 pb-2 text-sm font-semibold transition ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {group.label}
            </button>
          )
        })}
      </div>

      {activeGroup.sections.length > 1 && (
        <div
          role="tablist"
          aria-label={activeGroup.label}
          className="flex gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-800"
        >
          {activeGroup.sections.map((section) => (
            <button
              key={section.id}
              type="button"
              role="tab"
              aria-selected={active === section.id}
              onClick={() => select(activeGroup.id, section.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                active === section.id
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-600 hover:bg-blue-50 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {section.label}
            </button>
          ))}
        </div>
      )}
    </nav>
  )
}
