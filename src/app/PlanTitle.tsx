import { Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { useI18n } from "../i18n/I18n";

export function PlanTitle({
  title,
  onRename,
}: {
  title: string;
  onRename: (title: string) => boolean;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(title);
  const name = draft.trim();

  return (
    <>
      <strong className="plan-title" title={title}>
        {title.trim() ? title : t("未命名方案")}
      </strong>
      <button
        type="button"
        className="text-button rename-plan"
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(title);
          dialog.current?.showModal();
        }}
      >
        <Pencil size={13} aria-hidden="true" />
        {t("重命名")}
      </button>
      <dialog
        ref={dialog}
        className="help-modal compact plan-title-dialog"
        aria-labelledby="rename-plan-heading"
      >
        <h2 id="rename-plan-heading">{t("重命名方案")}</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (name && (name === title || onRename(name))) dialog.current?.close();
          }}
        >
          <label>
            {t("方案名称")}
            <input
              type="text"
              required
              maxLength={2000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <div className="help-actions">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              {t("取消")}
            </button>
            <button type="submit" className="primary" disabled={!name}>
              {t("保存名称")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
