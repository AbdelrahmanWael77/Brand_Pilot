import { useEffect, useEffectEvent, useRef, type CSSProperties } from 'react';

/** A colour picker that reports only when the person settles on a colour (the native `change` event, as the old
 *  page's data-c). React's onChange would fire on every drag step (`input`). */
export function ColorInput({ value, onCommit, label, style }: { value: string; onCommit(v: string): void; label?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLInputElement>(null);
  /* the latest onCommit, called from the listener without re-adding it */
  const commit = useEffectEvent((v: string) => onCommit(v));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = () => commit(el.value);
    el.addEventListener('change', h);
    return () => el.removeEventListener('change', h);
  }, []);
  useEffect(() => { if (ref.current) ref.current.value = value; }, [value]);
  return <input ref={ref} type="color" defaultValue={value} aria-label={label} style={style} />;
}
