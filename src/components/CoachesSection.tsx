import { COACHES } from '../lib/coachingContent';

export default function CoachesSection() {
  return (
    <section id="meet-coaches" className="coaching-section scroll-mt-24">
      <div className="coaching-section-heading">
        <div><p className="coaching-eyebrow">Two disciplines. One direction.</p><h2>Meet your coaches.</h2></div>
        <p>Training and nutrition work better together. Get a clear plan on both sides of the equation.</p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {COACHES.map((coach) => (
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
