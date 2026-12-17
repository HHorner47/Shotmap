import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const control =
  'min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200';

type Labeled = { label: string; hint?: ReactNode };

export function TextField({ label, hint, className = '', ...props }: Labeled & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold text-gray-700">{label}</span>
      <input id={id} {...props} className={control} />
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export function TextArea({ label, hint, className = '', ...props }: Labeled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold text-gray-700">{label}</span>
      <textarea id={id} rows={3} {...props} className={`${control} py-2`} />
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export function SelectField({
  label,
  hint,
  className = '',
  children,
  ...props
}: Labeled & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold text-gray-700">{label}</span>
      <select id={id} {...props} className={control}>
        {children}
      </select>
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}
