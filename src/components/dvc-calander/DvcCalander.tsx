import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { Calendar as CalendarIcon, X } from "lucide-react";
import "react-day-picker/style.css";

interface DvcCalanderProps {
  value?: Date;
  onChange: (value: Date | undefined) => void;
  minDate?: Date;
  placeholder?: string;
}

/** Picks one day. */
const DvcCalander = ({ value, onChange, minDate, placeholder = "Pick a date" }: DvcCalanderProps) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const display = value?.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm rounded-lg
                   bg-zinc-50 ring-1 ring-zinc-200 text-left
                   hover:bg-zinc-100
                   focus:ring-2 focus:ring-blue-500 focus:bg-white
                   outline-none transition-all"
      >
        <CalendarIcon size={14} className="text-zinc-400 shrink-0" />
        <span className={`flex-1 truncate ${display ? "text-zinc-700 pr-5" : "text-zinc-400"}`}>
          {display || placeholder}
        </span>
      </button>
      {display && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-zinc-200 text-zinc-400 hover:text-zinc-700"
          aria-label="Clear date"
        >
          <X size={12} />
        </button>
      )}

      {open && (
        <div className="absolute -top-[800%] z-50 mt-1 p-3 bg-white rounded-xl ring-1 ring-zinc-200 shadow-lg">
          <DayPicker
            mode="single"
            selected={value}
            onSelect={(day) => {
              onChange(day);
              setOpen(false);
            }}
            disabled={minDate && { before: minDate }}
            showOutsideDays
            fixedWeeks
            weekStartsOn={1}
            classNames={{
              root: "rdp",
              months: "flex flex-col gap-4",
              month: "flex flex-col gap-4",
              month_caption: "flex justify-center pt-1 relative items-center",
              caption_label: "text-sm font-medium text-zinc-900",
              nav: "absolute top-0 inset-x-0 flex justify-between items-center h-9 px-1",
              button_previous:
                "inline-flex items-center justify-center size-7 bg-transparent p-0 opacity-50 hover:opacity-100 text-zinc-600",
              button_next:
                "inline-flex items-center justify-center size-7 bg-transparent p-0 opacity-50 hover:opacity-100 text-zinc-600",
              chevron: "size-4 fill-zinc-500",
              weekdays: "flex",
              weekday: "w-9 text-[0.8rem] font-normal text-zinc-500",
              week: "flex w-full mt-2",
              day: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20",
              day_button:
                "size-9 p-0 font-normal rounded-md text-zinc-700 hover:bg-zinc-100 aria-selected:opacity-100 cursor-pointer",
              selected:
                "bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white focus:bg-zinc-900 focus:text-white rounded-md",
              range_start: "bg-zinc-900 text-white rounded-l-md rounded-r-none",
              range_end: "bg-zinc-900 text-white rounded-r-md rounded-l-none",
              range_middle: "bg-zinc-100 text-zinc-900 rounded-none",
              today: "bg-zinc-100 font-semibold",
              outside: "text-zinc-400 opacity-50",
              disabled: "text-zinc-300 opacity-50 cursor-not-allowed",
              hidden: "invisible",
            }}
          />
        </div>
      )}
    </div>
  );
};

export default DvcCalander;
