import localFont from 'next/font/local';
import Script from 'next/script';
import { notFound } from 'next/navigation';
import 'lenis/dist/lenis.css';
import '../globals.css';
import '../work.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import Footer from '@/components/sections/Footer';
import { PatternVars } from '@/components/Ornaments';
import { LANGS, SITE_URL, dirOf, isLang, pageMeta } from '@/lib/i18n';
import { getDict } from '@/lib/dict';

const yekan = localFont({
  src: [
    { path: '../fonts/YekanBakhFaNum-THIN.woff2', weight: '100' },
    { path: '../fonts/YekanBakhFaNum-LIGHT.woff2', weight: '300' },
    { path: '../fonts/YekanBakhFaNum-REGULAR.woff2', weight: '400' },
    { path: '../fonts/YekanBakhFaNum-SEMIBOLD.woff2', weight: '600' },
    { path: '../fonts/YekanBakhFaNum-BOLD.woff2', weight: '700' },
    { path: '../fonts/YekanBakhFaNum-EXTRABOLD.woff2', weight: '800' },
    { path: '../fonts/YekanBakhFaNum-BLACK.woff2', weight: '900' },
    { path: '../fonts/YekanBakhFaNum-EXTRABLACK.woff2', weight: '950' },
  ],
  variable: '--font-yekan',
  display: 'swap',
});

// Yekan Bakh FaNum draws every digit in Persian; English pages take Latin digits from Manrope.
const digits = localFont({
  src: '../fonts/Manrope-latin-wght.woff2',
  weight: '200 800',
  variable: '--font-digits',
  display: 'swap',
  preload: false,
  // no generated fallback face: it would cover every character and steal the letters from Yekan
  adjustFontFallback: false,
  fallback: [],
  declarations: [{ prop: 'unicode-range', value: 'U+0030-0039, U+0025, U+002B, U+0023' }],
});

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const t = getDict(lang);
  return {
    metadataBase: new URL(SITE_URL),
    ...pageMeta({ lang, path: '/', title: t.meta.title, description: t.meta.description }),
    title: { default: t.meta.title, template: `%s | ${t.meta.siteName}` },
    keywords: t.meta.keywords,
    applicationName: t.meta.siteName,
    creator: t.meta.siteName,
    formatDetection: { telephone: false },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
  };
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6EEE6' },
    { media: '(prefers-color-scheme: dark)', color: '#170C09' },
  ],
};

// Runs before paint so night mode never flashes. Day is the default.
const THEME_SCRIPT = `try{document.documentElement.dataset.theme=localStorage.getItem('chartagh-theme')==='night'?'night':'day'}catch(e){}`;

// Runs before the app bundles so failed chunks and hydration errors are recorded too.
const DIAGNOSTICS_SCRIPT = `(function(){var sent=Object.create(null);function log(type,message,source,line,column){var key=type+'|'+message+'|'+source;if(sent[key])return;sent[key]=1;var body=JSON.stringify({type:type,message:String(message||'').slice(0,1200),source:String(source||'').split('?')[0].slice(-500),line:Number(line)||0,column:Number(column)||0,path:location.pathname.slice(0,300),time:new Date().toISOString()});try{if(navigator.sendBeacon){navigator.sendBeacon('/api/log.php',new Blob([body],{type:'text/plain'}));}else{fetch('/api/log.php',{method:'POST',body:body,headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'same-origin'}).catch(function(){});}}catch(e){}}window.addEventListener('error',function(e){var t=e.target;if(t&&t!==window){var url=t.src||t.href||'';if(url)log('resource_error',t.tagName+' failed',url,0,0);return;}log('js_error',e.message,e.filename,e.lineno,e.colno);},true);window.addEventListener('unhandledrejection',function(e){var r=e.reason;log('promise_rejection',r&&r.message||String(r||'unhandled rejection'),'');});})();`;

export default async function RootLayout({ children, params }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  return (
    <html lang={lang} dir={dirOf(lang)} data-theme="day" className={`${yekan.variable} ${digits.variable}`} suppressHydrationWarning>
      <body>
        <Script id="theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        <Script id="diagnostics" strategy="beforeInteractive">
          {DIAGNOSTICS_SCRIPT}
        </Script>
        <PatternVars />
        <a className="skip" href="#main">
          {t.common.skip}
        </a>
        <Providers lang={lang} dict={t}>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
