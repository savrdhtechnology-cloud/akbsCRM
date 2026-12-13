import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,test,vi} from 'vitest';
import {DprStudio} from '../src/features/dpr/DprStudio';

const report=vi.hoisted(()=>({generate:vi.fn(),save:vi.fn(),autoPrint:vi.fn(),output:vi.fn()}));
vi.mock('../src/lib/secureRequest',()=>({secureRequest:vi.fn(async()=>({
 projects:[{id:'executive-demo',version:2,updated_at:'2026-12-13',data:{bank:'Saved Project Bank'}}],
}))}));
vi.mock('../src/features/dpr/printDashboard',()=>({generateDashboard:report.generate}));

test('executive screen shows saved data as native cards and generates the executive PDF only on demand',async()=>{
 report.generate.mockReturnValue(report);
 report.output.mockReturnValue(new Blob(['%PDF-test']));
 const replace=vi.fn();
 const open=vi.spyOn(window,'open').mockReturnValue({location:{replace},close:vi.fn()} as unknown as Window);
 const url=vi.fn(()=> 'blob:dpr-executive');
 vi.stubGlobal('URL',class extends URL { static createObjectURL=url; static revokeObjectURL=vi.fn(); });
 const page=render(<DprStudio userId="executive-test" tab="Executive Dashboard" onDirtyChange={()=>{}}/>);
 try {
  await screen.findByText('Saved Project Bank');
  expect(screen.getByRole('heading',{name:'Project Snapshot'})).toBeTruthy();
  expect(screen.getByText('Five-Year Net Profit')).toBeTruthy();
  expect(page.container.querySelector('iframe')).toBeNull();
  expect(report.generate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Print Executive PDF'}));
  await waitFor(()=>expect(replace).toHaveBeenCalledWith('blob:dpr-executive'));
  expect(report.autoPrint).toHaveBeenCalledOnce();
  expect(report.generate).toHaveBeenCalledWith(expect.objectContaining({bank:'Saved Project Bank'}),expect.any(Object),expect.any(String));
  fireEvent.click(screen.getByRole('button',{name:'Executive PDF',exact:true}));
  await waitFor(()=>expect(report.save).toHaveBeenCalledWith(expect.stringMatching(/^Executive_Dashboard_.*\.pdf$/)));
 } finally {
  page.unmount();
  vi.unstubAllGlobals();
  open.mockRestore();
 }
});
