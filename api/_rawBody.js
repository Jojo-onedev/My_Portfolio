/**
 * Read the exact bytes of a request body.
 *
 * Webhook signatures (SebPay) cover the bytes as sent, so this must never fall
 * back to re-serializing a parsed `req.body`. It returns `null` when the raw
 * payload is unavailable, which lets callers fail closed.
 */
export async function readRawBody(req) {
  if (!req) return null;

  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');

  // Web-standard Request (fetch handler): the body stays unparsed until read.
  if (typeof req.arrayBuffer === 'function' && typeof req.on !== 'function') {
    try {
      return Buffer.from(await req.arrayBuffer()).toString('utf8');
    } catch {
      return null;
    }
  }

  // Vercel's Node helpers buffer the body and replay it on the request stream,
  // making `read`/`on` own properties of the request. Read with data/end
  // listeners: the async iterator waits on `readable` events that are not
  // replayed. A runtime that consumed the stream without replaying it is
  // skipped so the read cannot hang until the function timeout.
  const replayed = Object.prototype.hasOwnProperty.call(req, 'on');
  const canReadStream =
    typeof req.on === 'function' && (replayed || !req.readableEnded);

  if (canReadStream) {
    try {
      return await new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
      });
    } catch {
      // Fall back to the parsed body below.
    }
  }

  try {
    if (typeof req.body === 'string') return req.body;
    if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  } catch {
    // `req.body` can throw when the JSON is malformed.
  }

  // Never re-serialize a parsed object: the signature must be checked against
  // the exact bytes received, or not at all.
  return null;
}
