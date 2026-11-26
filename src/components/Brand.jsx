import { Link } from "react-router-dom";

function Brand({ footer = false }) {
  return (
    <Link
      to="/"
      className={`brand ${footer ? "brand-footer" : ""}`}
      aria-label="BM Integrated Technologies - Home"
    >
      <div className="brand-mark" aria-hidden="true">
        <span>BM</span>
      </div>

      <div className="brand-text">
        <strong>BM Integrated Technologies</strong>

        <span>Technology. Integration. Innovation.</span>
      </div>
    </Link>
  );
}

export default Brand;