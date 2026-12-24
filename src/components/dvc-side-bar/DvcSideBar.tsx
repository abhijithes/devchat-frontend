import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

interface DvcSideBarProps {
  title?: string;
  active: boolean;
  onClose: () => void;
  children?: ReactNode;
}

const DvcSideBar = ({ active, children, onClose, title }: DvcSideBarProps) => {
  const asideViewRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // The listeners below stay for as long as the panel is open, and use the newest onClose.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // A click outside or Escape closes it
  useEffect(() => {
    if (!active) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (!asideViewRef.current?.contains(event.target as Node)) closeRef.current();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };

    // Later, to skip the click that opened it
    const timer = setTimeout(() => document.addEventListener("mousedown", handleClickOutside), 150);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active]);

  // Dragging the left edge changes the width
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (event: MouseEvent) => {
      if (asideViewRef.current) asideViewRef.current.style.width = `${window.innerWidth - event.clientX}px`;
    };
    const handleMouseUp = () => setIsDragging(false);

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  return (
    <div
      ref={asideViewRef}
      // Out of sight, it is out of reach of the keyboard and screen readers too.
      inert={!active}
      className={`w-full md:min-w-[30vw] md:w-[40vw] h-screen bg-white shadow-2xl py-8 fixed top-0 
        ${active ? "right-0" : "-right-full"} 
        z-[999] ${isDragging ? "" : "transition-all duration-400"} `}
    >
      <div
        onMouseDown={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        className="w-[8px] h-full absolute top-0 left-0 border-l-2 border-dotted border-zinc-300 hover:border-zinc-500 cursor-e-resize  "
      ></div>
      <div className="flex items-center justify-between border-b border-zinc-200 px-8 pb-3">
        <h1 className="text-lg md:text-2xl font-semibold">
          {title || "Dev chats"}
        </h1>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="text-zinc-600 hover:text-zinc-900 cursor-pointer hover:scale-110 transition-transform"
        >
          <X />
        </button>
      </div>
      <div className="w-full px-8 py-5 h-full overflow-auto">{children}</div>
    </div>
  );
};

export default DvcSideBar;
