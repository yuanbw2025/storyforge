import type source from './locales/zh-CN.json'

export type PluralCategory = Intl.LDMLPluralRule
export type PluralMessage = { $plural: { other: string } & Partial<Record<PluralCategory, string>> }
export type MessageParams = Readonly<Record<string, string | number>>

type Localized<T> = T extends string ? string
  : T extends { $plural: object } ? PluralMessage
  : { [K in keyof T]: Localized<T[K]> }

type LeafKeys<T> = {
  [K in keyof T & string]: T[K] extends string | { $plural: object } ? K
    : `${K}.${LeafKeys<T[K]>}`
}[keyof T & string]

export type MessageCatalog = Localized<typeof source>
export type MessageKey = LeafKeys<typeof source>
