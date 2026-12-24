
"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
    } else {
      window.location.href = "/";
    }
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#f1f5f2",
      padding: "20px",
      fontFamily: "Arial"
    }}>
      <form onSubmit={handleLogin} style={{
        background: "white",
        padding: "30px",
        borderRadius: "12px",
        width: "100%",
        maxWidth: "400px"
      }}>
        <h1 style={{color:"#123b2c"}}>Welcome Back</h1>
        <p>Login to your EthioMarket account.</p>

        <input
          required
          type="email"
          placeholder="Email address"
          value={email}
          onChange={e => setEmail(e.target.value)}
          style={field}
        />

        <input
          required
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          style={field}
        />

        <button disabled={loading} style={button}>
          {loading ? "Signing in..." : "Login"}
        </button>

        {message && <p>{message}</p>}

        <p>
          Don't have an account? <a href="/register">Register</a>
        </p>

        <a href="/">Back to homepage</a>
      </form>
    </main>
  );
}

const field = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "13px",
  margin: "12px 0",
  border: "1px solid #ddd",
  borderRadius: "7px"
};

const button = {
  width: "100%",
  padding: "14px",
  background: "#123b2c",
  color: "white",
  border: 0,
  borderRadius: "7px",
  cursor: "pointer"
};
