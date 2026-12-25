
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

export default function ProductDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id;

  const [product, setProduct] = useState(null);
  const [images, setImages] = useState([]);
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState("");

  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [favoriteStatus, setFavoriteStatus] = useState("");

  useEffect(() => {
    async function loadProduct() {
      setLoading(true);

      const { data, error: productError } = await supabase
        .from("listings")
        .select(`
          id,
          title,
          description,
          price,
          currency,
          city,
          seller_id
        `)
        .eq("id", id)
        .eq("status", "active")
        .single();

      if (productError) {
        console.error("Product error:", productError.message);
        setError("Product not found or unavailable.");
        setLoading(false);
        return;
      }

      setProduct(data);

      // Load product images
      const { data: imageData, error: imageError } = await supabase
        .from("listing_images")
        .select("id, image_url")
        .eq("listing_id", id);

      if (imageError) {
        console.error("Image error:", imageError.message);
      } else {
        setImages(imageData || []);
      }

      // Load seller profile
      const { data: sellerData, error: sellerError } = await supabase
        .from("profiles")
        .select("display_name, city, avatar_url")
        .eq("id", data.seller_id)
        .maybeSingle();

      if (sellerError) {
        console.error("Seller error:", sellerError.message);
      } else {
        setSeller(sellerData);
      }

      // Check whether current user saved this product
      const { data: userData } = await supabase.auth.getUser();

      if (userData?.user) {
        const { data: favoriteData, error: favoriteError } =
          await supabase
            .from("favorites")
            .select("id")
            .eq("user_id", userData.user.id)
            .eq("listing_id", id)
            .maybeSingle();

        if (favoriteError) {
          console.error("Favorite check error:", favoriteError.message);
        } else {
          setIsFavorite(!!favoriteData);
        }
      }

      setLoading(false);
    }

    if (id) loadProduct();
  }, [id]);

  // Add or remove Favorite
  async function handleFavorite() {
    setFavoriteStatus("");

    setFavoriteLoading(true);

    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !userData.user) {
        setFavoriteStatus("Please log in to save favorites.");
        setFavoriteLoading(false);
        return;
      }

      const userId = userData.user.id;

      if (isFavorite) {
        const { error: deleteError } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", userId)
          .eq("listing_id", product.id);

        if (deleteError) {
          throw deleteError;
        }

        setIsFavorite(false);
        setFavoriteStatus("Removed from Favorites.");
      } else {
        const { error: insertError } = await supabase
          .from("favorites")
          .insert({
            user_id: userId,
            listing_id: product.id
          });

        if (insertError) {
          throw insertError;
        }

        setIsFavorite(true);
        setFavoriteStatus("Added to Favorites successfully!");
      }
    } catch (err) {
      console.error("Favorite error:", err);
      setFavoriteStatus("Error: " + err.message);
    } finally {
      setFavoriteLoading(false);
    }
  }

  // Contact Seller
  async function handleContactSeller(e) {
    e.preventDefault();
    setInquiryStatus("");

    if (!message.trim()) {
      setInquiryStatus("Please enter a message.");
      return;
    }

    setSending(true);

    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();

      if (authError) {
        setInquiryStatus("Authentication error: " + authError.message);
        return;
      }

      if (!userData.user) {
        setInquiryStatus(
          "Please log in before contacting the seller."
        );
        return;
      }

      if (userData.user.id === product.seller_id) {
        setInquiryStatus(
          "You cannot contact yourself about your own listing."
        );
        return;
      }

      const { error: inquiryError } = await supabase
        .from("inquiries")
        .insert({
          listing_id: product.id,
          buyer_id: userData.user.id,
          message: message.trim()
        });

      if (inquiryError) {
        console.error("Inquiry error:", inquiryError);
        setInquiryStatus("Error: " + inquiryError.message);
      } else {
        setInquiryStatus(
          "Your inquiry was sent successfully!"
        );
        setMessage("");
      }
    } catch (err) {
      console.error("Unexpected inquiry error:", err);
      setInquiryStatus("Unexpected error: " + err.message);
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <main style={{ padding: 30 }}>Loading product...</main>;
  }

  if (error || !product) {
    return (
      <main style={{ padding: 30 }}>
        <p>{error || "Product not found."}</p>
        <Link href="/">Back to Home</Link>
      </main>
    );
  }

  return (
    <main style={{
      maxWidth: 1000,
      margin: "30px auto",
      padding: 20,
      fontFamily: "Arial, sans-serif",
      color: "#172033"
    }}>

      <Link href="/" style={{ color: "#15803d" }}>
        ← Back to Home
      </Link>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 25,
        marginTop: 25
      }}>

        {/* Product Images */}
        <div>
          {images.length > 0 ? (
            images.map((image, index) => (
              <img
                key={image.id || index}
                src={image.image_url}
                alt={product.title}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                style={{
                  display: "block",
                  width: "100%",
                  height: 350,
                  objectFit: "contain",
                  borderRadius: 12,
                  marginBottom: 12,
                  background: "#f3f4f6"
                }}
              />
            ))
          ) : (
            <div style={{
              background: "#f3f4f6",
              padding: 60,
              textAlign: "center",
              borderRadius: 12
            }}>
              No product image available.
            </div>
          )}
        </div>

        {/* Product Information */}
        <div>
          <h1 style={{ fontSize: 28 }}>
            {product.title}
          </h1>

          <h2 style={{ color: "#15803d", fontSize: 26 }}>
            {Number(product.price).toLocaleString()}{" "}
            {product.currency || "ETB"}
          </h2>

          <p style={{ color: "#666" }}>
            📍 Location: {product.city || "Not specified"}
          </p>

          {/* Favorites Button */}
          <button
            onClick={handleFavorite}
            disabled={favoriteLoading}
            style={{
              width: "100%",
              padding: 13,
              marginTop: 10,
              background: isFavorite ? "#fee2e2" : "#f3f4f6",
              color: isFavorite ? "#dc2626" : "#172033",
              border: "1px solid #d1d5db",
              borderRadius: 8,
              fontSize: 16,
              fontWeight: "bold",
              cursor: favoriteLoading ? "not-allowed" : "pointer"
            }}
          >
            {favoriteLoading
              ? "Please wait..."
              : isFavorite
                ? "❤️ Remove from Favorites"
                : "♡ Add to Favorites"}
          </button>

          {favoriteStatus && (
            <p style={{
              marginTop: 10,
              color: favoriteStatus.includes("successfully") ||
                favoriteStatus.includes("Removed")
                ? "#15803d"
                : "#dc2626",
              fontWeight: "bold",
              overflowWrap: "anywhere"
            }}>
              {favoriteStatus}
            </p>
          )}

          <hr />

          <h3>Product Description</h3>

          <p style={{
            lineHeight: 1.7,
            whiteSpace: "pre-wrap"
          }}>
            {product.description || "No description provided."}
          </p>

          <hr />

          {/* Seller Information */}
          <h3>Seller Information</h3>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 15,
            padding: 15,
            background: "#f5f7fa",
            borderRadius: 10
          }}>
            {seller?.avatar_url ? (
              <img
                src={seller.avatar_url}
                alt="Seller"
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: "50%",
                  objectFit: "cover"
                }}
              />
            ) : (
              <div style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "#dcebe2",
                display: "grid",
                placeItems: "center",
                fontSize: 25
              }}>
                👤
              </div>
            )}

            <div>
              <h3 style={{ margin: "0 0 8px" }}>
                {seller?.display_name || "Seller"}
              </h3>

              <p style={{ margin: 0, color: "#666" }}>
                📍 {seller?.city || "City not provided"}
              </p>
            </div>
          </div>

          {/* Contact Seller */}
          <div style={{
            marginTop: 25,
            padding: 20,
            border: "1px solid #e5e7eb",
            borderRadius: 12
          }}>
            <h3>Contact Seller</h3>

            <p style={{ color: "#666", fontSize: 14 }}>
              Interested in this product? Send the seller a message.
            </p>

            <form onSubmit={handleContactSeller}>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Hello, I am interested in this product..."
                rows={5}
                required
                maxLength={2000}
                style={{
                  width: "100%",
                  padding: 12,
                  border: "1px solid #d1d5db",
                  borderRadius: 8,
                  resize: "vertical",
                  boxSizing: "border-box",
                  fontFamily: "Arial, sans-serif"
                }}
              />

              <button
                type="submit"
                disabled={sending}
                style={{
                  marginTop: 12,
                  width: "100%",
                  padding: 14,
                  background: sending ? "#86a98f" : "#15803d",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 16,
                  fontWeight: "bold",
                  cursor: sending ? "not-allowed" : "pointer"
                }}
              >
                {sending ? "Sending..." : "Send Inquiry"}
              </button>
            </form>

            {inquiryStatus && (
              <p style={{
                marginTop: 12,
                color: inquiryStatus.includes("successfully")
                  ? "#15803d"
                  : "#dc2626",
                fontWeight: "bold",
                overflowWrap: "anywhere"
              }}>
                {inquiryStatus}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
