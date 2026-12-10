import { Star } from "lucide-react";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export default function StarRating({ value = 0, onChange, readOnly = false, size = "md" }) {
  const iconSize = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex items-center gap-1" role={readOnly ? "img" : "radiogroup"} aria-label={`Rating: ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= value;
          if (readOnly) {
            return (
              <Star
                key={star}
                className={`${iconSize} ${
                  filled ? "fill-amber-400 text-amber-400" : "text-slate-300"
                }`}
              />
            );
          }
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange?.(star)}
              className="rounded-md p-0.5 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label={`Rate ${star} star${star > 1 ? "s" : ""} - ${RATING_LABELS[star]}`}
              aria-checked={value === star}
              role="radio"
            >
              <Star
                className={`${iconSize} ${
                  filled
                    ? "fill-amber-400 text-amber-400"
                    : "text-slate-300 hover:text-amber-300"
                }`}
              />
            </button>
          );
        })}
      </div>
      {!readOnly && value > 0 && (
        <span className="ml-1 text-sm font-medium text-slate-600">
          {value}/5 · {RATING_LABELS[value]}
        </span>
      )}
    </div>
  );
}
