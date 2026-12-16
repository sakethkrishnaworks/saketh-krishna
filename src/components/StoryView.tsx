'use client';
import { ActiveTab } from '../types';
import CoachesSection from './CoachesSection';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';

export default function StoryView({ onNavigate }: { onNavigate: (tab: ActiveTab) => void }) {
  const { content } = useSiteContent();
  const copy = content.pages.Story;
  return <div className="coaching-public">
    <section className="coaching-section coaching-page-hero"><p className="coaching-eyebrow">{content.story.eyebrow}</p><h1>{content.story.titleLine1}<br /><span>{content.story.titleLine2}</span></h1><p className="coaching-copy">{content.story.intro}</p></section>
    <CoachesSection />
    <section className="coaching-benefits"><div className="coaching-section coaching-story-grid"><SmartImage src={content.global.storyImage} alt="Saketh Krishna" /><div><p className="coaching-eyebrow">{copy.ourPhilosophy}</p><h2>{copy.unlockYour}<br />{copy.potential}</h2><p className="coaching-copy">{copy.foundedBySakethKrishnaFit}</p><p className="coaching-copy">{copy.weStartWithYourGoal}</p><button className="coaching-button" onClick={() => { onNavigate('training'); window.scrollTo(0, 0); }}>{copy.findYourStartingPoint}</button></div></div></section>
  </div>;
}
