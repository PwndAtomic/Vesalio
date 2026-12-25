// On a 3D-model atlas page: the terms of the matching Anatomy Standard page (Latin, with the Dutch name when the app knows it).
import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import { loadAS, norm } from './asData';

export function ASTerms({ s, lang }: { s: { latin: string }; lang: Lang }) {
  const [terms, setTerms] = useState<{ la: string; en: string }[]>([]);
  const [title, setTitle] = useState('');
  useEffect(() => {
    let alive = true;
    void loadAS().then((d) => {
      if (!alive || !d) return;
      const n = norm(s.latin);
      const page = d.pages.find((p) => norm(p.id.split('/').pop()?.replace(/-/g, ' ') ?? '') === n) ?? d.pages.find((p) => p.terms.some((t) => norm(t.la) === n));
      if (page) { setTerms(page.terms.slice(0, 80)); setTitle(page.title); } else setTerms([]);
    });
    return () => { alive = false; };
  }, [s.latin]);
  if (terms.length === 0) return null;
  return (
    <section className="atlas-terms">
      <h3>{lang === 'nl' ? 'Termen uit Anatomy Standard' : 'Terms from Anatomy Standard'} <small>({title})</small></h3>
      <ol>{terms.map((t) => <li key={t.la}><span className="as-term"><strong lang="la">{t.la}</strong>{t.en && <span>{t.en}</span>}</span></li>)}</ol>
    </section>
  );
}
