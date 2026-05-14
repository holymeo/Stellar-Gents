const iconDefinitions = {
  archive: { id: 'icon-archive', width: 30, height: 30, viewBox: '0 0 30 30' },
  arrowLeft: { id: 'icon-arrow-left', width: 37, height: 30, viewBox: '0 0 37 30' },
  arrowRight: { id: 'icon-arrow-right', width: 37, height: 30, viewBox: '0 0 37 30' },
  arrowsLeft: { id: 'icon-arrows-left', width: 17, height: 30, viewBox: '0 0 17 30' },
  arrowsRight: { id: 'icon-arrows-right', width: 17, height: 30, viewBox: '0 0 17 30' },
  bin: { id: 'icon-bin', width: 28, height: 30, viewBox: '0 0 28 30' },
  birthday: { id: 'icon-birthday', width: 28, height: 30, viewBox: '0 0 28 30' },
  caretDown: { id: 'icon-caret-down', width: 30, height: 17, viewBox: '0 0 30 17' },
  categories: { id: 'icon-categories', width: 32, height: 30, viewBox: '0 0 32 30' },
  dots: { id: 'icon-dots-horizontal', width: 30, height: 6, viewBox: '0 0 30 6' },
  extra: { id: 'icon-extra', width: 30, height: 30, viewBox: '0 0 30 30' },
  filter: { id: 'icon-filter', width: 37, height: 30, viewBox: '0 0 37 30' },
  gear: { id: 'icon-gear', width: 30, height: 30, viewBox: '0 0 30 30' },
  home: { id: 'icon-home', width: 33, height: 30, viewBox: '0 0 33 30' },
  image: { id: 'icon-image', width: 30, height: 30, viewBox: '0 0 30 30' },
  large: { id: 'icon-large', width: 29, height: 30, viewBox: '0 0 29 30' },
  link: { id: 'icon-link', width: 56, height: 30, viewBox: '0 0 56 30' },
  linkBluesky: { id: 'icon-link-bluesky', width: 34, height: 30, viewBox: '0 0 34 30' },
  linkDouyin: { id: 'icon-link-douyin', width: 30, height: 30, viewBox: '0 0 30 30' },
  linkFacebook: { id: 'icon-link-facebook', width: 30, height: 30, viewBox: '0 0 30 30' },
  linkFansone: { id: 'icon-link-fansone', width: 161, height: 30, viewBox: '0 0 161 30' },
  linkInstagram: { id: 'icon-link-instagram', width: 30, height: 30, viewBox: '0 0 30 30' },
  linkLinktree: { id: 'icon-link-linktree', width: 30, height: 30, viewBox: '0 0 30 30' },
  linkOnlyfans: { id: 'icon-link-onlyfans', width: 45, height: 30, viewBox: '0 0 45 30' },
  linkX: { id: 'icon-link-x', width: 29, height: 30, viewBox: '0 0 29 30' },
  location: { id: 'icon-location', width: 25, height: 30, viewBox: '0 0 25 30' },
  medium: { id: 'icon-medium', width: 31, height: 31, viewBox: '0 0 31 31' },
  mixerHorizontal: { id: 'icon-mixer-horizontal', width: 35, height: 30, viewBox: '0 0 35 30' },
  person: { id: 'icon-person', width: 25, height: 30, viewBox: '0 0 25 30' },
  pencil: { id: 'icon-pencil', width: 30, height: 30, viewBox: '0 0 30 30' },
  plus: { id: 'icon-plus', width: 30, height: 30, viewBox: '0 0 30 30' },
  search: { id: 'icon-magnifying-glass', width: 30, height: 30, viewBox: '0 0 30 30' },
  small: { id: 'icon-small', width: 30, height: 30, viewBox: '0 0 30 30' },
  x: { id: 'icon-x', width: 30, height: 30, viewBox: '0 0 30 30' }
};

const iconAliases = {
  close: 'x',
  collapsedinfoimage: 'arrowsRight',
  edit: 'pencil',
  linkFansome: 'linkFansone',
  lock: 'search',
  refresh: 'arrowsLeft',
  save: 'archive',
  settings: 'gear',
  trash: 'bin',
  user: 'person'
};

function iconClassNames(className, sourceClassName) {
  return [...new Set(`${className} ${sourceClassName}`.trim().split(/\s+/).filter(Boolean))].join(' ');
}

export function icon(name, className = 'icon') {
  const definition = iconDefinitions[iconAliases[name] || name] || iconDefinitions.dots;
  const sourceClassName = definition.id;
  const classes = iconClassNames(className, sourceClassName);
  return `<svg class="${classes}" width="${definition.width}" height="${definition.height}" viewBox="${definition.viewBox}" style="--icon-source-width: ${definition.width}; --icon-source-height: ${definition.height};" aria-hidden="true" focusable="false"><use href="/assets/design/icons.svg#${definition.id}"></use></svg>`;
}
