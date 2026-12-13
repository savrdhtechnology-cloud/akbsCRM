import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from '../src/features/dpr/model';
test('base DPR reconciles',()=>{const m=calculate(defaults);assert.equal(m.cost,125);assert.equal(m.loan,100);assert.ok(Math.abs(m.years[0].revenue-43.092)<1e-8);assert.ok(Math.abs(m.monthly.reduce((s,a)=>s+a.principal,0)-m.loan)<1e-8);assert.ok(m.years.every(a=>Math.abs(a.check)<1e-8));assert.ok(m.monthly.slice(0,9).every(a=>a.principal===0));});
test('changes recalculate and invalid tenure rejected',()=>{const m=calculate({...defaults,capacity:30000,margin:30,tenure:10});assert.equal(m.loan,87.5);assert.equal(m.monthly.length,120);assert.ok(m.years.every(a=>Math.abs(a.check)<1e-8));assert.throws(()=>calculate({...defaults,moratorium:96}));});
test('unlevered projects have no debt coverage ratio',()=>{const m=calculate({...defaults,margin:100});assert.equal(m.aggregate,null);assert.equal(m.minimum,null);});

test('revised DPR accounting basis',()=>{const m=calculate(defaults);assert.ok(Math.abs(m.years[0].dep-14.9)<1e-8);assert.ok(Math.abs(m.years[0].nwc-1.464054794520548)<0.01);assert.ok(Math.abs(m.years[0].cash-17.78)<0.02);assert.ok(Math.abs(m.years[4].netWorth-55.58)<0.02);});
