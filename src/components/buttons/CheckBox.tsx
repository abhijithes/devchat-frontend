interface DvcCheckBoxProps {
  /** Read out by screen readers. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const DvcCheckBox = ({ label, checked, onChange }: DvcCheckBoxProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative w-5 h-5 flex items-center justify-center rounded-md border-2 transition-all duration-200 cursor-pointer ${
      checked ? "bg-linear-to-tr from-cyan-300 to-blue-700 border-blue-600" : "border-gray-400 hover:border-zinc-700"
    }`}
  >
    {checked && (
      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    )}
  </button>
);

export default DvcCheckBox;
