import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
import {useResponsiveSidebar} from '../src/components/useResponsiveSidebar';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function viewport(initial:boolean){
 let matches=initial;
 const events=new Set<()=>void>();
 vi.stubGlobal('matchMedia',vi.fn(()=>({get matches(){return matches},addEventListener:(_:string,fn:()=>void)=>events.add(fn),removeEventListener:(_:string,fn:()=>void)=>events.delete(fn)})));
 return (next:boolean)=>act(()=>{matches=next;events.forEach(fn=>fn());});
}
test('desktop sidebar closes fully and restores preference after narrow window',()=>{
 const resize=viewport(true);
 const {result}=renderHook(useResponsiveSidebar);
 expect(result.current[0]).toBe(true);
 act(()=>result.current[1](false));
 expect(result.current[0]).toBe(false);
 resize(false);
 expect(result.current[0]).toBe(false);
 act(()=>result.current[1](true));
 expect(result.current[0]).toBe(true);
 resize(true);
 expect(result.current[0]).toBe(false);
 resize(false);
 expect(result.current[0]).toBe(false);
});
test('narrow initial window starts with drawer closed; expanding restores desktop sidebar',()=>{
 const resize=viewport(false);
 const {result}=renderHook(useResponsiveSidebar);
 expect(result.current[0]).toBe(false);
 resize(true);
 expect(result.current[0]).toBe(true);
 resize(false);
 expect(result.current[0]).toBe(false);
});
