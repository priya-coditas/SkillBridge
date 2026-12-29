import { Blob as NodeBlob, File as NodeFile } from 'node:buffer'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// Browser features that jsdom lacks. Its own Blob and File cannot be streamed, which reading Word files needs.
Object.assign(globalThis, { Blob: NodeBlob, File: NodeFile })

globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
} as unknown as typeof IntersectionObserver

window.matchMedia ??= ((media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof matchMedia
window.scrollTo = () => {}
Element.prototype.scrollIntoView = () => {}
HTMLCanvasElement.prototype.getContext = () => null // no WebGL, so pages show their version without 3D

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () {
  this.open = false
  this.dispatchEvent(new Event('close'))
}

// Tests must never reach the network. One that needs a reply stubs fetch itself.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => { throw new Error(`Unexpected request to ${url}`) }))
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})
