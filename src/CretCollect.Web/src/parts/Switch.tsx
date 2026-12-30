interface SwitchProps {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  // It stays as it is, and says so.
  isFixed?: boolean;
}

// On or off. The knob carries a mark when it is on, so that it does not hang on colour alone.
export function Switch({ label, isOn, onChange, isFixed = false }: SwitchProps) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={isOn} aria-label={label} aria-disabled={isFixed || undefined} onClick={() => !isFixed && onChange(!isOn)}>
      <i>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5.5 12.5l4.5 4.5 9-9.5" />
        </svg>
      </i>
    </button>
  );
}
