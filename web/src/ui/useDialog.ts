import { useEffect, useEffectEvent, type RefObject } from 'react';

/** A modal dialog's keyboard behaviour (the old page's modal handling, 5449 + postRefocus): focus moves into it on
 *  open, Tab stays inside, Escape anywhere closes it, and focus returns to what opened it. */
export function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  /* the latest onClose, called from the key listener without re-adding it */
  const close = useEffectEvent(() => onClose());
  useEffect(() => {
    const prev = document.activeElement;
    const box = ref.current;
    const items = () => [...(box?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])') || [])]
      .filter((x) => !x.hasAttribute('disabled'));
    (items()[0] || box)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || !box) return;
      const it = items();
      if (!it.length) return;
      const first = it[0], last = it[it.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus();
    };
  }, [ref]);
}
