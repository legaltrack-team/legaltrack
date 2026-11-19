export type CatalogKind = 'PRIVATE_LAWYER' | 'FIRM'
export type CatalogSort = 'rating' | 'completed' | 'newest'

export interface CatalogEntry {
  id: string
  name: string
  kind: CatalogKind
  spheres: readonly string[]
  rating: number
  reviews: number
  completedCases: number
  since: number
  license: 'advocate' | 'legal-services'
  lawyersCount?: number
  consultation?: string
  description: string
  phone: string
  email: string
  address: string
  site: string
}

export const spheres = [
  'Гражданское',
  'Семейное',
  'Наследственное',
  'Уголовное',
  'Административное',
  'Трудовое',
  'Жилищное',
  'Хозяйственное',
] as const

export const pageSize = 6

export function sampleCatalog(): CatalogEntry[] {
  return [
    {
      id: 'l1',
      name: 'Иванов Иван',
      kind: 'PRIVATE_LAWYER',
      license: 'advocate',
      spheres: ['Наследственное', 'Семейное'],
      rating: 4.9,
      reviews: 12,
      completedCases: 8,
      since: 2016,
      consultation: 'Оформление документов',
      description: 'Веду наследственные и семейные дела. Помогаю собрать документы и разобраться в сроках.',
      phone: '+375 29 000-00-01',
      email: 'ivanov@example.com',
      address: 'Минск, по предварительной записи',
      site: 'https://example.com',
    },
    {
      id: 'f1',
      name: 'Контора Право',
      kind: 'FIRM',
      license: 'legal-services',
      lawyersCount: 4,
      spheres: ['Хозяйственное', 'Гражданское'],
      rating: 4.7,
      reviews: 20,
      completedCases: 15,
      since: 2012,
      description: 'Сопровождаем хозяйственные и гражданские споры для компаний и частных лиц.',
      phone: '+375 17 000-00-02',
      email: 'pravo@example.com',
      address: 'Минск, ул. Ленина, 1',
      site: 'https://pravo.example.com',
    },
    {
      id: 'l2',
      name: 'Петрова Анна',
      kind: 'PRIVATE_LAWYER',
      license: 'advocate',
      spheres: ['Наследственное', 'Жилищное'],
      rating: 4.2,
      reviews: 4,
      completedCases: 3,
      since: 2021,
      description: 'Занимаюсь наследством и жилищными спорами.',
      phone: '+375 29 000-00-03',
      email: 'petrova@example.com',
      address: 'Минск, по записи',
      site: 'https://example.com',
    },
    {
      id: 'l3',
      name: 'Сидоров Пётр',
      kind: 'PRIVATE_LAWYER',
      license: 'advocate',
      spheres: ['Уголовное'],
      rating: 3.8,
      reviews: 2,
      completedCases: 1,
      since: 2024,
      description: 'Защита по уголовным делам.',
      phone: '+375 29 000-00-04',
      email: 'sidorov@example.com',
      address: 'Минск, по записи',
      site: 'https://example.com',
    },
    {
      id: 'f2',
      name: 'Бюро Наследство',
      kind: 'FIRM',
      license: 'legal-services',
      lawyersCount: 6,
      spheres: ['Наследственное', 'Трудовое'],
      rating: 4.5,
      reviews: 9,
      completedCases: 11,
      since: 2018,
      description: 'Наследственные и трудовые дела.',
      phone: '+375 17 000-00-05',
      email: 'nasledstvo@example.com',
      address: 'Минск, ул. Советская, 10',
      site: 'https://example.com',
    },
    {
      id: 'l4',
      name: 'Козлова Мария',
      kind: 'PRIVATE_LAWYER',
      license: 'advocate',
      spheres: ['Гражданское', 'Наследственное'],
      rating: 5,
      reviews: 6,
      completedCases: 5,
      since: 2019,
      description: 'Гражданские и наследственные споры.',
      phone: '+375 29 000-00-06',
      email: 'kozlova@example.com',
      address: 'Минск, по записи',
      site: 'https://example.com',
    },
    {
      id: 'l5',
      name: 'Орлов Сергей',
      kind: 'PRIVATE_LAWYER',
      license: 'advocate',
      spheres: ['Административное'],
      rating: 4.1,
      reviews: 3,
      completedCases: 2,
      since: 2020,
      description: 'Административные дела и обжалование.',
      phone: '+375 29 000-00-07',
      email: 'orlov@example.com',
      address: 'Минск, по записи',
      site: 'https://example.com',
    },
    {
      id: 'f3',
      name: 'Контора Дом',
      kind: 'FIRM',
      license: 'legal-services',
      lawyersCount: 3,
      spheres: ['Жилищное'],
      rating: 4.4,
      reviews: 7,
      completedCases: 6,
      since: 2015,
      description: 'Жилищные споры и сделки с недвижимостью.',
      phone: '+375 17 000-00-08',
      email: 'dom@example.com',
      address: 'Минск, пр-т Независимости, 20',
      site: 'https://example.com',
    },
  ]
}

export function filterCatalog(
  items: readonly CatalogEntry[],
  query: string,
  kinds: readonly CatalogKind[],
  selectedSpheres: readonly string[],
  sort: CatalogSort,
): CatalogEntry[] {
  const needle = query.trim().toLocaleLowerCase('ru')
  const found = items.filter((item) => {
    const nameMatches = needle.length === 0 || item.name.toLocaleLowerCase('ru').includes(needle)
    const kindMatches = kinds.includes(item.kind)
    const sphereMatches =
      selectedSpheres.length === 0 || item.spheres.some((sphere) => selectedSpheres.includes(sphere))
    return nameMatches && kindMatches && sphereMatches
  })

  return [...found].sort((left, right) => {
    if (sort === 'completed') return right.completedCases - left.completedCases
    if (sort === 'newest') return right.since - left.since
    return right.rating - left.rating
  })
}

export function pageOf<T>(items: readonly T[], page: number): T[] {
  const start = (page - 1) * pageSize
  return items.slice(start, start + pageSize)
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

export function kindLabel(kind: CatalogKind): string {
  return kind === 'FIRM' ? 'Контора' : 'Частный юрист'
}

export function licenseBadge(license: CatalogEntry['license']): string {
  return license === 'advocate'
    ? 'Лицензия проверена · Адвокат'
    : 'Лицензия проверена · Юридические услуги'
}

export function reviewsLabel(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} отзыв`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} отзыва`
  return `${count} отзывов`
}

export function catalogExtra(item: CatalogEntry): string {
  if (item.kind === 'FIRM') return `Юристов: ${item.lawyersCount ?? 0}`
  return `Практикует с ${item.since}`
}

export function findCatalogEntry(id: string): CatalogEntry | undefined {
  return sampleCatalog().find((item) => item.id === id)
}

export function profileSubtitle(item: CatalogEntry): string {
  const parts = [kindLabel(item.kind)]
  if (item.consultation) parts.push(`Юридическая консультация: ${item.consultation}`)
  parts.push(item.kind === 'FIRM' ? `Юристов: ${item.lawyersCount ?? 0}` : `Практикует с ${item.since}`)
  return parts.join(' · ')
}

export function siteLabel(site: string): string {
  return site.replace(/^https?:\/\//, '')
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase()
}