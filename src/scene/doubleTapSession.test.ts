import {describe,it,expect} from 'vitest';
import {DoubleTapSession} from './doubleTapSession';
describe('double tap versus dragging',()=>{
 it('requires same pack, nearby taps, valid timing, then resets',()=>{
  const s=new DoubleTapSession();expect(s.tap('a',10,10,100)).toBe(false);expect(s.tap('b',10,10,200)).toBe(false);
  expect(s.tap('b',10,10,300)).toBe(true);expect(s.tap('b',10,10,350)).toBe(false);
  s.reset();expect(s.tap('a',0,0,1000)).toBe(false);expect(s.tap('a',100,100,1100)).toBe(false);
  expect(s.tap('a',100,100,1600)).toBe(false);
 });
});
