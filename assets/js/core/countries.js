const COUNTRY_CODES = [
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX',
  'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ',
  'BR', 'BS', 'BT', 'BV', 'BW', 'BY', 'BZ', 'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK',
  'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM',
  'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FM', 'FO', 'FR',
  'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS',
  'GT', 'GU', 'GW', 'GY', 'HK', 'HM', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN',
  'IO', 'IQ', 'IR', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN',
  'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV',
  'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ',
  'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NF', 'NG', 'NI',
  'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM',
  'PN', 'PR', 'PS', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC',
  'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV',
  'SX', 'SY', 'SZ', 'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR',
  'TT', 'TV', 'TW', 'TZ', 'UA', 'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI',
  'VN', 'VU', 'WF', 'WS', 'XK', 'YE', 'YT', 'ZA', 'ZM', 'ZW'
];

const PRIORITY_COUNTRY_CODES = ['VN', 'CN', 'KR', 'JP', 'TH', 'US'];
const COUNTRY_NAME_OVERRIDES = {
  XK: 'Kosovo'
};

const displayNames = typeof Intl !== 'undefined' && Intl.DisplayNames
  ? new Intl.DisplayNames(['en'], { type: 'region' })
  : null;

function countryName(code) {
  const normalizedCode = String(code || '').trim().toUpperCase();
  return COUNTRY_NAME_OVERRIDES[normalizedCode] || displayNames?.of(normalizedCode) || normalizedCode;
}

function normalizeCountryName(value) {
  return String(value || '')
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const generatedCountryNames = COUNTRY_CODES.map((code) => [code, countryName(code)]);
const countryNameMap = new Map(generatedCountryNames.map(([code, name]) => [normalizeCountryName(name), code]));
const countryAliases = new Map(Object.entries({
  korea: 'KR',
  'south korea': 'KR',
  'republic of korea': 'KR',
  'north korea': 'KP',
  'viet nam': 'VN',
  vietnam: 'VN',
  'thai land': 'TH',
  thailand: 'TH',
  usa: 'US',
  'u s a': 'US',
  'u s': 'US',
  us: 'US',
  'united states of america': 'US',
  uk: 'GB',
  britain: 'GB',
  'great britain': 'GB',
  russia: 'RU',
  laos: 'LA',
  syria: 'SY',
  iran: 'IR',
  moldova: 'MD',
  bolivia: 'BO',
  tanzania: 'TZ',
  brunei: 'BN',
  'czech republic': 'CZ',
  'cape verde': 'CV',
  'ivory coast': 'CI',
  taiwan: 'TW'
}).map(([name, code]) => [normalizeCountryName(name), code]));

function uniqueCountryNames(codes) {
  return [...new Set(codes.map(countryName))];
}

const priorityNames = uniqueCountryNames(PRIORITY_COUNTRY_CODES);
const countryNames = uniqueCountryNames(COUNTRY_CODES)
  .filter((name) => !priorityNames.includes(name))
  .sort((a, b) => a.localeCompare(b));

export const COUNTRY_PRESETS = ['All', ...priorityNames, ...countryNames];

export function countryKey(value) {
  const raw = String(value || '').trim();
  const upper = raw.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) return upper;
  const normalized = normalizeCountryName(raw);
  return countryAliases.get(normalized) || countryNameMap.get(normalized) || '';
}

export function countryDisplayName(value) {
  const code = countryKey(value);
  return code ? countryName(code) : String(value || '').trim();
}

export function countryFlag(value) {
  const code = countryKey(value);
  if (code === 'UN') return '\u{1F1FA}\u{1F1F3}';
  if (!/^[A-Z]{2}$/.test(code)) return '\u{1F3F3}\uFE0F';
  return [...code].map((char) => String.fromCodePoint(127397 + char.charCodeAt(0))).join('');
}
