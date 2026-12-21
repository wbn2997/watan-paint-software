import './StatusCard.css';

export default function StatusCard({ title, value }) {
  return (
    <article className="status-card">
      <p className="status-card__title">{title}</p>
      <p className="status-card__value">{value}</p>
    </article>
  );
}
