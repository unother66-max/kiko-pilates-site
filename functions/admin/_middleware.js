import { authenticate, HttpError } from '../../server/instructors/adminAuth.js'
import { failure, protectedHeaders } from '../../server/instructors/http.js'

export async function onRequest(context) {
  try {
    // The Access policy should protect both /admin and /admin/*. Verify its
    // signed JWT here too, including on alternate Pages hostnames.
    context.data.email = await authenticate(context.request, context.env)
    if (
      context.request.method !== 'GET' &&
      context.request.method !== 'HEAD' &&
      context.request.headers.get('Origin') !== new URL(context.request.url).origin
    ) {
      throw new HttpError(403, '동일한 관리자 페이지에서 요청해주세요.')
    }
    const response = await context.next()
    const headers = new Headers(response.headers)
    for (const [name, value] of Object.entries(protectedHeaders)) headers.set(name, value)
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  } catch (error) {
    return failure(error)
  }
}
