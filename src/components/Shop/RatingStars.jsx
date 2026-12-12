import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faStar } from '@fortawesome/free-solid-svg-icons';

/**
 * Read-only star rating. Renders full stars based on the rounded average and
 * keeps an accessible text label for screen readers.
 */
const RatingStars = ({ rating = 0, count = null, size = 'sm', className = '' }) => {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  const filled = Math.round(value);
  const iconSize = size === 'lg' ? 'text-base' : 'text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1 ${className}`}
      role="img"
      aria-label={`${value.toFixed(1)} / 5${count ? ` (${count})` : ''}`}
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <FontAwesomeIcon
          key={index}
          icon={faStar}
          className={iconSize}
          style={{
            color: index < filled ? '#f59e0b' : 'var(--pf-line)',
          }}
          aria-hidden="true"
        />
      ))}
    </span>
  );
};

export default RatingStars;
