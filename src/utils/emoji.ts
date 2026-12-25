const VARIATION = /\uFE0F/g;

// 이모지 하나의 구조: 국기, 키캡, 지역기, 또는 (피부색이 붙을 수 있는) 그림 문자를 ZWJ로 이은 것
const PART = '\\p{Extended_Pictographic}\\uFE0F?\\p{Emoji_Modifier}?';
const STRUCTURE = new RegExp(
  `^(?:\\p{RI}{2}|[0-9#*]\\uFE0F\\u20E3|\\u{1F3F4}[\\u{E0020}-\\u{E007F}]+|${PART}(?:\\u200D${PART})*)$`,
  'u'
);

/** 유니코드 권장 이모지 목록. 'v' 플래그를 모르는 브라우저(iOS 16 이하)에서는 구조만 보고 서버가 판정한다 */
const RGI = (() => {
  try {
    return new RegExp('^\\p{RGI_Emoji}$', 'v');
  } catch {
    return null;
  }
})();

/** 목록에 없어도 이 실행 환경보다 나중에 나온 이모지(아직 배정되지 않은 코드)면 받는다 */
const isSingleEmoji = (value: string) =>
  STRUCTURE.test(value) && (!RGI || RGI.test(value) || /\p{Cn}/u.test(value));

/**
 * 이모지 하나면 표준 표기로, 아니면 null.
 * ⭐와 ⭐️, ❤와 ❤️처럼 보이지 않는 문자(U+FE0F)만 다른 표기를 한 형태로 맞춘다:
 * 모두 뗀 뒤, 원래 글자로 보이는 문자(❤, ♂ 등)에만 다시 붙이면 유니코드의 표준 표기가 된다.
 */
export function parseEmoji(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 64) return null;
  const points = [...value.trim().replace(VARIATION, '')];
  const emoji = points
    .map((point, i) =>
      /^\p{Emoji}$/u.test(point) &&
      !/^\p{Emoji_Presentation}$/u.test(point) &&
      !/^\p{Emoji_Modifier}$/u.test(points[i + 1] ?? '')
        ? `${point}\uFE0F`
        : point
    )
    .join('');
  return isSingleEmoji(emoji) ? emoji : null;
}
