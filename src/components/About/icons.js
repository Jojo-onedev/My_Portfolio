import {
  faGraduationCap,
  faBriefcase,
  faBuilding,
  faCalendarAlt,
  faTrophy,
  faAward,
  faCertificate,
  faCode,
  faUsers,
  faComments,
  faLightbulb,
} from '@fortawesome/free-solid-svg-icons';

const ICONS = {
  graduationCap: faGraduationCap,
  briefcase: faBriefcase,
  building: faBuilding,
  calendar: faCalendarAlt,
  trophy: faTrophy,
  award: faAward,
  certificate: faCertificate,
  code: faCode,
  users: faUsers,
  comments: faComments,
  lightbulb: faLightbulb,
};

export const ICON_CHOICES = Object.keys(ICONS);

export const getIcon = (name, fallback) => ICONS[name] || ICONS[fallback] || faAward;
