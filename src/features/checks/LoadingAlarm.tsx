import { useEffect, useRef, useState } from "react";
import type { Warning } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import "./loadingAlarm.css";

const keyFor = (issue: Warning) => JSON.stringify([issue.code, issue.cargoId]);

export function LoadingAlarm({ warnings, onLocate, onDetails }: {
  warnings: Warning[];
  onLocate: (id: string, trigger: HTMLElement) => void;
  onDetails: () => void;
}) {
  const { t } = useI18n();
  const previous = useRef(new Set<string>());
  const [shown, setShown] = useState<string[]>([]);
  useEffect(() => {
    const keys = warnings.filter(issue => issue.level !== "info").map(keyFor);
    const next = keys.filter(key => !previous.current.has(key));
    previous.current = new Set(keys);
    if (next.length) setShown(next);
  }, [warnings]);
  const issue = warnings.find(issue => shown.includes(keyFor(issue)));
  if (!issue) return null;
  return <aside className="loading-alarm" aria-label={t("Loading alert")}>
    <button type="button" className="loading-alarm-close" aria-label={t("Dismiss loading alert")} onClick={() => setShown([])}>×</button>
    <div role="alert"><strong>{t("Loading alert")}</strong><p>{t(issue.title)}</p></div>
    {issue.cargoId && <button type="button" onClick={event => onLocate(issue.cargoId!, event.currentTarget)}>{t("Locate package")}</button>}
    <button type="button" onClick={() => { setShown([]); onDetails(); }}>{t("View loading checks")}</button>
  </aside>;
}
