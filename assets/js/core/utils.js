import { countryDisplayName, countryFlag as flagForCountry, countryKey } from './countries.js';
import { profileMatchesUserName } from './profile-identities.js';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

export function formatBytes(bytes = 0) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = Number(bytes) || 0;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

export function ageFromBirthdate(birthdate) {
  if (!birthdate) return '';
  const date = new Date(birthdate);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  const monthDelta = now.getMonth() - date.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < date.getDate())) age -= 1;
  return String(age);
}

export function dateLabel(value) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function firstImage(image) {
  return image?.files?.[0]?.url || '';
}

export function profileByUser(profiles, userName) {
  return profiles.find((profile) => profileMatchesUserName(profile, userName));
}

export function imageById(images, imageId) {
  return images.find((image) => image.id === imageId);
}

export function countryFlag(code) {
  return flagForCountry(code);
}

export { countryDisplayName, countryKey };

export function unique(values) {
  return [...new Set(values.filter(Boolean))];
}
