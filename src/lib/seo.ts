import { SITE, COMPANY } from '../config/site';

export const breadcrumbLd = (items: { name: string; href: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: new URL(it.href, SITE.url).href })),
});

export const faqLd = (qa: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: qa.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

// ガイド記事の構造化データ（だれが・いつ書いたか）
export const articleLd = (a: { title: string; description: string; path: string; updated: string }) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: a.title,
  description: a.description,
  dateModified: a.updated,
  mainEntityOfPage: new URL(a.path, SITE.url).href,
  image: new URL('/img/kanazawa-city.jpg', SITE.url).href,
  author: { '@type': 'Organization', name: COMPANY.name, url: new URL('/company/', SITE.url).href },
  publisher: { '@type': 'Organization', name: COMPANY.name, logo: { '@type': 'ImageObject', url: new URL('/img/logo.png', SITE.url).href } },
});
