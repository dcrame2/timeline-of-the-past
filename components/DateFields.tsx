const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export type DateValue = { year: number | null; month: number | null; day: number | null };

/** Turn year/month/day (any of them optional after the year) into a stored date and precision. */
export function toStored(v: DateValue): { happened_on: string | null; date_precision: "day" | "month" | "year" } {
  if (!v.year || v.year < 1 || v.year > 9999) return { happened_on: null, date_precision: "year" };
  const month = v.month || 1;
  const day = v.month && v.day ? Math.min(v.day, new Date(v.year, month, 0).getDate()) : 1;
  return {
    happened_on: `${pad(v.year, 4)}-${pad(month)}-${pad(day)}`,
    date_precision: v.month && v.day ? "day" : v.month ? "month" : "year",
  };
}

export default function DateFields({ value, onChange }: { value: DateValue; onChange: (v: DateValue) => void }) {
  return (
    <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
      <input className="inp" type="number" inputMode="numeric" min={1} max={9999} placeholder="Year" aria-label="Year"
        value={value.year ?? ""} onChange={(e) => onChange({ ...value, year: e.target.value ? Number(e.target.value) : null })} />
      <select className="inp" aria-label="Month" disabled={!value.year} value={value.month ?? ""}
        onChange={(e) => onChange({ ...value, month: e.target.value ? Number(e.target.value) : null, day: e.target.value ? value.day : null })}>
        <option value="">Month</option>
        {MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
      </select>
      <select className="inp" aria-label="Day" disabled={!value.month} value={value.day ?? ""}
        onChange={(e) => onChange({ ...value, day: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
    </div>
  );
}
