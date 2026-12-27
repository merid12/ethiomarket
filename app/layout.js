
import { LanguageProvider } from "./language-context";

export const metadata = {
  title: "EthioMarket - Buy and Sell in Ethiopia",
  description:
    "Discover products, advertise your business, and buy and sell across Ethiopia."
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
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
