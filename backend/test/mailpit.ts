interface CapturedMessage {
  id: string;
  code: string;
}

async function readJson(path: string): Promise<unknown> {
  const response = await fetch(`http://127.0.0.1:8025${path}`, {
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error('Mailpit API request failed');
  return response.json();
}

async function messageIds(email: string): Promise<string[]> {
  const result = await readJson(
    `/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
  );
  if (
    !result ||
    typeof result !== 'object' ||
    !('messages' in result) ||
    !Array.isArray(result.messages)
  )
    throw new Error('Invalid Mailpit search response');
  return result.messages.map((message: unknown) => {
    if (
      !message ||
      typeof message !== 'object' ||
      !('ID' in message) ||
      typeof message.ID !== 'string'
    )
      throw new Error('Invalid Mailpit message summary');
    return message.ID;
  });
}

export async function capturedMessages(
  email: string,
): Promise<CapturedMessage[]> {
  const ids = await messageIds(email);
  return Promise.all(
    ids.map(async (id) => {
      const result = await readJson(
        `/api/v1/message/${encodeURIComponent(id)}`,
      );
      if (
        !result ||
        typeof result !== 'object' ||
        !('Text' in result) ||
        typeof result.Text !== 'string'
      )
        throw new Error('Invalid Mailpit message');
      const code = /verification code is: ([0-9]{6})/.exec(result.Text)?.[1];
      if (!code) throw new Error('Verification code missing from test email');
      return { id, code };
    }),
  );
}

export async function latestCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const messages = await capturedMessages(email);
    if (messages[0]) return messages[0].code;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('No verification email arrived');
}

export async function cleanMailbox(emails: Iterable<string>): Promise<void> {
  const ids = (await Promise.all(Array.from(emails, messageIds))).flat();
  if (!ids.length) return; // Empty IDs would delete every message in Mailpit.
  const response = await fetch('http://127.0.0.1:8025/api/v1/messages', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ IDs: ids }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error('Could not clean test Mailpit messages');
}
