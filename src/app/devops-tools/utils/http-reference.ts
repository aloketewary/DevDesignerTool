export type StatusClass = '1xx' | '2xx' | '3xx' | '4xx' | '5xx';

export interface StatusCode {
  readonly code: number;
  readonly name: string;
  /** What it means and when a server sends it or a client sees it. */
  readonly text: string;
  readonly spec: string;
  readonly note?: 'Deprecated' | 'Nonstandard';
}

export type HeaderGroup = 'Content' | 'Caching' | 'Auth and cookies' | 'CORS' | 'Security' | 'Request info' | 'Response info' | 'Proxies';

export interface HttpHeader {
  readonly name: string;
  readonly kind: 'Request' | 'Response' | 'Both';
  readonly group: HeaderGroup;
  readonly text: string;
  readonly example: string;
  readonly spec: string;
}

export const STATUS_CLASSES: readonly { readonly id: StatusClass; readonly label: string }[] = [
  { id: '1xx', label: '1xx Informational' },
  { id: '2xx', label: '2xx Success' },
  { id: '3xx', label: '3xx Redirect' },
  { id: '4xx', label: '4xx Client error' },
  { id: '5xx', label: '5xx Server error' },
];

export const HEADER_GROUPS: readonly HeaderGroup[] = ['Content', 'Caching', 'Auth and cookies', 'CORS', 'Security', 'Request info', 'Response info', 'Proxies'];

export const STATUS_CODES: readonly StatusCode[] = [
  { code: 100, name: 'Continue', text: 'The server got the request headers and the client should send the body. Used with an Expect: 100-continue header so a large upload can be refused before it is sent.', spec: 'RFC 9110 15.2.1' },
  { code: 101, name: 'Switching Protocols', text: 'The server agrees to switch protocol, as requested by an Upgrade header. This is how a WebSocket connection starts.', spec: 'RFC 9110 15.2.2' },
  { code: 102, name: 'Processing', text: 'A WebDAV server is still working on the request. No longer part of the current WebDAV standard.', spec: 'RFC 2518', note: 'Deprecated' },
  { code: 103, name: 'Early Hints', text: 'Sent before the final response so the browser can start loading the CSS and scripts listed in Link headers.', spec: 'RFC 8297' },

  { code: 200, name: 'OK', text: 'The request worked. A GET returns the resource, a POST returns the result of the action.', spec: 'RFC 9110 15.3.1' },
  { code: 201, name: 'Created', text: 'A new resource was created. Send a Location header with its URL. The usual answer to a successful POST that creates something.', spec: 'RFC 9110 15.3.2' },
  { code: 202, name: 'Accepted', text: 'The request was accepted but is not finished. Use it for background jobs, and give the client a way to check the result.', spec: 'RFC 9110 15.3.3' },
  { code: 203, name: 'Non-Authoritative Information', text: 'The response came from a proxy that changed the origin server\'s answer. Rarely seen.', spec: 'RFC 9110 15.3.4' },
  { code: 204, name: 'No Content', text: 'Success with no body. Common for DELETE and for PUT or PATCH when there is nothing to return.', spec: 'RFC 9110 15.3.5' },
  { code: 205, name: 'Reset Content', text: 'Success, and the client should reset the form or view that sent the request. Rarely used.', spec: 'RFC 9110 15.3.6' },
  { code: 206, name: 'Partial Content', text: 'Only the byte range asked for with a Range header is returned. Used for resumable downloads and video seeking.', spec: 'RFC 9110 15.3.7' },
  { code: 207, name: 'Multi-Status', text: 'A WebDAV answer that holds a separate status for each of several operations. Some bulk APIs borrow it.', spec: 'RFC 4918' },
  { code: 208, name: 'Already Reported', text: 'A WebDAV answer that says the members of a binding were already listed earlier in the same response.', spec: 'RFC 5842' },
  { code: 226, name: 'IM Used', text: 'The server returned the result of one or more instance manipulations (a delta) applied to the current resource. Rare.', spec: 'RFC 3229' },

  { code: 300, name: 'Multiple Choices', text: 'There are several representations of the resource and the client should pick one. Almost never used in practice.', spec: 'RFC 9110 15.4.1' },
  { code: 301, name: 'Moved Permanently', text: 'The resource has a new permanent URL in the Location header. Browsers and search engines remember it. Clients may change POST to GET when they follow it; use 308 to keep the method.', spec: 'RFC 9110 15.4.2' },
  { code: 302, name: 'Found', text: 'A temporary redirect to the URL in Location. Clients may change POST to GET when they follow it; use 307 to keep the method.', spec: 'RFC 9110 15.4.3' },
  { code: 303, name: 'See Other', text: 'The result is at another URL and should be fetched with GET. Use it after a POST to send the browser to a result page.', spec: 'RFC 9110 15.4.4' },
  { code: 304, name: 'Not Modified', text: 'The cached copy is still good. Sent in reply to a conditional request (If-None-Match or If-Modified-Since). No body.', spec: 'RFC 9110 15.4.5' },
  { code: 305, name: 'Use Proxy', text: 'The resource must be reached through a proxy. Removed from the standard for security reasons, and clients ignore it.', spec: 'RFC 9110 15.4.6', note: 'Deprecated' },
  { code: 307, name: 'Temporary Redirect', text: 'A temporary redirect that keeps the method and body. A POST stays a POST.', spec: 'RFC 9110 15.4.8' },
  { code: 308, name: 'Permanent Redirect', text: 'A permanent redirect that keeps the method and body. Like 301, but a POST stays a POST.', spec: 'RFC 9110 15.4.9' },

  { code: 400, name: 'Bad Request', text: 'The server cannot read the request: malformed syntax, an invalid body or a missing required field. Say what is wrong in the response body.', spec: 'RFC 9110 15.5.1' },
  { code: 401, name: 'Unauthorized', text: 'The request has no valid credentials, or they have expired. The name is misleading: it means not authenticated. Send a WWW-Authenticate header.', spec: 'RFC 9110 15.5.2' },
  { code: 402, name: 'Payment Required', text: 'Reserved for digital payment systems. Some APIs use it when a plan limit or unpaid invoice blocks the request.', spec: 'RFC 9110 15.5.3' },
  { code: 403, name: 'Forbidden', text: 'The server knows who you are and refuses anyway. The account lacks permission. Logging in again will not help.', spec: 'RFC 9110 15.5.4' },
  { code: 404, name: 'Not Found', text: 'There is nothing at this URL, or the server does not want to say. Also used instead of 403 to hide that a resource exists.', spec: 'RFC 9110 15.5.5' },
  { code: 405, name: 'Method Not Allowed', text: 'The URL exists but not for this method, such as a POST to a read-only route. The response must list the allowed methods in an Allow header.', spec: 'RFC 9110 15.5.6' },
  { code: 406, name: 'Not Acceptable', text: 'The server cannot produce any of the formats the client listed in its Accept headers.', spec: 'RFC 9110 15.5.7' },
  { code: 407, name: 'Proxy Authentication Required', text: 'Like 401, but the client must first sign in to the proxy. Look for a Proxy-Authenticate header.', spec: 'RFC 9110 15.5.8' },
  { code: 408, name: 'Request Timeout', text: 'The server gave up waiting for the client to finish sending the request.', spec: 'RFC 9110 15.5.9' },
  { code: 409, name: 'Conflict', text: 'The request clashes with the current state of the resource, such as a duplicate unique value or an edit made on stale data.', spec: 'RFC 9110 15.5.10' },
  { code: 410, name: 'Gone', text: 'The resource was removed on purpose and will not come back. Search engines drop the URL faster than for a 404.', spec: 'RFC 9110 15.5.11' },
  { code: 411, name: 'Length Required', text: 'The server needs a Content-Length header on this request.', spec: 'RFC 9110 15.5.12' },
  { code: 412, name: 'Precondition Failed', text: 'A condition in the request headers, such as If-Match, was not true. Used for optimistic locking.', spec: 'RFC 9110 15.5.13' },
  { code: 413, name: 'Content Too Large', text: 'The request body is bigger than the server accepts. In nginx, raise client_max_body_size. Earlier called Payload Too Large.', spec: 'RFC 9110 15.5.14' },
  { code: 414, name: 'URI Too Long', text: 'The URL is longer than the server accepts. Often a query string that should be a POST body.', spec: 'RFC 9110 15.5.15' },
  { code: 415, name: 'Unsupported Media Type', text: 'The server does not accept the request\'s Content-Type, such as sending form data to a JSON-only endpoint.', spec: 'RFC 9110 15.5.16' },
  { code: 416, name: 'Range Not Satisfiable', text: 'The Range asked for lies outside the resource. The response has a Content-Range header with the real size.', spec: 'RFC 9110 15.5.17' },
  { code: 417, name: 'Expectation Failed', text: 'The server cannot meet the Expect header of the request.', spec: 'RFC 9110 15.5.18' },
  { code: 418, name: 'I\'m a teapot', text: 'An April Fools\' joke from the coffee-pot protocol. Reserved by IANA and not meant for real use, though some services return it to block bots.', spec: 'RFC 2324' },
  { code: 421, name: 'Misdirected Request', text: 'The request went to a server that cannot answer for this host, often after HTTP/2 connection reuse across hosts.', spec: 'RFC 9110 15.5.20' },
  { code: 422, name: 'Unprocessable Content', text: 'The syntax is fine but the content fails validation. Widely used by APIs for field errors. Earlier called Unprocessable Entity.', spec: 'RFC 9110 15.5.21' },
  { code: 423, name: 'Locked', text: 'The WebDAV resource is locked.', spec: 'RFC 4918' },
  { code: 424, name: 'Failed Dependency', text: 'A WebDAV request failed because an earlier request it depended on failed.', spec: 'RFC 4918' },
  { code: 425, name: 'Too Early', text: 'The server will not process a request that arrived in TLS 1.3 early data, because it might be replayed.', spec: 'RFC 8470' },
  { code: 426, name: 'Upgrade Required', text: 'The client must switch to another protocol, named in the Upgrade header, such as TLS.', spec: 'RFC 9110 15.5.22' },
  { code: 428, name: 'Precondition Required', text: 'The server requires a conditional request (If-Match) to stop edits from overwriting each other.', spec: 'RFC 6585' },
  { code: 429, name: 'Too Many Requests', text: 'Rate limit reached. Look for a Retry-After header and back off before retrying.', spec: 'RFC 6585' },
  { code: 431, name: 'Request Header Fields Too Large', text: 'A single header, or all headers together, are too big. Often caused by oversized cookies.', spec: 'RFC 6585' },
  { code: 451, name: 'Unavailable For Legal Reasons', text: 'Access is blocked by a legal demand such as a court order or censorship. The number refers to Fahrenheit 451.', spec: 'RFC 7725' },
  { code: 499, name: 'Client Closed Request', text: 'nginx logs this when the client closed the connection before the server replied. It is never sent to a client.', spec: 'nginx', note: 'Nonstandard' },

  { code: 500, name: 'Internal Server Error', text: 'A general server failure, usually an unhandled exception. The fault is in the server, so check its logs.', spec: 'RFC 9110 15.6.1' },
  { code: 501, name: 'Not Implemented', text: 'The server does not support the method or feature requested.', spec: 'RFC 9110 15.6.2' },
  { code: 502, name: 'Bad Gateway', text: 'A gateway or proxy got an invalid answer from the upstream server. Common when the app behind nginx has crashed or is not listening.', spec: 'RFC 9110 15.6.3' },
  { code: 503, name: 'Service Unavailable', text: 'The server is down for maintenance or overloaded. It should send a Retry-After header. Clients and load balancers treat it as temporary.', spec: 'RFC 9110 15.6.4' },
  { code: 504, name: 'Gateway Timeout', text: 'A gateway or proxy did not get an answer from the upstream server in time. Look for slow requests or a timeout set too low.', spec: 'RFC 9110 15.6.5' },
  { code: 505, name: 'HTTP Version Not Supported', text: 'The server does not support the HTTP version used in the request.', spec: 'RFC 9110 15.6.6' },
  { code: 507, name: 'Insufficient Storage', text: 'A WebDAV server has no room to store the resource.', spec: 'RFC 4918' },
  { code: 508, name: 'Loop Detected', text: 'A WebDAV server found an infinite loop while handling the request.', spec: 'RFC 5842' },
  { code: 511, name: 'Network Authentication Required', text: 'The client must sign in to the network first, as on a hotel or airport Wi-Fi captive portal.', spec: 'RFC 6585' },
  { code: 520, name: 'Web Server Returned an Unknown Error', text: 'Cloudflare could not make sense of what the origin server sent back.', spec: 'Cloudflare', note: 'Nonstandard' },
  { code: 521, name: 'Web Server Is Down', text: 'Cloudflare could not connect to the origin server, which refused the connection.', spec: 'Cloudflare', note: 'Nonstandard' },
  { code: 522, name: 'Connection Timed Out', text: 'Cloudflare could not finish a TCP connection to the origin server before the timeout.', spec: 'Cloudflare', note: 'Nonstandard' },
  { code: 523, name: 'Origin Is Unreachable', text: 'Cloudflare cannot reach the origin server, usually because of a DNS or routing problem.', spec: 'Cloudflare', note: 'Nonstandard' },
  { code: 524, name: 'A Timeout Occurred', text: 'Cloudflare connected to the origin server, but it did not answer within 100 seconds.', spec: 'Cloudflare', note: 'Nonstandard' },
];

export const HTTP_HEADERS: readonly HttpHeader[] = [
  { name: 'Content-Type', kind: 'Both', group: 'Content', text: 'The media type of the body, with an optional charset. Servers and clients both use it to know how to read the body.', example: 'Content-Type: application/json; charset=utf-8', spec: 'RFC 9110 8.3' },
  { name: 'Content-Length', kind: 'Both', group: 'Content', text: 'The size of the body in bytes. A wrong value breaks parsing, so leave it to the HTTP library.', example: 'Content-Length: 348', spec: 'RFC 9110 8.6' },
  { name: 'Content-Encoding', kind: 'Both', group: 'Content', text: 'The compression applied to the body. Undo it to get the original bytes.', example: 'Content-Encoding: gzip', spec: 'RFC 9110 8.4' },
  { name: 'Content-Language', kind: 'Both', group: 'Content', text: 'The natural language of the body.', example: 'Content-Language: en-GB', spec: 'RFC 9110 8.5' },
  { name: 'Content-Disposition', kind: 'Response', group: 'Content', text: 'Tells the browser to show the body inline or save it as a download, and what to call the file.', example: 'Content-Disposition: attachment; filename="report.pdf"', spec: 'RFC 6266' },
  { name: 'Transfer-Encoding', kind: 'Both', group: 'Content', text: 'How the body is framed for transfer, usually chunked when the length is not known in advance. HTTP/1.1 only.', example: 'Transfer-Encoding: chunked', spec: 'RFC 9112 6.1' },
  { name: 'Accept', kind: 'Request', group: 'Content', text: 'The media types the client can handle, with optional q weights from 0 to 1. The server chooses one (content negotiation).', example: 'Accept: application/json, text/plain;q=0.5', spec: 'RFC 9110 12.5.1' },
  { name: 'Accept-Encoding', kind: 'Request', group: 'Content', text: 'The compression formats the client can decode.', example: 'Accept-Encoding: gzip, deflate, br', spec: 'RFC 9110 12.5.3' },
  { name: 'Accept-Language', kind: 'Request', group: 'Content', text: 'The languages the user prefers, in order of weight.', example: 'Accept-Language: en-US,en;q=0.9,de;q=0.7', spec: 'RFC 9110 12.5.4' },
  { name: 'Range', kind: 'Request', group: 'Content', text: 'Asks for only part of a resource, in bytes. The server answers 206.', example: 'Range: bytes=0-1023', spec: 'RFC 9110 14.2' },
  { name: 'Content-Range', kind: 'Response', group: 'Content', text: 'Which bytes of the whole resource a 206 response holds, and the total size.', example: 'Content-Range: bytes 0-1023/146515', spec: 'RFC 9110 14.4' },
  { name: 'Accept-Ranges', kind: 'Response', group: 'Content', text: 'Says whether the server supports byte ranges. Use bytes if it does and none if it does not.', example: 'Accept-Ranges: bytes', spec: 'RFC 9110 14.3' },

  { name: 'Cache-Control', kind: 'Both', group: 'Caching', text: 'The main caching switch. max-age sets how long a copy stays fresh, no-store forbids saving it, no-cache means check with the server before reuse, private limits it to the browser and public allows shared caches.', example: 'Cache-Control: public, max-age=31536000, immutable', spec: 'RFC 9111 5.2' },
  { name: 'ETag', kind: 'Response', group: 'Caching', text: 'An identifier for one version of a resource. The client sends it back in If-None-Match to ask whether the resource changed.', example: 'ETag: "33a64df551425fcc55e4d42a148795d9f25f89d4"', spec: 'RFC 9110 8.8.3' },
  { name: 'Last-Modified', kind: 'Response', group: 'Caching', text: 'When the resource last changed. The client sends it back in If-Modified-Since.', example: 'Last-Modified: Tue, 15 Oct 2024 08:12:31 GMT', spec: 'RFC 9110 8.8.2' },
  { name: 'If-None-Match', kind: 'Request', group: 'Caching', text: 'Sends an ETag the client already has. If it still matches, the server answers 304 with no body.', example: 'If-None-Match: "33a64df5"', spec: 'RFC 9110 13.1.2' },
  { name: 'If-Modified-Since', kind: 'Request', group: 'Caching', text: 'Asks for the resource only if it changed after this date. Otherwise the server answers 304.', example: 'If-Modified-Since: Tue, 15 Oct 2024 08:12:31 GMT', spec: 'RFC 9110 13.1.3' },
  { name: 'If-Match', kind: 'Request', group: 'Caching', text: 'Makes a change (PUT, PATCH, DELETE) only if the ETag still matches, so a stale edit gets 412 instead of overwriting newer data.', example: 'If-Match: "33a64df5"', spec: 'RFC 9110 13.1.1' },
  { name: 'Expires', kind: 'Response', group: 'Caching', text: 'The date after which the copy is stale. Cache-Control: max-age takes priority when both are present.', example: 'Expires: Wed, 21 Oct 2026 07:28:00 GMT', spec: 'RFC 9111 5.3' },
  { name: 'Age', kind: 'Response', group: 'Caching', text: 'How many seconds the response has sat in a shared cache.', example: 'Age: 24', spec: 'RFC 9111 5.1' },
  { name: 'Vary', kind: 'Response', group: 'Caching', text: 'Lists the request headers that change the response, so a cache keeps one copy for each value.', example: 'Vary: Accept-Encoding, Accept-Language', spec: 'RFC 9110 12.5.5' },
  { name: 'Pragma', kind: 'Request', group: 'Caching', text: 'An HTTP/1.0 header. Pragma: no-cache is only reliable as a request header. Use Cache-Control instead.', example: 'Pragma: no-cache', spec: 'RFC 9111 5.4' },

  { name: 'Authorization', kind: 'Request', group: 'Auth and cookies', text: 'Credentials for the server: a Bearer token, Basic username and password in Base64, or another scheme. Never log it.', example: 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...', spec: 'RFC 9110 11.6.2' },
  { name: 'WWW-Authenticate', kind: 'Response', group: 'Auth and cookies', text: 'Sent with a 401 to say which authentication scheme the client must use.', example: 'WWW-Authenticate: Bearer realm="api", error="invalid_token"', spec: 'RFC 9110 11.6.1' },
  { name: 'Cookie', kind: 'Request', group: 'Auth and cookies', text: 'The cookies the browser sends back to the server, as name=value pairs.', example: 'Cookie: session=abc123; theme=dark', spec: 'RFC 6265 5.4' },
  { name: 'Set-Cookie', kind: 'Response', group: 'Auth and cookies', text: 'Asks the browser to store a cookie. Use HttpOnly to hide it from scripts, Secure for HTTPS only, and SameSite to limit cross-site sending.', example: 'Set-Cookie: session=abc123; Path=/; HttpOnly; Secure; SameSite=Lax', spec: 'RFC 6265 4.1' },

  { name: 'Origin', kind: 'Request', group: 'CORS', text: 'The scheme, host and port of the page that made a cross-origin request. The browser sets it, and the server compares it with its allow list.', example: 'Origin: https://app.example.com', spec: 'Fetch' },
  { name: 'Access-Control-Allow-Origin', kind: 'Response', group: 'CORS', text: 'The origin allowed to read the response. Use one origin or *. A * cannot be combined with credentials.', example: 'Access-Control-Allow-Origin: https://app.example.com', spec: 'Fetch' },
  { name: 'Access-Control-Allow-Methods', kind: 'Response', group: 'CORS', text: 'The methods allowed for cross-origin requests. Sent in answer to a preflight OPTIONS request.', example: 'Access-Control-Allow-Methods: GET, POST, PUT, DELETE', spec: 'Fetch' },
  { name: 'Access-Control-Allow-Headers', kind: 'Response', group: 'CORS', text: 'The request headers allowed in the real request. Answers Access-Control-Request-Headers in a preflight.', example: 'Access-Control-Allow-Headers: Content-Type, Authorization', spec: 'Fetch' },
  { name: 'Access-Control-Allow-Credentials', kind: 'Response', group: 'CORS', text: 'Lets the page read the response to a request that sent cookies or an Authorization header. The only valid value is true.', example: 'Access-Control-Allow-Credentials: true', spec: 'Fetch' },
  { name: 'Access-Control-Expose-Headers', kind: 'Response', group: 'CORS', text: 'The response headers that scripts may read. Without it only a few basic headers are visible.', example: 'Access-Control-Expose-Headers: ETag, X-Request-Id', spec: 'Fetch' },
  { name: 'Access-Control-Max-Age', kind: 'Response', group: 'CORS', text: 'How many seconds the browser may cache the preflight answer.', example: 'Access-Control-Max-Age: 600', spec: 'Fetch' },
  { name: 'Access-Control-Request-Method', kind: 'Request', group: 'CORS', text: 'Sent by the browser in a preflight OPTIONS request to say which method the real request will use.', example: 'Access-Control-Request-Method: PUT', spec: 'Fetch' },
  { name: 'Access-Control-Request-Headers', kind: 'Request', group: 'CORS', text: 'Sent by the browser in a preflight OPTIONS request to list the headers the real request will carry.', example: 'Access-Control-Request-Headers: content-type, authorization', spec: 'Fetch' },

  { name: 'Strict-Transport-Security', kind: 'Response', group: 'Security', text: 'Tells the browser to use only HTTPS for this site for the given time (HSTS). Add includeSubDomains once every subdomain supports HTTPS.', example: 'Strict-Transport-Security: max-age=63072000; includeSubDomains', spec: 'RFC 6797' },
  { name: 'Content-Security-Policy', kind: 'Response', group: 'Security', text: 'Limits where scripts, styles, images and frames may load from, which blunts cross-site scripting. Start with Content-Security-Policy-Report-Only to test.', example: 'Content-Security-Policy: default-src \'self\'; img-src \'self\' data:', spec: 'CSP Level 3' },
  { name: 'X-Content-Type-Options', kind: 'Response', group: 'Security', text: 'With nosniff, the browser trusts the declared Content-Type and does not guess the type from the content.', example: 'X-Content-Type-Options: nosniff', spec: 'Fetch' },
  { name: 'X-Frame-Options', kind: 'Response', group: 'Security', text: 'Controls whether other sites may put the page in a frame, against clickjacking. The frame-ancestors directive of CSP replaces it.', example: 'X-Frame-Options: DENY', spec: 'RFC 7034' },
  { name: 'Referrer-Policy', kind: 'Response', group: 'Security', text: 'Controls how much of the page URL is sent in the Referer header when leaving the page.', example: 'Referrer-Policy: strict-origin-when-cross-origin', spec: 'Referrer Policy' },
  { name: 'Permissions-Policy', kind: 'Response', group: 'Security', text: 'Turns browser features such as the camera, microphone or geolocation on or off for the page and its frames.', example: 'Permissions-Policy: camera=(), geolocation=(self)', spec: 'Permissions Policy' },
  { name: 'Cross-Origin-Opener-Policy', kind: 'Response', group: 'Security', text: 'Separates the page from windows opened by other origins. With COEP it enables features such as SharedArrayBuffer.', example: 'Cross-Origin-Opener-Policy: same-origin', spec: 'HTML' },
  { name: 'Cross-Origin-Embedder-Policy', kind: 'Response', group: 'Security', text: 'Requires every resource the page loads to opt in to being embedded. Needed with COOP for cross-origin isolation.', example: 'Cross-Origin-Embedder-Policy: require-corp', spec: 'HTML' },
  { name: 'Cross-Origin-Resource-Policy', kind: 'Response', group: 'Security', text: 'Says which origins may load this resource, which stops other sites from embedding it.', example: 'Cross-Origin-Resource-Policy: same-site', spec: 'Fetch' },

  { name: 'Host', kind: 'Request', group: 'Request info', text: 'The host and port of the URL. Required in HTTP/1.1, and lets one server host many sites. HTTP/2 uses :authority instead.', example: 'Host: api.example.com', spec: 'RFC 9110 7.2' },
  { name: 'User-Agent', kind: 'Request', group: 'Request info', text: 'Names the client software. Many sites vary the response by it, and it is a poor way to detect features.', example: 'User-Agent: Mozilla/5.0 (X11; Linux x86_64) Firefox/131.0', spec: 'RFC 9110 10.1.5' },
  { name: 'Referer', kind: 'Request', group: 'Request info', text: 'The URL of the page that linked to this request. The name is a historic misspelling of "referrer".', example: 'Referer: https://example.com/docs', spec: 'RFC 9110 10.1.3' },
  { name: 'Connection', kind: 'Both', group: 'Request info', text: 'Controls the connection itself, such as keep-alive or close, or names headers that proxies must not forward. HTTP/1.x only.', example: 'Connection: keep-alive', spec: 'RFC 9110 7.6.1' },
  { name: 'Upgrade', kind: 'Both', group: 'Request info', text: 'Asks to switch to another protocol on the same connection, such as websocket. The server answers 101.', example: 'Upgrade: websocket', spec: 'RFC 9110 7.8' },
  { name: 'Expect', kind: 'Request', group: 'Request info', text: 'With 100-continue, the client waits for a 100 response before sending a large body.', example: 'Expect: 100-continue', spec: 'RFC 9110 10.1.1' },

  { name: 'Location', kind: 'Response', group: 'Response info', text: 'The URL to go to. Used with 3xx redirects, and with 201 to point to the new resource.', example: 'Location: https://example.com/new-path', spec: 'RFC 9110 10.2.2' },
  { name: 'Retry-After', kind: 'Response', group: 'Response info', text: 'How long to wait before trying again, as seconds or a date. Sent with 429, 503 and some redirects.', example: 'Retry-After: 120', spec: 'RFC 9110 10.2.3' },
  { name: 'Allow', kind: 'Response', group: 'Response info', text: 'The methods the resource supports. Required with a 405 response.', example: 'Allow: GET, HEAD, OPTIONS', spec: 'RFC 9110 10.2.1' },
  { name: 'Server', kind: 'Response', group: 'Response info', text: 'Names the server software. Hiding the version number makes fingerprinting harder.', example: 'Server: nginx', spec: 'RFC 9110 10.2.4' },
  { name: 'Date', kind: 'Both', group: 'Response info', text: 'When the message was created, always in GMT.', example: 'Date: Tue, 15 Oct 2024 08:12:31 GMT', spec: 'RFC 9110 6.6.1' },
  { name: 'Link', kind: 'Response', group: 'Response info', text: 'Relations to other resources, such as preloads, next and previous pages for pagination, or canonical URLs.', example: 'Link: </styles.css>; rel=preload; as=style', spec: 'RFC 8288' },

  { name: 'Forwarded', kind: 'Request', group: 'Proxies', text: 'The standard way for a proxy to pass on the original client address, protocol and host.', example: 'Forwarded: for=203.0.113.7;proto=https;host=example.com', spec: 'RFC 7239' },
  { name: 'X-Forwarded-For', kind: 'Request', group: 'Proxies', text: 'The client address followed by each proxy it passed through. Clients can fake it, so trust only the entries your own proxies added.', example: 'X-Forwarded-For: 203.0.113.7, 198.51.100.2', spec: 'De facto' },
  { name: 'X-Forwarded-Proto', kind: 'Request', group: 'Proxies', text: 'The protocol the client used to reach the proxy, so the app knows the original request was HTTPS.', example: 'X-Forwarded-Proto: https', spec: 'De facto' },
  { name: 'X-Forwarded-Host', kind: 'Request', group: 'Proxies', text: 'The Host header the client sent to the proxy, before it was rewritten.', example: 'X-Forwarded-Host: example.com', spec: 'De facto' },
  { name: 'X-Request-Id', kind: 'Both', group: 'Proxies', text: 'A unique id for one request, passed along so that logs from every service can be matched up.', example: 'X-Request-Id: 8f14e45f-ceea-467a-9575-0c8d1e4d6d3a', spec: 'De facto' },
  { name: 'Via', kind: 'Both', group: 'Proxies', text: 'Lists the proxies and gateways a message passed through.', example: 'Via: 1.1 varnish, 1.1 cloudfront', spec: 'RFC 9110 7.6.3' },
];

/** The class a code belongs to: 404 is `4xx`. */
export function statusClass(code: number): StatusClass {
  return `${Math.floor(code / 100)}xx` as StatusClass;
}

/** Splits a search into lowercase words. */
function words(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Status codes that match every word of `query` in the code, name or text, in code order. A word such as `4xx`
 * matches a class. `statusClassId` narrows the list further. An empty query matches everything.
 */
export function searchStatus(query: string, statusClassId = ''): StatusCode[] {
  const terms = words(query);
  return STATUS_CODES.filter(item => {
    if (statusClassId && statusClass(item.code) !== statusClassId) {
      return false;
    }
    const haystack = `${item.code} ${item.name} ${item.text} ${item.note ?? ''}`.toLowerCase();
    return terms.every(term => (/^[1-5]xx$/.test(term) ? statusClass(item.code) === term : haystack.includes(term)));
  });
}

/** Headers that match every word of `query` in the name, text or example, narrowed by group when one is given. */
export function searchHeaders(query: string, group = ''): HttpHeader[] {
  const terms = words(query);
  return HTTP_HEADERS.filter(item => {
    if (group && item.group !== group) {
      return false;
    }
    const haystack = `${item.name} ${item.kind} ${item.text} ${item.example}`.toLowerCase();
    return terms.every(term => haystack.includes(term));
  });
}
