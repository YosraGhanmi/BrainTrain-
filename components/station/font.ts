import localFont from 'next/font/local';

// Poppins, the station pages' font (headings and text), self-hosted like the
// site's others
export const stationFont = localFont({
  src: [
    { path: '../../fonts/poppins/Poppins-Regular.ttf', weight: '400' },
    { path: '../../fonts/poppins/Poppins-Medium.ttf', weight: '500' },
    { path: '../../fonts/poppins/Poppins-SemiBold.ttf', weight: '600' },
    { path: '../../fonts/poppins/Poppins-Bold.ttf', weight: '700' },
    { path: '../../fonts/poppins/Poppins-ExtraBold.ttf', weight: '800' },
  ],
  variable: '--font-station',
  display: 'swap',
});
