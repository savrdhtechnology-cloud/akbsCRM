import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from '../src/features/goatry/model';
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' != '+expected);
test('300-animal base case and sources/uses',()=>{const m=calculate(defaults);assert.equal(m.adults,300);assert.equal(m.born,575);assert.equal(m.surviving,529);assert.equal(m.sales,486);assert.equal(m.premium+m.commercial,m.sales);near(m.capex,75);near(m.total,110);near(m.promoter+defaults.loan+defaults.cc,m.total);assert.deepEqual(m.issues,[]);});
test('annual debt and accounting statements reconcile',()=>{const m=calculate(defaults);near(m.debt.reduce((s,d)=>s+d.principal,0),defaults.loan);near(m.debt.at(-1)!.closing,0);assert.equal(m.debt[0].principal,0);for(const y of m.years){near(y.assets,y.liabilities);near(y.pat+y.dep-y.principal,y.netCash);near(y.ebitda,y.revenue-y.opex);}});
test('input changes flow into all financial sections',()=>{const a=calculate(defaults),b=calculate({...defaults,adultFeed:defaults.adultFeed+1});near(b.opex-a.opex,300*365/1e5);near(a.ebitda-b.ebitda,300*365/1e5);assert.ok(b.years[4].cashBalance<a.years[4].cashBalance);});
test('invalid herd and funding rejected',()=>{assert.ok(calculate({...defaults,retained:0}).issues.length);assert.ok(calculate({...defaults,loan:1000}).issues.length);assert.ok(calculate({...defaults,mortality:101}).issues.length);assert.ok(calculate({...defaults,moratorium:8}).issues.length);});
