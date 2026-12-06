interface Option {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  title?: string;
}

/** A row of labelled checkboxes. */
export function ViewOptions({ options }: { options: Option[] }) {
  return (
    <div className="control-group">
      {options.map((o) => (
        <label key={o.label} className="toggle" title={o.title}>
          <input
            type="checkbox"
            checked={o.checked}
            onChange={(e) => o.onChange(e.target.checked)}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
