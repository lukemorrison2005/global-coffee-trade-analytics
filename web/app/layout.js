import './globals.css';

export const metadata = {
  title: 'US Coffee Trade Explorer',
  description:
    'Interactive choropleth exploring how US coffee imports and exports have evolved from 2010 to 2025, by country.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
