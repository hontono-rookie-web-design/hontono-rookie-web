import Script from "next/script";

type GoogleAnalyticsProps = {
  gaId: string;
};

export default function GoogleAnalytics({
  gaId,
}: GoogleAnalyticsProps) {
  if (!gaId) {
    return null;
  }

  return (
    <>
      {/* Google Analyticsの初期化 */}
      <Script id="_next-ga-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', ${JSON.stringify(gaId)});
        `}
      </Script>

      {/* Google Analyticsのスクリプト読み込み */}
      <Script
        id="_next-ga"
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
        strategy="afterInteractive"
      />
    </>
  );
}
