/** Parts of the address: /path/react gives ['path', 'react']. */
export const addressParts = () => location.pathname.split('/').slice(1)

/** Calls back on every change of page, also with the browser's back and forward buttons. */
export const onNavigate = (listen: () => void) => {
  window.addEventListener('popstate', listen)
  return () => window.removeEventListener('popstate', listen)
}

export function navigate(to: string) {
  if (to === location.pathname) return
  history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate')) // pushState does not announce itself
}

/** Opens links to our own pages without reloading the app. New-tab clicks, downloads and other sites are left to the browser. */
export function followLinks() {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = e.target instanceof Element ? e.target.closest('a') : null
    const href = link?.getAttribute('href')
    if (!link || !href || !/^\/(?!\/)/.test(href) || link.target || link.hasAttribute('download')) return
    e.preventDefault()
    navigate(href)
  }
  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}

/** Pages used to live at /#careers. Moves such an old link to /careers. */
export function upgradeOldLink() {
  if (location.pathname === '/' && /^#[a-z]/.test(location.hash)) history.replaceState(null, '', `/${location.hash.slice(1)}`)
}
