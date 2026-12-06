import { useEffect, useState } from "react";
import type { PublishedManifest } from "../../domain/driverManifest";
import { useI18n } from "../../i18n/I18n";
import { loadManifests, publishManifest, retractManifest } from "./teamApi";

export function ManifestPublication({
  projectId, publicationIssue, busy, save, saved,
}: {
  projectId: string;
  publicationIssue: string | null;
  busy: boolean;
  saved: boolean;
  save: () => Promise<number>;
}) {
  const { t, language } = useI18n();
  const [publication, setPublication] = useState<PublishedManifest | null>(null);
  const [pending, setPending] = useState(true);
  const [confirm, setConfirm] = useState<"publish" | "retract" | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadManifests().then(items => {
      if (active) setPublication(items.find(item => item.projectId === projectId) ?? null);
    }).catch(() => {
      if (active) setError("The workspace service is unavailable.");
    }).finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [projectId]);

  async function apply() {
    setPending(true);
    setError("");
    try {
      if (confirm === "publish") setPublication(await publishManifest(projectId, await save()));
      if (confirm === "retract" && publication) {
        await retractManifest(projectId, publication.publishedAt);
        setPublication(null);
      }
      setConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The workspace service is unavailable.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="team-publication">
      <strong>{t("司机端发布")}</strong>
      <p>{publication
        ? t(`最近发布于 ${new Date(publication.publishedAt).toLocaleString(language)}`)
        : t("此方案尚未发布给司机。")}</p>
      <p>{t("发布当前清单供本公司司机查看。后续更改需要重新发布。")}</p>
      {publicationIssue && <p className="form-error">{t(publicationIssue)}</p>}
      {confirm && <p role="status">{t(confirm === "publish"
        ? "确认发布当前清单？"
        : "确认撤回司机端清单？")}</p>}
      {error && <p className="form-error" role="alert">{t(error)}</p>}
      <div className="team-actions">
        {confirm ? <>
          <button type="button" className="primary" disabled={pending || busy || (confirm === "publish" && Boolean(publicationIssue))} onClick={apply}>{t("确认")}</button>
          <button type="button" className="secondary" disabled={pending} onClick={() => setConfirm(null)}>{t("取消")}</button>
        </> : <>
          <button type="button" className="primary" disabled={pending || busy || Boolean(publicationIssue)} onClick={() => setConfirm("publish")}>
            {t(publication ? "重新发布清单" : "发布给司机")}
          </button>
          {publication && <button type="button" className="secondary" disabled={pending} onClick={() => setConfirm("retract")}>{t("撤回清单")}</button>}
        </>}
      </div>
      {!saved && <small>{t("发布前会先将当前方案保存到团队。")}</small>}
    </section>
  );
}
