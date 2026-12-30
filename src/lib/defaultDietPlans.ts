export const DEFAULT_DIET_PLANS = [
  {
    id: 'fat-loss-veg',
    title: 'Fat Loss (Veg)',
    price: 1499,
    period: 'plan',
    description: 'Vegetarian fat-loss protocol with paneer, soya, and dal-first macro structures.',
    imageKey: 'beginnerFatLoss',
    badge: 'Veg',
    goal: 'fat-loss',
    dietType: 'veg'
  },
  {
    id: 'fat-loss-non-veg',
    title: 'Fat Loss (Non-Veg)',
    price: 1499,
    period: 'plan',
    description: 'Lean chicken, fish, and egg-based cutting plan with Indian kitchen staples.',
    imageKey: 'highProteinSteak',
    goal: 'fat-loss',
    dietType: 'non-veg'
  },
  {
    id: 'fat-loss-vegan',
    title: 'Fat Loss (Vegan)',
    price: 1499,
    period: 'plan',
    description: 'Fully plant-based deficit plan built on tofu, tempeh, and legumes.',
    imageKey: 'veganBlueprint',
    badge: 'Vegan',
    goal: 'fat-loss',
    dietType: 'vegan'
  },
  {
    id: 'muscle-gain-veg',
    title: 'Muscle Gain (Veg)',
    price: 1499,
    period: 'plan',
    description: 'Vegetarian hypertrophy nutrition with surplus calories and 2g/kg protein targets.',
    imageKey: 'vegetarianBowl',
    goal: 'muscle-gain',
    dietType: 'veg'
  },
  {
    id: 'muscle-gain-non-veg',
    title: 'Muscle Gain (Non-Veg)',
    price: 1499,
    period: 'plan',
    description: 'High-protein mass-building plan with chicken, eggs, and fish rotations.',
    imageKey: 'highProteinSteak',
    badge: 'Most Popular',
    popular: true,
    goal: 'muscle-gain',
    dietType: 'non-veg'
  },
  {
    id: 'lean-bulk',
    title: 'Lean Bulk',
    price: 1499,
    period: 'plan',
    description: 'Controlled surplus for clean size gains with minimal fat spillover.',
    imageKey: 'lean30',
    goal: 'lean-bulk',
    dietType: 'any'
  },
  {
    id: 'cutting',
    title: 'Cutting',
    price: 1499,
    period: 'plan',
    description: 'Aggressive-but-safe shredding protocol for visible definition phases.',
    imageKey: 'beginnerFatLoss',
    goal: 'cutting',
    dietType: 'any'
  },
  {
    id: 'maintenance',
    title: 'Maintenance',
    price: 1499,
    period: 'plan',
    description: 'Stay exactly where you are: balanced Indian maintenance eating for life.',
    imageKey: 'vegetarianBowl',
    goal: 'maintenance',
    dietType: 'any'
  },
  {
    id: 'pcos-friendly',
    title: 'PCOS-Friendly',
    price: 1499,
    period: 'plan',
    description: 'Low-glycemic, seed-cycling aware plan supporting hormonal balance.',
    imageKey: 'diabeticSalad',
    badge: 'Hormone Health',
    goal: 'pcos',
    dietType: 'veg'
  },
  {
    id: 'diabetes-friendly',
    title: 'Diabetes-Friendly',
    price: 1499,
    period: 'plan',
    description: 'Glycemic-conscious protocols for insulin optimization and metabolic longevity.',
    imageKey: 'diabeticSalad',
    badge: 'Wellness Focus',
    goal: 'diabetes',
    dietType: 'any'
  },
  {
    id: 'student-budget',
    title: 'Student Budget',
    price: 999,
    period: 'plan',
    description: 'Maximum protein per rupee: hostel and budget-kitchen friendly fat loss.',
    imageKey: 'mealPrepJars',
    badge: 'Budget',
    goal: 'fat-loss',
    dietType: 'veg'
  },
  {
    id: 'office-worker',
    title: 'Office Worker',
    price: 1499,
    period: 'plan',
    description: 'Desk-job friendly plan with tiffin, cafeteria, and late-night-shift strategies.',
    imageKey: 'cookingClassWorkspace',
    goal: 'maintenance',
    dietType: 'any'
  },
  {
    id: 'high-protein-indian',
    title: 'High Protein Indian Diet',
    price: 1499,
    period: 'plan',
    description: 'The flagship: everyday Indian meals re-engineered for 120g+ protein days.',
    imageKey: 'teluguKitchen',
    badge: 'Flagship',
    goal: 'muscle-gain',
    dietType: 'any'
  },
  {
    id: 'custom-diet-plan',
    title: 'Custom Diet Plan',
    price: 3999,
    period: 'plan',
    description: 'Fully personalized plan built 1:1 around your labs, schedule, and food preferences.',
    imageKey: 'dietPlansHeroBg',
    badge: 'Custom',
    goal: 'custom',
    dietType: 'any'
  }
] as const;
