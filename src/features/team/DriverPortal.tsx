import { Printer, RefreshCw } from "lucide-react";
import { Brand } from "../../components/Brand";
import { useEffect, useState } from "react";
import type { PublishedManifest } from "../../domain/driverManifest";
import { LanguageSwitch, useI18n } from "../../i18n/I18n";
import { DriverManifestContent } from "../importExport/DriverManifestContent";
import { loadManifests } from "./teamApi";

export function DriverPortal({ company }: { company: string }) {
  const { t, language } = useI18n();
  const [manifests, setManifests] = useState<PublishedManifest[]>([]);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => { void refresh(); }, []);

  async function refresh() {
    setStatus("loading");
    try {
      const items = await loadManifests();
      setManifests(items);
      setSelected(current => items.some(item => item.projectId === current) ? current : items[0]?.projectId ?? "");
      setStatus("ready");
    } catch {
      setManifests([]);
      setStatus("error");
    }
  }

  const trip = manifests.find(item => item.projectId === selected);
  return (
    <main className="driver-portal">
      <header className="team-portal-header">
        <div><Brand inverse /><small>{company}</small></div>
        <LanguageSwitch />
      </header>
      <section className="team-surface">
        <h1>{t("司机清单")}</h1>
        <div className="team-actions">
          {manifests.length > 0 && (
            <select aria-label={t("选择配送方案")} value={selected} onChange={event => setSelected(event.target.value)}>
              {manifests.map(item => <option key={item.projectId} value={item.projectId}>{item.title}</option>)}
            </select>
          )}
          <button className="secondary" disabled={status === "loading"} onClick={refresh}>
            <RefreshCw size={16} />{t("刷新清单")}
          </button>
          <button className="secondary" disabled={!trip || status !== "ready"} onClick={() => window.print()}>
            <Printer size={16} />{t("打印或另存为 PDF")}
          </button>
        </div>
        {status === "loading" && <p role="status">{t("正在打开团队工作区…")}</p>}
        {status === "error" && <p role="alert">{t("无法连接团队服务。请重试。")}</p>}
        {status === "ready" && !trip && <p>{t("暂时没有已发布的司机清单。")}</p>}
        {status === "ready" && trip && (
          <article className="driver-portal-manifest">
            <header>
              <h2>{trip.title}</h2>
              <p>{[trip.plate, new Date(trip.publishedAt).toLocaleString(language)].filter(Boolean).join(" · ")}</p>
            </header>
            <DriverManifestContent manifest={trip} />
          </article>
        )}
      </section>
    </main>
  );
}
