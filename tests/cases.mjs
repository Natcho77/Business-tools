import assert from 'node:assert/strict';
import { margin, vat, currency, growth } from '../src/calculators/finance.ts';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
export const cases = [
 ['margin and markup',()=>{const r=margin(80,120);assert.equal(r.profit,40);near(r.margin,100/3);near(r.markup,50)}],
 ['loss',()=>assert.deepEqual(margin(100,50),{profit:-50,margin:-100,markup:-50})],
 ['zero cost',()=>assert.deepEqual(margin(0,100),{profit:100,margin:100,markup:null})],
 ['zero sale',()=>assert.deepEqual(margin(100,0),{profit:-100,margin:null,markup:-100})],
 ['both zero',()=>assert.deepEqual(margin(0,0),{profit:0,margin:null,markup:null})],
 ['margin invalid',()=>{assert.throws(()=>margin(-1,20),RangeError);assert.throws(()=>margin(NaN,1),RangeError)}],
 ['VAT net to gross',()=>assert.deepEqual(vat(100,20,'net'),{net:100,gross:120,tax:20})],
 ['VAT gross to net',()=>assert.deepEqual(vat(120,20,'gross'),{net:100,gross:120,tax:20})],
 ['VAT zero rate',()=>assert.deepEqual(vat(100,0,'net'),{net:100,gross:100,tax:0})],
 ['VAT zero amount',()=>assert.deepEqual(vat(0,20,'gross'),{net:0,gross:0,tax:0})],
 ['VAT invalid',()=>{assert.throws(()=>vat(10,-1,'net'));assert.throws(()=>vat(Infinity,20,'net'));assert.throws(()=>vat(1,2,'other'))}],
 ['currency conversion and fee',()=>assert.deepEqual(currency(100,2,5),{beforeFee:200,fee:10,received:190})],
 ['currency zero amount',()=>assert.deepEqual(currency(0,2,5),{beforeFee:0,fee:0,received:0})],
 ['currency invalid',()=>{for(const r of [0,-1,NaN])assert.throws(()=>currency(1,r,0));assert.throws(()=>currency(1,2,101))}],
 ['growth positive effective annual rate',()=>near(growth(1000,0,10,2).balance,1210)],
 ['growth zero rate and monthly deposits',()=>assert.equal(growth(1000,100,0,2).balance,3400)],
 ['growth negative rate',()=>near(growth(1000,0,-10,2).balance,810)],
 ['growth monthly deposit timing',()=>{const f=1.12**(1/12);near(growth(0,100,12,1).balance,100*(f**12-1)/(f-1))}],
 ['growth zero years',()=>assert.deepEqual(growth(100,20,5,0),{balance:100,contributed:100,earnings:0,points:[{year:0,balance:100,contributed:100}]})],
 ['growth annual series',()=>{const r=growth(100,10,0,2);assert.equal(r.points.length,3);assert.deepEqual(r.points[2],{year:2,balance:340,contributed:340})}],
 ['growth total loss assumption',()=>assert.equal(growth(100,0,-100,1).balance,0)],
 ['growth invalid',()=>{for(const y of [-1,1.5,101,NaN])assert.throws(()=>growth(1,1,1,y));assert.throws(()=>growth(1,1,-101,1));assert.throws(()=>growth(-1,1,1,1))}],
 ['overflow is rejected',()=>{assert.throws(()=>currency(Number.MAX_VALUE,2,0));assert.throws(()=>vat(Number.MAX_VALUE,100,'net'));assert.throws(()=>growth(Number.MAX_VALUE,0,100,1))}]
];
