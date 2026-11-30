export const CURRENCIES = [
  { code: "EUR", label: "Euro (€)" },
  { code: "USD", label: "US dollar ($)" },
  { code: "GBP", label: "British pound (£)" },
  { code: "BGN", label: "Bulgarian lev (лв)" },
];

type Props = {
  value: string;
  onChange: (code: string) => void;
  id?: string;
};

/** A plain <select> styled to match the Input component. */
export const CurrencySelect = ({ value, onChange, id }: Props) => (
  <select
    id={id}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    aria-label="Currency"
    className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
  >
    {CURRENCIES.map((c) => (
      <option key={c.code} value={c.code}>
        {c.label}
      </option>
    ))}
  </select>
);
