import './globals.css';

export const metadata = {
  title: 'MonitorX — Node.js process manager with built-in clustering',
  description:
    'MonitorX is a lightweight Node.js process manager with built-in clustering, live logs, auto-restart, and persisted process state.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
