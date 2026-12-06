import { useCallback, useState } from "react";
import type { Plan } from "../domain/types";
import { checkedPlan } from "../domain/storage";
import { commitHistory, redoHistory, undoHistory } from "./history";
import type { PlanHistory } from "./history";
export function usePlanHistory(initial: () => Plan) {
  const [history, setHistory] = useState<PlanHistory>(() => ({
    past: [],
    present: initial(),
    future: [],
  }));
  const commit = useCallback((next: Plan) => {
    checkedPlan(next);
    setHistory((h) => commitHistory(h, next));
  }, []);
  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);
  return { history, plan: history.present, commit, undo, redo };
}
