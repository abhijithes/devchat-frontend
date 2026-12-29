/** The round "@" for someone who was mentioned. */
const MentionBadge = ({ className = "size-6 text-[13px]", label }: { className?: string; label?: string }) => (
    <span
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={`shrink-0 centered rounded-full bg-violet-100 text-violet-700 font-semibold leading-none ${className}`}
    >
        @
    </span>
);

export default MentionBadge;
