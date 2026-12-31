// 依背景亮度挑選看得最清楚的文字顏色(WCAG 對比度)。
export const INK = '#1C0F45';
export const PAPER = '#FFFFFF';

const channel = (value) => {
  const ratio = value / 255;
  return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
};

function luminance(hex) {
  const [red, green, blue] = [1, 3, 5].map((at) => channel(parseInt(hex.slice(at, at + 2), 16)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(first, second) {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

export const textOn = (background) =>
  contrast(background, INK) >= contrast(background, PAPER) ? INK : PAPER;
