
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function BuyerInboxPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadMyInquiries();
  }, []);

  async function loadMyInquiries() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: userError
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        setError("Please log in to view your messages.");
        return;
      }

      const { data, error } = await supabase
        .from("inquiries")
        .select(`
          id,
          message,
          created_at,
          seller_reply,
          replied_at,
          listing:listings!inquiries_listing_id_fkey (
            id,
            title,
            city,
            price,
            currency
          )
        `)
        .eq("buyer_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setInquiries(data || []);

    } catch (err) {
      console.error("Buyer inbox error:", err);
      setError(err.message || "Unable to load your messages.");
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
      <h1>My Messages</h1>

      <p>
        View your messages and replies from sellers.
      </p>

      <Link href="/">← Back to Home</Link>

      <hr style={{ margin: "20px 0" }} />

      {loading && <p>Loading your messages...</p>}

      {error && (
        <div style={{
          background: "#fee2e2",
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
          <h3>No messages yet</h3>
          <p>
            Messages you send to sellers will appear here.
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
          <h3>{item.listing?.title || "Product"}</h3>

          <p>
            <strong>Product City:</strong>{" "}
            {item.listing?.city || "Not provided"}
          </p>

          <p><strong>Your Message:</strong></p>

          <p style={{
            background: "#f9fafb",
            padding: "12px",
            borderRadius: "8px"
          }}>
            {item.message}
          </p>

          <small>
            Sent: {new Date(item.created_at).toLocaleString()}
          </small>

          <hr style={{ margin: "18px 0" }} />

          {item.seller_reply ? (
            <div style={{
              background: "#ecfdf5",
              padding: "14px",
              borderRadius: "8px"
            }}>
              <h4>Seller's Reply</h4>

              <p>{item.seller_reply}</p>

              <small>
                Replied: {item.replied_at
                  ? new Date(item.replied_at).toLocaleString()
                  : "Date unavailable"}
              </small>
            </div>
          ) : (
            <div style={{
              background: "#fff7ed",
              padding: "14px",
              borderRadius: "8px"
            }}>
              <strong>Waiting for seller's reply</strong>
              <p>The seller has not replied yet.</p>
            </div>
          )}

          {item.listing?.id && (
            <p style={{ marginTop: "15px" }}>
              <Link href={`/product/${item.listing.id}`}>
                View Product
              </Link>
            </p>
          )}
        </div>
      ))}

      <button
        onClick={loadMyInquiries}
        style={{
          padding: "12px 20px",
          background: "#166534",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        Refresh Messages
      </button>
    </main>
  );
}

