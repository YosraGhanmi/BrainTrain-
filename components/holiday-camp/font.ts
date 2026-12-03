import localFont from 'next/font/local';

// Poppins, the holiday camp poster's font, self-hosted like the site's others
export const posterFont = localFont({
  src: [
    { path: '../../fonts/poppins/Poppins-SemiBold.ttf', weight: '600' },
    { path: '../../fonts/poppins/Poppins-Bold.ttf', weight: '700' },
    { path: '../../fonts/poppins/Poppins-ExtraBold.ttf', weight: '800' },
    { path: '../../fonts/poppins/Poppins-Black.ttf', weight: '900' },
  ],
  variable: '--font-poster',
  display: 'swap',
});
