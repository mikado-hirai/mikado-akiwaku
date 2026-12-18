// LINE Messaging API と GitHub API の小さな道具

export async function sendLine({ mode, token, testUserId, messages }) {
  if (!token) throw new Error('LINE_CHANNEL_ACCESS_TOKEN が設定されていません');
  if (mode === 'test' && !testUserId) throw new Error('TEST_USER_ID が設定されていません');
  const endpoint = mode === 'test' ? 'push' : 'broadcast';
  const body = mode === 'test' ? { to: testUserId, messages } : { messages };
  const res = await fetch(`https://api.line.me/v2/bot/message/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Line-Retry-Key': crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`LINE への配信に失敗しました: ${res.status} ${await res.text()}`);
}

function gh(token) {
  return async (method, url, body) => {
    const res = await fetch(`https://api.github.com${url}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'mikado-akiwaku',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res;
  };
}

// 新しいファイルを作る。すでにあるときは false を返す（先に誰かが作った＝配信済みの印）
export async function createFile({ token, repo, path, base64, message }) {
  const res = await gh(token)('PUT', `/repos/${repo}/contents/${path}`, { message, content: base64 });
  if (res.status === 201) return true;
  if (res.status === 422) return false;
  throw new Error(`GitHub へのアップロードに失敗しました: ${res.status} ${await res.text()}`);
}

export async function deleteFile({ token, repo, path, message }) {
  const call = gh(token);
  const got = await call('GET', `/repos/${repo}/contents/${path}`);
  if (!got.ok) return;
  const { sha } = await got.json();
  await call('DELETE', `/repos/${repo}/contents/${path}`, { message, sha });
}

export const b64 = (s) => Buffer.from(s).toString('base64');

export async function waitUntilVisible(url, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (r && r.ok) return true;
    await new Promise((res) => setTimeout(res, 15 * 1000));
  }
  return false;
}
