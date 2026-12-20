const icons={
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  closed:'M3 3l18 18M9 5Q16 3 22 12l-3 4M16 18Q8 22 2 12l4-5M10 10a3 3 0 0 0 4 4',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  open:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
  play:'M6 4l13 8-13 8Z',stop:'M5 5h14v14H5Z',close:'M6 6l12 12M18 6 6 18'
};
export function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'}
