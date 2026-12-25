import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * 사진 파일 저장소 (Cloudflare R2, S3 호환).
 * 파일 바이트는 서버를 거치지 않는다: 여기서는 서명된 URL만 만들고, 브라우저가 R2와 직접 주고받는다.
 * 로컬 테스트는 R2_ENDPOINT로 MinIO 같은 S3 호환 서버를 가리키면 된다.
 */

export type PhotoVariant = 'display' | 'thumb';

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const VIEW_URL_WINDOW_SECONDS = 60 * 60;

let client: S3Client | null = null;

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
  return value;
};

const getBucket = () => requireEnv('R2_BUCKET');

function getClient() {
  if (client) return client;
  const endpoint = process.env.R2_ENDPOINT || `https://${requireEnv('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`;
  client = new S3Client({
    region: process.env.R2_REGION || 'auto',
    endpoint,
    forcePathStyle: true,
    // 기본값(WHEN_SUPPORTED)이면 서명 URL에 빈 본문의 체크섬이 박혀서 브라우저 PUT이 거절된다
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: requireEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('R2_SECRET_ACCESS_KEY')
    }
  });
  return client;
}

export const photoKey = (albumId: string, photoId: string, variant: PhotoVariant) =>
  `albums/${albumId}/${photoId}/${variant}.jpg`;

/** 브라우저가 파일을 직접 올릴 PUT URL (5분) */
export function signUpload(key: string) {
  return getSignedUrl(
    getClient(),
    new PutObjectCommand({ Bucket: getBucket(), Key: key, ContentType: 'image/jpeg' }),
    { expiresIn: UPLOAD_URL_TTL_SECONDS }
  );
}

/**
 * 보기용 GET URL. 서명 시각을 1시간 단위로 맞춰 같은 시간대에는 URL이 같게 만든다
 * → 새로고침해도 브라우저 캐시를 그대로 쓴다. 유효기간 2시간이라 최소 1시간은 남는다.
 */
export function signView(key: string, downloadName?: string) {
  const windowMs = VIEW_URL_WINDOW_SECONDS * 1000;
  const signingDate = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ...(downloadName && {
        ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
      })
    }),
    { expiresIn: VIEW_URL_WINDOW_SECONDS * 2, signingDate }
  );
}

/** 올라간 파일의 크기. 없으면 null */
export async function getObjectSize(key: string): Promise<number | null> {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: getBucket(), Key: key }));
    return head.ContentLength ?? 0;
  } catch (error: any) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NotFound') return null;
    throw error;
  }
}

export async function deleteObjects(keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) {
    const chunk = keys.slice(i, i + 1000);
    if (chunk.length === 0) continue;
    const result = await getClient().send(
      new DeleteObjectsCommand({
        Bucket: getBucket(),
        Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true }
      })
    );
    // 일부만 실패하면 예외 없이 Errors로 온다
    if (result.Errors?.length) console.error('R2 파일 삭제 일부 실패:', result.Errors);
  }
}
