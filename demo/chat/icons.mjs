const paths={
  panel:'M3 4h18v16H3zM9 4v16',
  new:'M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M17 4l3 3M11 10l7-7 3 3-7 7-4 1Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  catalog:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  git:'M9 21v-4c-5 1-5-3-6-3M15 21v-4c0-1 0-1.5-1-2 4-.4 7-2.3 7-6 0-1.4-.5-2.5-1.4-3.5.3-.8.4-2.2 0-3.3-1.6-.3-3.9 1.3-4.4 1.6-2.2-.5-4.2-.5-6.4 0C8.3 3.5 6 1.9 4.4 2.2 4 3.3 4.1 4.7 4.4 5.5 3.5 6.5 3 7.6 3 9c0 3.7 3 5.6 7 6-1 .5-1 1-1 2',
  down:'M5 9l7 7 7-7',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18L18 6',
  plot:'M3 4v17h18M8 16v-5m5 5V5m5 11V8',
  shape:'M2 20L11 3l5 9M22 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0M2 20h8',
  send:'M12 20V4M5 11l7-7 7 7',bottom:'M12 4v16m7-7-7 7-7-7',
  download:'M12 3v12M7 10l5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5q0-2-2-2H5q-2 0-2 2v8q0 2 2 2',
  check:'M5 12l4.5 4.5L19 7',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18Z',
  edit:'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15Z',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6M9 17h4',
  retry:'M4 11a8 8 0 1 1 2 7M3 5v7h7',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  stop:'M6 6H18V18H6Z'
};
export function icon(key) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="'+(key==='stop'?'currentColor':'none')+'" stroke-width="'+(key==='send'?2.3:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
