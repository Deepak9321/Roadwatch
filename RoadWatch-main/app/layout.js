import './globals.css';
import { Providers } from './providers';

export const metadata = {
  title: 'RoadWatch - Pothole Reporting System',
  description: 'Interactive map-based pothole reporting system',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen flex flex-col">
        <Providers>
          <main className="flex-1">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
