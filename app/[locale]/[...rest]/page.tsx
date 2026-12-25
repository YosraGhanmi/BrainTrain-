import { notFound } from 'next/navigation';

// Any address under a language that matches no page: hand it to the
// localized 404 (app/[locale]/not-found.tsx), inside the site's layout
export default function UnknownPage() {
  notFound();
}
