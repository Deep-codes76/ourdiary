'use client';

import { useDiary } from '@/store/DiaryContext';
import { useLocalState } from '@/lib/local-store';
import { WorldJourney } from '@/components/world/WorldJourney';
import { ToyTrainJourney } from './ToyTrainJourney';
import { TrainFront, Map as MapIcon } from 'lucide-react';

type JourneyView = 'world' | '2d';

export function JourneyModes() {
  const { data } = useDiary();
  // 'world' is the default only for someone who has never picked a view;
  // a couple who chose 2D keeps it. The 3D view was removed, so anyone who
  // last picked it lands on the world instead.
  const [stored, setView] = useLocalState<string>(`journey-view:${data.couple.id}`, 'world');
  const view: JourneyView = stored === '2d' ? '2d' : 'world';

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <div
          role="radiogroup"
          aria-label="Journey view"
          className="inline-flex p-1 rounded-full bg-surface border border-line shadow-xs"
        >
          {(
            [
              { id: 'world', label: 'World', Icon: TrainFront },
              { id: '2d', label: '2D', Icon: MapIcon },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              role="radio"
              aria-checked={view === id}
              onClick={() => setView(id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors ${
                view === id ? 'bg-primary text-on-primary shadow-cta' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === 'world' ? <WorldJourney /> : <ToyTrainJourney />}
    </div>
  );
}
