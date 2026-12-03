import { useEffect, useState } from 'react';
import { Cake, Sparkles } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import { api } from '../../lib/api';

type Item = {
  occasion?: string | null;
  filling?: string | null;
  decoration?: string | null;
  popularity: number;
};

export default function RecommendationsPage() {
  const [data, setData] = useState<{ basis: string; items: Item[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ basis: string; items: Item[] }>('/recommendations')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <AppShell
      title="Cake recommendations"
      subtitle="Rule-based suggestions from preferences and ordering patterns."
    >
      {error && <ErrorBanner message={error} />}
      {!data && !error ? (
        <LoadingState />
      ) : (
        <Panel title="Recommended combinations" description={data?.basis}>
          <div className="recommendation-grid">
            {data?.items.map((item, index) => {
              const occasionName = (item.occasion || 'celebration').replace('-', ' ');
              const fillingName = item.filling || 'vanilla';
              const decorationName = item.decoration || 'pearls';
              return (
                <article
                  className="recommendation-card"
                  key={`${item.occasion || 'item'}-${index}`}
                >
                  <span>
                    <Sparkles size={15} /> Match {index + 1}
                  </span>
                  <Cake size={34} />
                  <h3>{occasionName} cake</h3>
                  <p>
                    {fillingName} filling · {decorationName} decoration
                  </p>
                  <small>
                    {item.popularity
                      ? `${item.popularity} recorded order${item.popularity === 1 ? '' : 's'}`
                      : 'Predefined starter rule'}
                  </small>
                </article>
              );
            })}
          </div>
        </Panel>
      )}
    </AppShell>
  );
}
