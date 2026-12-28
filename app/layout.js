
import { LanguageProvider } from "./language-context";
import ServiceWorkerRegister from "./service-worker-register";

export const metadata = {
  title: "EthioMarket - Buy and Sell in Ethiopia",
  description:
    "Discover products, advertise your business, and buy and sell across Ethiopia.",
  manifest: "/manifest.json",
  themeColor: "#15803d"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: 0,
          fontFamily: "Arial, sans-serif"
        }}
      >
        <LanguageProvider>
          <ServiceWorkerRegister />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
