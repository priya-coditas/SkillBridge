import data from '../data/challenges.json'

export type Difficulty = 'easy' | 'medium' | 'difficult'
export interface Question { text: string; options: string[]; answer: string; why: string; difficulty: Difficulty }

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'difficult']

const shuffle = <T,>(items: T[]) => {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** Questions for a skill, easiest first and shuffled within each level. In the data, the first option is the right one. */
export const challengeFor = (skill: string, only?: Difficulty): Question[] => {
  const levels = (data as Record<string, Record<Difficulty, string[][]>>)[skill]
  return DIFFICULTIES.filter((d) => levels && (!only || d === only)).flatMap((difficulty) =>
    shuffle(levels[difficulty]).map(([text, answer, second, third, why]) => ({ text, answer, why, difficulty, options: shuffle([answer, second, third]) })))
}

/** Right answers needed to pass: 80%, rounded up. */
export const passMark = (total: number) => Math.ceil((total * 8) / 10)
