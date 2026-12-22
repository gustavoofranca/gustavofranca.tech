import { cn } from "@/lib/cn";

type Props = {
  id: string;
  name: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  multiline?: boolean;
  type?: "text" | "email";
  autoComplete: string;
  minLength?: number;
  maxLength: number;
};

// Linha única de ponta a ponta: só a borda de baixo. O erro engrossa a linha para 2 px e
// a pinta de rubi, além do ícone e do texto (a cor nunca sozinha).
const controlClass =
  "w-full rounded-none border-0 border-b border-fg bg-transparent px-0 py-3 text-xl text-fg transition-colors duration-(--duration-fast) placeholder:text-muted hover:border-accent aria-invalid:border-b-2 aria-invalid:border-accent";

// Erro e dica ficam ligados ao campo por aria-describedby (WCAG 3.3.1 e qualidade.md).
export function FormField({
  id,
  name,
  label,
  error,
  hint,
  multiline = false,
  type = "text",
  autoComplete,
  minLength,
  maxLength,
}: Props) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;
  const shared = {
    id,
    name,
    required: true,
    autoComplete,
    maxLength,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    className: cn(controlClass, multiline && "min-h-40 resize-y"),
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-fg">
        {label}
      </label>
      {multiline ? (
        <textarea {...shared} minLength={minLength} rows={6} />
      ) : (
        <input {...shared} type={type} minLength={minLength} />
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          className="flex items-start gap-2 text-sm font-semibold text-accent"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="mt-px size-5 shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 7v6M12 17h.01" />
          </svg>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
