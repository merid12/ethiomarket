
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const FEE = 100;
const BUCKET = "featured-payment-proofs";

function getLocalDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function FeaturedRequestPage() {
  const [user, setUser] = useState(null);
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [listingId, setListingId] = useState("");
  const [startDate, setStartDate] = useState(getLocalDate(1));
  const [paymentProof, setPaymentProof] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    initializePage();
  }, []);

  async function initializePage() {
    setLoading(true);

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData?.user) {
      window.location.href = "/login";
      return;
    }

    const currentUser = authData.user;
    setUser(currentUser);

    await Promise.all([
      loadListings(currentUser.id),
      loadRequests(currentUser.id),
    ]);

    setLoading(false);
  }

  async function loadListings(userId) {
    const { data, error } = await supabase
      .from("listings")
      .select("id, title, price, currency, city")
      .eq("seller_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      setError("Could not load your products: " + error.message);
      return;
    }

    setListings(data || []);
  }

  async function loadRequests(userId) {
    const { data, error } = await supabase
      .from("featured_ads")
      .select(
        "id, listing_id, start_at, expires_at, status, amount, payment_status, created_at"
      )
      .eq("requested_by", userId)
      .order("created_at", { ascending: false });

    if (!error) {
      setRequests(data || []);
    }
  }

  async function submitRequest(e) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!listingId) {
      setError("Please select a product.");
      return;
    }

    if (!paymentProof) {
      setError("Please upload your payment receipt.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(paymentProof.type)) {
      setError("Upload a JPG, PNG, or WEBP image.");
      return;
    }

    if (paymentProof.size > 5 * 1024 * 1024) {
      setError("Payment proof must be smaller than 5 MB.");
      return;
    }

    const start = new Date(`${startDate}T00:00:00`);

    if (Number.isNaN(start.getTime()) || startDate < getLocalDate(1)) {
      setError("Choose a valid start date from tomorrow onward.");
      return;
    }

    const expiry = new Date(start);
    expiry.setDate(expiry.getDate() + 30);

    setSubmitting(true);

    let uploadedPath = null;

    try {
      const fileExtension = paymentProof.name.split(".").pop().toLowerCase();
      const fileName = `${crypto.randomUUID()}.${fileExtension}`;
      uploadedPath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(uploadedPath, paymentProof, {
          contentType: paymentProof.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error("Receipt upload failed: " + uploadError.message);
      }

      const { error: insertError } = await supabase
        .from("featured_ads")
        .insert({
          listing_id: listingId,
          start_at: start.toISOString(),
          expires_at: expiry.toISOString(),
          amount: FEE,
          requested_by: user.id,
          payment_proof_path: uploadedPath,
        });

      if (insertError) {
        await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

        throw new Error("Request submission failed: " + insertError.message);
      }

      setMessage(
        "Your Featured Advertisement request was submitted successfully. Payment is pending admin review."
      );

      setListingId("");
      setPaymentProof(null);
      document.getElementById("payment-proof").value = "";

      await loadRequests(user.id);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main style={styles.container}>Loading...</main>;
  }

  return (
    <main style={styles.container}>
      <h1>Request Featured Advertisement</h1>

      <p style={styles.subtitle}>
        Promote your product on the EthioMarket homepage.
      </p>

      <section style={styles.feeBox}>
        <h2>100 ETB</h2>
        <p>30-day Featured Advertisement</p>
      </section>

      {error && <p style={styles.error}>{error}</p>}
      {message && <p style={styles.success}>{message}</p>}

      <form onSubmit={submitRequest} style={styles.form}>
        <label style={styles.label}>Select Your Product</label>

        <select
          value={listingId}
          onChange={(e) => setListingId(e.target.value)}
          style={styles.input}
          required
        >
          <option value="">Choose a product</option>

          {listings.map((listing) => (
            <option key={listing.id} value={listing.id}>
              {listing.title} - {listing.price} {listing.currency || "ETB"}
              {" - "}{listing.city}
            </option>
          ))}
        </select>

        {listings.length === 0 && (
          <p>You have no products available. Create a product listing first.</p>
        )}

        <label style={styles.label}>Promotion Start Date</label>

        <input
          type="date"
          value={startDate}
          min={getLocalDate(1)}
          onChange={(e) => setStartDate(e.target.value)}
          style={styles.input}
          required
        />

        <label style={styles.label}>Promotion Duration</label>
        <input
          value="30 days"
          readOnly
          style={styles.input}
        />

        <label style={styles.label}>Advertisement Fee</label>
        <input
          value="100 ETB"
          readOnly
          style={styles.input}
        />

        <label style={styles.label}>
          Upload Payment Proof (JPG, PNG, WEBP)
        </label>

        <input
          id="payment-proof"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) =>
            setPaymentProof(e.target.files?.[0] || null)
          }
          style={styles.input}
          required
        />

        <button
          type="submit"
          disabled={submitting || listings.length === 0}
          style={styles.button}
        >
          {submitting ? "Submitting..." : "Submit Advertisement Request"}
        </button>
      </form>

      <hr style={{ margin: "30px 0" }} />

      <h2>My Advertisement Requests</h2>

      {requests.length === 0 ? (
        <p>You have not submitted any requests yet.</p>
      ) : (
        requests.map((request) => {
          const listing = listings.find(
            (item) => item.id === request.listing_id
          );

          return (
            <div key={request.id} style={styles.requestCard}>
              <h3>{listing?.title || "Product listing"}</h3>
              <p>Fee: {request.amount} ETB</p>
              <p>Request status: {request.status}</p>
              <p>Payment status: {request.payment_status}</p>
              <p>
                Start: {new Date(request.start_at).toLocaleDateString()}
              </p>
              <p>
                End: {new Date(request.expires_at).toLocaleDateString()}
              </p>
            </div>
          );
        })
      )}

      <p>
        <a href="/" style={styles.link}>← Back to Home</a>
      </p>
    </main>
  );
}

const styles = {
  container: {
    maxWidth: "700px",
    margin: "30px auto",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
  },
  subtitle: {
    color: "#666",
  },
  feeBox: {
    background: "#eef5ff",
    padding: "20px",
    borderRadius: "10px",
    textAlign: "center",
    margin: "20px 0",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  label: {
    fontWeight: "bold",
    marginTop: "8px",
  },
  input: {
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    width: "100%",
    boxSizing: "border-box",
  },
  button: {
    padding: "14px",
    background: "#1769aa",
    color: "white",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: "15px",
  },
  error: {
    background: "#ffe5e5",
    color: "#a00000",
    padding: "12px",
    borderRadius: "6px",
  },
  success: {
    background: "#e4f7e9",
    color: "#176b32",
    padding: "12px",
    borderRadius: "6px",
  },
  requestCard: {
    border: "1px solid #ddd",
    borderRadius: "8px",
    padding: "15px",
    margin: "12px 0",
  },
  link: {
    color: "#1769aa",
    textDecoration: "none",
  },
};
