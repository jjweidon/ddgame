import localFont from 'next/font/local';

// 이 화면에 쓰는 글자만 담은 Pretendard Variable. 문구를 바꾸면 scripts/build-recap-fonts.py를 다시 실행한다
export const recapFont = localFont({
  src: './fonts/PretendardRecap.woff2',
  variable: '--font-recap',
  weight: '45 920',
  display: 'swap'
});
