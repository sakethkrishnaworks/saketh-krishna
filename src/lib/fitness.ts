import {isCalendarDate} from './memberProgress';

export interface Exercise { day:number; title:string; details:string; video:string }
export interface Plan {
  mealPlan?:string;
  checkinInstructions?:string;
  emailReminder?:boolean;
  exercises:Exercise[];
  calories:number; protein:number; water:number;
  ends:string; remind:number; coach:string; note:string;
}
export const emptyPlan:Plan={exercises:[],calories:0,protein:0,water:0,ends:'',remind:7,coach:'',note:''};
export interface Food {date:string; meals:string; calories:number; protein:number; water:number}
export interface Post {attachment?:{name:string;size:number}; id:string; date:string; author:'Team'|'Member'; text:string; ticket:string; subject:string; status:string}
export interface Day {date:string; done:boolean; title:string}
export interface FitnessData {
  topic?:string; cursor?:string; incremental?:boolean;
  today:string; name:string; program:string; starts:string; active:boolean; plan:Plan;
  food:Food[]; days:Day[]; posts:Post[]; weights:{logged_on:string;weight_kg:number}[];
}
export const week=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export function daysLeft(end:string,today:string){return end ? Math.round((Date.parse(end)-Date.parse(today))/86400000) : null;}
export function validNumber(value:unknown,max:number){return typeof value==='number' && Number.isInteger(value) && value>=0 && value<=max;}
export function validText(value:unknown,max:number):value is string{return typeof value==='string' && value.length<=max;}
export function validVideo(url:string){
  if(!url) return true;
  try {
    const v=new URL(url);
    return v.protocol==='https:' && !v.username && !v.password && ['youtube.com','www.youtube.com','youtu.be','m.youtube.com','vimeo.com','www.vimeo.com','drive.google.com'].includes(v.hostname);
  } catch {return false;}
}
export function validPlan(p:Plan){
  return !!p && (p.mealPlan===undefined||validText(p.mealPlan,6000)) && (p.checkinInstructions===undefined||validText(p.checkinInstructions,1000)) && (p.emailReminder===undefined || typeof p.emailReminder==='boolean') && validNumber(p.calories,30000) && validNumber(p.protein,2000) && validNumber(p.water,30000)
    && validNumber(p.remind,90) && validText(p.coach,80) && validText(p.note,1000) && (!p.ends ? p.ends==='' : isCalendarDate(p.ends))
    && Array.isArray(p.exercises) && p.exercises.length<=60 && p.exercises.every(e=>e && validNumber(e.day,6)
      && validText(e.title,100) && e.title.trim() && validText(e.details,500) && validText(e.video,500) && validVideo(e.video));
}
export function monthlyStats(data:FitnessData){
  const weights=[...data.weights].sort((a,b)=>a.logged_on.localeCompare(b.logged_on));
  return {sessions:data.days.filter(d=>d.done).length,logged:data.food.length,
    avgCalories:data.food.length?Math.round(data.food.reduce((sum,f)=>sum+f.calories,0)/data.food.length):null,
    avgWater:data.food.length?Math.round(data.food.reduce((sum,f)=>sum+f.water,0)/data.food.length):null,
    change:weights.length>1?Number((weights.at(-1)!.weight_kg-weights[0].weight_kg).toFixed(2)):null,weights};
}
