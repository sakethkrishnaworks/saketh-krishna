export function calculateHealth(height:number, weight:number, waist:number|null, imperial=false) {
  const cm = height * (imperial ? 2.54 : 1);
  const kg = weight * (imperial ? 0.45359237 : 1);
  if (!Number.isFinite(cm) || cm < 60 || cm > 275) throw Error('Check your height and selected units.');
  if (!Number.isFinite(kg) || kg < 15 || kg > 650) throw Error('Check your weight and selected units.');
  if (waist !== null && (!Number.isFinite(waist) || waist <= 0 || waist > height * 2)) {
    throw Error('Check your waist measurement or leave it blank.');
  }
  const bmi = kg / (cm / 100) ** 2;
  const category = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy weight' : bmi < 30 ? 'Overweight' : 'Obesity';
  return { bmi, category, ratio: waist === null ? null : waist / height };
}
