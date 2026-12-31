import {NextResponse, type NextRequest} from 'next/server';
import {launchPending} from './src/lib/launch';

export function proxy(request: NextRequest) {
  if (!launchPending(request.nextUrl.pathname, Date.now())) return NextResponse.next();
  const target = request.nextUrl.clone();
  target.pathname = '/launch';
  const response = NextResponse.rewrite(target);
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

export const config = {matcher: ['/((?!api/|_next/|brand/|images/|testimonials/.*[.]webp|cookbook-samples/|coaching-guide/|manifest[.]json|favicon[.]ico).*)']};
