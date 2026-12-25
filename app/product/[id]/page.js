
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

export default function ProductDetailsPage() {
  const params = useParams();
  const id = params.id;

  const [product, setProduct] = useState(null);
  const [images, setImages] = useState([]);
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

      setLoading(false);
    }

    if (id) loadProduct();
  }, [id]);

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

              <p style={{
                margin: 0,
                color: "#666"
              }}>
                📍 {seller?.city || "City not provided"}
              </p>
            </div>
          </div>

          <p style={{
            marginTop: 15,
            color: "#666",
            fontSize: 13
          }}>
            Contact seller functionality will be added next.
          </p>
        </div>
      </div>
    </main>
  );
}
