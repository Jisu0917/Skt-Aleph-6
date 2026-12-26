const url = process.env.NEXT_PUBLIC_STUDY_URL;
const key = process.env.NEXT_PUBLIC_STUDY_KEY;

export async function requestDiary(op: string, data: Record<string, unknown>) {
  const remote = Boolean(url && key);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (remote && key) headers.apikey = key;
  const post = remote || op !== "read";
  const response = await fetch(
    remote ? url + "/rest/v1/rpc/study6_diary" : "/api/diary",
    {
      method: post ? "POST" : "GET",
      headers,
      body: post ? JSON.stringify({ op, data }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    },
  );
  const state = await response.json();
  if (!response.ok) {
    return {
      error:
        (!remote && state.error) ||
        (response.status === 400
          ? "입력한 내용과 시간 범위를 확인하세요."
          : "저장소에 연결할 수 없습니다. 잠시 후 다시 시도하세요."),
    };
  }
  return remote ? { ...state, source: "Supabase" } : state;
}
