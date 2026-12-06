import type { Plan } from "../domain/types";
export interface PlanHistory {
  past: Plan[];
  present: Plan;
  future: Plan[];
}
export function commitHistory(h: PlanHistory, next: Plan): PlanHistory {
  return { past: [...h.past, h.present].slice(-50), present: next, future: [] };
}
export function undoHistory(h: PlanHistory): PlanHistory {
  return h.past.length
    ? {
        past: h.past.slice(0, -1),
        present: h.past[h.past.length - 1],
        future: [h.present, ...h.future],
      }
    : h;
}
export function redoHistory(h: PlanHistory): PlanHistory {
  return h.future.length
    ? {
        past: [...h.past, h.present].slice(-50),
        present: h.future[0],
        future: h.future.slice(1),
      }
    : h;
}
