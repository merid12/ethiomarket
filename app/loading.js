
export default function Loading() {
  return (
    <main
      style={{
        minHeight: "100vh",
        width: "100%",
        backgroundColor: "#123b2c",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        boxSizing: "border-box",
        fontFamily: "Arial, sans-serif"
      }}
    >
      <div
        style={{
          width: "min(80vw, 320px)",
          backgroundColor: "#ffffff",
          borderRadius: "20px",
          padding: "20px",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        <img
          src="/icon-512.png"
          alt="EthioMarket MERHUN logo"
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            objectFit: "contain"
          }}
        />
      </div>

      <h1
        style={{
          color: "#ffffff",
          fontSize: "27px",
          fontWeight: "bold",
          marginTop: "28px",
          marginBottom: "8px",
          textAlign: "center"
        }}
      >
        EthioMarket
      </h1>

      <p
        style={{
          color: "#d1e7dc",
          fontSize: "15px",
          margin: "0 0 28px",
          textAlign: "center"
        }}
      >
        Buy and Sell Across Ethiopia
      </p>

      <div
        style={{
          width: "42px",
          height: "42px",
          border: "4px solid rgba(255,255,255,0.25)",
          borderTop: "4px solid #f59e0b",
          borderRadius: "50%",
          animation: "ethiomarket-spin 0.9s linear infinite"
        }}
      />

      <style>{`
        @keyframes ethiomarket-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  );
}

