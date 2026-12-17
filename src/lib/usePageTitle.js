import { useLayoutEffect } from 'react'

export function usePageTitle(title) {
  useLayoutEffect(() => {
    if (!title) return
    document.title = title + ' | LiftStreak'
    const announcer = document.getElementById('page-announcement')
    if (announcer) announcer.textContent = document.title
  }, [title])
}
