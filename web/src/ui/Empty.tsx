import { useNavigate } from 'react-router';

/** An empty state with an optional button to another screen (the old empty()). */
export function Empty({ title, text, button, to }: { title: string; text: string; button?: string; to?: string }) {
  const nav = useNavigate();
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{text}</p>
      {button && to && <button className="btn pri" onClick={() => nav(to)}>{button}</button>}
    </div>
  );
}
