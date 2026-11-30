function Card({
  title,
  subtitle,
  description,
  value,
  valueTone = 'default',
  imageLabel,
  imageTone = 'default',
  actions,
}) {
  return (
    <article className="card">
      <div className={`card-image tone-${imageTone}`} aria-hidden="true">
        <span>{imageLabel || 'MC'}</span>
      </div>
      <div className="card-body">
        <div className="card-meta">
          <h3>{title}</h3>
          {value && <span className={`card-value tone-${valueTone}`}>{value}</span>}
        </div>
        {subtitle && <p className="card-subtitle">{subtitle}</p>}
        {description && <p className="card-text">{description}</p>}
        {actions && <div className="card-actions">{actions}</div>}
      </div>
    </article>
  );
}

export default Card;
