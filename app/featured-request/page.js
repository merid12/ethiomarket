
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const FEE = 100;
const BUCKET = "featured-payment-proofs";

const BANK_DETAILS = {
  bank: "Commercial Bank of Ethiopia (CBE)",
  accountName: "Merhun filpos hirpo",
  accountNumber: "1000220236807",
};

function getLocalDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Check whether a product already has a pending
// or approved advertisement that has not expired.
function getBlockingRequest(listingId, requests) {
  const now = new Date();

  return requests.find((request) => {
    if (request.listing_id !== listingId) {
      return false;
    }

    if (request.status === "pending") {
      return true;
    }

    if (request.status === "approved") {
      return (
        !request.expires_at ||
        new Date(request.expires_at) > now
      );
    }

    return false;
  });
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
  const [refreshing, setRefreshing] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    initializePage();
  }, []);

  async function initializePage() {
    setLoading(true);
    setError("");

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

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
    } catch (err) {
      console.error("Initialization error:", err);
      setError(err.message || "Unable to load the page.");
    } finally {
      setLoading(false);
    }
  }

  async function loadListings(userId) {
    const { data, error } = await supabase
      .from("listings")
      .select("*")
      .eq("seller_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Listing query error:", error);
      setError("Could not load products: " + error.message);
      return;
    }

    setListings(data || []);
  }

  async function loadRequests(userId) {
    const { data, error } = await supabase
      .from("featured_ads")
      .select(`
        id,
        listing_id,
        start_at,
        expires_at,
        status,
        amount,
        payment_status,
        created_at
      `)
      .eq("requested_by", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Request loading error:", error.message);
      setError(
        "Could not load advertisement requests: " + error.message
      );
      return;
    }

    setRequests(data || []);
  }

  async function refreshPage() {
    if (!user) return;

    setRefreshing(true);
    setError("");
    setMessage("");

    try {
      await Promise.all([
        loadListings(user.id),
        loadRequests(user.id),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  async function submitRequest(e) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!user) {
      setError("Please log in first.");
      return;
    }

    if (!listingId) {
      setError("Please select a product.");
      return;
    }

    const selectedListing = listings.find(
      (listing) => listing.id === listingId
    );

    if (!selectedListing) {
      setError("Selected product was not found. Refresh and try again.");
      return;
    }

    // Frontend duplicate protection.
    const existingRequest = getBlockingRequest(
      listingId,
      requests
    );

    if (existingRequest) {
      setError(
        existingRequest.status === "pending"
          ? "This product already has a pending advertisement request. Please wait for administrator review."
          : "This product already has an active featured advertisement. You can request another one after it expires."
      );
      return;
    }

    if (!paymentProof) {
      setError("Please upload your payment receipt.");
      return;
    }

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(
        paymentProof.type
      )
    ) {
      setError("Upload a JPG, PNG, or WEBP image.");
      return;
    }

    if (paymentProof.size > 5 * 1024 * 1024) {
      setError("Payment proof must be smaller than 5 MB.");
      return;
    }

    if (!startDate || startDate < getLocalDate(1)) {
      setError("Choose a valid start date from tomorrow onward.");
      return;
    }

    const start = new Date(`${startDate}T00:00:00`);

    if (Number.isNaN(start.getTime())) {
      setError("Invalid promotion start date.");
      return;
    }

    const expiry = new Date(start);
    expiry.setDate(expiry.getDate() + 30);

    setSubmitting(true);

    let uploadedPath = null;

    try {
      // Upload payment proof.
      const fileExtension = paymentProof.name
        .split(".")
        .pop()
        .toLowerCase();

      const fileName = `${crypto.randomUUID()}.${fileExtension}`;

      uploadedPath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(uploadedPath, paymentProof, {
          contentType: paymentProof.type,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          "Payment proof upload failed: " + uploadError.message
        );
      }

      // Database trigger provides the final duplicate protection.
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
        // Remove the uploaded receipt if submission fails.
        await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

        uploadedPath = null;

        if (
          insertError.message?.includes(
            "already has a pending or active featured advertisement"
          )
        ) {
          await loadRequests(user.id);

          throw new Error(
            "This product already has a pending or active featured advertisement. Please select another product."
          );
        }

        throw new Error(
          "Request submission failed: " + insertError.message
        );
      }

      setMessage(
        "Your Featured Advertisement request was submitted successfully. Payment is pending admin review."
      );

      setListingId("");
      setPaymentProof(null);

      const fileInput = document.getElementById("payment-proof");

      if (fileInput) {
        fileInput.value = "";
      }

      await loadRequests(user.id);
    } catch (err) {
      console.error("Advertisement submission error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedListing = listings.find(
    (listing) => listing.id === listingId
  );

  const selectedBlockingRequest = listingId
    ? getBlockingRequest(listingId, requests)
    : null;

  if (loading) {
    return (
      <main style={styles.container}>
        <p>Loading Featured Advertisement page...</p>
      </main>
    );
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

      {error && (
        <p style={styles.error}>{error}</p>
      )}

      {message && (
        <p style={styles.success}>{message}</p>
      )}

      <button
        type="button"
        onClick={refreshPage}
        disabled={refreshing || submitting}
        style={styles.refreshButton}
      >
        {refreshing ? "Refreshing..." : "Refresh Products"}
      </button>

      <form onSubmit={submitRequest} style={styles.form}>
        <label style={styles.label}>
          Select Your Product
        </label>

        <select
          value={listingId}
          onChange={(e) => {
            setListingId(e.target.value);
            setError("");
            setMessage("");
          }}
          style={styles.input}
          required
        >
          <option value="">Choose a product</option>

          {listings.map((listing) => {
            const existing = getBlockingRequest(
              listing.id,
              requests
            );

            let label = "";

            if (existing?.status === "pending") {
              label = " - Advertisement Pending";
            } else if (existing?.status === "approved") {
              label = " - Advertisement Active";
            }

            return (
              <option
                key={listing.id}
                value={listing.id}
                disabled={Boolean(existing)}
              >
                {listing.title} - {listing.price}{" "}
                {listing.currency || "ETB"} - {listing.city}
                {label}
              </option>
            );
          })}
        </select>

        {selectedBlockingRequest && (
          <p style={styles.warning}>
            {selectedBlockingRequest.status === "pending"
              ? "This product already has a pending advertisement request. Please wait for administrator review."
              : "This product already has an active featured advertisement. You can advertise it again after the current promotion expires."}
          </p>
        )}

        {listings.length === 0 && (
          <p style={styles.warning}>
            No products were returned for your account.
            Check the refresh button or contact support.
          </p>
        )}

        <label style={styles.label}>
          Promotion Start Date
        </label>

        <input
          type="date"
          value={startDate}
          min={getLocalDate(1)}
          onChange={(e) => setStartDate(e.target.value)}
          style={styles.input}
          required
        />

        <label style={styles.label}>
          Promotion Duration
        </label>

        <input
          value="30 days"
          readOnly
          style={styles.input}
        />

        <label style={styles.label}>
          Advertisement Fee
        </label>

        <input
          value="100 ETB"
          readOnly
          style={styles.input}
        />

        <section style={styles.bankBox}>
          <h2 style={styles.bankTitle}>
            Payment Instructions
          </h2>

          <p>
            Please transfer <strong>100 ETB</strong> to the
            following bank account.
          </p>

          <div style={styles.bankRow}>
            <strong>Bank Name</strong>
            <span>{BANK_DETAILS.bank}</span>
          </div>

          <div style={styles.bankRow}>
            <strong>Account Holder</strong>
            <span>{BANK_DETAILS.accountName}</span>
          </div>

          <div style={styles.bankRow}>
            <strong>Account Number</strong>
            <span style={styles.accountNumber}>
              {BANK_DETAILS.accountNumber}
            </span>
          </div>

          <button
            type="button"
            style={styles.copyButton}
            onClick={() => {
              navigator.clipboard.writeText(
                BANK_DETAILS.accountNumber
              );
              setMessage("Account number copied.");
              setError("");
            }}
          >
            Copy Account Number
          </button>

          <p style={styles.bankNote}>
            After making the transfer, upload your payment
            receipt below. Your request will remain pending
            until the administrator reviews it.
          </p>
        </section>

        <label style={styles.label}>
          Upload Payment Proof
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

        <p style={styles.note}>
          Accepted formats: JPG, PNG, WEBP. Maximum size: 5 MB.
        </p>

        <button
          type="submit"
          disabled={
            submitting ||
            listings.length === 0 ||
            Boolean(selectedBlockingRequest)
          }
          style={{
            ...styles.button,
            opacity:
              submitting ||
              listings.length === 0 ||
              selectedBlockingRequest
                ? 0.6
                : 1,
          }}
        >
          {submitting
            ? "Submitting..."
            : selectedBlockingRequest
              ? "Advertisement Already Requested"
              : "Submit Advertisement Request"}
        </button>
      </form>

      <hr style={styles.divider} />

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
                Start:{" "}
                {request.start_at
                  ? new Date(request.start_at).toLocaleDateString()
                  : "N/A"}
              </p>

              <p>
                End:{" "}
                {request.expires_at
                  ? new Date(request.expires_at).toLocaleDateString()
                  : "N/A"}
              </p>
            </div>
          );
        })
      )}

      <p>
        <a href="/" style={styles.link}>
          ← Back to Home
        </a>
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

  bankBox: {
    background: "#f0f7ff",
    border: "1px solid #c9dff5",
    padding: "18px",
    borderRadius: "10px",
    marginTop: "15px",
    marginBottom: "10px",
  },

  bankTitle: {
    marginTop: "0",
    color: "#1769aa",
  },

  bankRow: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "10px 0",
    borderBottom: "1px solid #d5e3f0",
  },

  accountNumber: {
    fontSize: "20px",
    fontWeight: "bold",
    letterSpacing: "1px",
    color: "#123d66",
  },

  copyButton: {
    padding: "10px 14px",
    background: "#1769aa",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    marginTop: "12px",
  },

  bankNote: {
    color: "#555",
    fontSize: "13px",
    lineHeight: "1.5",
    marginBottom: "0",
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

  refreshButton: {
    padding: "10px 14px",
    background: "#eeeeee",
    color: "#222",
    border: "1px solid #ccc",
    borderRadius: "6px",
    cursor: "pointer",
    marginBottom: "15px",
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

  warning: {
    background: "#fff4dc",
    padding: "12px",
    borderRadius: "6px",
    color: "#795000",
  },

  note: {
    color: "#666",
    fontSize: "13px",
  },

  requestCard: {
    border: "1px solid #ddd",
    borderRadius: "8px",
    padding: "15px",
    margin: "12px 0",
  },

  divider: {
    margin: "30px 0",
  },

  link: {
    color: "#1769aa",
    textDecoration: "none",
  },
};
