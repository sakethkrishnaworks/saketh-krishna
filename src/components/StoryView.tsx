'use client';
import { ActiveTab } from '../types';
import CoachesSection from './CoachesSection';
import { useSiteContent } from './SiteContentProvider';

export default function StoryView({ onNavigate }: { onNavigate: (tab: ActiveTab) => void }) {
  const { content } = useSiteContent();
  return <div className="coaching-public">
    <section className="coaching-section coaching-page-hero"><p className="coaching-eyebrow">{content.story.eyebrow}</p><h1>{content.story.titleLine1}<br /><span>{content.story.titleLine2}</span></h1><p className="coaching-copy">{content.story.intro}</p></section>
    <CoachesSection />
    <section className="coaching-benefits"><div className="coaching-section coaching-story-grid"><img src={content.global.storyImage} alt="Saketh Krishna" loading="lazy" /><div><p className="coaching-eyebrow">Our philosophy</p><h2>Train with direction.<br />Eat with confidence.</h2><p className="coaching-copy">Founded by Saketh Krishna, the platform brings his practical approach to nutrition, real food and meal preparation together with Akash’s structured training and performance coaching. Together, the focus is a routine that fits your life and gives you a clear way to measure progress.</p><p className="coaching-copy">We start with your goal, experience and schedule. Then we build consistent habits around training, food and recovery, making adjustments through regular check-ins.</p><button className="coaching-button" onClick={() => { onNavigate('training'); window.scrollTo(0, 0); }}>Find your starting point</button></div></div></section>
  </div>;
}
