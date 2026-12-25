// 공유 카드는 첫 생성에 몇 초 걸려서 5장에 들어설 때 미리 요청하고, 피날레에서 같은 요청을 이어 받는다
const requests = new Map<string, Promise<Blob>>();

const cardUrl = (year: number, viewer: string, hits: number, asked: number) =>
  `/api/sequence/recap/${year}/card?${new URLSearchParams({ player: viewer, hits: String(hits), asked: String(asked) })}`;

export function loadCard(year: number, viewer: string, hits: number, asked: number): Promise<Blob> {
  const url = cardUrl(year, viewer, hits, asked);
  const cached = requests.get(url);
  if (cached) return cached;
  const request = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`카드 응답 ${response.status}`);
    return response.blob();
  });
  // 실패한 요청은 남겨 두지 않아야 "다시 만들기"가 새로 요청한다
  request.catch(() => requests.delete(url));
  requests.set(url, request);
  return request;
}
