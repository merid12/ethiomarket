
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function FavoritesPage() {
  const router = useRouter();

  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    loadFavorites();
  }, []);

  async function loadFavorites() {
    setLoading(true);
    setError("");

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      router.push("/login");
      return;
    }

    const { data, error: favoriteError } = await supabase
      .from("favorites")
      .select(`
        id,
        listing_id,
        created_at,
        listings (
          id,
          title,
          description,
          price,
          currency,
          city,
          status,
          listing_images (
            image_url
          )
        )
      `)
      .eq("user_id", userData.user.id)
      .order("created_at", { ascending: false });

    if (favoriteError) {
      setError(favoriteError.message);
    } else {
      const validFavorites = (data || []).filter(
        (item) =>
          item.listings &&
          item.listings.status === "active"
      );

      setFavorites(validFavorites);
    }

    setLoading(false);
  }

  async function removeFavorite(favoriteId) {
    const confirmed = window.confirm(
      "Remove this product from your Favorites?"
    );

    if (!confirmed) return;

    setRemovingId(favoriteId);
    setError("");

    const { error: deleteError } = await supabase
      .from("favorites")
      .delete()
      .eq("id", favoriteId);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setFavorites((current) =>
        current.filter((item) => item.id !== favoriteId)
      );
    }

    setRemovingId(null);
  }

  return (
    <main style={{
      maxWidth: "1100px",
      margin: "auto",
      padding: "20px",
      fontFamily: "Arial, sans-serif",
      color: "#172033"
    }}>
      <h1>❤️ My Favorites</h1>

      <p>Products you have saved for later.</p>

      <p>
        <Link href="/" style={{ color: "#15803d" }}>
          ← Back to Home
        </Link>
      </p>

      <hr />

      {loading && <p>Loading your favorites...</p>}

      {error && (
        <p style={{ color: "#dc2626" }}>
          Error: {error}
        </p>
      )}

      {!loading && !error && favorites.length === 0 && (
        <div style={{
          padding: "35px 15px",
          textAlign: "center",
          background: "#f9fafb",
          borderRadius: "12px"
        }}>
          <h2>No Favorites Yet</h2>
          <p>You haven't saved any products.</p>

          <Link
            href="/"
            style={{
              display: "inline-block",
              marginTop: "10px",
              padding: "12px 18px",
              background: "#15803d",
              color: "white",
              borderRadius: "7px",
              textDecoration: "none"
            }}
          >
            Explore Products
          </Link>
        </div>
      )}

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "18px"
      }}>
        {favorites.map((item) => {
          const product = item.listings;
          const image = product.listing_images?.[0]?.image_url;

          return (
            <div
              key={item.id}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                overflow: "hidden",
                background: "white"
              }}
            >
              {image ? (
                <img
                  src={image}
                  alt={product.title}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  style={{
                    width: "100%",
                    height: "190px",
                    objectFit: "cover"
                  }}
                />
              ) : (
                <div style={{
                  height: "190px",
                  background: "#f3f4f6",
                  display: "grid",
                  placeItems: "center"
                }}>
                  No image available
                </div>
              )}

              <div style={{ padding: "15px" }}>
                <h3>{product.title}</h3>

                <h3 style={{ color: "#15803d" }}>
                  {Number(product.price).toLocaleString()}{" "}
                  {product.currency || "ETB"}
                </h3>

                <p>
                  📍 {product.city || "Not specified"}
                </p>

                <Link
                  href={`/product/${product.id}`}
                  style={{
                    display: "block",
                    padding: "10px",
                    background: "#2563eb",
                    color: "white",
                    textAlign: "center",
                    borderRadius: "6px",
                    textDecoration: "none",
                    marginBottom: "10px"
                  }}
                >
                  View Product
                </Link>

                <button
                  onClick={() => removeFavorite(item.id)}
                  disabled={removingId === item.id}
                  style={{
                    width: "100%",
                    padding: "10px",
                    background: "#fee2e2",
                    color: "#dc2626",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer"
                  }}
                >
                  {removingId === item.id
                    ? "Removing..."
                    : "Remove from Favorites"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={loadFavorites}
        disabled={loading || removingId !== null}
        style={{
          marginTop: "20px",
          padding: "10px 16px",
          cursor: "pointer"
        }}
      >
        Refresh Favorites
      </button>
    </main>
  );
}

