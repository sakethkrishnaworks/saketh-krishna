const stages = ['Coach','Coaching','Time','Details','Payment','Confirmed'];

export default function ConsultationSteps({current}:{current:number}) {
  return <div className="consult-steps">
    <div className="flex justify-between gap-3 text-sm font-semibold">
      <span>Step {current} of {stages.length} · {stages[current-1]}</span>
      {current<stages.length && <span className="text-white/75">Next · {stages[current]}</span>}
    </div>
    <ol aria-label="Consultation progress">
      {stages.map((name,i)=><li key={name} data-filled={i<current} aria-current={i+1===current?'step':undefined}>
        <span className="sr-only">{name}</span>
      </li>)}
    </ol>
  </div>;
}
