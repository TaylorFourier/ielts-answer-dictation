import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://taylorfourier.github.io/ielts-answer-dictation/'),
  title: 'IELTS 答案词听写训练',
  description: '高频、基础、进阶三套 IELTS 答案词听写练习。',
  openGraph: {
    title: 'IELTS 答案词听写训练',
    description: '高频、基础、进阶三套 IELTS 答案词听写练习。',
    url: 'https://taylorfourier.github.io/ielts-answer-dictation/',
    siteName: 'IELTS 答案词听写训练',
    locale: 'zh_CN',
    type: 'website',
    images: [
      {
        url: 'https://taylorfourier.github.io/ielts-answer-dictation/og.png',
        width: 1200,
        height: 630,
        alt: 'IELTS 答案词听写训练：高频、基础、进阶',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IELTS 答案词听写训练',
    description: '高频、基础、进阶三套 IELTS 答案词听写练习。',
    images: ['https://taylorfourier.github.io/ielts-answer-dictation/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
