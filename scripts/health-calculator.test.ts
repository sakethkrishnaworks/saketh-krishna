import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHealth } from '../src/lib/healthCalculator';

test('metric and imperial measurements give equivalent results',()=>{
  const metric=calculateHealth(175,70,85);
  const imperial=calculateHealth(175/2.54,70/0.45359237,85/2.54,true);
  assert.equal(metric.bmi.toFixed(2),'22.86');
  assert.equal(metric.ratio?.toFixed(3),'0.486');
  assert.ok(Math.abs(metric.bmi-imperial.bmi)<1e-8);
  assert.equal(metric.ratio?.toFixed(6),imperial.ratio?.toFixed(6));
});
test('BMI categories and optional waist',()=>{
  assert.deepEqual([73,74,100,120].map(kg=>calculateHealth(200,kg,null).category),['Underweight','Healthy weight','Overweight','Obesity']);
  assert.equal(calculateHealth(200,80,null).ratio,null);
});
test('invalid measurements are rejected',()=>{
  for(const input of [[0,70,85],[175,NaN,80],[175,70,-5],[175,70,Infinity]]) {
    assert.throws(()=>calculateHealth(input[0],input[1],input[2]));
  }
});
