
"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name }
      }
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(
        "Registration successful! Check your email to confirm your account."
      );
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
      <form onSubmit={handleRegister} style={{
        background: "white",
        padding: "30px",
        borderRadius: "12px",
        width: "100%",
        maxWidth: "400px"
      }}>
        <h1 style={{color:"#123b2c"}}>Join EthioMarket</h1>
        <p>Create your free account.</p>

        <input
          required
          placeholder="Full name"
          value={name}
          onChange={e => setName(e.target.value)}
          style={field}
        />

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
          minLength={8}
          placeholder="Password (at least 8 characters)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          style={field}
        />

        <button disabled={loading} style={button}>
          {loading ? "Creating account..." : "Create Account"}
        </button>

        {message && <p>{message}</p>}

        <p>
          Already registered? <a href="/login">Login</a>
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
