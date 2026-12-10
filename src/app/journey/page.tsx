import type { Metadata } from 'next';
import { JourneyModes } from '@/features/journey/JourneyModes';

export const metadata: Metadata = {
  title: 'Memory Train Journey 🚂',
  description:
    'Travel along our whimsical winding railway through all our milestones and sweetest relationship memories.',
};

export default function JourneyPage() {
  return (
    <>
      <div className="space-y-6 animate-in fade-in duration-300">
        <JourneyModes />
      </div>
    </>
  );
}
