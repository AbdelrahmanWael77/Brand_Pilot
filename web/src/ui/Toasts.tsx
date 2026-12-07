import { useToasts } from './toast.ts';

export function Toasts() {
  const list = useToasts((s) => s.list);
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={'toast ' + t.kind} role={t.kind === 'err' ? 'alert' : 'status'}>{t.text}</div>
      ))}
    </div>
  );
}
