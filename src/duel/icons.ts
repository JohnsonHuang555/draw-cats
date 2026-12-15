const glyph = (name: string, shape: string) =>
  '<svg class="symbol" role="img" aria-label="' +
  name +
  '" viewBox="0 0 32 32" stroke="#322e32" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><title>' +
  name +
  '</title>' +
  shape +
  '</svg>';
const hand = (name: string, color: string, shape: string) =>
  glyph(name, '<g stroke-width="1.45" fill="' + color + '">' + shape + '</g>');
const signs = [
  hand(
    '石頭',
    '#ffa076',
    '<path d="M7 25Q2 21 3 12Q3 8 7 9Q6 4 11 5Q14 1 18 5Q23 3 24 8Q29 7 29 13V18Q29 22 25 26L24 29H9Z"/><path fill="none" d="M7 9V14M11 5V12Q11 16 15 15M18 5V13Q18 17 21 17T24 14V8M24 14Q25 17 29 15"/><path d="M4 18Q4 14 8 13H15Q19 13 18 16T11 19Q14 20 14 23"/><path d="M9 26H24" fill="none"/>',
  ),
  hand(
    '剪刀',
    '#80d5f6',
    '<path d="M9 29L8 25Q4 22 5 16Q5 13 10 13L6 5C4 1 9-1 11 3L16 12L21 3C23-1 28 1 26 5L22 14Q27 12 27 17V20Q27 24 23 26V29Z"/><path d="M22 14Q18 11 17 15L16 18Q16 22 20 21L22 18Q21 23 26 21"/><path d="M5 18Q5 14 10 14L16 16Q18 20 14 21L10 20Q13 21 13 24"/><path fill="none" d="M9 26H23"/>',
  ),
  hand(
    '布',
    '#ffdd79',
    '<path d="M10 29L9 26L2 17C0 13 4 12 6 14L9 17L6 7C5 3 10 2 11 6L13 13L12 4C12 0 17 0 17 4L18 12L19 5C20 1 24 2 24 6L23 14L26 9Q29 6 30 11L27 21Q26 24 23 26V29Z"/><path d="M9 17Q14 16 16 22M10 26H23" fill="none"/>',
  ),
];
const fishIcon = glyph(
  '小魚乾',
  '<path fill="#f1aa53" d="M2 16Q10 3 22 13L30 8 28 16 30 24 22 19Q10 29 2 16Z"/><circle cx="8" cy="15" r="1"/><path d="M12 10Q17 16 12 22M18 14 19 17" fill="none"/>',
);
const lockIcon = glyph(
  '已鎖定',
  '<path d="M9 15V10a7 7 0 1 1 14 0V15" fill="none" stroke-width="3"/><rect x="5" y="13" width="22" height="16" rx="4" fill="#ffd478"/><path d="M16 19V23" stroke-width="3"/>',
);
const skillIcon = glyph(
  '技能',
  '<path d="M16 1 21 11 30 16 21 21 16 31 11 21 2 16 11 11Z" fill="#eca5a2"/><circle cx="16" cy="16" r="3" fill="#fff"/>',
);
const paw = glyph(
  '貓掌',
  '<g fill="#ff9aac" stroke="#87464c"><ellipse cx="6" cy="13" rx="3.2" ry="4"/><ellipse cx="12" cy="7" rx="3.3" ry="4"/><ellipse cx="21" cy="7" rx="3.3" ry="4"/><ellipse cx="27" cy="13" rx="3" ry="4"/><path d="M6 24Q6 20 12 16Q16 12 20 16Q29 22 25 27Q23 30 16 27Q6 31 6 24Z"/></g>',
);
const navIcons = [
  'M3 11L4 3L9 7Q12 6 15 7L20 3L21 11C26 25 -2 25 3 11ZM8 12v1m8-1v1m-6 3q2 2 4 0',
  'M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4',
  'M5 3h14v18H5zM5 6h14M12 9l3 4-3 4-3-4z',
  'M12 6Q6 2 2 5v15q5-3 10 0 5-3 10 0V5q-4-3-10 1v14',
  'M6 4H4v17h16V4h-2M8 2h8v5H8zM8 13l3 3 5-6',
];
function navIcon(i: number) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
    navIcons[i] +
    '"/></svg>'
  );
}
export { signs, fishIcon, lockIcon, skillIcon, paw, navIcon };
