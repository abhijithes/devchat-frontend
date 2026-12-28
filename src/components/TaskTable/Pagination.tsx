interface PaginationProps {
    current: number;
    total: number;
    onChange: (page: number) => void;
}

const MAX_NUMBERS = 5;

const Pagination = ({ current, total, onChange }: PaginationProps) => {
    const first = Math.max(current - 2, 1);
    const numbers = Array.from({ length: MAX_NUMBERS }, (_, i) => first + i).filter((number) => number <= total);

    const stepStyle =
        "px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium";

    return (
        <section className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-600">
                Showing page {current} of {total}
            </p>
            <div className="flex items-center gap-2">
                <button onClick={() => onChange(current - 1)} disabled={current <= 1} className={stepStyle}>
                    Previous
                </button>

                <div className="flex items-center gap-1">
                    {numbers.map((number) => (
                        <button
                            key={number}
                            onClick={() => onChange(number)}
                            className={`px-3 py-1 rounded-md border ${
                                number === current ? "bg-[var(--color-accent)] text-white" : "bg-white text-black"
                            }`}
                        >
                            {number}
                        </button>
                    ))}
                </div>

                <button onClick={() => onChange(current + 1)} disabled={current >= total} className={stepStyle}>
                    Next
                </button>
            </div>
        </section>
    );
};

export default Pagination;
