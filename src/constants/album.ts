// 사진첩 제한값 (클라이언트·서버 공통)
export const ALBUM_MAX_FILES_PER_BATCH = 50; // 한 번에 고를 수 있는 사진 수
export const ALBUM_MAX_SOURCE_BYTES = 25 * 1024 * 1024; // 리사이즈 전 원본 파일 최대 크기
export const ALBUM_DISPLAY_MAX_EDGE = 2048; // 보기용 긴 변(px)
export const ALBUM_THUMB_MAX_EDGE = 400; // 썸네일 긴 변(px)
export const ALBUM_JPEG_QUALITY = 0.85;
export const ALBUM_MAX_DISPLAY_BYTES = 5 * 1024 * 1024; // 서버가 받아주는 보기용 파일 최대 크기
export const ALBUM_MAX_THUMB_BYTES = 512 * 1024;
export const ALBUM_DAILY_PHOTO_LIMIT = 500; // 사용자별 24시간 업로드 한도
export const ALBUM_PHOTO_PAGE_SIZE = 60;
export const ALBUM_TITLE_MAX = 50;
export const ALBUM_DESCRIPTION_MAX = 200;
export const ALBUM_PLACE_MAX = 30;
export const PHOTO_TITLE_MAX = 40;
export const PHOTO_COMMENT_MAX = 300;
export const PHOTO_COMMENT_LIMIT = 200; // 사진 한 장에 달 수 있는 코멘트 수
export const ALBUM_TOP_PHOTO_LIMIT = 60; // 반응순에서 보여 주는 최대 장수
export const ALBUM_ACTIVITY_DAYS = 30;
export const ALBUM_ACTIVITY_LIMIT = 30;
export const ALBUM_MEMORY_MIN_PHOTOS = 10; // 이보다 적으면 다시 보기를 숨긴다
export const ALBUM_MEMORY_WINDOW_DAYS = 3;
export const ALBUM_FILM_PHOTOS = 14; // 필름 띠에 흘리는 사진 수
export const ALBUM_FILM_MIN_PHOTOS = 6;

// 앨범 표지 색 (흰 글자 기준 대비 5.9:1 이상)
export const ALBUM_COLORS = {
  green: { label: '초록', value: '#1f5d45' },
  navy: { label: '남색', value: '#27476e' },
  wine: { label: '와인', value: '#8c2f39' },
  ochre: { label: '황토', value: '#8a5a12' },
  purple: { label: '보라', value: '#5b3f73' },
  charcoal: { label: '먹색', value: '#3a3f45' }
} as const;
export type AlbumColor = keyof typeof ALBUM_COLORS;
export const ALBUM_COLOR_KEYS = Object.keys(ALBUM_COLORS) as AlbumColor[];
export const DEFAULT_ALBUM_COLOR: AlbumColor = 'green';

// 사진 반응: 항상 보여 주는 기본 이모지 (표기는 parseEmoji가 돌려주는 표준형)
export const BASE_REACTIONS = ['❤️', '👍', '👎', '🐷', '⭐'] as const;

// v0.1에서 저장한 도장 값. DB는 그대로 두고 읽을 때 이모지로 바꾼다
export const LEGACY_REACTIONS: Record<string, string> = {
  love: '❤️',
  funny: '😂',
  legend: '👑',
  miss: '🥲',
  fire: '🔥'
};

// 이모지 선택창 목록 (여기 없는 이모지는 직접 입력)
export const PICKER_EMOJIS = [
  ...['😂', '🤣', '😆', '😊', '😍', '🥰', '😘', '😎', '🤩', '🥳', '😋', '😜', '🤪', '😏', '🙃', '😇'],
  ...['🥲', '😢', '😭', '🥺', '😤', '😡', '🤬', '😱', '😳', '🫣', '🤔', '🫠', '😴', '🤢', '🤮', '😵'],
  ...['🤡', '👻', '💀', '💩', '😈', '👽', '🙈', '👏', '🙌', '🙏', '🤝', '👌', '✌️', '🤟', '💪', '🫶'],
  ...['👀', '👑', '🔥', '✨', '🎉', '🎂', '🎁', '🎄', '💯', '💥', '💔', '💖', '💙', '💚', '💛', '🖤'],
  ...['🐶', '🐱', '🐻', '🐰', '🐵', '🐔', '🦖', '🌸', '🌈', '☀️', '🌊', '🍺', '🍻', '🍗', '🍜', '⚽']
];
