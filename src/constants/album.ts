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
