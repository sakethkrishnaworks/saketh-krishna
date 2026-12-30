export const DEFAULT_DIET_PLANS = [
  {id:'custom-diet-plan',title:'Custom Diet Plan',price:3999,period:'plan',
    description:'Choose a focus with Saketh: lean bulk, cutting, fat loss, PCOD-friendly or acne-friendly meals.',
    imageKey:'dietPlansHeroBg',goal:'custom',dietType:'any'},
  {id:'student-budget',title:'Student Diet Plan',price:2999,period:'plan',
    description:'Budget-friendly meals that fit your classes, hostel routine and cooking facilities.',
    imageKey:'mealPrepJars',goal:'student',dietType:'any'}
] as const;

export const foodServices = [
  {id:'meal-prep',title:'Meal Prep Masterclass',price:3999,description:'Learn to plan, cook and portion meals for the week.'},
  {id:'recipes',title:'Recipe Development',price:3999,description:'Custom recipes for one diet plan.'},
  {id:'restaurant',title:'Restaurant Recipe Development',price:10000,description:'Discuss your menu and scope with Saketh for a final quote.'}
] as const;
