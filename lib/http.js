export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

/** Changes are accepted only from this site's own pages. */
export function fromThisSite(request) {
  try {
    return new URL(request.headers.get('origin')).host === request.headers.get('host');
  } catch {
    return false;
  }
}

export async function readJson(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > 10_000) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Logs the real reason and gives the admin a plain message. */
export const guard = (handler) => async (request) => {
  try {
    return await handler(request);
  } catch (error) {
    console.error(error);
    return json({ message: 'Something went wrong on the server. Please try again.' }, 500);
  }
};
