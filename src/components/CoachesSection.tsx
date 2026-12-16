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
        {coaches.map((coach) => (
          <article key={coach.name} className="coach-card">
            <p className="coaching-eyebrow">{coach.role}</p>
            <h3>{coach.name}<span>.</span></h3>
            <p className="coach-focus">{coach.focus}</p>
            <p className="coaching-copy">{coach.bio}</p>
            <ul>{coach.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </div>
    </section>
  );
}
