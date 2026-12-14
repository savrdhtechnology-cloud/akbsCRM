import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,test,vi} from 'vitest';
import {DprStudio} from '../src/features/dpr/DprStudio';

const api=vi.hoisted(()=>vi.fn());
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
