import './globals.css';
import Providers from './providers';
import Nav from './components/Nav';

export const metadata = {
  title: 'CONSUMATICS — Consumer Brand Rankings',
  description: 'Independent consumer research: rankings, ratings, surveys and analysis across Electronics, Appliances, Mobile, FMCG and Services.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Serif+Display&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers>
          <Nav />
          {children}
        </Providers>
      </body>
    </html>
  );
}
