import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,test,vi} from 'vitest';
import {DprStudio} from '../src/features/dpr/DprStudio';

const api=vi.hoisted(()=>vi.fn());
const pdf=vi.hoisted(()=>({generate:vi.fn(),save:vi.fn()}));
vi.mock('../src/features/dpr/printDpr',()=>({generateDpr:pdf.generate,reportFilename:()=> 'Latest_DPR.pdf'}));
vi.mock('../src/lib/secureRequest',()=>({secureRequest:api}));

test('switches farming models, saves project assumptions and reloads them into working capital',async()=>{
 let saved:any;
 api.mockImplementation(async(_service,{p_action,p_data})=>{
  if(p_action==='list')return {projects:saved?[saved]:[]};
  saved={id:'wc-audit',data:p_data.project,version:1,updated_at:'2026-12-13'};
  return {project:saved};
 });
 const noop=()=>{};
 const first=render(<DprStudio userId="wc-test" tab="Working Capital Analysis" onDirtyChange={noop}/>);
 await screen.findByRole('heading',{name:'Working Capital Executive Dashboard'});
 expect(screen.getByText('₹124.50 L')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('DPR type'),{target:{value:'hybrid'}});
 expect(screen.getByText('Sale price pending')).toBeTruthy();
 expect((screen.getByRole('button',{name:/^Download PDF$/}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(screen.getByLabelText('Live-bird sale price (INR/kg)'),{target:{value:'1'}});
 expect(screen.queryByText('Sale price pending')).toBeNull();
 fireEvent.change(screen.getByLabelText('DPR type'),{target:{value:'contract'}});
 expect(screen.getByText('₹124.50 L')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('DPR type'),{target:{value:'independent'}});
 fireEvent.change(screen.getByLabelText('Live-bird sale price (INR/kg)'),{target:{value:'100'}});
 expect(screen.getAllByText('₹166.50 L')[0]).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Save DPR'}));
 await screen.findByText('Saved version 1.');
 first.unmount();
 const second=render(<DprStudio userId="wc-test" tab="Working Capital Analysis" onDirtyChange={noop}/>);
 await screen.findByRole('heading',{name:'Working Capital Executive Dashboard'});
 expect((screen.getByLabelText('DPR type') as HTMLSelectElement).value).toBe('independent');
 expect((screen.getByLabelText('Live-bird sale price (INR/kg)') as HTMLInputElement).value).toBe('100');
 expect(screen.getAllByText('₹166.50 L')[0]).toBeTruthy();
 second.unmount();
});

test('changed margin updates all screens, survives save and reload, and generates full PDF from the confirmed revision',async()=>{
 const {newProject}=await import('../src/features/dpr/model');
 const project=newProject();
 // Match the current 120 lakh fixed cost and 5 lakh opening cash.
 project.items[0].cost+=.5;
 project.rate=8.55;
 let saved:any={id:'margin-sync',data:project,version:12,updated_at:'2026-12-14'};
 api.mockImplementation(async(_service,{p_action,p_data})=>{
  if(p_action==='list')return {projects:[saved]};
  expect(p_action).toBe('save');
  saved={...saved,data:structuredClone(p_data.project),version:saved.version+1};
  return {project:saved};
 });
 pdf.generate.mockReturnValue({save:pdf.save});
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:false})));
 const noop=()=>{};
 const first=render(<DprStudio userId="margin-sync" tab="Configuration" onDirtyChange={noop}/>);
 try {
  const field=await screen.findByLabelText('Promoter margin (% of total project cost)');
  expect((field as HTMLInputElement).value).toBe('25');
  fireEvent.change(field,{target:{value:'20'}});
  expect((screen.getByLabelText('Total promoter contribution (INR lakh, includes working cash)') as HTMLInputElement).value).toBe('25');
  expect(screen.getAllByText('₹100.00 L').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button',{name:'Save & Download DPR'}));
  await screen.findByText('Saved version 13.');
  await waitFor(()=>expect(pdf.generate).toHaveBeenCalledWith(expect.objectContaining({margin:20,rate:8.55}),expect.objectContaining({cost:125,loan:100,equity:25,openingWorking:5,selfFundedWorking:5}),expect.objectContaining({version:'13',report:undefined})));
  expect(pdf.save).toHaveBeenCalledWith('Latest_DPR_v13.pdf');
  first.rerender(<DprStudio userId="margin-sync" tab="Executive Summary" onDirtyChange={noop}/>);
  expect(screen.getAllByText(/₹100\.00 L/).length).toBeGreaterThan(0);
  first.unmount();
  const second=render(<DprStudio userId="margin-sync" tab="Configuration" onDirtyChange={noop}/>);
  const reopened=await screen.findByLabelText('Promoter margin (% of total project cost)');
  expect((reopened as HTMLInputElement).value).toBe('20');
  expect(screen.getAllByText('₹100.00 L').length).toBeGreaterThan(0);
  second.unmount();
 } finally {
  first.unmount();
  vi.unstubAllGlobals();
 }
});
