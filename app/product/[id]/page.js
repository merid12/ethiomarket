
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedImages, setFailedImages] = useState([]);

  useEffect(() => {
    async function loadProduct() {
      setLoading(true);
      setError("");

      // Load product information
      const { data, error: productError } = await supabase
        .from("listings")
        .select(`
          id,
          title,
          description,
          price,
          currency,
          city,
          created_at,
          seller_id
        `)
        .eq("id", id)
        .eq("status", "active")
        .single();

      if (productError) {
        console.error("Product loading error:", productError.message);
        setError("Product not found or unavailable.");
        setLoading(false);
        return;
      }

      setProduct(data);

      // Load product images separately
      const { data: imageData, error: imageError } = await supabase
        .from("listing_images")
        .select("id, image_url")
        .eq("listing_id", id);

      if (imageError) {
        console.error("Image loading error:", imageError.message);
        setImages([]);
      } else {
        setImages(imageData || []);
      }

      setLoading(false);
    }

    if (id) {
      loadProduct();
    }
  }, [id]);

  if (loading) {
    return (
      <main style={{ padding: 30, textAlign: "center" }}>
        Loading product...
      </main>
    );
  }

  if (error || !product) {
    return (
      <main style={{ padding: 30 }}>
        <h2>{error || "Product not found."}</h2>
        <Link href="/">← Back to Home</Link>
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

      <Link href="/" style={{
        color: "#15803d",
        textDecoration: "none",
        fontWeight: "bold"
      }}>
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
              <div key={image.id || index}>
                {!failedImages.includes(index) ? (
                  <img
                    src={image.image_url}
                    alt={product.title}
                    onError={() => {
                      setFailedImages((previous) =>
                        previous.includes(index)
                          ? previous
                          : [...previous, index]
                      );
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
                ) : (
                  <div style={{
                    background: "#f3f4f6",
                    padding: 40,
                    textAlign: "center",
                    borderRadius: 12,
                    marginBottom: 12
                  }}>
                    Image could not be loaded.
                  </div>
                )}
              </div>
            ))
          ) : (
            <div style={{
              background: "#f3f4f6",
              padding: 60,
              borderRadius: 12,
              textAlign: "center"
            }}>
              No product image available.
            </div>
          )}
        </div>

        {/* Product Information */}
        <div>
          <h1 style={{
            fontSize: 28,
            marginTop: 0
          }}>
            {product.title}
          </h1>

          <h2 style={{
            color: "#15803d",
            fontSize: 26
          }}>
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

          <h3>Seller</h3>

          <p style={{ fontSize: 13, color: "#666" }}>
            Seller ID: {product.seller_id}
          </p>

          <p style={{ color: "#666", fontSize: 14 }}>
            Contact the seller through EthioMarket.
            Seller contact details will be added soon.
          </p>

        </div>
      </div>
    </main>
  );
}
