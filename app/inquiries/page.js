
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);

  useEffect(() => {
    loadInquiries();
  }, []);

  async function loadInquiries() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        setError("Please log in to view your inquiries.");
        setLoading(false);
        return;
      }

      setUser(user);

      const { data, error } = await supabase
        .from("inquiries")
        .select(`
          id,
          message,
          created_at,
          listing:listings!inquiries_listing_id_fkey (
            id,
            title,
            seller_id,
            city,
            price,
            currency
          ),
          buyer:profiles!inquiries_buyer_id_fkey (
            display_name,
            city
          )
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Show only inquiries received by this seller.
      const sellerInquiries = (data || []).filter(
        (item) => item.listing?.seller_id === user.id
      );

      setInquiries(sellerInquiries);
    } catch (err) {
      console.error("Inbox error:", err);
      setError(err.message || "Unable to load inquiries.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{
      maxWidth: "900px",
      margin: "30px auto",
      padding: "20px"
    }}>
      <h1>Seller Inbox</h1>

      <p>
        View messages sent by buyers about your products.
      </p>

      <Link href="/">
        ← Back to Home
      </Link>

      <hr style={{ margin: "20px 0" }} />

      {loading && <p>Loading inquiries...</p>}

      {error && (
        <div style={{
          background: "#fee2e2", I 
          color: "#991b1b",
          padding: "12px",
          borderRadius: "8px"
        }}>
          {error}
        </div>
      )}

      {!loading && !error && inquiries.length === 0 && (
        <div style={{
          padding: "25px",
          background: "#f3f4f6",
          borderRadius: "10px"
        }}>
          <h3>No inquiries yet</h3>
          <p>
            Messages from buyers about your products
            will appear here.
          </p>
        </div>
      )}

      {!loading && inquiries.map((item) => (
        <div
          key={item.id}
          style={{
            border: "1px solid #ddd",
            borderRadius: "10px",
            padding: "18px",
            marginBottom: "16px"
          }}
        >
          <h3>
            {item.listing?.title || "Product"}
          </h3>

          <p>
            <strong>Buyer:</strong>{" "}
            {item.buyer?.display_name || "Unknown buyer"}
          </p>

          <p>
            <strong>Buyer City:</strong>{" "}
            {item.buyer?.city || "Not provided"}
          </p>

          <p>
            <strong>Product City:</strong>{" "}
            {item.listing?.city || "Not provided"}
          </p>

          <p>
            <strong>Message:</strong>
          </p>

          <p style={{
            background: "#f9fafb",
            padding: "12px",
            borderRadius: "8px"
          }}>
            {item.message}
          </p>

          <small>
            Received:{" "}
            {new Date(item.created_at).toLocaleString()}
          </small>

          <p style={{ marginTop: "15px" }}>
            <Link href={`/product/${item.listing?.id}`}>
              View Product
            </Link>
          </p>
        </div>
      ))}

      <button
        onClick={loadInquiries}
        style={{
          padding: "12px 20px",
          background: "#166534",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        Refresh Inbox
      </button>
    </main>
  );
}


