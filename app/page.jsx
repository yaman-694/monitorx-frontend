import fs from 'node:fs/promises';
import path from 'node:path';
import Script from 'next/script';

export const dynamic = 'force-static';

async function getLegacyBodyMarkup() {
  const html = await fs.readFile(path.join(process.cwd(), 'MonitorX.html'), 'utf8');
  const match = html.match(/<body[^>]*>([\s\S]*?)<script\s+src="js\/terminal\.js"><\/script>/);

  if (!match) {
    throw new Error('Could not extract page markup from MonitorX.html');
  }

  return match[1].trim();
}

export default async function Home() {
  const markup = await getLegacyBodyMarkup();

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: markup }} />
      <Script src="/js/terminal.js" strategy="afterInteractive" />
      <Script src="/js/diagrams.js" strategy="afterInteractive" />
      <Script src="/js/main.js" strategy="afterInteractive" />
    </>
  );
}
