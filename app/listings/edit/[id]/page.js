
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "../../../../../lib/supabase";

export default function EditListingPage() {
  const { id } = useParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("ETB");
  const [city, setCity] = useState("");

  useEffect(() => {
    if (id) loadListing();
  }, [id]);

  async function loadListing() {
    setLoading(true);
    setError("");

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      router.push("/login");
      return;
    }

    const { data, error } = await supabase
      .from("listings")
      .select("*")
      .eq("id", id)
      .eq("seller_id", userData.user.id)
      .single();

    if (error) {
      setError("Could not load this product: " + error.message);
    } else {
      setTitle(data.title || "");
      setDescription(data.description || "");
      setPrice(String(data.price ?? ""));
      setCurrency(data.currency || "ETB");
      setCity(data.city || "");
    }

    setLoading(false);
  }

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      setError("Please log in again.");
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from("listings")
      .update({
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        currency,
        city: city.trim()
      })
      .eq("id", id)
      .eq("seller_id", userData.user.id);

    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }

    alert("Product updated successfully!");
    router.push("/dashboard");
  }

  if (loading) return <p>Loading product...</p>;

  return (
    <main style={{ maxWidth: "650px", margin: "auto", padding: "20px" }}>
      <h1>Edit Product</h1>

      <p><Link href="/dashboard">← Back to Dashboard</Link></p>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <form onSubmit={handleUpdate}>
        <label>Product Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          style={inputStyle}
        />

        <label>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          style={{ ...inputStyle, minHeight: "120px" }}
        />

        <label>Price</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
          style={inputStyle}
        />

        <label>Currency</label>
        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          style={inputStyle}
        >
          <option value="ETB">ETB</option>
          <option value="USD">USD</option>
        </select>

        <label>City</label>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={saving}
          style={{
            padding: "12px 20px",
            background: "#166534",
            color: "white",
            border: "none",
            borderRadius: "6px",
            marginTop: "15px"
          }}
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </main>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: "12px",
  marginTop: "7px",
  marginBottom: "16px",
  border: "1px solid #ccc",
  borderRadius: "6px",
  boxSizing: "border-box"
};
