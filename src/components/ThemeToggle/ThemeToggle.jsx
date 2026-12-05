import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSun, faMoon } from '@fortawesome/free-solid-svg-icons';
import { useDarkMode } from '../../context/DarkModeContext';

/**
 * Bouton de bascule clair / sombre.
 * Icônes FontAwesome, état persisté dans le DarkModeContext.
 */
const ThemeToggle = ({ className = '' }) => {
  const { theme, toggleTheme } = useDarkMode();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`portfolio-theme-toggle ${className}`}
      aria-label={isDark ? 'Activer le mode clair' : 'Activer le mode sombre'}
      title={isDark ? 'Mode clair' : 'Mode sombre'}
    >
      <FontAwesomeIcon icon={isDark ? faSun : faMoon} aria-hidden="true" />
    </button>
  );
};

export default ThemeToggle;
