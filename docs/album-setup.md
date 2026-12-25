# 사진첩 (`/album`) 설정

사진 파일은 Cloudflare R2에 저장하고, 앨범·사진 정보는 기존 MongoDB에 저장한다.
브라우저가 서명된 URL로 R2와 직접 주고받기 때문에 Vercel 함수는 파일을 다루지 않는다.
로그인은 사이트 공통 PIN 세션(`/api/auth`)을 쓴다.

## 1. R2 버킷 만들기

1. Cloudflare 대시보드 → R2 → 버킷 생성 (예: `ddfam-album`). 공개 접근은 켜지 않는다
2. R2 → API 토큰 관리 → 토큰 생성: 권한 "Object Read & Write", 위 버킷만 지정
3. 버킷 → 설정 → CORS 정책에 아래 내용 저장

```json
[
  {
    "AllowedOrigins": ["https://ddeung.vercel.app", "http://localhost:3005"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

## 2. 환경변수 (Vercel 프로젝트 + 로컬 `.env.local`)

| 이름 | 값 |
| --- | --- |
| `R2_ACCOUNT_ID` | Cloudflare 계정 ID |
| `R2_ACCESS_KEY_ID` | API 토큰의 Access Key ID |
| `R2_SECRET_ACCESS_KEY` | API 토큰의 Secret Access Key |
| `R2_BUCKET` | 버킷 이름 |
| `R2_ENDPOINT` | (선택) 로컬 테스트용 S3 호환 서버 주소. 있으면 `R2_ACCOUNT_ID` 대신 사용 |
| `R2_REGION` | (선택) 기본 `auto` |

`INSUNG_SESSION_SECRET`은 사이트 공통 로그인과 같은 값을 쓴다.

## 제한

- 한 번에 50장, 원본 25MB 이하, 사용자별 24시간 500장 (`src/constants/album.ts`)
- 브라우저에서 보기용(긴 변 2048px)·썸네일(400px) JPEG로 줄여 올린다. 원본은 보관하지 않는다
- 사진은 올린 사람만, 앨범은 만든 사람만 수정·삭제 (사진이 있는 앨범은 제목을 입력해 확인해야 삭제되고, 안의 사진·코멘트도 함께 지워진다)
