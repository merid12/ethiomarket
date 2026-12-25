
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

  useEffect(() => {
    async function loadProduct() {
      const { data, error } = await supabase
        .from("listings")
        .select(`
          id,
          title,
          description,
          price,
          currency,
          city,
          created_at,
          seller_id,
          listing_images(image_url)
        `)
        .eq("id", id)
        .eq("status", "active")
        .single();

      if (error) {
        setError("Product not found or unavailable.");
        setLoading(false);
        return;
      }

      setProduct(data);
      setImages(data.listing_images || []);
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
      maxWidth: 900,
      margin: "30px auto",
      padding: 20,
      fontFamily: "Arial, sans-serif"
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
        <div>
          {images.length > 0 ? (
            images.map((image, index) => (
              <img
                key={index}
                src={image.image_url}
                alt={product.title}
                style={{
                  width: "100%",
                  maxHeight: 400,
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
              borderRadius: 12,
              textAlign: "center"
            }}>
              No product image
            </div>
          )}
        </div>

        <div>
          <h1 style={{ fontSize: 28 }}>{product.title}</h1>

          <h2 style={{ color: "#15803d", fontSize: 25 }}>
            {product.price} {product.currency || "ETB"}
          </h2>

          <p style={{ color: "#666" }}>
            Location: {product.city || "Not specified"}
          </p>

          <hr />

          <h3>Product Description</h3>
          <p style={{ lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
            {product.description || "No description provided."}
          </p>

          <hr />

          <h3>Seller</h3>
          <p>Seller ID: {product.seller_id}</p>

          <p style={{ color: "#666", fontSize: 13 }}>
            Contact the seller through EthioMarket.
            Seller contact details will be added in the next step.
          </p>
        </div>
      </div>
    </main>
  );
}

