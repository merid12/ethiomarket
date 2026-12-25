
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [replies, setReplies] = useState({});
  const [replyStatus, setReplyStatus] = useState({});
  const [sendingId, setSendingId] = useState(null);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);

  useEffect(() => {
    loadInquiries();
  }, []);

  async function loadInquiries() {
    setLoading(true);
    setError("");
    setNewInquiriesCount(0);

    try {
      const {
        data: { user },
        error: userError
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        setError("Please log in to view your inquiries.");
        return;
      }

      // Load inquiries and their associated listings.
      // Filter directly by the logged-in seller's ID.
      const { data, error } = await supabase
        .from("inquiries")
        .select(`
          id,
          message,
          created_at,
          seller_reply,
          replied_at,
          seller_read_at,
          listing:listings!inner (
            id,
            title,
            seller_id,
            city
          ),
          buyer:profiles!inquiries_buyer_id_fkey (
            display_name,
            city
          )
        `)
        .eq("listing.seller_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const sellerInquiries = data || [];

      // Identify unread buyer inquiries.
      const unreadInquiries = sellerInquiries.filter(
        (item) => !item.seller_read_at
      );

      setNewInquiriesCount(unreadInquiries.length);

      // Mark unread inquiries as read.
      if (unreadInquiries.length > 0) {
        const readTime = new Date().toISOString();

        const unreadIds = unreadInquiries.map(
          (item) => item.id
        );

        const { error: readError } = await supabase
          .from("inquiries")
          .update({ seller_read_at: readTime })
          .in("id", unreadIds)
          .is("seller_read_at", null);

        if (readError) throw readError;

        sellerInquiries.forEach((item) => {
          if (unreadIds.includes(item.id)) {
            item.seller_read_at = readTime;
          }
        });
      }

      setInquiries(sellerInquiries);

    } catch (err) {
      console.error("Seller Inbox error:", err);
      setError(err.message || "Unable to load inquiries.");
    } finally {
      setLoading(false);
    }
  }

  async function sendReply(item) {
    const reply = (replies[item.id] || "").trim();

    if (!reply) {
      setReplyStatus((prev) => ({
        ...prev,
        [item.id]: "Please write a reply first."
      }));
      return;
    }

    setSendingId(item.id);

    try {
      const replyTime = new Date().toISOString();

      const { error } = await supabase
        .from("inquiries")
        .update({
          seller_reply: reply,
          replied_at: replyTime
        })
        .eq("id", item.id);

      if (error) throw error;

      setInquiries((prev) =>
        prev.map((inquiry) =>
          inquiry.id === item.id
            ? {
                ...inquiry,
                seller_reply: reply,
                replied_at: replyTime
              }
            : inquiry
        )
      );

      setReplies((prev) => ({
        ...prev,
        [item.id]: ""
      }));

      setReplyStatus((prev) => ({
        ...prev,
        [item.id]: "Reply sent successfully!"
      }));

    } catch (err) {
      console.error("Reply error:", err);

      setReplyStatus((prev) => ({
        ...prev,
        [item.id]: "Error: " + err.message
      }));
    } finally {
      setSendingId(null);
    }
  }

  return (
    <main style={{
      maxWidth: "900px",
      margin: "30px auto",
      padding: "20px",
      fontFamily: "Arial, sans-serif"
    }}>
      <h1>Seller Inbox</h1>

      <p>
        View messages sent by buyers and reply to them.
      </p>

      <Link href="/">← Back to Home</Link>

      <hr style={{ margin: "20px 0" }} />

      {loading && <p>Loading inquiries...</p>}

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

      {!loading && !error && newInquiriesCount > 0 && (
        <div style={{
          background: "#dcfce7",
          color: "#166534",
          padding: "14px",
          borderRadius: "8px",
          marginBottom: "20px"
        }}>
          <strong>
            You have {newInquiriesCount} new buyer
            {newInquiriesCount === 1 ? " inquiry" : " inquiries"}!
          </strong>
          <p>These inquiries are now marked as read.</p>
        </div>
      )}

      {!loading && !error && inquiries.length === 0 && (
        <div style={{
          padding: "25px",
          background: "#f3f4f6",
          borderRadius: "10px"
        }}>
          <h3>No inquiries yet</h3>
          <p>Buyer messages will appear here.</p>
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

          <p><strong>Buyer's Message:</strong></p>

          <p style={{
            background: "#f9fafb",
            padding: "12px",
            borderRadius: "8px"
          }}>
            {item.message}
          </p>

          <small>
            Received: {new Date(item.created_at).toLocaleString()}
          </small>

          <p style={{
            color: "#16804a",
            fontSize: "13px",
            fontWeight: "bold"
          }}>
            ✓ Read
          </p>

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
            <>
              <h4>Reply to Buyer</h4>

              <textarea
                value={replies[item.id] || ""}
                onChange={(e) =>
                  setReplies((prev) => ({
                    ...prev,
                    [item.id]: e.target.value
                  }))
                }
                placeholder="Write your reply here..."
                rows={4}
                style={{
                  width: "100%",
                  padding: "12px",
                  border: "1px solid #ccc",
                  borderRadius: "8px",
                  marginBottom: "10px",
                  boxSizing: "border-box"
                }}
              />

              <button
                onClick={() => sendReply(item)}
                disabled={sendingId === item.id}
                style={{
                  padding: "12px 20px",
                  background: "#166534",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer"
                }}
              >
                {sendingId === item.id
                  ? "Sending..."
                  : "Send Reply"}
              </button>
            </>
          )}

          {replyStatus[item.id] && (
            <p>{replyStatus[item.id]}</p>
          )}

          <p style={{ marginTop: "15px" }}>
            <Link href={`/product/${item.listing?.id}`}>
              View Product
            </Link>
          </p>
        </div>
      ))}

      <button
        onClick={loadInquiries}
        disabled={loading}
        style={{
          padding: "12px 20px",
          background: "#166534",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        {loading ? "Loading..." : "Refresh Inbox"}
      </button>
    </main>
  );
}
