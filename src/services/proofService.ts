import type { Verified } from './repoCheck'

export interface Project { title: string; url: string; did: string; verified?: Verified }
export interface Proof { testedAt?: string; project?: Project }
export type Level = 'missing' | 'claimed' | 'linked' | 'tested' | 'proven'

/** How well a skill is backed up. `claimed` means it is on the resume, added by hand or marked as learned. `linked` is a link nobody checked. */
export const levelOf = (claimed: boolean, proof?: Proof): Level =>
  proof?.project?.verified ? 'proven' : proof?.testedAt ? 'tested' : proof?.project ? 'linked' : claimed ? 'claimed' : 'missing'

/** Tested, linked or proven, so there is something behind the claim. */
export const backed = (proof?: Proof) => !!(proof?.project || proof?.testedAt)

/** A web address that is safe to show as a link, or null. */
export function webAddress(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

export const resumeBullet = (p: Project) => `${p.did.trim().replace(/[.\s]+$/, '')} (${p.title.trim()}: ${p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')})`
