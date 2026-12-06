import { lazy, Suspense, useEffect, useState } from "react";
import { Brand } from "../../components/Brand";
import { LanguageSwitch, useI18n } from "../../i18n/I18n";
import { DriverPortal } from "./DriverPortal";
import { loadSession } from "./teamApi";
import type { TeamSession } from "./teamApi";
import "./team.css";

const TeamPlanner = lazy(() => import("./TeamPlanner"));

export default function TeamApp() {
  const { t } = useI18n();
  const [session, setSession] = useState<TeamSession | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loadSession().then(member => {
      if (active) setSession(member);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [attempt]);

  if (!session) return (
    <main className="team-entry">
      <header className="team-portal-header"><Brand inverse /><LanguageSwitch /></header>
      <section className="team-surface">
        <h1>{t("团队工作区")}</h1>
        {error ? <>
          <p role="alert">{t("无法连接团队服务。请重试。")}</p>
          <button type="button" className="primary" onClick={() => {
            setError(false);
            setAttempt(value => value + 1);
          }}>{t("重试连接")}</button>
        </> : <p role="status">{t("正在打开团队工作区…")}</p>}
      </section>
    </main>
  );
  return session.role === "driver" ? <DriverPortal company={session.company} /> : (
    <Suspense fallback={<p role="status">{t("正在打开团队工作区…")}</p>}>
      <TeamPlanner company={session.company} />
    </Suspense>
  );
}
