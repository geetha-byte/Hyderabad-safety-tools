import { PAGE_SIZES, type PageSize } from "@/lib/product-list";

type Props = {
  first: number;
  last: number;
  total: number;
  page: number;
  totalPages: number;
  size: PageSize;
  onPage: (page: number) => void;
  onSize: (size: PageSize) => void;
  className?: string;
};

const count = (value: number) => value.toLocaleString("en-IN");
const buttonClass =
  "border border-border px-3 py-2 text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
const selectClass = "border border-border bg-card px-2 py-2 text-sm text-foreground";

export function ProductPager(props: Props) {
  const { first, last, total, page, totalPages, size, onPage, onSize, className = "" } = props;
  return (
    <nav
      aria-label="Product pages"
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-border p-4 text-sm text-muted-foreground ${className}`}
    >
      <p>
        Showing {count(first)}&ndash;{count(last)} of {count(total)}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2">
          Rows per page
          <select
            value={size}
            onChange={(event) => onSize(Number(event.target.value) as PageSize)}
            className={selectClass}
          >
            {PAGE_SIZES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            className={buttonClass}
          >
            Previous
          </button>
          <label className="flex items-center gap-2">
            Page
            <select
              value={page}
              onChange={(event) => onPage(Number(event.target.value))}
              className={selectClass}
            >
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            of {count(totalPages)}
          </label>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
            className={buttonClass}
          >
            Next
          </button>
        </div>
      </div>
    </nav>
  );
}
