
export default function Home() {
  const categories = [
    "Real Estate",
    "Cars & Vehicles",
    "Phones & Electronics",
    "Home & Furniture",
    "Fashion",
    "Other Products"
  ];

  return (
    <main style={{
      fontFamily: "Arial, sans-serif",
      background: "#f5f7fa",
      minHeight: "100vh",
      color: "#172033"
    }}>
      <header style={{
        background: "#123b2c",
        color: "white",
        padding: "20px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "15px"
      }}>
        <h1>EthioMarket</h1>
        <nav>
          <a href="#" style={{color:"white", margin:"10px"}}>Home</a>
          <a href="#" style={{color:"white", margin:"10px"}}>Login</a>
          <a href="#" style={{color:"white", margin:"10px"}}>Register</a>
        </nav>
      </header>

      <section style={{
        textAlign: "center",
        padding: "65px 20px",
        background: "#e1eee7"
      }}>
        <h2 style={{fontSize:"32px"}}>
          Buy and Sell Across Ethiopia
        </h2>
        <p>Discover great products and advertise your business.</p>
        <input
          placeholder="What are you looking for?"
          style={{
            padding:"15px",
            width:"min(90%, 420px)",
            border:"1px solid #ccc",
            borderRadius:"8px",
            marginTop:"15px"
          }}
        />
        <p>
          <button style={{
            padding:"14px 25px",
            background:"#e99b27",
            border:0,
            borderRadius:"8px",
            marginTop:"15px",
            fontWeight:"bold"
          }}>
            Browse Products
          </button>
        </p>
      </section>

      <section style={{padding:"30px 20px"}}>
        <h2>Explore Categories</h2>
        <div style={{
          display:"grid",
          gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",
          gap:"15px"
        }}>
          {categories.map((category) => (
            <div key={category} style={{
              background:"white",
              padding:"25px 12px",
              borderRadius:"10px",
              textAlign:"center",
              boxShadow:"0 2px 8px #00000010"
            }}>
              {category}
            </div>
          ))}
        </div>
      </section>

      <section style={{
        background:"#123b2c",
        color:"white",
        padding:"35px 20px",
        textAlign:"center"
      }}>
        <h2>Promote Your Advertisement</h2>
        <p>Make your listing stand out with Featured Ads.</p>
        <button style={{
          background:"#e99b27",
          padding:"13px 22px",
          border:0,
          borderRadius:"8px",
          fontWeight:"bold"
        }}>
          Learn More
        </button>
      </section>

      <footer style={{
        textAlign:"center",
        padding:"25px",
        background:"#10291f",
        color:"white"
      }}>
        © 2026 EthioMarket. All rights reserved.
      </footer>
    </main>
  );
}
