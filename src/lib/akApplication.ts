import {planOffer, seasonalPrice, type Festival} from './promo';
export const defaultPrices = { strength1:'7999', pro3:'15999', elite6:'24999', premium3:'24999', premium6:'49000', registration:'299' };
export function prices(raw?: Partial<typeof defaultPrices>) {
  const result = {...defaultPrices};
  for (const key of Object.keys(result) as (keyof typeof result)[]) {
    const value = String(raw?.[key] ?? '').replace(/[₹,\s]/g,'');
    if (/^[1-9]\d{0,5}$/.test(value)) result[key] = value;
  }
  return result;
}
export const strengthListPrice = 10000;
export const plans = {
  strength1:['Strength & Conditioning · 1 month','A month of structured strength training and conditioning with Akash.'],
  pro3:['Pro · 3 months','One weekly check-in to discuss progress, challenges and questions.'],
  elite6:['Elite · 6 months','Two weekly check-ins for more frequent progress reviews and guidance.'],
  premium3:['Premium · 3 months','4–5 live one-on-one sessions per week with personalised coaching.'],
  premium6:['Premium · 6 months','4–5 live one-on-one sessions per week with personalised coaching.'],
};
export const fields = {
  name:'Full name', email:'Email address', phone:'Contact number', location:'Current location',
  height:'Height (cm)', weight:'Current weight (kg)', age:'Age',
};
export const questions = {
  experience:['Lifting experience','Beginner (0–12 months)','Intermediate (1–2 years)','Advanced (2+ years)'],
  occupation:['Occupation','Student','Working professional','Business owner / entrepreneur'],
  challenge:['Your biggest challenge','Workout structure and exercise technique','Training consistently without seeing results','Knowing what or how much to eat','Balancing fitness with work or night shifts','Discipline, accountability and motivation','A plateau in weight loss, muscle growth or strength'],
  goal:['Primary fitness goal','Weight loss','Body recomposition (fat loss and muscle gain)','Lean muscle gain','Healthy weight gain','Overall health and fitness','Body shape and aesthetics','PCOS/PCOD fitness management','Post-injury fitness and rehabilitation','Posture and core strength'],
  time:['Preferred time',...Array.from({length:8},(_,i)=>(i+2)+':00 PM')],
};
export function parseApplication(input:Record<string,unknown>, rates=defaultPrices) {
  const answers:Record<string,string> = {};
  for(const key of [...Object.keys(fields),...Object.keys(questions)]) {
    const value=input[key];
    if(typeof value!=='string'||!value.trim()||value.length>(key==='challenge'?300:150)) return null;
    answers[key]=value.trim();
  }
  for(const [key,options] of Object.entries(questions)) {
    const choices=key==='challenge'?answers[key].split(' · '):[answers[key]];
    if(choices.length>3||new Set(choices).size!==choices.length||choices.some(choice=>!options.slice(1).includes(choice))) return null;
  }
  const {email,phone,age,height,weight}=answers;
  if(!/^\S+@[^@\s]+\.\S+$/.test(email)||!/^\+?[\d ()-]+$/.test(phone)||!/^\d{7,15}$/.test(phone.replace(/\D/g,''))) return null;
  if(!/^\d{1,3}$/.test(age)||+age<1||+age>120||![height,weight].every(v=>/^\d{1,3}(\.\d{1,2})?$/.test(v)&&+v>0)) return null;
  const key=input.plan as keyof typeof plans;
  if(typeof key!=='string'||!Object.hasOwn(plans,key)||input.consent!=='yes') return null;
  return {answers,plan:plans[key][0],price:rates[key],fee:rates.registration,consent:true};
}
export type Registration = NonNullable<ReturnType<typeof parseApplication>> & {userId:string;orderId:string;paymentId:string;date:string};

export function applicationRates(raw: Partial<typeof defaultPrices> | undefined, festivals: Festival[], day?: string) {
  const rates = prices(raw);
  const offer = planOffer(festivals, day);
  for (const key of Object.keys(plans) as (keyof typeof plans)[]) {
    rates[key] = String(seasonalPrice(Number(rates[key]), offer).price);
  }
  return rates;
}
