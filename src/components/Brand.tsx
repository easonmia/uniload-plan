import "./Brand.css";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`uniload-brand${inverse ? " uniload-brand-inverse" : ""}`} aria-label="UniLoad Plan by UNIME">
      <img src={`${import.meta.env.BASE_URL}brand/uniload-mark.svg`} alt="" width="38" height="38" />
      <span className="uniload-wordmark">
        <span><strong>UniLoad</strong><span className="uniload-plan"> Plan</span></span>
        <small>by <b>UNIME</b></small>
      </span>
    </span>
  );
}
