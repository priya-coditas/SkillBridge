import { Component, type ReactNode } from 'react'
import { Button } from './ui'
import { Confirm } from './ui/Modal'

/** Shows a way out when a page cannot be drawn: a file missing after a new release, or saved data it cannot read. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; clearing: boolean }> {
  state = { failed: false, clearing: false }
  static getDerivedStateFromError() { return { failed: true } }

  clear = () => {
    try {
      localStorage.removeItem('la-career')
      sessionStorage.removeItem('la-doc-resume')
      sessionStorage.removeItem('la-doc-jd')
    } catch { /* storage is blocked, so there is nothing to clear */ }
    location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="mx-auto max-w-lg p-6">
        <h2 className="text-xl font-bold">This page could not be opened</h2>
        <p className="mt-2 text-sm text-muted">SkillBridge may have been updated, or the connection dropped. Reloading usually fixes it, and your saved progress is kept.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => location.reload()}>Reload</Button>
          <Button variant="ghost" onClick={() => this.setState({ clearing: true })}>Clear my saved data</Button>
        </div>
        {this.state.clearing && (
          <Confirm title="Clear your saved data?" action="Clear and reload" onConfirm={this.clear} onClose={() => this.setState({ clearing: false })}>
            Do this only if reloading does not help. It removes your resume results, job description, goal, learning progress, passed challenges and linked projects from this browser.
          </Confirm>
        )}
      </div>
    )
  }
}
