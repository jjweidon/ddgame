import { ALBUM_MEMORY_WINDOW_DAYS } from '@/constants/album';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 앨범 날짜가 오늘과 월·일이 가까우면(앞뒤 3일) 몇 년 전인지, 아니면 null.
 * 앨범 날짜의 N주년과 오늘의 차이로 계산해서 12월 30일과 1월 2일처럼 해를 넘겨도 이어진다.
 * 며칠 전에 만든 앨범은 해가 바뀌었어도 추억으로 치지 않는다.
 */
export function yearsAgoAroundToday(albumDate: string, today: string): number | null {
  const [year, month, day] = albumDate.split('-').map(Number);
  const todayMs = Date.parse(today);
  const roughYears = Number(today.slice(0, 4)) - year;
  for (const years of [roughYears - 1, roughYears, roughYears + 1]) {
    if (years < 1) continue;
    const anniversary = Date.UTC(year + years, month - 1, day);
    if (Math.abs(anniversary - todayMs) <= ALBUM_MEMORY_WINDOW_DAYS * DAY_MS) return years;
  }
  return null;
}
