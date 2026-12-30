export type Answers=Record<string,string>;
export type Field={id:string;label:string;options?:string[];type?:'time'|'number'|'multi';hint?:string;when?:[string,string];optional?:boolean;max?:number;min?:number;integer?:boolean};
const text=(id:string,label:string,hint?:string):Field=>({id,label,hint});
const number=(id:string,label:string,max:number,min=0,integer=false):Field=>({id,label,type:'number',max,min,integer});
const choice=(id:string,label:string,...options:string[]):Field=>({id,label,options});
const yesNo=(id:string,label:string)=>choice(id,label,'Yes','No');
const frequency=(id:string,label:string)=>choice(id,label,'No','Occasionally','Frequently');
const other=(id:string,label:string):Field=>({...text(id+'Details',label),when:[id,'Other']});
export const sections:{title:string;fields:Field[]}[]=[
  {title:'Personal details',fields:[
    text('name','Full name'),number('age','Age',120,1,true),text('gender','Gender','Or enter “Prefer not to say”'),
    number('height','Height (cm)',350,1),number('weight','Current weight (kg)',999,1),number('target','Target weight (kg)',999,1),
    text('occupation','Occupation'),text('hours','Work or college timings'),
    choice('activity','Daily activity level','Sedentary (mostly sitting)','Moderately active','Highly active')
  ]},
  {title:'Health & medical history',fields:[
    text('conditions','Existing medical conditions','Thyroid, diabetes, PCOS, blood pressure, cholesterol or none'),
    {...choice('digestion','Digestive issues','Acidity','Bloating','Constipation','Gas','None','Other'),type:'multi'},other('digestion','Other digestive issues'),
    text('allergies','Food allergies or intolerances','Milk, peanuts, gluten, seafood or none'),
    text('medication','Medications or supplements','Include names and dosages, or enter none')
  ]},
  {title:'Daily lifestyle',fields:[
    {id:'wake',label:'Usual wake-up time',type:'time'},{id:'bed',label:'Usual bedtime',type:'time'},
    number('sleep','Average hours of sleep per night',24),number('water','Daily water intake (litres)',100),
    frequency('alcohol','Do you drink alcohol?'),frequency('smoke','Do you smoke?')
  ]},
  {title:'Workout & physical activity',fields:[
    yesNo('routine','Do you follow a workout routine?'),choice('place','Where do you work out?','Gym','Home','Outdoor','Not currently working out'),
    number('days','Exercise days per week',7,0,true),text('training','Type of training','Strength training, cardio, sports, yoga or none'),
    number('walking','Daily cardio or walking (minutes)',1440),{...number('steps','Average daily steps (optional)',999999,0,true),optional:true}
  ]},
  {title:'Food preferences',fields:[
    choice('diet','Dietary preference','Vegetarian','Eggetarian','Non-vegetarian','Vegan'),
    text('likes','Foods you enjoy and want included'),text('dislikes','Foods to avoid'),text('restrictions','Dietary restrictions','Cultural, religious, personal or none'),
    choice('meals','Preferred meals per day','2 meals','3 meals','4 meals','5 meals')
  ]},
  {title:'Current eating habits',fields:[
    ...['Breakfast','Lunch','Dinner'].map(meal=>text(meal,meal+' · time and usual food')),
    text('snacks','Snacks between meals'),text('coffee','Tea or coffee consumption'),
    yesNo('cravings','Do you experience late-night cravings?'),{...text('crave','What do you usually crave?'),when:['cravings','Yes']}
  ]},
  {title:'Goals & motivation',fields:[
    choice('timeline','Target timeline','1 month','3 months','6 months','Long-term'),
    choice('challenge','Biggest challenge','Consistency','Food cravings','Portion control','Lack of time','Weekend eating','Lack of motivation','Other'),
    other('challenge','Describe your challenge'),text('motivation','What motivates you to achieve your goal?')
  ]},
  {title:'Diet plan preferences',fields:[
    choice('structure','How would you like your plan structured?','Same meals every day · simple and repetitive','3–4 rotating meal options · more variety','Separate weekday and weekend plans · more flexibility')
  ]},
  {title:'Cooking & food budget',fields:[
    choice('cook','Do you prepare your meals?','Yes','No','Partially'),yesNo('kitchen','Daily kitchen access?'),
    choice('budget','Monthly food budget','Low','Moderate','Flexible'),
    {...choice('equipment','Kitchen equipment available','Air fryer','Microwave','Oven','Mixer/blender','Food weighing scale','Other','None'),type:'multi'},
    other('equipment','Other kitchen equipment')
  ]},
  {title:'Measurements & progress photos',fields:[
    number('waist','Current waist measurement',999,1),choice('unit','Waist unit','cm','inches')
  ]}
];
export const photos={front:'Front body photo',side:'Side body photo',scale:'Weight scale photo'};
export const visible=(field:Field,a:Answers)=>!field.when||a[field.when[0]]?.split(', ').includes(field.when[1]);
export function validateSection(index:number,a:Answers){
  for(const f of sections[index].fields){
    if(!visible(f,a)) continue;
    const v=a[f.id]?.trim();
    if(!v&&f.optional) continue;
    const error='Check “'+f.label+'” to continue.';
    if(!v||v.length>600) return error;
    if(f.type==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return error;
    if(f.type==='number'&&(!/^\d+(\.\d{1,2})?$/.test(v)||+v<f.min!||+v>f.max!||(f.integer&&!Number.isInteger(+v))))return error;
    if(f.options){
      const list=f.type==='multi'?v.split(', '):[v];
      if(list.some(x=>!f.options!.includes(x))||new Set(list).size!==list.length||(list.includes('None')&&list.length>1)) return error;
    }
  }
  return '';
}

export function paidSakethBooking(row:Record<string,unknown>){
  const coach=row.coach_id??(row.package_id==='saketh-consultation'?'saketh':'akash');
  return coach==='saketh' && (row.status==='confirmed'||row.status==='attended') &&
    typeof row.razorpay_payment_id==='string' && Boolean(row.razorpay_payment_id.trim()) &&
    Number(row.deposit_amount)>0 && row.refund_status!=='refunded';
}
