
"use client";

export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#123b2c",
        color: "#ffffff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        textAlign: "center",
        boxSizing: "border-box",
        fontFamily: "Arial, sans-serif"
      }}
    >
      <img
        src="/icon-512.png"
        alt="EthioMarket MERHUN"
        style={{
          width: "180px",
          maxWidth: "65%",
          height: "auto",
          backgroundColor: "#ffffff",
          borderRadius: "18px",
          padding: "12px",
          boxSizing: "border-box"
        }}
      />

      <h1 style={{ fontSize: "28px", marginTop: "28px" }}>
        You're Offline
      </h1>

      <p
        style={{
          color: "#d1e7dc",
          fontSize: "16px",
          lineHeight: 1.6,
          maxWidth: "340px"
        }}
      >
        Your internet connection is unavailable.
        Please reconnect to the internet to continue
        buying and selling on EthioMarket.
      </p>

      <button
        onClick={() => window.location.reload()}
        style={{
          marginTop: "20px",
          padding: "14px 28px",
          backgroundColor: "#f59e0b",
          color: "#123b2c",
          border: "none",
          borderRadius: "8px",
          fontSize: "16px",
          fontWeight: "bold",
          cursor: "pointer"
        }}
      >
        Try Again
      </button>
    </main>
  );
}
