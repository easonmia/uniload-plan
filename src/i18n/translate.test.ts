import {expect,it} from 'vitest';
import {translate,initialLanguage} from './translate';
import messages from './messages.json';
it('defaults to English and respects an explicitly saved language',()=>{
 expect(initialLanguage(null)).toBe('en');expect(initialLanguage('zh')).toBe('zh');expect(initialLanguage('bad')).toBe('en');
});
it('translates UI labels and dynamic checks in both directions',()=>{
 expect(translate('装车规划工作台','en')).toBe('Loading workspace');
 expect(translate('L1-A · 支撑需复核','en')).toBe('L1-A · Review support');
 expect(translate('Loaded packages','zh')).toBe('已装包装');
 expect(translate('Unloaded L2-A; repositioned 2, staged 1.','zh')).toBe('已卸下 L2-A，重新摆放 2 包，暂存 1 包。');
 expect(translate('Flecture customer note','en')).toBe('Flecture customer note');
});
it('has a nonempty English entry for each catalog key',()=>{
 for(const [key,value] of Object.entries(messages)){expect(key.length).toBeGreaterThan(0);expect(value.trim().length).toBeGreaterThan(0);}
});
