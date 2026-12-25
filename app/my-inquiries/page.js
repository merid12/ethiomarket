
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function BuyerInboxPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newRepliesCount, setNewRepliesCount] = useState(0);

  useEffect(() => {
    loadMyInquiries();
  }, []);

  async function loadMyInquiries() {
    setLoading(true);
    setError("");
    setNewRepliesCount(0);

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
          buyer_read_at,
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

      const messages = data || [];

      const unreadReplies = messages.filter(
        (item) => item.seller_reply && !item.buyer_read_at
      );

      setNewRepliesCount(unreadReplies.length);

      setInquiries(messages);

      if (unreadReplies.length > 0) {
        const unreadIds = unreadReplies.map((item) => item.id);
        const readTime = new Date().toISOString();

        const { error: updateError } = await supabase
          .from("inquiries")
          .update({ buyer_read_at: readTime })
          .in("id", unreadIds)
          .is("buyer_read_at", null);

        if (updateError) throw updateError;

        setInquiries((current) =>
          current.map((item) =>
            unreadIds.includes(item.id)
              ? { ...item, buyer_read_at: readTime }
              : item
          )
        );
      }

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

      <p>View your messages and replies from sellers.</p>

      <Link href="/">← Back to Home</Link>

      <hr style={{ margin: "20px 0" }} />

      {loading && <p>Loading your messages...</p>}

      {error && (
        <div style={{
          background: "#fee2e2",
          color: "#991b1b",
          padding: "12px",
          borderRadius: "8px",
          marginBottom: "15px"
        }}>
          {error}
        </div>
      )}

      {!loading && !error && newRepliesCount > 0 && (
        <div style={{
          background: "#dcfce7",
          color: "#166534",
          padding: "15px",
          borderRadius: "8px",
          marginBottom: "20px"
        }}>
          <strong>
            You have {newRepliesCount} new seller
            {newRepliesCount > 1 ? " replies" : " reply"}!
          </strong>
          <p style={{ marginBottom: 0 }}>
            These replies are now marked as read.
          </p>
        </div>
      )}

      {!loading && !error && inquiries.length === 0 && (
        <p>You have not sent any inquiries yet.</p>
      )}

      {!loading && inquiries.map((item) => (
        <div
          key={item.id}
          style={{
            border: "1px solid #ddd",
            padding: "18px",
            borderRadius: "10px",
            marginTop: "18px"
          }}
        >
          <h3>{item.listing?.title || "Product"}</h3>

          <p>
            <strong>Product City:</strong>{" "}
            {item.listing?.city || "Not provided"}
          </p>

          <p>
            <strong>Your Message:</strong>
          </p>

          <p>{item.message}</p>

          <small>
            Sent: {new Date(item.created_at).toLocaleString()}
          </small>

          {item.seller_reply ? (
            <div style={{
              background: "#f0fdf4",
              padding: "15px",
              borderRadius: "8px",
              marginTop: "15px"
            }}>
              <h4>Seller's Reply</h4>

              <p>{item.seller_reply}</p>

              <small>
                Replied:{" "}
                {item.replied_at
                  ? new Date(item.replied_at).toLocaleString()
                  : "Date unavailable"}
              </small>

              <p style={{
                color: "#15803d",
                fontWeight: "bold",
                marginBottom: 0
              }}>
                ✓ Read
              </p>
            </div>
          ) : (
            <div style={{
              background: "#fef3c7",
              padding: "12px",
              borderRadius: "8px",
              marginTop: "15px"
            }}>
              Waiting for seller's reply
            </div>
          )}

          <p style={{ marginTop: "15px" }}>
            <Link href={`/product/${item.listing?.id}`}>
              View Product
            </Link>
          </p>
        </div>
      ))}

      <button
        onClick={loadMyInquiries}
        style={{
          marginTop: "20px",
          padding: "12px 20px",
          background: "#2563eb",
          color: "white",
          border: "none",
          borderRadius: "6px",
          cursor: "pointer"
        }}
      >
        Refresh Messages
      </button>
    </main>
  );
}
