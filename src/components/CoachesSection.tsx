import { Dumbbell, ArrowRight } from 'lucide-react';
import { useSiteContent } from './SiteContentProvider';


export default function CoachesSection() {
  const { content: site } = useSiteContent();
  const copy = site.pages.Coaches;
  const coaches = [copy.sakethProfile, copy.akashProfile].map(profile => {
    const [name, role, focus, bio, ...responsibilities] = profile.split('\n');
    return { name, role, focus, bio, responsibilities };
  });
  return (
    <section id="meet-coaches" className="coaching-section scroll-mt-24">
      <div className="coaching-section-heading">
        <div><p className="coaching-eyebrow">{copy.twoDisciplinesOneDirection}</p><h2>{copy.meetYourCoaches}</h2></div>
        <p>{copy.trainingAndNutritionWorkBetter}</p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {coaches.map((coach, index) => (
          <article key={coach.name} className="coach-card">
            <p className="coaching-eyebrow">{coach.role}</p>
            <h3>{coach.name}<span>.</span></h3>
            <p className="coach-focus">{coach.focus}</p>
            <p className="coaching-copy">{coach.bio}</p>
            <a className="coaching-button mt-5 gap-2" href={index===0 ? "/coaching?coach=saketh" : "/coaching?coach=akash"}>
              <Dumbbell size={19} aria-hidden /> {index===0 ? 'Train with Saketh' : 'Train with AK'} <ArrowRight size={17} aria-hidden />
            </a>
            <ul>{coach.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </div>
    </section>
  );
}
